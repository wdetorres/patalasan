import test from 'node:test'
import assert from 'node:assert/strict'
import {createApp} from '../server.mjs'
import {makeDraw} from '../teams.mjs'
import {once} from 'node:events'

test('balanced draws split all former teammates, including trios',()=>{
 const previous=[{ids:[1,2,3]},{ids:[4,5]},{ids:[6,7]}]
 for(let n=2;n<=12;n++)for(let count=2;count<=Math.min(n,4);count++){
  const ids=Array.from({length:n},(_,i)=>i)
  for(let i=0;i<40;i++){
   const plan=makeDraw(ids,count,previous)
   if(count===2&&n>=4){assert.equal(plan,null);continue}
   const sizes=plan.groups.map(g=>g.ids.length)
   assert(Math.max(...sizes)-Math.min(...sizes)<=1)
   assert.deepEqual(plan.groups.flatMap(g=>g.ids).sort(),ids.slice().sort())
   for(const g of plan.groups)for(const old of previous)assert(g.ids.filter(id=>old.ids.includes(id)).length<=1)
  }
 }
})

test('real HTTP game, role privacy, freeze, score, saved history and host rotation',async t=>{
 const server=createApp()
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const api=async(op,session={},params={})=>{
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...session,...params})})
  const json=await res.json()
  if(!res.ok)throw Error(json.error)
  return json
 }
 const host=await api('create',{name:'Jo',club:'Friends',title:'Test'})
 const tv={code:host.code,token:'tv'}
 const members={}
 for(const name of ['Wilson','Ky','Nico','Bea'])members[name]=await api('join',{code:host.code,name})
 await assert.rejects(api('join',{code:host.code,name:'Wilson'}))
 await assert.rejects(api('draw',tv))
 const q={round:'Hard',t:'What number?',p:2,a:'seventeen',swatch:0}
 await api('putQuestion',host,{i:0,question:q})
 await api('putQuestion',host,{i:1,question:{...q,t:'Hidden prompt',choices:['A','B']}})
 const draw=await api('draw',host)
 await api('revealTeams',host)
 await api('launch',host)
 const [one,two,other]=draw.groups.flatMap(g=>g.ids.map(id=>members[draw.people[id]]))
 await assert.rejects(api('step',one,{index:0,phase:0}))
 await api('answer',one,{index:0,value:'draft'})
 const peer=await api('suggest',two,{index:0,value:'private'})
 assert.equal(peer.board.answer,'draft')
 for(const session of [tv,other,host]){
  const s=await api('get',session)
  assert.doesNotMatch(JSON.stringify(s),/private|draft/)
  if(session!==host)assert.doesNotMatch(JSON.stringify(s),/seventeen|Hidden prompt|hostKey|clubKey/)
 }
 await api('answer',two,{index:0,value:'final'})
 const step=phase=>api('step',host,{index:0,phase})
 await step(0)
 await assert.rejects(api('answer',one,{index:0,value:'late'}))
 assert.equal((await api('get',one)).board.answer,'final')
 assert.equal((await api('get',other)).answers,undefined)
 await step(1)
 const shown=await api('get',tv)
 assert.equal(shown.answers[0],'final')
 assert.doesNotMatch(JSON.stringify(shown),/private|seventeen/)
 await step(2)
 assert.equal((await api('get',other)).question.a,'seventeen')
 const awarded=await api('award',host,{index:0,phase:3,i:0})
 assert.equal(awarded.groups[0].score,2)
 await step(3)
 await assert.rejects(api('answer',one,{index:0,value:'A'}))
 await assert.rejects(api('answer',one,{index:1,value:'Boo'}))
 await api('answer',one,{index:1,value:'B'})
 await assert.rejects(api('finish',host,{index:1,phase:0,i:1}))
 const saved=await api('finish',host,{index:1,phase:0,i:0})
 assert.equal(saved.nights.length,1)
 assert.doesNotMatch(JSON.stringify(saved),/private|seventeen|Hidden prompt/)
 const next={groupKey:saved.clubKey,name:'Ky',title:'Another night'}
 const nextHost=await api('create',next)
 await assert.rejects(api('create',next))
 const h=await api('get',nextHost)
 assert.equal(h.people[h.host],'Ky')
 assert.equal(h.nights[0].winner,0)
 assert.deepEqual(h.questions,[])
})

test('SQLite survives a restart during a question and resumes the same identities',async t=>{
 const {mkdtempSync,rmSync}=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const dir=mkdtempSync(join(tmpdir(),'patalasan-test-'))
 const filename=join(dir,'test.sqlite')
 let server
 async function start(){
  server=createApp(filename)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
 }
 async function stop(){
  server.close()
  await once(server,'close')
 }
 t.after(async()=>{
  if(server.listening)await stop()
  rmSync(dir,{force:true,recursive:true})
 })
 const api=async(op,session={},args={})=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...session,...args})})
  const data=await r.json()
  assert(r.ok,data.error)
  return data
 }
 await start()
 const s=await api('create',{club:'Test',name:'Mia',title:'Friday'})
 const player=await api('join',{code:s.code,name:'Ky'})
 await api('join',{code:s.code,name:'Wilson'})
 await api('putQuestion',s,{i:0,question:{t:'What floor?',round:'Round 1',a:'17',p:1,swatch:0}})
 await api('draw',s)
 await api('revealTeams',s)
 await api('launch',s)
 await api('answer',player,{index:0,value:'17'})
 await stop()
 await start()
 assert.equal((await api('get',player)).board.answer,'17')
 const saved=await api('finish',s,{i:0,index:0,phase:0})
 assert.equal(saved.result.winner,0)
 await stop()
 await start()
 assert.deepEqual((await api('get',s)).result,saved.result)
})
