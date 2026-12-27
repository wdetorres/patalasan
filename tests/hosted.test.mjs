import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {hostedApp} from '../hosted.mjs'
import {blobDocuments} from '../account-store.mjs'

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

function accountFixture(){
 const store=storage()
 const options={clientId:'test',ownerEmail:'owner@example.com',verify:async credential=>JSON.parse(credential)}
 const app=hostedApp(store,'live',options)
 const req=async(op,data,cookie='')=>{
  const response=await app(new Request('https://example.org/api',{method:'POST',
   headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({op,...data})}))
  const payload=await response.json()
  if(!response.ok)throw Error(payload.error)
  const next=response.headers.get('set-cookie')
  if(next)assert.match(next,/Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/)
  return {payload,cookie:next?.split(';')[0]}
 }
 const guest=async(op,data)=>(await req(op,data)).payload
 async function login(sub,given_name=sub,extraCookie=''){
  const init=await req('beginLogin')
  const claims={sub,nonce:init.payload.nonce,email_verified:true,aud:'test',given_name,email:sub+'@example.com'}
  const sign=values=>req('googleLogin',{credential:JSON.stringify({...claims,...values})},init.cookie)
  await assert.rejects(sign({email_verified:false}))
  await assert.rejects(sign({aud:'other'}))
  await assert.rejects(sign({nonce:'wrong'}))
  const session=await sign()
  await assert.rejects(sign())
  return async(op,data={})=>(await req(op,data,session.cookie+extraCookie)).payload
 }
 return {guest,login,store,req,docs:blobDocuments(store,'live')}
}

test('short invitations coexist with older links until the owner replaces them',async()=>{
 const {login,docs}=accountFixture()
 const owner=await login('owner'),friend=await login('friend'),other=await login('other')
 const {id}=await owner('newGroup',{name:'Friday'})
 // Simulate a group created before short links were introduced.
 const legacy=id+'a'.repeat(48)
 await docs.update('groups/'+id,g=>({...g,invite:legacy.slice(48)}))
 const [first,second]=await Promise.all([owner('myGroup',{id}),owner('myGroup',{id})])
 assert.match(first.invite,/^[A-Za-z0-9_-]{22}$/)
 assert.equal(second.invite,first.invite)
 assert.equal((await owner('myGroup',{id})).invite,first.invite)
 assert.equal((await friend('acceptInvite',{invite:legacy})).id,id)
 assert.equal((await friend('acceptInvite',{invite:first.invite})).members,2)
 assert.equal((await friend('myGroup',{id})).invite,undefined)
 const renewed=await owner('resetInvite',{id})
 assert.notEqual(renewed.invite,first.invite)
 const index='invites/'+createHash('sha256').update(first.invite).digest('hex')
 assert.equal(await docs.get(index),null)
 // Even if the retired index persists, it cannot authorize a join.
 await docs.update(index,()=>({id}))
 for(const invite of [legacy,first.invite,'x'.repeat(22)]){
  await assert.rejects(other('acceptInvite',{invite}),/expired/)
 }
 await assert.rejects(other('myGroup',{id}))
 assert.equal((await other('acceptInvite',{invite:renewed.invite})).members,3)
})

test('the private roster distinguishes same-name members without exposing account details',async()=>{
 const {guest,login}=accountFixture()
 const owner=await login('owner','Ari'),friend=await login('friend','Ari'),other=await login('other')
 const {id}=await owner('newGroup',{name:'Friday'})
 for(const call of [guest,friend,other])await assert.rejects(call('groupMembers',{id}))
 const {invite}=await owner('myGroup',{id})
 await friend('acceptInvite',{invite})
 await friend('acceptInvite',{invite})
 assert.deepEqual(await owner('groupMembers',{id}),{members:[
  {name:'Ari',owner:true,you:true},{name:'Ari',owner:false,you:false}
 ]})
 assert.deepEqual(await friend('groupMembers',{id}),{members:[
  {name:'Ari',owner:true,you:false},{name:'Ari',owner:false,you:true}
 ]})
 await friend('signOut')
 await assert.rejects(friend('groupMembers',{id}))
})

