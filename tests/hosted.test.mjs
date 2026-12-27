import test from 'node:test'
import assert from 'node:assert/strict'
import {hostedApp} from '../hosted.mjs'

// Two independent workers share only the object store.
function storage(){
 const files=new Map()
 class BlobNotFoundError extends Error {}
 class BlobPreconditionFailedError extends Error {}
 let version=0
 return {
  BlobNotFoundError,BlobPreconditionFailedError,
  async head(key){
   if(!files.has(key))throw new BlobNotFoundError()
   return files.get(key)
  },
  async get(key,opts){
   assert.equal(opts.access,'private')
   assert.equal(opts.useCache,false)
   const file=files.get(key)
   if(!file)return null
   if(opts.ifNoneMatch===file.etag)return {statusCode:304}
   return {statusCode:200,stream:new Response(file.value).body,blob:{etag:'W/"'+file.etag+'"'}}
  },
  async put(key,value,opts){
   assert.equal(opts.access,'private')
   if(files.has(key)&&(!opts.allowOverwrite||files.get(key).etag!==opts.ifMatch))throw new BlobPreconditionFailedError()
   const etag=String(++version)
   files.set(key,{value,etag})
   return {etag}
  },
  async del(keys){for(const key of [keys].flat())files.delete(key)}
 }
}

test('hosted rooms handle competing writes, live streams, photos and single-use host links',async t=>{
 const store=storage()
 const a=hostedApp(store,'live'),b=hostedApp(store,'live')
 const request=(worker,m)=>worker(new Request('https://example.org/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m)}))
 const call=async(worker,op,data)=>{
  const res=await request(worker,{...data,op})
  const value=await res.json()
  if(!res.ok)throw Error(value.error)
  return value
 }
 const host=await call(a,'create',{club:'Test',name:'One',title:'Friday'})
 const tv={code:host.code,token:'tv'}
 const stream=await request(a,{...tv,op:'watch'})
 const reader=stream.body.pipeThrough(new TextDecoderStream()).getReader()
 t.after(()=>reader.cancel())
 assert.equal(JSON.parse((await reader.read()).value).roster.length,0)
 await Promise.all([a,b,a,b].map((worker,i)=>call(worker,'join',{code:host.code,name:'Player '+i})))
 const state=await call(b,'get',host)
 assert.equal(state.roster.length,4)
 const image='data:image/jpeg;base64,/9j/2Q=='
 await assert.rejects(call(a,'upload',{...tv,image}))
 const {id}=await call(a,'upload',{...host,image})
 const media=()=>b(new Request('https://example.org/media/'+id))
 assert.equal((await media()).status,200)
 await call(b,'putQuestion',{...host,i:0,question:{t:'What floor?',round:'Round 1',a:'17',p:1,swatch:0,photo:id}})
 await call(a,'draw',host)
 const latest=await call(b,'revealTeams',host)
 // The launch reaches worker A before its feed sees B's team reveal.
 await call(a,'launch',{...host,version:latest.version})
 const result=await call(a,'finish',{...host,i:0,index:0,phase:0})
 assert.equal((await media()).status,404)
 let streamed=''
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  streamed+=value
 }
 assert.match(streamed,/"status":"finished"/)
 assert.doesNotMatch(streamed,/"clubKey"|"hostKey"|"tokens"|"a":"17"/)
 const next={groupKey:result.clubKey,name:'Two',title:'Saturday'}
 const tries=await Promise.allSettled([a,b].map(worker=>call(worker,'create',next)))
 const winners=tries.filter(x=>x.status==='fulfilled')
 assert.equal(winners.length,1)
 assert.equal((await call(b,'get',winners[0].value)).nights.length,1)
 await assert.rejects(call(a,'club',next))
})
