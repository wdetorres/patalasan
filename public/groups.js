'use strict'
let accountView,friendGroup
const groupRoutes=['groups','friends','invite','save','start','after','visit']
const friendLink=id=>'#friends/'+id
function groupPage(content){
 root.innerHTML=`<div class="groupsPage">
  <header>${homeLogo()}${accountView?.account?`<div class="accountName"><b>${esc(accountView.account.name)}</b>${btn('logout','Sign out','','textLink')}</div>`:''}</header>
  <div class="groupContent">${content}<p id="formError" role="alert"></p></div>
 </div>`
}
function signIn(available){
 groupPage(`<section class="accountIntro">
  <div class="gather">${[1,0,2].map(i=>face(i)).join('')}</div>
  <h1>${route==='save'?'Keep this result':'Your friend groups'}</h1>
  ${route==='groups'?guestVisits():''}
  <p>Sign in to share game history, track wins, and take turns hosting. It’s free.</p>
  <div id="googleButton">${available?'Loading Google sign-in…':'Google sign-in isn’t set up here yet.'}</div>
  <a class="textLink" href="/">Keep playing as a guest ${ico('right',16)}</a>
 </section>`)
 if(available)loadGoogle().catch(report)
}

async function loadGoogle(){
 const failed=()=>Error('Google couldn’t load. Allow Google sign-in and reload this page.')
 const load=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onload=resolve
  script.onerror=()=>reject(failed())
  document.head.append(script)
 })
 const [{clientId,nonce}]=await Promise.all([api('beginLogin'),load])
 const target=$('#googleButton')
 if(!window.google?.accounts?.id)throw failed()
 target.replaceChildren()
 window.google.accounts.id.initialize({client_id:clientId,nonce,auto_select:false,callback:async ({credential})=>{
  try{await api('googleLogin',{credential});location.reload()}
  catch(e){report(e)}
 }})
 window.google.accounts.id.renderButton(target,{type:'standard',shape:'pill',size:'large',text:'continue_with',theme:'outline'})
}

const groupBack=()=>`<a class="backGroups" href="#groups">${ico('back',16)} All groups</a>`