test('only the owner sets group pictures and only members receive them',async()=>{
 const {guest,login}=accountFixture()
 const owner=await login('owner'),member=await login('member'),outsider=await login('other')
 const {id}=await owner('newGroup',{name:'Friends'})
 const initial=await owner('myGroup',{id})
 assert.equal(initial.cover,null)
 assert.equal(initial.avatar,4)
 await member('acceptInvite',{invite:initial.invite})
 const avatar={id,slot:'avatar',value:1}
 for(const call of [guest,outsider,member])await assert.rejects(call('setGroupArt',avatar))
 for(const value of [-1,6,'data:image/svg+xml,<svg/>','data:image/jpeg;base64,abcd','a'.repeat(45001)]){
  await assert.rejects(owner('setGroupArt',{...avatar,value}))
 }
 await assert.rejects(owner('setGroupArt',{...avatar,slot:'plan'}))
 // Marker fixture for storage tests. The UI suite uploads real canvas JPEGs.
 const picture='data:image/jpeg;base64,'+Buffer.from('ffd8ff'+'00'.repeat(32)+'ffd9','hex').toString('base64')
 const cover={id,slot:'cover',value:picture}
 await owner('setGroupArt',cover)
 await owner('setGroupArt',avatar)
 await assert.rejects(outsider('myGroup',{id}))
 await assert.rejects(member('setGroupArt',{...cover,value:null}))
 const group=await member('myGroup',{id})
 assert.equal(group.cover,picture)
 assert.equal(group.avatar,1)
 assert.equal(group.trial.used,0)
 const [summary]=(await member('account')).groups
 assert.equal(summary.avatar,1)
 assert.equal(summary.cover,undefined)
 await owner('setGroupArt',{...avatar,value:picture})
 const {code}=await member('create',{friendGroup:id,name:'Alex',title:'Game'})
 const player=await guest('join',{code,name:'Jay'})
 for(const token of [player.token,'tv']){
  const visible=await guest('get',{code,token})
  assert(!JSON.stringify(visible).includes(picture))
 }
 await owner('setGroupArt',{...cover,value:null})
 const updated=await member('myGroup',{id})
 assert.equal(updated.cover,null)
 assert.equal(updated.avatar,picture)
 assert.equal(updated.pending.length,1)
})

test('verified sign-ins, membership, rotating hosts, four games and complimentary access',async()=>{
 const {guest,login}=accountFixture()
 const owner=await login('owner')
 const friend=await login('friend')
 const other=await login('other')
 const first=await owner('newGroup',{name:'Friday'})
 assert.equal(first.plan,'complimentary')
 const second=await owner('newGroup',{name:'Second'})
 assert.equal(second.plan,'trial')
 const {id}=await friend('newGroup',{name:'Regulars',plan:'complimentary'})
 const start={friendGroup:id,name:'Guest Host',title:'Test game'}
 await assert.rejects(guest('create',start))
 await assert.rejects(other('create',start))
 await assert.rejects(other('myGroup',{id}))
 const initial=await friend('myGroup',{id})
 assert.equal(initial.plan,'trial')
 const renewed=await friend('resetInvite',{id})
 await assert.rejects(owner('acceptInvite',{invite:initial.invite}))
 await owner('acceptInvite',{invite:renewed.invite})
 await owner('acceptInvite',{invite:renewed.invite})
 const member=await owner('myGroup',{id})
 assert.equal(member.members,2)
 assert.equal(member.invite,undefined)
 await assert.rejects(owner('resetInvite',{id}))
 const play=async(call,params)=>{
  const host=await call('create',params)
  const code=host.code
  if(params.friendGroup){
   const info=await call('myGroup',{id:params.friendGroup})
   assert.equal(info.pending[0].mine,true)
   assert.deepEqual(await call('resumeHost',{id:params.friendGroup,code}),host)
   await assert.rejects(guest('get',host))
   await assert.rejects(other('get',host))
   await assert.rejects(other('resumeHost',{id:params.friendGroup,code}))
  }
  const player=await guest('join',{name:'Lee',code})
  await guest('join',{name:'Sam',code})
  const view=await guest('get',player)
  assert.doesNotMatch(JSON.stringify(view),/hostAccount|@example|friendGroup/)
  if(params.name!=='Earlier host')assert(!view.people.includes('Earlier host'))
  if(params.friendGroup)assert.equal(view.nights,undefined)
  await call('putQuestion',{...host,i:0,question:{round:'Test',t:'Q',a:'A',p:1,swatch:0}})
  for(const op of ['draw','revealTeams','launch'])await call(op,host)
  const saved=await call('finish',{...host,index:0,phase:0,i:0})
  if(params.friendGroup)assert.equal(saved.clubKey,undefined)
  return host
 }
 for(let n=1;n<=4;n++){
  const call=n%2?friend:owner
  await play(call,{...start,name:n===1?'Earlier host':start.name})
  const detail=await owner('myGroup',{id})
  assert.equal(detail.played,n)
  assert.equal(detail.nights.length,n)
  assert.equal(detail.pending.length,0)
  assert.equal(detail.trial.used,Math.min(3,n))
  assert.equal(detail.trial.complete,n>=3)
  assert.equal(detail.unlocked,true)
 }
 const guestGame=await play(guest,{name:'Ari',title:'One-off',club:'Friends'})
 await assert.rejects(owner('saveResult',{id,...guestGame,token:'tv'}))
 for(let i=0;i<2;i++){
  const g=await owner('saveResult',{id,...guestGame})
  assert.equal(g.played,5)
  assert.equal(g.people.filter(n=>n==='Sam').length,1)
 }
 const myGroup=await owner('myGroup',{id:first.id})
 await friend('acceptInvite',{invite:myGroup.invite})
 await play(friend,{...start,friendGroup:first.id})
 const again=await login('owner')
 assert.equal((await again('myGroup',{id:first.id})).plan,'complimentary')
 assert.equal((await again('account')).groups.length,3)
 await again('signOut')
 assert.equal((await again('account')).account,null)
 await assert.rejects(again('myGroup',{id}))
})

