import {createHash,randomBytes} from 'node:crypto'
import {check,GameError,secret,who} from './game.mjs'

const token=/^[a-f0-9]{48}$/
const fingerprint=value=>createHash('sha256').update(value).digest('hex')
const invitePattern=/^[A-Za-z0-9_-]{22}$/
const inviteKey=code=>'invites/'+fingerprint(code)
const expiredInvite='This invitation has expired. Ask for a new link.'
const day=86400
const trialSize=3
const loginRequired='Sign in to continue.'
const denied='Ask a member for an invitation to this group.'
const credentials=new Set(['account','beginLogin','googleLogin','signOut','newGroup','myGroup','groupMembers','acceptInvite','resetInvite','saveResult','resumeHost','setGroupArt'])

function groupArt(slot,value){
 check(slot==='avatar'||slot==='cover','Choose a group picture.')
 if(slot==='avatar'&&Number.isInteger(value)&&value>=0&&value<6)return value
 if(slot==='cover'&&value===null)return null
 check(typeof value==='string'&&value.length<=(slot==='cover'?600000:45000),'Choose a smaller photo.')
 const prefix='data:image/jpeg;base64,'
 check(value.startsWith(prefix)&&/^[A-Za-z0-9+/]+={0,2}$/.test(value.slice(prefix.length)),'Choose a JPEG photo.')
 const bytes=Buffer.from(value.slice(prefix.length),'base64')
 check(bytes.length>32&&bytes.readUIntBE(0,3)===0xffd8ff&&bytes.readUInt16BE(bytes.length-2)===0xffd9,'Choose a valid photo.')
 return value
}

async function googleIdentity(credential,audience){
 const {OAuth2Client}=await import('google-auth-library')
 const ticket=await new OAuth2Client().verifyIdToken({idToken:credential,audience})
 return ticket.getPayload()
}

function groupName(value){
 check(typeof value==='string'&&value.trim()&&value.length<=36,'Enter a group name, up to 36 characters.')
 return value.trim()
}

function summary(group){
 const played=group.nights.length
 const used=Math.min(played,trialSize)
 return {id:group.id,name:group.name,avatar:group.avatar??4,plan:group.plan,played,members:group.members.length,
  trial:{total:trialSize,used,remaining:trialSize-used,complete:used===trialSize},unlocked:true}
}

// A game may be finished concurrently with another game or imported from a
// guest room. Map only its participants to the group's stable player numbers.
function appendResult(group,room){
 if(group.saved.includes(room.code))return
 const night=structuredClone(room.nights[0])
 const map=id=>{
  const name=room.people[id]
  let index=group.people.findIndex(n=>n.toLowerCase()===name.toLowerCase())
  if(index===-1)index=group.people.push(name)-1
  if(room.avatars[id]!=null)group.avatars[index]=room.avatars[id]
  return index
 }
 night.hostId=map(night.hostId)
 for(const team of night.groups)team.ids=team.ids.map(map)
 group.nights.push(night)
 group.nights.sort((a,b)=>b.date.localeCompare(a.date))
 group.nights.forEach((n,i)=>n.n=group.nights.length-i)
 group.saved.push(room.code)
 group.pending=group.pending.filter(game=>game.code!==room.code)
 if(group.nights[0]===night){
  group.shows=room.shows
  group.lastShow=room.lastShow
 }
}

