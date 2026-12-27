function drawBlocks(ids,previous){
 const waiting=new Set(ids)
 const blocks=previous.map(g=>g.ids.filter(id=>waiting.delete(id))).filter(b=>b.length)
 return blocks.concat([...waiting].map(id=>[id]))
}
function drawProblem(){
 if(!nights.length||!room.avoid||room.mode!=='draw')return ''
 const biggest=Math.max(...drawBlocks(room.roster,(nights[0]?.groups||[])).map(b=>b.length))
 if(biggest<=room.count)return ''
 const fix=biggest>4?'Turn off the switch or edit the guest list.':`Use at least ${biggest} teams or turn off the switch.`
 return `${biggest} players were teammates in Game ${num(nights[0].n)}. ${fix}`
}
function repeatPair(groups){
 if(!room.avoid||room.mode!=='draw')return
 for(const group of groups){
   const shared=drawBlocks(group.ids,(nights[0]?.groups||[])).find(b=>b.length>1)
   if(shared)return shared.slice(0,2)
 }
}
function layoutText(){
 const count=room.count,n=room.roster.length
 const size=Math.floor(n/count),rest=n%count
 return rest?times(rest,'team')+' of '+(size+1)+' · '+times(count-rest,'team')+' of '+size:times(count,'team')+' of '+size
}
function revealTeams(){
 const stats=tally(true)
 return `<div class="revealed"><div><h2>Tonight’s teams</h2><span>${room.roster.length} players</span></div>
 <div class="lineupGrid n${room.groups.length}">${room.groups.map((g,i)=>`
   <div class="lineup${g.ids.map(id=>people[id]).join(" & ").length>22?' many':''}" ${boardStyle(i,g.look)}>
    <div>${teamFace(i,g.look)} ${esc(g.name)}</div><b>${members(g.ids)}</b>
    <small>${room.role==='tv'?'':lineupRecord(g.ids,stats)}</small>
   </div>`).join('')}</div></div>`
}
function editTeams(){
 const pair=repeatPair(edits)
 modal(`<div class="roomDialog"><h2>Edit teams</h2><p>${swapFrom==null?'Rename a team or tap two players to swap them.':'Swap '+nameOf(swapFrom)+' with another player.'}</p>
 ${edits.map((g,i)=>`<div class="editGroup">${teamFace(i,g.look)}<input aria-label="Team ${i+1} name" data-rename="${i}" value="${esc(g.name)}" maxlength="18">
 <div>${g.ids.map(id=>btn('swap:'+id,nameOf(id),'','',`aria-pressed="${swapFrom===id}"`)).join('')}</div></div>`).join('')}
 ${pair?`<p class="drawProblem" role="alert">${members(pair)} played together in Game ${num(nights[0].n)}. Split them up or turn off “Avoid repeat teammates” in the lobby.</p>`:''}
 <div class="dialogActions">${btn('done','Cancel','','light')}${btn('applyTeams','Done','','primary',pair?'disabled':'')}</div></div>`)
}