function listGroups(){
 const choices=accountView.groups
 const saving=route==='save'
 const header=saving?'Save to a group':'Your friend groups'
 const subtitle=saving?'This adds the final scores and teams to the group’s history.':'Everyone in a group can host. Guests can still join using a room code.'
 groupPage(`<div class="shelf">
 <h1>${header}</h1><p class="groupLead">${subtitle}</p>
 ${saving?'':guestVisits()}
 <div class="groupList">${choices.map(g=>{
  const body=`${groupAvatar(g.avatar)}<span><b>${esc(g.name)}</b><small>${times(g.members,'member')} · ${times(g.played,'game')}</small></span>${ico('next')}`
  return saving?btn('saveGroup:'+g.id,body):`<a href="${friendLink(g.id)}">${body}</a>`
 }).join('')}</div>
 <form id="newFriends">
 <label for="friendsName">${choices.length?'Create another group':'Name your group'}</label>
 <div><input id="friendsName" name="name" required maxlength="36" placeholder="The Regulars">
 <button type="submit">${saving?'Create & save':'Create group'} ${ico('right')}</button></div></form>
 ${saving?`<a class="backGroups" href="#host/${param}">${ico('back')} Back to scores</a>`:''}
 </div>`)
}
function memberInitial(name,index){
 const letter=Array.from(name)[0]?.toUpperCase()||'?'
 return `<span aria-hidden="true" class="memberInitial" style="background:${puckColors[index%puckColors.length]}">${esc(letter)}</span>`
}
function memberSummary(names){
 return `<span class="memberStack">${names.slice(0,3).map(memberInitial).join('')}</span>${times(names.length,'member')} ${ico('next',14)}`
}
async function showMembers(){
 const group=friendGroup
 modal(`<div class="roomDialog membersDialog">
  <h2>Members</h2>
  <div class="memberContent" aria-live="polite"><p>Loading members…</p></div>
 </div>`)
 const content=$('.memberContent')
 // Refresh when opened so a newly accepted invitation appears without reloading the cover or history.
 try{
  const {members}=await api('groupMembers',{id:group.id})
  if(!content.isConnected||!$('dialog').open)return
  group.names=members.map(m=>m.name)
  group.members=members.length
  $('.groupMembers').innerHTML=memberSummary(group.names)
  content.innerHTML=`<p>${esc(group.name)} · ${times(members.length,'member')}</p>
   <ul class="memberList">${members.map((m,i)=>`<li>
    ${memberInitial(m.name,i)}<strong>${esc(m.name)}${m.you?' <span>(you)</span>':''}</strong>
    ${m.owner?'<b>Owner</b>':m.guest?'<b>Guest</b>':''}
   </li>`).join('')}</ul>
   ${group.owner?btn('review','Review requests','','textLink memberReview')+btn('friendInvite',ico('link')+' Invite friends','','primary'):''}`
 }catch(error){
  if(!content.isConnected||!$('dialog').open)return
  content.innerHTML=btn('groupMembers','Try again','','light')
  report(error)
 }
}
function showGroup(g){
 friendGroup=g
 people=g.people
 nights=g.nights
 const current=g.pending.map(a=>`<div class="openNight">
 <span><b>${esc(a.title)}</b><small>Room ${a.code}</small></span>
 ${a.mine?btn('resumeGroup:'+a.code,'Resume hosting '+ico('right',16),'','light'):btn('joinPending:'+a.code,'Join game','','light')}</div>`).join('')
 const avatar=groupAvatar(g.avatar)
 groupPage(`<div class="groupLinks">${groupBack()}
 ${g.owner?btn('groupArt:cover',ico('camera',17)+' Edit cover','','editCover'):''}</div>
 ${groupCover(g.cover)}
 <div class="groupTitle">
  ${g.owner?btn('groupArt:avatar',avatar+'<span>'+ico('camera',17)+'</span>','Edit group avatar','editGroupAvatar'):avatar}
  <div class="groupInfo">
   <h1>${esc(g.name)}</h1>
   <div class="groupMeta">${btn('groupMembers',memberSummary(g.names),'','groupMembers','aria-haspopup="dialog"')}
    <span class="groupCount">${times(nights.length,'game')} played</span></div>
  </div>
  <div class="groupActions">
   ${g.owner?btn('friendInvite',ico('link')+' Invite friends','','light'):''}
   <a class="groupHost" href="#start/${g.id}">Host a game ${ico('right')}</a>
  </div>
 </div>
 ${requestButton(g)}
 ${current?`<section class="openNights"><h2>Open games</h2>${current}</section>`:''}
 <section class="groupRecords">${nights.length?records():`<div class="firstNight"><img src="/trophy.svg" alt="" width="104" height="90"><div><h2>Who wins first?</h2><p>Save the final scores to start your group’s history.</p></div></div>`}</section>`)
}

async function openGroups(){
 groupPage('<p class="groupLead" role="status">Opening your groups…</p>')
 accountView=await api('account')
 if(route==='after')return afterGame()
 if(route==='invite')return openInvite()
 if(route==='visit')return visitGroup()
 if(!accountView.account)return signIn(accountView.available)
 if(route==='save'&&(!/^\d{6}$/.test(param)||!recall('host/'+param)))throw Error('Open the scores in the browser you used to host.')
 if(route==='groups'||route==='save')return listGroups()
 const group=await api('myGroup',{id:param})
 if(route==='start')return landing('create','',group)
 showGroup(group)
}

async function chooseGroup(id){
 if(route==='save')await api('saveResult',{id,code:param,token:recall('host/'+param)})
 location.hash=friendLink(id)
}
function friendInvite(){
 share('Invite friends','Friends can join as guests to play. Anyone with this link can also sign in, see past games and host. Share it only with friends.',
  location.origin+'/i#'+friendGroup.invite,btn('replaceInvite','Replace link','','light'))
}
async function groupAction(a,v){
 switch(a){
  case 'joinPending':return joinPending(v)
  case 'refreshGuest':return visitGroup()
  case 'upgradeGuest':
   await api('upgradeGuest',{id:param})
   return chooseGroup(param)
  case 'logout':
   await api('signOut')
   return location.assign('/')
  case 'acceptFriends':{
   const g=await api('acceptInvite',{invite:param})
   return chooseGroup(g.id)
  }
  case 'saveGroup':return chooseGroup(v)
  case 'friendInvite':return friendInvite()
  case 'replaceInvite':{
   friendGroup.invite=(await api('resetInvite',{id:friendGroup.id})).invite
   friendInvite()
   return notice('Old invitation disabled.')
  }
  case 'resumeGroup':{
   const {code,token}=await api('resumeHost',{id:friendGroup.id,code:v})
   return connect('host',code,token)
  }
 }
}

