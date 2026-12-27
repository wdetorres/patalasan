function rank(){
 return room.groups.map((g,i)=>({...g,i})).sort((a,b)=>b.score-a.score)
}
function remaining(){
 const c=room?.clock
 if(!c)return 0
 return Math.ceil(Math.max(0,c.end?c.end-room.now-(performance.now()-receivedAt):c.left)/1000)
}
function tick(){
 const left=remaining()
 for(const el of all('.time'))el.textContent='0:'+num(left)
 const b=$('[data-go="timer"]')
 if(b&&room.clock.end&&!left&&b.getAttribute('aria-label')==='Pause timer'){
  b.setAttribute('aria-label','Restart timer')
  b.innerHTML=ico('play')
 }
}
function scoreList(){
 const judge=room.phase===3,order=rank()
 return `<aside class="scores"><div class="scoreHead"><h3>${ico('trophy')} ${judge?'Award points':'Leaderboard'}</h3>${btn('scores',ico('settings',20),'Adjust scores','subtle')}</div>
 ${order.map(g=>`<div class="team"><small>${order.findIndex(row=>row.score===g.score)+1}</small>${teamFace(g.i,g.look)}<div><b>${esc(g.name)}</b>
 <span>${judge?esc(room.answers[g.i].trim()||'No answer'):members(g.ids)}</span></div>
 ${judge?btn('award:'+g.i,room.awarded.includes(g.i)?ico('tick'):'+'+room.question.p,'Award points to '+esc(g.name),'award '+(room.awarded.includes(g.i)?'on':''),`aria-pressed="${room.awarded.includes(g.i)}"`):`<strong>${g.score}</strong>`}</div>`).join('')}
 <div class="bottom">${room.phase===0?`<span id="written">${room.written} / ${room.groups.length} boards started</span>`:`${room.groups.length} teams <i></i> ${room.roster.length} players`}</div></aside>`
}
function hostGame(){
 const phase=room.phase, running=room.clock.end&&remaining()
 const next=room.questions[room.index+1]
 const last=phase===3&&!next
 return `<div class="hostBody"><div class="left">
  ${slide(room.question,phase)}
  <div class="bar"><div class="timer">
   ${btn('timer',ico(running?'pause':'play'),running?'Pause timer':'Start timer','play',phase?'disabled':'')}
   <b class="time"></b>${btn('resetTimer',ico('reset',16),'Reset timer','clock',phase?'disabled':'')}
  </div>
  ${btn(last?'endGame':'step',(['Boards up','Show boards','Reveal answer',last?'Final scores':'Next question'][phase])+ico(['up','boards','eye','right'][phase],19),'','primary')}
  </div>
  <div class="upNext">${next?`<div><b>Up next</b> ${esc(next.t)}</div>`:btn('append',ico('plus',17)+'Add a question or tiebreaker','','textLink')}</div>
 </div>${scoreList()}</div>`
}
function adjustScores(){
 modal(`<div class="scoreEdit"><h2>Adjust scores</h2>${room.groups.map((g,i)=>`<div>${teamFace(i,g.look)}<b>${esc(g.name)}</b>${btn('minus:'+i,ico('minus'),'Subtract from '+esc(g.name))}<strong>${g.score}</strong>${btn('plus:'+i,ico('plus'),'Add to '+esc(g.name))}</div>`).join('')}
 ${btn('done','Done','','primary')}</div>`)
}
function finalScores(){
 const ranking=rank(), leaders=ranking.filter(t=>t.score===ranking[0].score)
 const tied=leaders.length>1
 const rows=ranking.map(g=>{
   const content=`${teamFace(g.i,g.look)}<b>${esc(g.name)}</b><strong>${g.score}</strong>`
   if(!tied||!leaders.includes(g))return `<div>${content}</div>`
   return `<label>${content}<input type="radio" name="tieWinner" value="${g.i}" aria-label="${esc(g.name)}"></label>`
 }).join('')
 const save=btn('saveNight:'+leaders[0].i,'Save to history','','primary',tied?'disabled':'')
 modal(`<div class="standings"><h2>Final scores</h2>
  <fieldset class="${tied?'tied':''}">${tied?'<legend>Who won the tiebreaker?</legend>':''}${rows}</fieldset>
  ${save}<p class="storageNote">Saves the result for ${esc(room.clubName)}. Closing the game clears questions, photos and answers.</p></div>`)
}
function results(){
 const night=room.result
 const order=rank().sort((a,b)=>Number(b.i===night.winner)-Number(a.i===night.winner))
 const winner=order[0]
 return `<div class="results">
 <div class="victory" ${boardStyle(winner.i,winner.look)}>${teamFace(winner.i,winner.look)}
 <div><span>${ico('trophy',18)} ${winner.score===order[1].score?'Won by tiebreaker':'Winner'} · ${pts(winner.score)}</span><h2>${esc(winner.name)}</h2><p>${members(winner.ids)}</p></div></div>
 ${order.slice(1).map(g=>`<div class="snapshot">${teamFace(g.i,g.look)}<span><b>${esc(g.name)}</b><small>${members(g.ids)}</small></span><strong>${pts(g.score)}</strong></div>`).join('')}
 ${room.groupResult?'<div id="resultGroup" aria-live="polite"></div>':''}
 ${room.role==='host'?`<div class="nextHost">${room.friendGroup?`<a class="groupHost" href="${friendLink(room.friendGroup)}">View group ${ico('right')}</a>`:`<a class="groupHost" href="#save/${room.code}">Save to a group</a>${btn('handoff',ico('link')+' Next host','','light')}`}${btn('view:history','Past games','','light')}</div>`:''}
 </div>`
}
function tvWelcome(){
 const n=room.roster.length
 const roster=n?`<ul class="tvPeople">${room.roster.map(id=>`<li>${puck(id)}<b>${nameOf(id)}</b></li>`).join('')}</ul>`:
  `<div class="tvFriends" aria-hidden="true">${[2,0,1,3].map(i=>face(i)).join('')}</div>`
 return `<div class="tvLobby tvWelcome">
  <section class="tvGuests">
   <div class="brand">${boardMark}<strong>patalasan</strong></div>
   <h1 class="${room.title.length>30?'longTitle':''}">${esc(room.title)}</h1>
   <p class="tvCount" role="status">${n?times(n,'player')+' in the room':'Waiting for players'}</p>
   ${roster}
  </section>
  <section class="tvInvite">
   <h2 class="scanLabel">${localOnly?'Local room':'Scan to join'}</h2>
   ${roomQR()}
   <strong aria-label="Room code ${roomCode()}">${roomCode()}</strong>
   <span>${localOnly?'Use the Wi-Fi address for phones':esc(location.host)}</span>
  </section>
 </div>`
}
function tv(){
 if(room.status==='playing')return `<div class="tvScreen">${slide(room.question,room.phase)}</div>`
 if(room.status==='lobby'&&!room.groups)return tvWelcome()
 return `<div class="tvLobby"><h1>${esc(room.title)}</h1>${room.result?results():`<p>Room <strong>${roomCode()}</strong> · ${esc(location.host)}</p>${playSpace()}`}</div>`
}
function playerHead(){
 const g=room.groups?.[room.team]
 return `<div class="phoneHead">${avatarButton(room.me,puck(room.me))}<span><b>${nameOf(room.me)}</b>
 ${g&&!draw&&room.status!=='finished'?btn('styleTeam',`<small>${esc(g.name)}</small>${ico('edit',13)}`,'Customize team','styleLink'):`<small>Room ${roomCode()}</small>`}</span>
 ${room.status==='playing'?`<b>${room.phase?pts(g.score):ico('clock',17)+'<span class="time"></span>'}</b>`:''}
 </div>`
}
function notes(){
 const choices=room.question.choices
 return room.board.messages.map(({from,text},i)=>{
  const canUse=!choices||choices.includes(text)
  return `<div class="msg">${puck(from)}<span><b>${room.me===from?'You':nameOf(from)}</b>${esc(text)}</span>${canUse?btn('use:'+i,'Use '+ico('up',14),'Use as team answer','use'):''}</div>`
 }).join('')
}
function playerBoard(){
 const g=room.groups[room.team]
 const q=room.question,b=room.board
 if(room.phase)return `<div class="result"><p>${esc(q.t)}</p><div class="boardHead">${ico('lock',16)} Your final answer</div>
 <strong ${boardStyle(room.team,g.look)}>${esc(b.answer.trim()?b.answer:'No answer')}</strong>
 <small>${room.phase===3?'Your team has '+pts(g.score)+'.':'Waiting for the host.'}</small></div>`
 const clear=btn('erase',ico('close',16),'Clear team answer','clearAnswer',b.answer?'':'hidden')
 const field=q.choices?`<div class="mc">${q.choices.map((c,i)=>btn('choice:'+i,esc(c),'',c===b.answer?'on':'',`aria-pressed="${c===b.answer}"`)).join('')}</div>`:
 `<div class="answerField"><textarea class="boardInput" rows="1" aria-label="Team answer" placeholder="Type an answer" maxlength="32" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">${esc(b.answer)}</textarea>${clear}</div>`
 return `<div class="writing" ${g.look?boardStyle(room.team,g.look):''}>
 <div class="boardHead">${teamFace(room.team,g.look)} Team answer<span class="byline" role="status"></span>${q.choices?clear:''}</div>
 ${field}<small>Anyone on your team can edit until boards up.</small></div>
 <div class="private"><h4>${ico('lock',15)} Team only</h4><div role="log" class="messages">${notes()}</div>
 <form id="suggest"><input name="msg" placeholder="Suggest an answer" aria-label="Team suggestion" autocomplete="off" maxlength="32" required>
 <button aria-label="Send suggestion">${ico('send',17)}</button></form></div>`
}
function participant(){
 if(view==='history')return `<div class="device">${btn('view:'+(room.result?'results':'lobby'),ico('back')+' Back','','textLink')}<h1>${esc(room.clubName)}</h1>${records()}</div>`
 const team=room.groups?.[room.team]
 let body
 if(room.result)body=results()
 else if(room.status==='lobby')body=`<div class="joinPhone"><h2>${esc(room.title)}</h2>
 ${playSpace()}
 ${team&&!draw?`<h2>${esc(team.name)}</h2><p>${members(team.ids)}</p>${btn('styleTeam',ico('edit',17)+' Customize team','','light customizeTeam')}`:`<p>${draw?'Drawing teams…':'You’re in! Waiting for '+nameOf(room.host)+'.'}</p>`}</div>`
 else body=slide(room.question,room.phase)+playerBoard()
 return `<div class="device">${room.result?'':playerHead()}${body}<div class="phoneFoot">${homeLogo()} ${nights.length&&room.status!=='playing'&&!draw?btn('view:history','Past games','','textLink'):btn('home','Home','','textLink')}</div></div>`
}

// Keep the native input and selection alive while another device writes.
// Serialize edits, coalescing intermediate keystrokes when the network is slow.
let sending=false,queued=null
async function answer(value){
 queued={value,index:room.index}
 if(sending)return
 sending=true
 try{
  while(queued){
   const edit=queued
   queued=null
   await send('answer',edit)
  }
 }catch(e){queued=null;report(e)}
 finally{sending=false;syncBoard()}
}
function syncBoard(){
 if(!$('.writing'))return
 const b=room.board
 const field=$('.boardInput')
 if(!sending&&field&&field.value!==b.answer)field.value=b.answer
 $('.byline').textContent=sending?'Syncing…':b.answer?'By '+(b.author===room.me?'you':people[b.author]):''
 $('.clearAnswer').hidden=!(field?field.value:b.answer)
 for(const choice of all('.mc button')){
  const selected=choice.textContent===b.answer
  choice.classList.toggle('on',selected)
  choice.setAttribute('aria-pressed',String(selected))
 }
 const log=$('.messages')
 const html=notes()
 if(log.innerHTML!==html){log.innerHTML=html;log.scrollTop=log.scrollHeight}
}