// All updates are atomic for a single document. Transforms may run again
// after a storage conflict and must not perform external side effects.
export function accounts(store,readRoom,{
 clientId=process.env.GOOGLE_CLIENT_ID,ownerEmail=process.env.COMPLIMENTARY_OWNER_EMAIL,
 verify=googleIdentity,secure=true
}={}){
 const prefix=secure?'__Host-patalasan-':'patalasan-dev-'
 const cookie=(key,value,age)=>`${prefix}${key}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure?'; Secure':''}`
 function cookieValue(req,key){
  const name=prefix+key+'='
  return (req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name))?.slice(name.length)
 }
 const userKey=id=>'users/'+id
 const groupKey=id=>{
  check(typeof id==='string'&&token.test(id),denied)
  return 'groups/'+id
 }
 const sessionKey=value=>'sessions/'+fingerprint(value)
 async function current(req,optional=false){
  const raw=cookieValue(req,'session')
  const session=raw&&token.test(raw)&&await store.get(sessionKey(raw))
  const id=session?.until>Date.now()?session.user:null
  check(optional||id,loginRequired)
  return id
 }
 async function login(req,m){
  const challenge=cookieValue(req,'challenge')
  check(clientId&&challenge&&token.test(challenge),'Start Google sign-in again.')
  check(typeof m.credential==='string'&&m.credential.length<12000,'Sign in again.')
  let claims
  try{claims=await verify(m.credential,clientId)}
  catch{throw new GameError('Google could not verify this sign-in. Please try again.')}
  check(claims?.sub&&claims.email_verified===true&&claims.aud===clientId&&claims.nonce===fingerprint(challenge),
   'Google could not verify this account.')
  await store.update('challenges/'+fingerprint(challenge),data=>{
   check(data?.until>Date.now(),'This sign-in expired. Please try again.')
   return {until:0}
  },1)
  const id=fingerprint('google/'+claims.sub)
  const name=String(claims.given_name||claims.name||'Friend').trim().slice(0,30)||'Friend'
  const eligible=!!ownerEmail&&claims.email?.toLowerCase()===ownerEmail.trim().toLowerCase()
  await store.update(userKey(id),old=>({...old,id,name,eligible,groups:old?.groups||[]}))
  const raw=secret()
  await store.update(sessionKey(raw),()=>({user:id,until:Date.now()+30*day*1000}),30)
  return {body:{name},cookie:cookie('session',raw,30*day)}
 }
 async function membership(req,id){
  const user=await current(req)
  const group=await store.get(groupKey(id))
  check(group?.members.some(member=>member.id===user),denied)
  return {user,group}
 }
 // The index only locates a group. The group document decides which links
 // are valid, including during concurrent joins and link replacements.
 async function issueInvite(group,replace=false){
  const code=randomBytes(16).toString('base64url')
  await store.update(inviteKey(code),old=>{
   check(!old,'Couldn’t create a link. Please try again.')
   return {id:group.id}
  })
  let retired
  const updated=await store.update(groupKey(group.id),g=>{
   // Use the winning revision, even if two tabs request a link together.
   if(!replace&&g.shortInvite){
    retired=code
    return g
   }
   retired=g.shortInvite
   if(replace)delete g.invite
   return {...g,shortInvite:code}
  })
  // Revocation is already committed. A stale index cannot grant access.
  if(retired){
   try{await store.remove(inviteKey(retired))}
   catch{console.warn('Could not remove a retired invite index.')}
  }
  return updated
 }
 async function record(room){
  if(!room.friendGroup||room.status!=='finished')return
  return store.update(groupKey(room.friendGroup),group=>{
   check(group&&group.members.some(member=>member.id===room.hostAccount),denied)
   appendResult(group,room)
   return group
  })
 }
 // A persisted room is the source of truth if the function was interrupted
 // between saving the score and updating the group's history.
 async function sync(group){
  for(const game of group.pending){
   const r=await readRoom(game.code)
   if(r?.friendGroup===group.id&&r.status==='finished')group=await record(r)
  }
  return group
 }
 async function prepare(req,id){
  const {user,group}=await membership(req,id)
  const club=await sync(group)
  return {user,club}
 }
 async function register(room){
  if(!room.friendGroup)return
  await store.update(groupKey(room.friendGroup),g=>{
   check(g.members.some(m=>m.id===room.hostAccount),denied)
   if(!g.pending.some(game=>game.code===room.code)){
    g.pending.unshift({code:room.code,title:room.title,host:room.hostAccount})
   }
   return g
  })
 }
 async function guard(req,room,key){
  if(room.friendGroup&&room.hostKey===key)check(await current(req)===room.hostAccount,loginRequired)
 }
 async function dispatch(req,m){
  check(!req.headers.get('sec-fetch-site')||['same-origin','none'].includes(req.headers.get('sec-fetch-site')),'Open patalasan directly.')
  if(m.op==='beginLogin'){
   check(clientId,'Google sign-in is not configured yet.')
   const raw=secret(),nonce=fingerprint(raw)
   await store.update('challenges/'+nonce,()=>({until:Date.now()+600000}),1)
   return {body:{clientId,nonce},cookie:cookie('challenge',raw,600)}
  }
  if(m.op==='googleLogin')return login(req,m)
  if(m.op==='signOut'){
   const raw=cookieValue(req,'session')
   if(raw&&token.test(raw))await store.remove(sessionKey(raw))
   return {body:{signedOut:true},cookie:cookie('session','',0)}
  }
  if(m.op==='groupMembers'){
   const {user,group}=await membership(req,m.id)
   return {body:{members:group.members.map(({id,name})=>({name,owner:id===group.owner,you:id===user}))}}
  }
  const id=await current(req,m.op==='account')
  if(!id)return {body:{available:!!clientId,account:null}}
  const person=await store.get(userKey(id))
  check(person,loginRequired)
  if(m.op==='account'){
   const groups=await Promise.all(person.groups.map(key=>store.get(groupKey(key))))
   return {body:{account:{name:person.name},groups:groups.filter(g=>g?.members.some(x=>x.id===id)).map(summary)}}
  }
  if(m.op==='newGroup'){
   const key=secret(),name=groupName(m.name)
   // Reserve the first group once, even if the owner creates two at once.
   const owner=await store.update(userKey(id),u=>{
    u.firstGroup??=key
    return u
   })
   const group=await store.update(groupKey(key),()=>({
    id:key,name,owner:id,members:[{id,name:owner.name}],
    plan:owner.eligible&&owner.firstGroup===key?'complimentary':'trial',
    people:[],avatars:{},nights:[],saved:[],pending:[],shows:[],lastShow:0
   }))
   await addMembership(id,key)
   return {body:summary(group)}
  }
  if(m.op==='acceptInvite'){
   const code=m.invite
   check(typeof code==='string'&&(invitePattern.test(code)||/^[a-f0-9]{96}$/.test(code)),'Invalid group invitation.')
   const legacy=code.length===96
   const key=legacy?code.slice(0,48):(await store.get(inviteKey(code)))?.id
   check(key,expiredInvite)
   const group=await store.update(groupKey(key),g=>{
    check(g&&(legacy?g.invite===code.slice(48):g.shortInvite===code),expiredInvite)
    if(!g.members.some(x=>x.id===id))g.members.push({id,name:person.name})
    return g
   })
   await addMembership(id,key)
   return {body:summary(group)}
  }
  let {group}=await membership(req,m.id)
  if(m.op==='setGroupArt'){
   check(group.owner===id,'Only the group owner can change these pictures.')
   const value=groupArt(m.slot,m.value)
   // Keep the larger cover out of game updates and the list of groups.
   if(m.slot==='avatar')await store.update(groupKey(m.id),g=>({...g,avatar:value}))
   else if(value===null)await store.remove('covers/'+group.id)
   else await store.update('covers/'+group.id,()=>({image:value}))
   return {body:{saved:true}}
  }
  if(m.op==='resumeHost'){
   const game=group.pending.find(g=>g.code===m.code&&g.host===id)
   check(game,'Only the host can resume this game.')
   const r=await readRoom(game.code)
   check(r.friendGroup===group.id&&r.hostAccount===id,denied)
   return {body:{code:r.code,token:r.hostKey}}
  }
  if(m.op==='resetInvite'){
   check(group.owner===id,'Only the group owner can replace this link.')
   group=await issueInvite(group,true)
  }
  if(m.op==='saveResult'){
   check(typeof m.code==='string'&&/^\d{6}$/.test(m.code))
   const room=await readRoom(m.code)
   check(room&&who(room,m.token).role==='host'&&room.status==='finished'&&!room.friendGroup,'Only the host can save a finished one-off game.')
   group=await store.update(groupKey(m.id),g=>{appendResult(g,room);return g})
  }
  const cover=m.op==='myGroup'?await store.get('covers/'+group.id):null
  group=await sync(group)
  const owner=group.owner===id
  if(owner&&!group.shortInvite)group=await issueInvite(group)
  return {body:{...summary(group),owner,cover:cover?.image??null,invite:owner?group.shortInvite:undefined,
   names:group.members.map(member=>member.name),people:group.people,avatars:group.avatars,nights:group.nights,
   pending:group.pending.map(({code,title,host})=>({code,title,mine:host===id}))}}
 }
 function addMembership(id,key){
  return store.update(userKey(id),user=>{
   if(!user.groups.includes(key))user.groups.unshift(key)
   return user
  })
 }
 return {handles:op=>credentials.has(op),dispatch,prepare,register,record,guard}
}