async function startNight(host,id,title='Friday'){
 const room=await host('create',{friendGroup:id,title,name:'Host'})
 const call=(op,data={})=>host(op,{...room,...data})
 await call('putQuestion',{i:0,question:{round:'Round',t:'Q',a:'A',swatch:0,p:2}})
 const join=(player,name)=>player('join',{code:room.code,name})
 const finish=async()=>{
  for(const op of ['draw','revealTeams','launch'])await call(op)
  return call('finish',{index:0,phase:0,i:0})
 }
 return {room,call,join,finish}
}
const seatOf=(night,name)=>night.groups.flatMap(g=>g.ids.filter((_,i)=>g.names?.[i]===name))[0]

test('returning members keep one player number through nickname changes and concurrent games',async()=>{
 const {login,guest}=accountFixture()
 const host=await login('host'),member=await login('member')
 const {id}=await host('newGroup',{name:'Friday'})
 await member('acceptInvite',{invite:(await host('myGroup',{id})).invite})
 const a=await startNight(host,id,'First'),b=await startNight(host,id,'Other')
 const ky=await a.join(member,'Ky')
 await assert.rejects(a.join(member,'Kylie'))
 await assert.rejects(a.join(host,'Playing host'))
 await a.join(guest,'Guest')
 const live=await guest('get',ky)
 assert.doesNotMatch(JSON.stringify(live),/playerAccounts|hostAccount|friendGroup|linked|member|@example/)
 await a.call('release',{i:live.me})
 await assert.rejects(a.join(guest,'Ky'))
 await a.join(member,'Ky')
 await b.join(member,'Kylie')
 await b.join(guest,'Guest')
 await Promise.all([a.finish(),b.finish()])
 const info=await member('myGroup',{id})
 assert.equal(info.nights.length,2)
 assert.equal(info.linked.length,1)
 assert.equal(seatOf(info.nights.find(n=>n.title==='First'),'Ky'),info.playerId)
 assert.equal(seatOf(info.nights.find(n=>n.title==='Other'),'Kylie'),info.playerId)
 const c=await startNight(host,id)
 const signed=await c.join(member,'Another name')
 assert.equal((await member('get',signed)).me,info.playerId)
 await c.join(guest,'Ky')
 await c.finish()
 const after=await member('afterGame',signed)
 assert(after.member&&after.mine&&after.linked)
 const third=(await member('myGroup',{id})).nights.find(n=>n.title==='Friday')
 assert.notEqual(seatOf(third,'Ky'),info.playerId)
 await assert.rejects(member('claimGame',{id,night:third.key,player:seatOf(third,'Ky')}),/already have/)
})

