import {accounts} from './accounts.mjs'
import {blobDocuments} from './account-store.mjs'
import {randomInt} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {newRoom,join,act,who,project,secret,clubFrom,GameError,check} from './game.mjs'

const headers={'Cache-Control':'private, no-store'}
const json=(data,status=200)=>Response.json(data,{status,headers})
const encode=new TextEncoder()
const access='private'
const fresh={access,useCache:false}

// Each room is one private, versioned document. Functions may run on separate
// machines. Only an ETag-checked write can commit a change to an existing room.
export function hostedApp(blob,namespace,options){
 const roomPath=code=>namespace+'/rooms/'+code+'.json'
 const photoPath=id=>namespace+'/photos/'+id+'.jpg'
 const feeds=new Map()
 const limits=new Map()
 const queues=new Map()
 const groups=accounts(blobDocuments(blob,namespace),async code=>(await read(code)).room,options)

 function rateLimit(request,op){
  const limit={beginLogin:20,googleLogin:20,newGroup:12,playerName:90,inviteInfo:60,joinAsGuest:24,guestGroup:60,upgradeGuest:24,acceptInvite:30,resetInvite:15,setGroupArt:20,groupMembers:60,afterGame:90,requestGroup:30,claimGame:60,reviewRequest:60,account:100,saveResult:30,create:12,club:45,join:80,get:180,watch:180,upload:60}[op]
  if(typeof limit!=='number')return
  const key=request.headers.get('x-vercel-forwarded-for')+'-'+op
  const minute=Math.floor(Date.now()/60000)
  const bucket=limits.get(key)
  if(bucket?.minute===minute)check(++bucket.n<=limit,'Too many requests. Try again in a minute.')
  else{
   if(limits.size>2048)limits.clear()
   limits.set(key,{minute,n:1})
  }
 }

 async function read(code,etag){
  const file=await blob.get(roomPath(code),{...fresh,ifNoneMatch:etag,headers:{'Accept-Encoding':'identity'}})
  check(file,'Room not found. Check the code.')
  if(file.statusCode===304)return null
  const room=await new Response(file.stream).json()
  return {room,etag:file.blob.etag}
 }
 // The delivery response may have a weak or encoded ETag. Only use the
 // storage API's own version for writes. Fetch it *before* reading the
 // document so a change between the two calls always fails the condition.
 async function readForWrite(code){
  const metadata=await blob.head(roomPath(code)).catch(error=>{
   if(error instanceof blob.BlobNotFoundError)throw new GameError('Room not found. Check the code.')
   throw error
  })
  check(metadata.etag,'Room is syncing. Please try again.')
  const {room}=await read(code)
  return {room,etag:metadata.etag}
 }
 async function write(room,etag){
  room.version++
  const result=await blob.put(roomPath(room.code),JSON.stringify(room),{
   access,contentType:'application/json',addRandomSuffix:false,
   allowOverwrite:!!etag,ifMatch:etag
  })
  publish({room,etag:result.etag,committed:true})
 }
 async function invitation(key){
  check(typeof key==='string'&&/^\d{6}[a-f0-9]{48}$/.test(key),'Invalid host invitation.')
  const previous=await readForWrite(key.slice(0,6))
  check(!previous.room.friendGroup&&previous.room.status==='finished'&&previous.room.clubKey===key&&!previous.room.used,'This host invitation has expired.')
  return previous
 }
 async function create(m,req){
  check(!(m.friendGroup&&m.groupKey))
  const friend=m.friendGroup?await groups.prepare(req,m.friendGroup):null
  const previous=m.groupKey?await invitation(m.groupKey):null
  let code
  do{code=String(randomInt(100000,1000000))}
  while(await blob.head(roomPath(code)).then(()=>true).catch(e=>{
   if(e instanceof blob.BlobNotFoundError)return false
   throw e
  }))
  const room=newRoom(code,m,friend?.club||(previous&&clubFrom(previous.room)))
  if(friend){room.friendGroup=friend.club.id;room.hostAccount=friend.user}
  room.clubKey=code+secret()
  room.photos=[]
  await write(room)
  await groups.register(room)
  if(previous){
   // Do not issue the new host token unless this request won the handoff.
   previous.room.used=true
   try{await write(previous.room,previous.etag)}
   catch(e){
    if(!(e instanceof blob.BlobPreconditionFailedError))throw e
    await blob.del(roomPath(code))
    throw new GameError('This host invitation has expired.')
   }
  }
  return {code,token:room.hostKey}
 }

 // Push changes immediately to listeners on this instance. A shared
 // conditional read per active room also picks up writes made on other workers.
 function publish(record){
  const feed=feeds.get(record.room.code)
  if(!feed||feed.current.room.version>=record.room.version)return
  feed.current=record
  feed.changed=Date.now()
  for(const send of feed.listeners)send(record.room)
 }
 function schedule(feed){
  const {code,status}=feed.current.room
  const idle=Date.now()-feed.changed
  const ms=idle>120000?5000:status==='lobby'?1800:1100
  feed.timer=setTimeout(async()=>{
   if(feeds.get(code)!==feed)return
   try{
    const newer=await read(code,feed.current.etag)
    if(newer)publish(newer)
    feed.failures=0
   }catch{
    if(++feed.failures>=3)for(const send of feed.listeners)send(null)
   }
   if(feeds.get(code)===feed)schedule(feed)
  },ms)
 }
 function watch(record,token,signal){
  const {code}=record.room
  who(record.room,token)
  let disconnect
  const stream=new ReadableStream({
   start(controller){
    let feed=feeds.get(code)
    if(!feed){
     feed={current:record,changed:Date.now(),listeners:new Set(),failures:0}
     feeds.set(code,feed)
     schedule(feed)
    }else publish(record)
    const end=setTimeout(()=>disconnect(true),48000)
    function abort(){disconnect(false)}
    disconnect=(renew=false)=>{
     if(!feed.listeners.delete(send))return
     signal.removeEventListener('abort',abort)
     clearTimeout(end)
     if(!feed.listeners.size){
      clearTimeout(feed.timer)
      feeds.delete(code)
     }
     if(renew)controller.enqueue(encode.encode('{"renew":true}\n'))
     try{controller.close()}catch{}
    }
    function send(room){
     if(!room)return disconnect()
     let data
     try{data=project(room,who(room,token))}
     catch{data={revoked:true}}
     controller.enqueue(encode.encode(JSON.stringify(data)+'\n'))
     if(data.revoked||room.status==='finished')disconnect()
    }
    feed.listeners.add(send)
    signal.addEventListener('abort',abort,{once:true})
    if(signal.aborted)abort()
    else send(feed.current.room)
   },
   cancel(){disconnect()}
  })
  return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson'}})
 }

 async function mutate(m,req){
  let uploaded
  for(let attempt=0;attempt<10;attempt++){
   // Another instance may have moved the client ahead of our local feed.
   // Never validate a new action against an older phase or roster.
   const cached=feeds.get(m.code)?.current
   const current=!attempt&&cached?.committed&&m.version<=cached.room.version?cached:await readForWrite(m.code)
   const r=structuredClone(current.room)
   await groups.guard(req,r,m.token)
   let result,remove=[]
   if(m.op==='join'){
    result={code:r.code,token:join(r,m.name,await groups.player(req,r))}
   }else{
    const user=who(r,m.token)
    if(m.op==='upload'){
     check(user.role==='host'&&r.status!=='finished')
     check(r.photos.length<300,'Photo limit reached.')
     if(!uploaded){
      check(typeof m.image==='string'&&m.image.startsWith('data:image/jpeg;base64,'),'Choose a photo.')
      const bytes=Buffer.from(m.image.split(',')[1],'base64')
      check(bytes[0]===255&&bytes[1]===216&&bytes.length<=2400000,'Choose a smaller photo.')
      uploaded=secret()
      await blob.put(photoPath(uploaded),bytes,{access,contentType:'image/jpeg',addRandomSuffix:false})
     }
     r.photos.push(uploaded)
     result={id:uploaded}
    }else{
     if(m.op==='putQuestion')for(const id of [m.question?.photo,m.question?.bg]){
      if(id)check(r.photos.includes(id),'Photo not available.')
     }
     act(r,user,m)
     if(r.status==='finished'){
      remove=r.photos.map(photoPath)
      r.photos=[]
     }
    }
   }
   try{await write(r,current.etag)}
   catch(e){
    if(!(e instanceof blob.BlobPreconditionFailedError))throw e
    await wait(randomInt(10,60)*(1+attempt))
    continue
   }
   if(r.friendGroup&&r.status==='finished'){
    await groups.record(r).catch(()=>console.error('Group history will sync when reopened'))
   }
   if(remove.length)await blob.del(remove).catch(()=>console.error('Photo cleanup failed'))
   return result||project(r,who(r,m.token))
  }
  throw new GameError('The room is busy. Try again.')
 }

 // Serialize local writers so typing on multiple phones seldom needs a retry.
 async function queued(m,req){
  const previous=queues.get(m.code)||Promise.resolve()
  const next=previous.catch(()=>{}).then(()=>mutate(m,req))
  queues.set(m.code,next)
  try{return await next}
  finally{if(queues.get(m.code)===next)queues.delete(m.code)}
 }
 return async function handle(request){
  try{
   if(request.method==='GET'){
    const url=new URL(request.url)
    const id=url.searchParams.get('image')||url.pathname.split('/').pop()
    if(/^[a-f0-9]{48}$/.test(id)){
     const file=await blob.get(photoPath(id),fresh)
     if(file)return new Response(file.stream,{headers:{...headers,'Content-Type':'image/jpeg'}})
    }
    return new Response(null,{status:404,headers})
   }
   check(request.method==='POST'&&request.headers.get('content-type')==='application/json')
   const raw=await request.text()
   check(raw.length<3450000,'File is too large.')
   const m=JSON.parse(raw)
   check(m&&typeof m.op==='string'&&m.op.length<32)
   rateLimit(request,m.op)
   if(groups.handles(m.op)){
    const {body,cookie}=await groups.dispatch(request,m)
    const result=json(body)
    if(cookie)result.headers.set('Set-Cookie',cookie)
    return result
   }
   if(m.op==='create')return json(await create(m,request))
   if(m.op==='club'){
    const {room}=await invitation(m.groupKey)
    return json({name:room.clubName,nights:room.nights.length})
   }
   check(typeof m.code==='string'&&/^\d{6}$/.test(m.code),'Enter a six-digit room code.')
   if(m.op==='watch'||m.op==='get'){
    const record=await read(m.code)
    await groups.guard(request,record.room,m.token)
    if(m.op==='watch')return watch(record,m.token,request.signal)
    return json(project(record.room,who(record.room,m.token)))
   }
   return json(await queued(m,request))
  }catch(e){
   if(e instanceof GameError)return json({error:e.message},400)
   if(e instanceof SyntaxError)return json({error:'Check the request and try again.'},400)
   console.error('Game storage failed',e.name,e.constructor.name)
   return json({error:'Could not reach the game. Please try again.'},503)
  }
 }
}