function guestVisits(){
 const visits=accountView.visits||[]
 if(!visits.length)return ''
 return `<div class="groupList visits">${visits.map(g=>`<a href="#visit/${g.id}">
  ${face(1)}<span>${esc(g.name)}<small>Guest on this browser</small></span>${ico('next')}</a>`).join('')}</div>`
}

async function openInvite(){
 let info
 try{info=await api('inviteInfo',{invite:param})}
 catch(error){
  groupPage(`<section class="accountIntro">${face(2)}<h1>Can’t open this invite</h1>
   <p>${esc(error.message)}</p>${groupBack()}</section>`)
  return
 }
 if(info.visit)return location.replace('#visit/'+info.visit)
 const heading=`<h1>Join ${esc(info.name)}?</h1>`
 if(accountView.account){
  groupPage(`<section class="accountIntro">${face(1)}${heading}
   <p>Members can see your first name, view the group’s scores, and host the next game.</p>
   ${btn('acceptFriends','Join group '+ico('right'),'','primary')}
   ${groupBack()}</section>`)
  return
 }
 groupPage(`<section class="accountIntro inviteIntro">
  <div class="gather">${[1,0,2].map(i=>face(i)).join('')}</div>${heading}
  <p>Join the group and play on this browser. Your friends will see your nickname.</p>
  <form id="guestInvite">
   <label for="guestName">Your nickname</label>
   <input id="guestName" name="nickname" autocomplete="nickname" maxlength="14" placeholder="Name your friends know" required>
   <button class="groupHost" type="submit">Join as guest ${ico('right')}</button>
  </form>
  ${accountView.available?`<div class="inviteSignIn"><p>Or sign in to host and see past games.</p>
   <div id="googleButton">Loading Google sign-in…</div></div>`:''}
 </section>`)
 if(accountView.available)loadGoogle().catch(report)
}

let guestVisit
async function visitGroup(){
 const existing=accountView.groups?.some(g=>g.id===param)
 if(existing&&!accountView.visits.some(g=>g.id===param))return chooseGroup(param)
 guestVisit=await api('guestGroup',{id:param})
 const g=guestVisit
 const games=`
   <div><h2>${g.pending.length?'Open games':'No open games yet'}</h2>${btn('refreshGuest',ico('reset',17)+' Refresh','','textLink')}</div>
   ${g.pending.map(a=>`<div class="openNight">
    <span><b>${esc(a.title)}</b><small>Room ${a.code}</small></span>
    ${btn('joinPending:'+a.code,'Join game','','groupHost')}</div>`).join('')||
    '<p>When the host opens a room, refresh here or come back through My groups on this browser.</p>'}`
 if($('.guestGames')){
  $('.guestGames').innerHTML=games
  return
 }
 groupPage(`<section class="shelf guestLobby">${groupBack()}
  <div class="guestHeading">${face(1)}<div><h1>${esc(g.name)}</h1>
   <p>Joined as <b>${esc(g.nickname)}</b> · Guest</p></div></div>
  <div class="guestGames" aria-live="polite">${games}</div>
  <div class="inviteSignIn">${accountView.account?
   `<p>Link your guest games to ${esc(accountView.account.name)}${existing?'':' to see past games and host'}.</p>${btn('upgradeGuest','Link my account '+ico('right'),'','primary')}
    ${existing?`<a class="backGroups" href="${friendLink(param)}">View group ${ico('right')}</a>`:''}`:
   `<p>Sign in to keep your scores across devices, see past games and host.</p>${accountView.available?'<div id="googleButton">Loading Google sign-in…</div>':''}`}
  </div>
 </section>`)
 if(!accountView.account&&accountView.available)loadGoogle().catch(report)
}

async function joinPending(code){
 const name=roomName(guestVisit?.nickname||accountView.account.name)
 try{
  const existing=recall('play/'+code)
  if(existing){
   try{
    await api('get',{code,token:existing})
    return connect('play',code,existing)
   }catch{}
  }
  const result=await api('join',{code,name})
  connect('play',code,result.token)
 }catch(e){
  landing('join',code)
  const field=$('#entry [name=name]')
  field.value=name
  field.select()
  report(e)
 }
}