test('post-game membership requires a finished player seat, sign-in and owner approval',async()=>{
 const {login,guest}=accountFixture()
 const owner=await login('host'),applicant=await login('applicant'),other=await login('other')
 const {id}=await owner('newGroup',{name:'Friday'})
 const {join,finish,room}=await startNight(owner,id)
 const ky=await join(guest,'Ky')
 const otherSeat=await join(other,'Other')
 await assert.rejects(applicant('requestGroup',ky))
 await finish()
 for(const token of [undefined,'tv',room.token,'invalid'])await assert.rejects(applicant('requestGroup',{code:room.code,token}))
 await assert.rejects(guest('requestGroup',ky))
 const status=await guest('afterGame',ky)
 assert(!status.member&&!status.id&&!status.linked)
 const request=await applicant('requestGroup',{...ky,id:'other',player:99})
 assert(request.pending&&!request.id)
 await applicant('requestGroup',ky)
 assert.equal((await applicant('account')).groups.length,0)
 await assert.rejects(applicant('myGroup',{id}))
 const pending=await owner('myGroup',{id})
 assert.equal(pending.members,1)
 assert.equal(pending.requests.length,1)
 const [review]=pending.requests
 assert.equal(review.nickname,'Ky')
 assert.equal(review.join,true)
 assert(!review.user&&!review.id)
 await assert.rejects(applicant('reviewRequest',{id,key:review.key,approve:true}))
 await owner('reviewRequest',{id,key:review.key,approve:true})
 await assert.rejects(owner('reviewRequest',{id,key:review.key,approve:true}))
 assert.equal((await applicant('account')).groups[0].id,id)
 const g=await applicant('myGroup',{id})
 assert.equal(g.members,2)
 assert.equal(seatOf(g.nights[0],'Ky'),g.playerId)
 assert.equal(g.requests,undefined)
 assert.equal((await applicant('afterGame',ky)).mine,true)
 await assert.rejects(other('requestGroup',ky))
 await other('requestGroup',otherSeat)
 const [decline]=(await owner('myGroup',{id})).requests
 await owner('reviewRequest',{id,key:decline.key,approve:false})
 await assert.rejects(other('myGroup',{id}))
 assert.equal((await other('account')).groups.length,0)
 assert.equal((await owner('myGroup',{id})).requests.length,0)
})

test('claims only move the chosen guest result, including legacy games, with conflict checks',async()=>{
 const {login,guest,docs}=accountFixture()
 const owner=await login('host'),member=await login('member'),other=await login('other')
 const {id}=await owner('newGroup',{name:'Friday'})
 const {invite}=await owner('myGroup',{id})
 for(const who of [member,other])await who('acceptInvite',{invite})
 for(const title of ['Earlier','Later']){
  const game=await startNight(owner,id,title)
  await game.join(guest,'Jay')
  await game.join(guest,'Lee')
  await game.finish()
 }
 await docs.update('groups/'+id,g=>{
  const n=g.nights.find(n=>n.title==='Earlier')
  delete n.key
  for(const team of n.groups)delete team.names
  return g
 })
 const g=await member('myGroup',{id})
 const earlier=g.nights.find(n=>n.title==='Earlier')
 const claim={id,night:earlier.date,player:g.people.indexOf('Jay')}
 await assert.rejects(member('claimGame',{...claim,player:earlier.hostId}))
 await assert.rejects(guest('claimGame',claim))
 await member('claimGame',claim)
 await other('claimGame',claim)
 const requests=(await owner('myGroup',{id})).requests
 assert.equal(requests.length,2)
 assert(!requests[0].join)
 await assert.rejects(other('reviewRequest',{id,key:requests[0].key,approve:true}))
 const approvals=await Promise.allSettled(requests.map(r=>owner('reviewRequest',{id,key:r.key,approve:true})))
 assert.equal(approvals.filter(x=>x.status==='fulfilled').length,1)
 const result=await owner('myGroup',{id})
 assert.equal(result.requests.length,0)
 assert.equal(result.linked.length,1)
 const updated=result.nights.find(n=>n.title==='Earlier')
 assert.equal(seatOf(updated,'Jay'),result.linked[0])
 assert.equal(seatOf(result.nights.find(n=>n.title==='Later'),'Jay'),claim.player)
 assert.equal(updated.winner,earlier.winner)
 assert.deepEqual(updated.groups.map(t=>t.score),earlier.groups.map(t=>t.score))
 await assert.rejects(member('claimGame',claim))
 assert((await owner('claimGame',{...claim,player:g.people.indexOf('Lee')})).linked)
})

