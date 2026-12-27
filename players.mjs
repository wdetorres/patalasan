import {check,secret} from './game.mjs'

// Group player numbers are permanent. A member gets a fresh number, even if
// someone already played under the same nickname as a guest.
function playerNumber(group,member,name){
 if(member)return member.playerId??=group.people.push(member.name)-1
 const linked=new Set(group.members.map(m=>m.playerId))
 const guest=group.people.findIndex((n,i)=>!linked.has(i)&&n.toLowerCase()===name.toLowerCase())
 return guest<0?group.people.push(name)-1:guest
}

// A returning Google member may have accepted an invite from a second browser.
export function upgradeVisitor(group,guest,person){
 const member=group.members.find(m=>m.id===person.id)
 if(!member){
  group.members[group.members.indexOf(guest)]={id:person.id,name:person.name,
   playerId:guest.playerId,previousGuest:guest.id}
  if(guest.playerId!=null)group.people[guest.playerId]=person.name
  return
 }
 check(!group.pending.length,'Finish open games before combining two existing profiles.')
 if(guest.playerId!=null){
  for(const night of group.nights){
   const team=night.groups.find(t=>t.ids.includes(guest.playerId))
   if(!team)continue
   check(!night.groups.some(t=>t.ids.includes(member.playerId)),'Both profiles played in the same game. Their scores must stay separate.')
   team.names??=team.ids.map(id=>group.people[id])
   team.ids[team.ids.indexOf(guest.playerId)]=playerNumber(group,member)
   group.requests=(group.requests||[]).filter(r=>r.user!==member.id||r.night!==(night.key??night.date))
  }
 }
 group.members=group.members.filter(m=>m!==guest)
}

export function saveParticipants(group,room){
 const night=structuredClone(room.nights[0])
 night.key=room.resultKey||secret()
 const map=id=>{
  const account=room.playerAccounts?.[id]
  const member=account&&group.members.find(m=>m.id===account||m.previousGuest===account)
  const index=playerNumber(group,member,room.people[id])
  if(room.avatars[id]!=null)group.avatars[index]=room.avatars[id]
  return index
 }
 night.hostId=map(night.hostId)
 for(const team of night.groups){
  // Keep the exact name used that night, even after a player links an alias.
  team.names=team.ids.map(id=>room.people[id])
  team.ids=team.ids.map(map)
 }
 return night
}

// Older results only have an ISO timestamp. Never use a game's position in
// the list as its identity, since importing an earlier game can renumber it.
function findNight(group,key){
 const matches=group.nights.filter(n=>(n.key??n.date)===key)
 check(matches.length===1,'That game is unavailable. Refresh the group.')
 return matches[0]
}
function seat(group,key,player){
 const night=findNight(group,key)
 const team=night.groups.find(t=>t.ids.includes(player))
 check(team,'That player is no longer available.')
 const nickname=team.names?.[team.ids.indexOf(player)]??group.people[player]
 const linked=group.members.find(m=>m.playerId===player)
 return {night,team,nickname,linked}
}
function eligible(group,user,key,player){
 check(Number.isInteger(player),'Pick a player.')
 const spot=seat(group,key,player)
 check(!spot.linked,'That game is already linked.')
 const member=group.members.find(m=>m.id===user)
 check(!spot.night.groups.some(t=>t.ids.includes(member?.playerId)),'You already have a result in this game.')
 return spot
}
function attach(group,member,key,player){
 const {team,nickname}=eligible(group,member.id,key,player)
 team.names??=team.ids.map(id=>group.people[id])
 const id=playerNumber(group,member,nickname)
 if(group.avatars[id]==null&&group.avatars[player]!=null)group.avatars[id]=group.avatars[player]
 team.ids[team.ids.indexOf(player)]=id
 group.requests=(group.requests||[]).filter(r=>r.night!==key||(r.player!==player&&r.user!==member.id))
}

export function requestRecord(group,person,key,player,join=false){
 const member=group.members.find(m=>m.id===person.id)
 check(member||join,'Join this group first.')
 eligible(group,person.id,key,player)
 if(group.owner===person.id){
  attach(group,member,key,player)
  return
 }
 const requests=group.requests??=[]
 if(requests.some(r=>r.user===person.id&&r.night===key&&r.player===player))return
 check(!requests.some(r=>r.user===person.id&&(r.night===key||(!member&&r.join))),'You already have a request waiting for review.')
 requests.push({key:secret(),user:person.id,name:person.name,join:!member,night:key,player})
}

export function decide(group,owner,key,approve){
 check(group.owner===owner,'Only the group owner can review requests.')
 const request=group.requests?.find(r=>r.key===key)
 check(request&&typeof approve==='boolean','That request is no longer pending.')
 if(!approve){
  group.requests=group.requests.filter(r=>r.key!==key)
  return
 }
 let member=group.members.find(m=>m.id===request.user)
 if(!member){
  check(request.join)
  member={id:request.user,name:request.name}
  group.members.push(member)
 }
 attach(group,member,request.night,request.player)
}

// Only the owner receives review details. No account IDs leave the server.
export function recordsView(group,user){
 const requests=group.requests||[]
 const member=group.members.find(m=>m.id===user)
 return {
  playerId:member.playerId,
  guests:group.members.filter(m=>m.guest&&m.playerId!=null).map(m=>m.playerId),
  linked:group.members.flatMap(m=>m.playerId==null?[]:[m.playerId]),
  claims:requests.filter(r=>r.user===user).map(({night,player})=>({night,player})),
  requests:user===group.owner?requests.map(r=>{
   const {night,team,nickname}=seat(group,r.night,r.player)
   return {key:r.key,name:r.name,join:r.join&&!group.members.some(m=>m.id===r.user),
    game:night.n,title:night.title,team:team.name,nickname}
  }):undefined
 }
}

// Room IDs may differ from group IDs when two games overlap. Locate the
// player's exact seat in the saved result, using the server-side room token.
export function resultSeat(group,room,me){
 const result=room.nights[0]
 const team=result.groups.findIndex(t=>t.ids.includes(me))
 check(team>=0,'Only players in the final scores can request to join.')
 const index=result.groups[team].ids.indexOf(me)
 const matches=group.nights.filter(n=>room.resultKey?n.key===room.resultKey:n.date===result.date&&n.title===result.title)
 check(matches.length===1,'Scores are still syncing. Please try again.')
 const night=matches[0],key=night.key??night.date
 const player=night.groups[team].ids[index]
 const {nickname,linked}=seat(group,key,player)
 check(nickname.toLowerCase()===room.people[me].toLowerCase())
 return {key,player,linked}
}
