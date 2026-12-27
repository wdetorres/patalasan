'use strict'

// A participant only has the room token. Resolve group access on the server.
async function groupResult(target){
 try{
  const g=await api('afterGame',session)
  if(!target.isConnected)return
  const group=esc(g.name)
  const view=`<a class="groupHost" href="${g.guest?'#visit/'+g.id:friendLink(g.id)}">View ${group} ${ico('right')}</a>`
  if(g.guest){
   target.innerHTML=view
  }else if(g.pending){
   target.innerHTML=`<p>Request sent to the owner of ${group}.</p>${g.member?view:''}`
  }else if(g.linked||g.alreadyPlayed){
   target.innerHTML=g.member?`${g.mine?'<p>This game counts toward your record.</p>':''}${view}`:''
  }else{
   target.innerHTML=`<a class="groupHost" href="#after/${room.code}">${g.member?'Claim this game':'Join '+group} ${ico('right')}</a>
    <p>${g.member?'Played as a guest? Link this result to your account.':'The group owner reviews join requests.'}</p>`
  }
 }catch{
  target.innerHTML=btn('retryResult','Check group again','','textLink')
 }
}
function finishedSession(){
 const token=recall('play/'+param)
 if(!token||!/^\d{6}$/.test(param))throw Error('Open the scores on the device you used to play.')
 return {code:param,token}
}
async function afterGame(){
 const g=await api('afterGame',finishedSession())
 const back=`<a class="backGroups" href="#play/${param}">${ico('back',16)} Back to scores</a>`
 const name=esc(g.name)
 const intro=(title,text,action='')=>groupPage(`<section class="accountIntro">
  ${face(1)}<h1>${title}</h1><p>${text}</p>${action}${back}</section>`)
 if(g.pending)return intro('Request sent',`The owner of ${name} will review your request. Check My groups for updates.`)
 if(g.member&&(g.linked||g.alreadyPlayed))return chooseGroup(g.id)
 if(g.linked)return intro('Already linked','This result belongs to a group member.')
 const title=g.member?'Claim this game?':`Join ${name}?`
 if(!accountView.account){
  intro(title,'Sign in to ask the group owner to add you and link tonight’s result.','<div id="googleButton">Loading Google sign-in…</div>')
  return loadGoogle()
 }
 const text=g.member?`Link your result as <b>${esc(g.nickname)}</b> to your record in ${name}.${g.owner?'':' The owner will review your claim.'}`:
  `The owner will see your first name and the nickname <b>${esc(g.nickname)}</b>. Once approved, you can see past games and host for ${name}.`
 intro(title,text,btn('requestGroup',(g.owner?'Link game':g.member?'Send claim':'Ask to join')+' '+ico('right'),'','primary'))
}

const gameKey=n=>n.key??n.date
const playedAs=(team,i)=>esc(team.names?.[i]??people[team.ids[i]])
const nightNames=team=>team.ids.map((_,i)=>playedAs(team,i)).join(' &amp; ')