const teamNames=['Sinigang Gang','Rice to Meet You','Quiz Ko Lang','Team Tulog']
let edits,swapFrom
function waiting(){
 return `<div class="waiting">
  <strong>${room.roster.length?'Waiting for the draw':'Room is open'}</strong>
  <div class="roomNumber">${roomCode()}</div>
  <div>${(room.roster.length?room.roster.slice(0,8):[0,1,3,4]).map(id=>puck(id)).join('')}</div>
  <p>${room.roster.length?members(room.roster):'Share this code to invite players.'}</p>
 </div>`
}
function playSpace(){
 return `<div class="playSpace">${draw?arena():room.groups?revealTeams():room.roster.length>=2?arena():waiting()}</div>`
}
function roster(){
 const n=room.roster.length,problem=drawProblem(),disabled=draw?'disabled':''
 return `<aside class="roster">
 <div class="rosterHead"><h2>In the room <span>${n}</span></h2>${btn('attendance','Edit','Edit players','textLink',disabled)}</div>
 <div class="attendees">${room.roster.map(id=>`<div>${puck(id)}<b>${nameOf(id)}</b></div>`).join('')}</div>
 ${n?'':btn('attendance',ico('plus')+' Add players','','light')}
 <div class="teamOptions">
   <h2>Team setup</h2>
   <div class="modeChoice">${[['open','Random draw'],['keep','Keep last teams']].map(([k,label])=>btn(k,label,'','',`aria-pressed="${(k==='keep')===(room.mode==='keep')}" ${k==='keep'&&(!nights.length||n<2)?'disabled':disabled}`)).join('')}</div>
   ${room.mode==='draw'?`<div class="sizeChoice"><b>Teams</b>${btn('size:-1',ico('minus',17),'Fewer teams','tiny',draw||room.count===2?'disabled':'')}<strong>${room.count}</strong>${btn('size:1',ico('plus',17),'More teams','tiny',draw||room.count>=Math.min(n,4)?'disabled':'')}</div>
   ${nights.length?btn('avoid','Avoid repeat teammates<i aria-hidden="true"></i>','','avoid',`role="switch" aria-checked="${room.avoid}" ${disabled}`):''}
   ${problem?`<p id="avoidNote" class="drawProblem">${problem}</p>`:''}`:`<div class="returning">From Game ${num(nights[0].n)}. Scores start at zero.</div>`}
 </div></aside>`
}
function hostLobby(){
 const ready=!!room.groups
 const questions=btn('view:edit',ico('edit',17)+(room.total?times(room.total,'question'):'Add questions'),'','light')
 let actions=questions
 if(draw)actions=btn('pauseDraw',ico(draw.paused?'play':'pause',16)+(draw.paused?'Resume':'Pause'),'','light')+btn('revealTeams','Show teams '+ico('right'),'','primary')
 else if(ready)actions=btn('rosterEdit',ico('settings',17)+' Edit teams','','light')+
   btn('open','Reopen lobby','','redraw')+
   (room.total?btn('launch','Start game '+ico('right'),'','primary'):btn('view:edit','Add questions '+ico('right'),'','primary'))
 else actions+=btn('draw',ico('shuffle',20)+' Draw teams','','primary',room.roster.length<2||drawProblem()?'disabled':'')
 return `<div class="lobbyBody">
  <div class="lobbyLeft">${playSpace()}<div class="lobbyFoot">${actions}</div>
   ${ready&&!draw&&room.mode==='draw'?btn('draw',ico('reset',16)+' Draw again','','textLink'):''}
   ${ready&&!draw?'<p class="hint">Reopen the lobby to let more players join and reset the teams.</p>':''}
  </div>${roster()}</div>`
}
function attendance(){
 const claimed=new Set(room.claimed)
 modal(`<div class="roomDialog"><h2>Players</h2><p>Players can join using the room code. Add anyone sharing a device here. Use reconnect to free up a name for another phone.</p>
 <div class="guestRows">${room.roster.map(id=>`<div>${puck(id)}<b>${nameOf(id)}</b>${claimed.has(id)?btn('release:'+id,'Reconnect','','textLink'):''}${btn('remove:'+id,ico('close'),'Remove '+nameOf(id),'tiny')}</div>`).join('')}</div>
 ${room.groups?'<p>Reopen the lobby before adding more players. Removing someone resets the draw.</p>':room.roster.length<12?`<form id="guestForm"><input name="guest" aria-label="Player name" placeholder="Player name" maxlength="14" autocomplete="off" required><button aria-label="Add player">${ico('plus')}</button></form>`:''}
 <div class="dialogActions">${btn('done','Done','','primary')}</div></div>`)
}
async function lobbyAction(action,i){
 switch(action){
  case 'attendance':return attendance()
  case 'release':case 'remove':await send(action,{i});return attendance()
  case 'open':case 'keep':case 'pauseDraw':case 'revealTeams':case 'draw':return send(action)
  case 'size':return send('settings',{count:room.count+i,avoid:room.avoid})
  case 'avoid':return send('settings',{count:room.count,avoid:!room.avoid})
  case 'rosterEdit':edits=structuredClone(room.groups);swapFrom=null;return editTeams()
  case 'swap':
   if(swapFrom==null)swapFrom=i
   else{
    for(const g of edits)g.ids=g.ids.map(id=>id===i?swapFrom:id===swapFrom?i:id)
    swapFrom=null
   }
   return editTeams()
  case 'applyTeams':await send('lineup',{groups:edits});return closeModal()
  case 'avatar':return editAvatar(room.me)
  case 'wear':await send('avatar',{i});return closeModal()
  case 'styleTeam':return editLook()
  case 'mascot':case 'ink':case 'print':return pickLook(action,i)
  case 'saveLook':return saveLook()
  case 'launch':await send('launch');navigate('host');return
 }
}