test('a failed profile lookup never blocks entering a game by room code',async()=>{
 const {login,store}=accountFixture()
 const owner=await login('owner'),member=await login('player')
 const {id}=await owner('newGroup',{name:'Friday'})
 await member('acceptInvite',{invite:(await owner('myGroup',{id})).invite})
 const game=await startNight(owner,id)
 const get=store.get
 store.get=async(key,opts)=>{
  if(key.includes('/accounts/'))throw Error('Unavailable')
  return get(key,opts)
 }
 const session=await game.join(member,'Jo')
 const view=await member('get',session)
 assert.equal(view.people[view.me],'Jo')
 assert.equal(view.role,'player')
 assert.equal(view.nights,undefined)
})

test('invite guests can return to play, never see private data, and upgrade their own seat',async()=>{
 const {guest,login,req}=accountFixture()
 const owner=await login('owner'),stranger=await login('stranger')
 const {id}=await owner('newGroup',{name:'Friday'})
 const {invite}=await owner('myGroup',{id})
 assert.deepEqual(await guest('inviteInfo',{invite}),{name:'Friday'})
 const {cookie}=await req('joinAsGuest',{invite,name:'Jay'})
 const visitor=async(op,data={})=>(await req(op,data,cookie)).payload
 await visitor('joinAsGuest',{invite,name:'Another'})
 assert.equal((await owner('groupMembers',{id})).members.length,2)
 const info=await visitor('account')
 assert.equal(info.account,null)
 assert.deepEqual(info.visits,[{id,name:'Friday'}])
 await assert.rejects(guest('guestGroup',{id}))
 await assert.rejects(stranger('upgradeGuest',{id}))
 await assert.rejects(visitor('create',{friendGroup:id,name:'Jay',title:'No'}))
 for(const op of ['myGroup','groupMembers','claimGame','upgradeGuest','resetInvite','reviewRequest'])await assert.rejects(visitor(op,{id}))
 await owner('resetInvite',{id})
 for(const op of ['inviteInfo','joinAsGuest'])await assert.rejects(guest(op,{invite,name:'Other'}),/expired/)
 const first=await startNight(owner,id)
 const view=await visitor('guestGroup',{id})
 assert.deepEqual(view,{id,name:'Friday',nickname:'Jay',pending:[{code:first.room.code,title:'Friday'}]})
 const seat=await first.join(visitor,'Nickname')
 await first.join(guest,'Jay')
 await first.finish()
 assert((await visitor('afterGame',seat)).mine)
 assert.deepEqual((await visitor('guestGroup',{id})).pending,[])
 const second=await startNight(owner,id,'During upgrade')
 await second.join(visitor,'Jay')
 await second.join(guest,'Pat')
 const upgrade=await login('jay','Jade','; '+cookie)
 await upgrade('upgradeGuest',{id})
 await assert.rejects(visitor('guestGroup',{id}))
 await assert.rejects(upgrade('upgradeGuest',{id}))
 await second.finish()
 const group=await upgrade('myGroup',{id})
 assert.equal(group.members,2)
 assert.equal(group.people[group.playerId],'Jade')
 assert.equal(seatOf(group.nights.find(n=>n.title==='Friday'),'Nickname'),group.playerId)
 assert.notEqual(seatOf(group.nights.find(n=>n.title==='Friday'),'Jay'),group.playerId)
 assert.equal(seatOf(group.nights.find(n=>n.title==='During upgrade'),'Jay'),group.playerId)
 assert.doesNotMatch(JSON.stringify(group),/pass|previousGuest|playerAccounts|@example/)
 assert.equal((await upgrade('account')).visits.length,0)
})

test('linking a guest browser to an existing member keeps one place on the leaderboard',async()=>{
 const {login,req,guest}=accountFixture()
 const owner=await login('owner'),member=await login('member')
 const {id}=await owner('newGroup',{name:'Friday'})
 const {invite}=await owner('myGroup',{id})
 await member('acceptInvite',{invite})
 const {cookie}=await req('joinAsGuest',{invite,name:'J'})
 const visitor=async(op,data)=>(await req(op,data,cookie)).payload
 for(const [player,name] of [[member,'Member'],[visitor,'J']]){
  const game=await startNight(owner,id,name)
  await game.join(player,name)
  await game.join(guest,'Other')
  await game.finish()
 }
 const browser=await login('member','Member','; '+cookie)
 await browser('upgradeGuest',{id})
 const info=await browser('myGroup',{id})
 assert.equal(info.members,2)
 assert.equal(info.linked.length,1)
 for(const night of info.nights)assert.equal(seatOf(night,night.title),info.playerId)
})