function claimable(night){
 if(night.groups.some(t=>t.ids.includes(friendGroup.playerId)))return []
 return night.groups.flatMap(t=>t.ids.flatMap((player,i)=>friendGroup.linked.includes(player)?[]:
  [{player,nickname:playedAs(t,i),team:esc(t.name)}]))
}
function playerTag(id){
 if(!friendGroup)return ''
 return `<small class="playerTag">${friendGroup.playerId===id?'You':friendGroup.guests.includes(id)?'Group guest':friendGroup.linked.includes(id)?'Member':'Guest'}</small>`
}
function claimTools(){
 if(!friendGroup||!nights.some(n=>claimable(n).length))return ''
 return `<div class="claimTools">${btn('claimGames',ico('history',16)+' Claim a past game','','textLink')}
  ${friendGroup.claims.length?'<small>'+times(friendGroup.claims.length,'claim')+' pending</small>':''}</div>`
}
function claimGames(){
 const rows=nights.map((n,i)=>{
  const seats=claimable(n)
  if(!seats.length)return ''
  const pending=friendGroup.claims.find(c=>c.night===gameKey(n))
  const label=`<span>Game ${num(n.n)} · ${esc(n.title)}<small>${new Date(n.date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</small></span>`
  if(pending)return `<div class="pickRow">${label}<small>Pending</small></div>`
  return btn('claimNight:'+i,label+ico('next'),'','pickRow')
 }).join('')
 modal(`<div class="roomDialog playerDialog"><h2>Claim a past game</h2><p>Choose a game you played as a guest.</p>${rows}</div>`)
}
function claimNight(i){
 const night=nights[i]
 modal(`<div class="roomDialog playerDialog"><h2>Who were you?</h2>
  <p>Game ${num(night.n)} · ${esc(night.title)}</p>
  ${claimable(night).map(s=>btn('pickSeat:'+i+'-'+s.player,puck(s.player)+`<span>${s.nickname}<small>${s.team}</small></span>`+ico('next'),'','pickRow')).join('')}
  ${btn('claimGames',ico('back',16)+' All games','','backGroups')}</div>`)
}
function pickSeat(value){
 const [i,id]=value.split('-').map(Number),night=nights[i]
 const seat=claimable(night).find(s=>s.player===id)
 const owner=friendGroup.owner
 modal(`<div class="roomDialog playerDialog"><h2>Played as ${seat.nickname}?</h2>
  <p>${seat.team} · Game ${num(night.n)} · ${esc(night.title)}</p>
  <p>${owner?'This will link only this game to your account.':'The group owner will review your claim for this game.'}</p>
  <div class="dialogActions">${btn('claimNight:'+i,'Back','','light')}
   ${btn('sendClaim:'+value,owner?'Link game':'Send claim','','primary')}</div></div>`)
}
function requestButton(group){
 if(!group.requests?.length)return ''
 return btn('review',ico('users')+`Review ${times(group.requests.length,'request')}${ico('right',16)}`,'','reviewLink')
}
function reviewRequests(){
 modal(`<div class="roomDialog playerDialog"><h2>Requests</h2>
  <p>Each approval links one game. New members can see past games and host.</p>
  ${friendGroup.requests.map(r=>`<section class="requestRow">
   <b>${esc(r.name)} ${r.join?'wants to join':'wants to claim a game'}</b>
   <p>Played as <strong>${esc(r.nickname)}</strong> on ${esc(r.team)}<br>Game ${num(r.game)} · ${esc(r.title)}</p>
   <div class="dialogActions">${btn('decline:'+r.key,'Decline','','light')}${btn('approve:'+r.key,'Approve','','primary')}</div>
  </section>`).join('')||'<b>No pending requests.</b>'}</div>`)
}
async function playerAction(action,value){
 switch(action){
  case 'retryResult':return groupResult($('#resultGroup'))
  case 'requestGroup':{
   const state=await api('requestGroup',finishedSession())
   if(state.member)return chooseGroup(state.id)
   return afterGame()
  }
  case 'claimGames':return claimGames()
  case 'claimNight':return claimNight(Number(value))
  case 'pickSeat':return pickSeat(value)
  case 'sendClaim':{
   const [i,player]=value.split('-').map(Number)
   const {linked}=await api('claimGame',{id:friendGroup.id,night:gameKey(nights[i]),player})
   showGroup(await api('myGroup',{id:friendGroup.id}))
   closeModal()
   return notice(linked?'Game linked.':'Claim sent to the group owner.')
  }
  case 'review':
   showGroup(await api('myGroup',{id:friendGroup.id}))
   return reviewRequests()
  case 'approve':case 'decline':
   await api('reviewRequest',{id:friendGroup.id,key:value,approve:action==='approve'})
   showGroup(await api('myGroup',{id:friendGroup.id}))
   if(friendGroup.requests.length)reviewRequests()
   else closeModal()
   return notice(action==='approve'?'Request approved.':'Request declined.')
 }
}
