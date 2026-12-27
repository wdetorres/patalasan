'use strict'
const root=$('#pair')
const num=n=>String(n).padStart(2,'0')
const pts=n=>n+(n===1?' pt':' pts')
let session,room,people=[],nights=[],historyTab='nights',view='lobby',receivedAt=0,noticeTimer,initializing=false
const roomCode=()=>room.code.slice(0,3)+' '+room.code.slice(3)
const homeLogo=()=>`<a class="brand" href="/">${boardMark}<strong>patalasan</strong></a>`
function modal(html){
 $('#pop').innerHTML=html
 $('#dialogError').textContent=''
 const dialog=$('dialog')
 const heading=$('#pop h2')
 if(heading)dialog.setAttribute('aria-label',heading.textContent)
 else dialog.removeAttribute('aria-label')
 if(!dialog.open)dialog.showModal()
}
function closeModal(){
 $('dialog').close()
 $('#pop').innerHTML=''
}
function notice(msg){
 clearTimeout(noticeTimer)
 $('#notice').textContent=msg
 noticeTimer=setTimeout(()=>$('#notice').textContent='',3500)
}
function report(e){
 const message=e instanceof TypeError?'Connection problem. Please try again.':e.message
 if($('dialog').open)$('#dialogError').textContent=message
 else if($('#formError'))$('#formError').textContent=message
 else notice(message)
}
const remember=(key,value)=>localStorage.setItem('patalasan.'+key,value)
const recall=key=>localStorage.getItem('patalasan.'+key)
const url=path=>location.origin+'/#'+path
function shareControls(href,action){
 return `<input readonly id="share" aria-label="Link" value="${esc(href)}">
 <div class="dialogActions">${action}${btn('copy',ico('copy')+' Copy link','','primary')}</div>`
}
function share(title,detail,href,action=''){
 modal(`<div class="roomDialog"><h2>${title}</h2><p>${detail}</p>${shareControls(href,action)}</div>`)
}
const gameLink=()=>url('join/'+room.code)
const localOnly=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
function roomQR(){
 return `<div class="roomQR" role="img" aria-label="Scan to join room ${roomCode()}"></div>`
}
let qrCache
async function mountRoomQR(target){
 const href=gameLink()
 try{
  if(qrCache?.href!==href){
   const {renderSVG}=await import('/uqr.js')
   qrCache={href,svg:renderSVG(href,{border:4,ecc:'M',blackColor:'#101018'})}
  }
  if(target.isConnected)target.innerHTML=qrCache.svg
 }catch{
  // Leave the room code and link usable if the encoder couldn't load.
  if(!target.isConnected)return
  target.hidden=true
  target.parentElement.querySelector('.scanLabel').textContent='Join with the room code'
 }
}
function invitePlayers(){
 const open=`<a class="light" target="_blank" rel="noopener" href="${gameLink()}">Open</a>`
 modal(`<div class="roomDialog gameInvite">
  <h2>Room ${roomCode()}</h2>
  ${roomQR()}
  <p class="scanLabel">${localOnly?'This address only works on this computer. For phones, run npm run lan and use the Wi-Fi address.':'Scan to join or share the link.'}</p>
  ${shareControls(gameLink(),open)}
 </div>`)
 mountRoomQR($('.gameInvite .roomQR'))
}
async function copy(){
 const field=$('#share')
 field.select()
 try{
  if(navigator.clipboard)await navigator.clipboard.writeText(field.value)
  else if(!document.execCommand('copy'))throw Error()
  $('[data-go="copy"]').textContent='Copied'
 }catch{$('#dialogError').textContent='Select and copy this link.'}
}
class RequestError extends Error{}
async function request(m){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m)})
 if(r.status>=500||r.status===429)throw new TypeError('Room temporarily unavailable')
 if(!r.ok)throw new RequestError((await r.json()).error)
 return r
}
async function api(op,data){
 return (await request({...data,op})).json()
}
async function send(op,data={}){
 const state=await api(op,{...session,version:room.version,index:room.index,phase:room.phase,...data})
 accept(state)
}
// Both the command response and stream can carry the same update.
function accept(state){
 if(room&&state.version<=room.version)return
 const before=room
 room=state
 receivedAt=performance.now()
 people=room.people
 nights=room.nights||[]
 if(!before||before.status!==room.status){
  closeModal()
  view=room.status==='lobby'?'lobby':room.status==='playing'?'host':'results'
  draft=null
  dirty=false
  if(room.status==='playing')window.scrollTo(0,0)
 }
 document.title=room.title+' · patalasan'
 if(before?.status===room.status&&room.status==='playing'&&before.index===room.index&&before.phase===room.phase){
  if(room.role==='player'&&room.phase===0&&JSON.stringify([before.groups,before.avatars])===JSON.stringify([room.groups,room.avatars])){
   syncBoard()
   tick()
   return
  }
  if(view==='host'&&room.role==='host'&&before.total===room.total&&JSON.stringify([before.groups,before.clock,before.awarded])===JSON.stringify([room.groups,room.clock,room.awarded])){
   if($('#written'))$('#written').textContent=room.written+' / '+room.groups.length+' boards started'
   return
  }
  if(room.role==='tv'&&room.phase===0)return
 }
 if(room.role==='player'&&view==='history'&&room.status==='lobby'&&room.draw)view='lobby'
 if(room.role==='host'&&view==='edit'&&$('#editor'))return
 if(before&&room.role==='player'&&(before.index!==room.index||before.phase!==room.phase||before.team!==room.team)){
  closeModal()
  queued=null
 }
 render()
}
async function watch(){
 while(room?.status!=='finished'){
  try{
   const response=await request({...session,op:'watch'})
   $('#connection').hidden=true
   const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
   let pending='',renew=false
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    const lines=(pending+value).split('\n')
    pending=lines.pop()
    for(const line of lines)if(line){
     const data=JSON.parse(line)
     if(data.renew){renew=true;continue}
     if(data.revoked)throw new RequestError('Your place was released. Join the room again.')
     accept(data)
    }
   }
   if(renew||room?.status==='finished')continue
  }catch(e){
   if(e instanceof RequestError){
    closeModal()
    if(session.token===recall('play/'+session.code))localStorage.removeItem('patalasan.play/'+session.code)
    room=null
    session=null
    cancelAnimationFrame(drawFrame)
    document.body.removeAttribute('data-role')
    document.body.removeAttribute('data-view')
    history.replaceState(null,'','/')
    $('#connection').hidden=true
    landing()
    report(e)
    return
   }
   console.error(e)
  }
  $('#connection').hidden=false
  await new Promise(done=>setTimeout(done,1400))
 }
}
function connect(path,code,token){
 session={code,token}
 if(path!=='tv'){
  remember(path+'/'+code,token)
  remember('recent',path+'/'+code)
 }
 history.replaceState(null,'',url(path+'/'+code))
 watch()
}
// A nickname is editable for this room. Group statistics use the account ID.
function roomName(value){
 return (value||'').trim().slice(0,14).replace(/[\uD800-\uDBFF]$/,'')
}
function landing(mode='join',code='',club=null){
 const host=mode==='create', display=mode==='tv'
 window.scrollTo(0,0)
 const help=host?(club?'Hosting for '+esc(club.name):'Host a night'):display?'Watch on TV':'Join a game'
 const defaultTitle='Trivia night'
 root.innerHTML=`<div class="welcome">
 <div class="cover"><a href="/" class="coverBrand">${boardMark}patalasan</a>
  <div class="coverFaces">${[0,3,1,2].map(i=>face(i)).join('')}</div>
 </div>
 <section class="entry">
 ${club?'':`<div class="modeChoice">${btn('joinMode','Join','','',`aria-pressed="${mode==='join'}"`)}${btn('hostMode','Host','','',`aria-pressed="${host}"`)}${btn('tvMode',ico('tv',17)+' TV','','',`aria-pressed="${display}"`)}</div>`}
 <h1>${help}</h1>
 ${host&&!club?'<a href="#groups" class="useGroup">Host for a saved group '+ico('right',16)+'</a>':club?.id?groupBack():''}
 <form id="entry" data-mode="${mode}">
 ${host?`${club?'':`<label>Friend group<input name="club" maxlength="36" placeholder="The Regulars" required></label>`}
 <label>Game name<input name="title" maxlength="48" value="${defaultTitle}" required></label>`:
 `<label>Room code<input name="code" value="${esc(code)}" inputmode="numeric" placeholder="000 000" maxlength="7" required></label>`}
 ${display?'':`<label>Your name<input name="name" autocomplete="nickname" required maxlength="14" placeholder="Name your friends know"></label>`}
 <p role="alert" id="formError"></p>
 <button class="primary" type="submit">${host?'Create room':display?'Open TV view':'Join room'} ${ico('right')}</button>
 </form>
 ${club?'':recentRoom()}
 </section></div>`
 const field=$('#entry [name=name]')
 if(!field)return
 if(accountView?.account)field.value=roomName(accountView.account.name)
 else{
  let edited=false
  field.addEventListener('input',()=>{edited=true},{once:true})
  api('playerName').then(({name})=>{
   if(field.isConnected&&!edited&&!field.value)field.value=roomName(name)
  }).catch(()=>{})
 }
}
async function enter(form){
 if(initializing)return
 initializing=true
 const data=Object.fromEntries(new FormData(form))
 const mode=form.dataset.mode
 if(mode==='tv'){
  const code=data.code.replace(/\s/g,'')
  await api('get',{code,token:'tv'})
  return connect('tv',code,'tv')
 }
 if(mode==='join'){
  data.code=data.code.replace(/\s/g,'')
  const existing=recall('play/'+data.code)
  if(existing){
   try{
    const previous=await api('get',{code:data.code,token:existing})
    if(previous.people[previous.me].toLowerCase()===data.name.trim().toLowerCase())return connect('play',data.code,existing)
   }catch{}
  }
 }
 if(groupKey&&mode==='create')data.groupKey=groupKey
 if(route==='start'&&mode==='create')data.friendGroup=param
 const result=await api(mode,data)
 connect(mode==='create'?'host':'play',result.code,result.token)
}
function navigate(v){
 if(view==='edit'&&v!==view&&!canDiscard())return
 if(view!==v){draft=null;dirty=false}
 view=v
 render()
}
function hostView(){
 const game=room.status==='playing',ended=room.status==='finished'
 const sections=ended?[['results','trophy','Results']]:[[game?'host':'lobby',game?'host':'lobby',game?'Game room':'Lobby'],['edit','edit','Questions']]
 sections.push(['history','history','Past games'])
 const tools=`<div class="tools">
 ${view==='host'?btn('endGame','Finish game','','light'):''}
 ${!ended?btn('invite','Room <b>'+roomCode()+'</b>'+ico('qr',19),'Invite players','room'):view==='history'?(room.friendGroup?`<a class="light" href="${friendLink(room.friendGroup)}">View group</a>`:btn('handoff','Next host','','light')):''}
 ${!ended?`<a class="light tvLink" href="#tv/${room.code}" target="_blank" rel="noopener">${ico('tv')}TV view</a>`:''}
 </div>`
 const subtitle={lobby:'Lobby',edit:'Question editor',host:'Live game',history:'Past games',results:'Final scores'}[view]
 const main={lobby:hostLobby,edit:editor,host:hostGame,history:()=>nights.length?records():'<p class="hint">Your first saved night will appear here.</p>',results}[view]
 return `<div class="rail"><div class="canvas">
 <div class="top"><a href="/" aria-label="Home" class="wordmark">${boardMark}</a>
 <div class="innav" role="navigation">${sections.map(([v,icon,label])=>btn('view:'+v,ico(icon)+`<span>${label}</span>`,label,v===view?'active':'')).join('')}</div>
 <span class="avatar" title="${nameOf(room.host)}">${esc(people[room.host][0].toUpperCase())}</span></div>
 <div class="work"><div class="title"><div>
 <span class="sup"><i></i>${subtitle}<span class="groupName">${esc(room.clubName)}</span></span>
 <h1>${esc(view==='history'?room.clubName:room.title)}</h1></div>${tools}</div>
 ${main()}</div></div></div>`
}
function render(){
 if(!room)return
 const sameBoard=room.role==='player'&&room.phase===0&&$('#suggest')&&root.dataset.question===String(room.index)
 const note=sameBoard?$('#suggest input').value:''
 document.body.dataset.role=room.role
 document.body.dataset.view=view
 root.dataset.question=room.index
 prepareDraw()
 root.innerHTML=room.role==='host'?hostView():room.role==='tv'?tv():participant()
 const qr=$('.tvLobby .roomQR')
 if(qr)mountRoomQR(qr)
 if($('#resultGroup'))groupResult($('#resultGroup'))
 if($('#suggest'))$('#suggest input').value=note
 mountDraw()
 fitSlide()
 syncBoard()
 tick()
}
async function action(button){
 const [a,v]=button.dataset.go.split(':')
 const i=Number(v)
 switch(a){
  case 'home':location.assign('/');break
  case 'how':return scrollHome($('#how'))
  case 'top':return scrollHome($('.mast .brand'))
  case 'demo':return exampleBoards(!$('.example').classList.contains('boardsShown'))
  case 'hostMode':return landing('create')
  case 'joinMode':case 'tvMode':return landing(a==='tvMode'?'tv':'join',$('[name="code"]')?.value||'')
  case 'view':return navigate(v)
  case 'done':return closeModal()
  case 'invite':return invitePlayers()
  case 'handoff':return share('Next host','Give this private, one-use link to the next host. They’ll get the group history and a blank set of questions.',url('group/'+room.clubKey),`<a href="#group/${room.clubKey}" class="light">Host again</a>`)
  case 'copy':return copy()
  case 'night':return pastGame(i)
  case 'records':
   historyTab=v
   if(!room&&friendGroup){$('.groupRecords').innerHTML=records();return}
   return render()
  case 'retryResult':case 'requestGroup':case 'claimGames':case 'claimNight':case 'pickSeat':
  case 'sendClaim':case 'review':case 'approve':case 'decline':return playerAction(a,v)
  case 'groupMembers':return showMembers()
  case 'groupArt':return editGroupArt(v)
  case 'joinPending':case 'refreshGuest':case 'upgradeGuest':
  case 'logout':case 'acceptFriends':case 'saveGroup':case 'friendInvite':case 'replaceInvite':case 'resumeGroup':
   return groupAction(a,v)
  case 'zoom':return modal(`<img alt="Question photo" src="${$('img',button).getAttribute('src')}">`)
  case 'append':navigate('edit');openQuestion(room.total);return render()
  case 'new':case 'question':case 'swatch':case 'photo':case 'background':case 'clearBg':case 'kind':case 'delete':
   return editAction(a,i)
  case 'timer':case 'resetTimer':return send('timer',{reset:a==='resetTimer'})
  case 'step':return send('step')
  case 'award':return send('award',{i})
  case 'scores':return adjustScores()
  case 'minus':case 'plus':await send('adjust',{i,delta:a==='minus'?-1:1});return adjustScores()
  case 'endGame':return finalScores()
  case 'saveNight':{
   const picked=$('input[name="tieWinner"]:checked')
   return send('finish',{i:picked?Number(picked.value):i})
  }
  case 'choice':return answer(room.question.choices[i])
  case 'erase':if($('.boardInput'))$('.boardInput').value='';return answer('')
  case 'use':return answer(room.board.messages[i].text)
  default:return lobbyAction(a,i)
 }
}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-go]')
 if(!button||button.disabled)return
 const waitForHost=(!button.hasAttribute('aria-haspopup')&&button.closest('.groupsPage, .roomDialog'))||room?.role==='host'&&/^(step|award|saveNight|timer|resetTimer|launch|draw|revealTeams|pauseDraw|adjust|plus|minus)(:|$)/.test(button.dataset.go)
 if(waitForHost)button.disabled=true
 action(button).catch(report).finally(()=>{
  if(waitForHost&&button.isConnected)button.disabled=false
 })
})
document.addEventListener('input',event=>{
 const el=event.target
 if(el.matches('.boardInput')){
  el.value=el.value.replace(/\n/g,' ')
  answer(el.value)
 }else if(el.dataset.rename!=null)edits[Number(el.dataset.rename)].name=el.value
 else if(el.closest('#editor'))updateDraft(el)
})
document.addEventListener('change',event=>{
 if(event.target.name==='tieWinner')$('.standings .primary').disabled=false
})
document.addEventListener('keydown',e=>{
 if(e.target.matches('.boardInput')&&e.key==='Enter'&&!e.isComposing){e.preventDefault();e.target.blur()}
})
document.addEventListener('submit',async event=>{
 event.preventDefault()
 const form=event.target
 try{
  if(form.id==='guestInvite'){
   const button=$('button',form)
   if(button.disabled)return
   button.disabled=true
   try{
    const g=await api('joinAsGuest',{invite:param,name:form.elements.nickname.value})
    location.replace('#visit/'+g.id)
   }finally{button.disabled=false}
  }
  if(form.id==='newFriends'){
   const button=$('button',form)
   if(button.disabled)return
   button.disabled=true
   try{
    const group=await api('newGroup',{name:form.elements.name.value})
    await chooseGroup(group.id)
   }finally{button.disabled=false}
  }
  if(form.id==='quick'){
   const code=form.elements.code.value.replace(/\s/g,'')
   if(!/^\d{6}$/.test(code))throw Error('Enter the six digits from the host.')
   landing('join',code)
   $('#entry [name="name"]').focus()
  }
  if(form.id==='entry')await enter(form)
  if(form.id==='guestForm'){
   await send('add',{name:form.elements.guest.value})
   attendance()
   $('#guestForm input')?.focus()
  }
  if(form.id==='editor')await saveDraft()
  if(form.id==='suggest'){
   const value=form.elements.msg.value
   if(!value.trim())return
   await send('suggest',{value})
   if(form.elements.msg.value===value)form.elements.msg.value=''
  }
 }catch(e){report(e)}
 finally{initializing=false}
})
window.addEventListener('hashchange',()=>location.reload())
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
$('.close').innerHTML=ico('close')
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))closeModal()})
const [route,param]=location.hash.slice(1).split('/')
const groupKey=route==='group'?param:null
async function boot(){
 if(groupRoutes.includes(route))return openGroups()
 if(groupKey){
  try{return landing('create','',await api('club',{groupKey}))}
  catch(e){landing();return report(e)}
 }
 if(/^\d{6}$/.test(param)&&['host','tv','play'].includes(route)){
  const token=route==='tv'?'tv':recall(route+'/'+param)
  if(token)return connect(route,param,token)
 }
 if(!route)return home()
 landing('join',/^\d{6}$/.test(param)?param:'')
}
boot().catch(report)
setInterval(tick,250)
