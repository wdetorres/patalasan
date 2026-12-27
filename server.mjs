import {accounts} from './accounts.mjs'
import {sqliteDocuments} from './account-store.mjs'
import {createServer} from 'node:http'
import {randomInt} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {networkInterfaces} from 'node:os'
import {resolve} from 'node:path'
import {newRoom,join,act,who,project,secret,clubFrom,GameError,check} from './game.mjs'

const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png'}
const folder=new URL('./public/',import.meta.url)
export function createApp(file=':memory:',options={}){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS clubs(id TEXT PRIMARY KEY, data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, code TEXT, bytes BLOB NOT NULL);`)
 const read=code=>db.prepare('SELECT data FROM rooms WHERE code=?').get(code)?.data
 const groups=accounts(sqliteDocuments(db),code=>JSON.parse(read(code)||'null'),{...options,secure:false})
 const listeners=new Map()
 function send(client,r){
  try{
   const view=project(r,who(r,client.token))
   client.res.write(JSON.stringify(view)+'\n')
  }catch{
   client.res.end('{"revoked":true}\n')
  }
 }
 function watch(r,token,res){
  who(r,token)
  res.writeHead(200,{'Content-Type':'application/x-ndjson','X-Accel-Buffering':'no'})
  const set=listeners.get(r.code)||new Set()
  listeners.set(r.code,set)
  const client={res,token}
  set.add(client)
  res.on('close',()=>{
   set.delete(client)
   if(!set.size)listeners.delete(r.code)
  })
  send(client,r)
 }
 const ping=setInterval(()=>{
  for(const set of listeners.values())for(const {res} of set)res.write('\n')
 },15000)
 ping.unref()
 function persist(r,usedKey){
  r.version++
  db.exec('BEGIN')
  try{
   db.prepare('INSERT OR REPLACE INTO rooms VALUES (?,?)').run(r.code,JSON.stringify(r))
   if(r.status==='finished'){
    if(!r.friendGroup)db.prepare('INSERT OR REPLACE INTO clubs VALUES (?,?)').run(r.clubKey,JSON.stringify(clubFrom(r)))
    db.prepare('DELETE FROM media WHERE code=?').run(r.code)
   }
   if(usedKey)db.prepare('DELETE FROM clubs WHERE id=?').run(usedKey)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  for(const c of listeners.get(r.code)||[])send(c,r)
 }
 const requests=new Map()
 function limit(req,op){
  if(!['create','join','watch','club','inviteInfo','joinAsGuest','guestGroup','upgradeGuest','afterGame','requestGroup','claimGame','reviewRequest'].includes(op))return
  const key=req.socket.remoteAddress+'-'+op
  const bucket=requests.get(key)
  if(!bucket||Date.now()>bucket.until)requests.set(key,{n:1,until:Date.now()+60000})
  else check(++bucket.n<=90,'Too many requests. Try again in a minute.')
 }
 async function api(m,res,req){
  check(m&&typeof m.op==='string')
  limit(req,m.op)
  const reply=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))}
  const authReq={headers:new Headers(req.headers)}
  if(groups.handles(m.op)){
   const {body,cookie}=await groups.dispatch(authReq,m)
   if(cookie)res.setHeader('Set-Cookie',cookie)
   return reply(body)
  }
  let club
  if(m.groupKey){
   check(typeof m.groupKey==='string')
   const row=db.prepare('SELECT data FROM clubs WHERE id=?').get(m.groupKey)
   check(row,'This host invitation has expired.')
   club=JSON.parse(row.data)
  }
  if(m.op==='club'){
   check(club)
   return reply({name:club.name,nights:club.nights.length})
  }
  if(m.op==='create'){
   check(!(club&&m.friendGroup))
   const friend=m.friendGroup?await groups.prepare(authReq,m.friendGroup):null
   let code
   do{code=String(randomInt(100000,1000000))}while(read(code))
   const r=newRoom(code,m,friend?.club||club)
   if(friend){r.friendGroup=friend.club.id;r.hostAccount=friend.user}
   // An invitation creates exactly one successor. A fresh key is issued at the next finish.
   persist(r,club?.key)
   await groups.register(r)
   return reply({code,token:r.hostKey})
  }
  check(typeof m.code==='string'&&/^\d{6}$/.test(m.code),'Enter a six-digit room code.')
  const row=read(m.code)
  check(row,'Room not found. Check the code.')
  const r=JSON.parse(row)
  if(m.op==='join'){
   const member=await groups.player(authReq,r)
   // Re-read after the asynchronous account lookup before mutating SQLite.
   const live=JSON.parse(read(m.code))
   const token=join(live,m.name,member)
   persist(live)
   return reply({code:live.code,token})
  }
  await groups.guard(authReq,r,m.token)
  if(m.op==='watch')return watch(r,m.token,res)
  const user=who(r,m.token)
  if(m.op==='get')return reply(project(r,user))
  if(m.op==='upload'){
   check(user.role==='host'&&r.status!=='finished')
   check(typeof m.image==='string'&&m.image.startsWith('data:image/jpeg;base64,'),'Choose a photo.')
   const bytes=Buffer.from(m.image.split(',')[1],'base64')
   check(bytes[0]===255&&bytes[1]===216&&bytes.length<=2400000,'Choose a smaller photo.')
   check(db.prepare('SELECT count(*) AS n FROM media WHERE code=?').get(r.code).n<300,'Photo limit reached.')
   const id=secret()
   db.prepare('INSERT INTO media VALUES (?,?,?)').run(id,r.code,bytes)
   return reply({id})
  }
  if(m.op==='putQuestion'){
   for(const id of [m.question?.photo,m.question?.bg]){
    if(id)check(typeof id==='string'&&db.prepare('SELECT 1 FROM media WHERE code=? AND id=?').get(r.code,id),'Photo not available.')
   }
  }
  act(r,user,m)
  persist(r)
  await groups.record(r)
  return reply(project(r,user))
 }
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
  res.setHeader('Cross-Origin-Opener-Policy','same-origin-allow-popups')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
  try{
   const path=req.url.split('?')[0]
   if(req.method==='POST'&&path==='/api'){
    check(req.headers['content-type']==='application/json')
    const chunks=[]
    let size=0
    for await(const chunk of req){
     size+=chunk.length
     check(size<3450000,'File is too large.')
     chunks.push(chunk)
    }
    const m=JSON.parse(Buffer.concat(chunks).toString())
    return await api(m,res,req)
   }
   if(req.method==='GET'){
    if(/^\/media\/[a-f0-9]{48}$/.test(path)){
     const row=db.prepare('SELECT bytes FROM media WHERE id=?').get(path.slice(7))
     if(row){res.setHeader('Content-Type','image/jpeg');return res.end(row.bytes)}
    }
    const name=path==='/'?'index.html':path==='/i'?'invite.html':path.slice(1)
    if(/^(?:fonts\/)?[\w-]+\.(js|css|woff2|html|svg|png)$/.test(name)){
     const body=readFileSync(name==='uqr.js'?new URL(import.meta.resolve('uqr')):new URL(name,folder))
     res.setHeader('Content-Type',types[name.split('.').pop()])
     return res.end(body)
    }
   }
   res.writeHead(404);res.end()
  }catch(error){
   if(res.headersSent)return res.end()
   const known=error instanceof GameError||error instanceof SyntaxError
   if(!known&&error.code!=='ENOENT')console.error(error)
   res.writeHead(error.code==='ENOENT'?404:known?400:500,{'Content-Type':'application/json'})
   res.end(JSON.stringify({error:error instanceof GameError?error.message:'Unable to process this request.'}))
  }
 })
 server.on('close',()=>{clearInterval(ping);db.close()})
 return server
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=process.env.DATA_DIR||fileURLToPath(new URL('./data',import.meta.url))
 mkdirSync(dir,{recursive:true,mode:0o700})
 const port=Number(process.env.PORT||4173),lan=process.argv.includes('--lan')
 const server=createApp(resolve(dir,'trivia.sqlite'))
 server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('patalasan  http://127.0.0.1:'+server.address().port)
  if(lan)for(const addr of Object.values(networkInterfaces()).flat()){
   if(!addr.internal&&addr.family==='IPv4')console.log('Wi-Fi  http://'+addr.address+':'+server.address().port)
  }
 })
}
