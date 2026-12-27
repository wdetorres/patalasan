const $ = (s,root=document)=>root.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const esc = s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icons={
 lobby:'M3 4h12v16H3zM10 12h1 M18 12h4m-3-3 3 3-3 3',
 shuffle:'M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3 M3 18h3q2.5 0 4-3 M14 9q2-3 4-3h3m-3-3 3 3-3 3',
 host:'M3 5h18v13H3z M9 21h6 M12 18v3 M8 9h8 M8 13h4',
 edit:'M15 5l4 4 M4 20l5-1L21 7a1.5 1.5 0 0 0 0-2L19 3a1.5 1.5 0 0 0-2 0L5 15z',
 tv:'M3 4h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V5q0-1 1-1 M9 21h6',
 phone:'M7 2h10q1 0 1 1v18q0 1-1 1H7q-1 0-1-1V3q0-1 1-1 M11 18.5h2',
 history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l4 2',
 reset:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6',
 expand:'M14 4h6v6M20 4l-6.5 6.5 M10 20H4v-6 M4 20l6.5-6.5',
 compare:'M2 4h8v16H2zM14 4h8v16h-8z',
 close:'M6 6l12 12M18 6L6 18',
 copy:'M9 9h11v12H9zM5 15H3V3h11v2',
 users:'M14 20v-2q0-4-6-4t-6 4v2 M11.5 7.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0 M16 5q5 3 0 6 M17 14q5 0 5 5',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0z M6 6H2q0 6 5 6M18 6h4q0 6-5 6 M12 15v5 M8 21h8',
 play:'M7 4l13 8L7 20z',pause:'M7 5v14h2V5z M15 5v14h2V5z',
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
 up:'M12 20V4M5 11l7-7 7 7',right:'M4 12h16M13 5l7 7-7 7',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',tick:'M4 12l5 5L20 6',
 clock:'M12 4a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M10 1h4 M19 5l2-2 M12 8v5l3 1',
 lock:'M6 10h12v11H6zM8 10V7a4 4 0 1 1 8 0v3',
 eye:'M2 12q10-15 20 0-10 15-20 0 M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 5 M9 8.5a.6.6 0 1 1-1.2 0 .6.6 0 1 1 1.2 0',
 settings:'M3 7h3m4 0h11 M6 5h4v4H6z M3 17h11m4 0h3 M14 15h4v4h-4z',
 boards:'M2 7l8-2 3 12-8 2z M13 4l8 2-2 12-3-.5',
 send:'M3 3l19 9-19 9 3-9zM6 12h14',
 link:'M10 13l4-4M12 6l2-2a4.25 4.25 0 0 1 6 6l-3 3M12 18l-2 2a4.25 4.25 0 0 1-6-6l3-3'
}
const ico=(name,w=18)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
const btn=(action,content,label='',cl='',attr='')=>`<button type="button" data-go="${action}" class="${cl}" ${label?'aria-label="'+label+'" title="'+label+'"':''} ${attr}>${content}</button>`
const boardMark=`<svg width="38" height="36" viewBox="0 0 42 40" aria-hidden="true">
 <g transform="rotate(-11 21 20)" fill="currentColor">
 <rect x="3" y="4" width="36" height="30" rx="7"/>
 <g fill="var(--face-ink,#fff)" stroke="none"><ellipse cx="16" cy="16" rx="2" ry="3.4"/><ellipse cx="26" cy="16" rx="2" ry="3.4"/></g>
 <path d="M13 23q8 9 16 0" fill="none" stroke="var(--face-ink,#fff)" stroke-width="2.5" stroke-linecap="round"/>
 </g></svg>`
const mark=k=>k==='a'?boardMark:`<svg width="33" height="36" viewBox="0 0 36 36" aria-hidden="true"><path fill="currentColor" d="M1 6h33l-3 8H4zM5 17h24l-3 7H8zM10 27h14l-7 8z"/></svg>`
const colors=['#ffdf49','#bcabff','#80e7bc','#ff99c7']
const demoTeammates = ['Wilson','Ky']
let teammates = demoTeammates.slice()
let teams=[['Sinigang Gang','Mia & Luis',12],['Rice to Meet You',teammates.join(' & '),10],['Quiz Ko Lang','Sam & Jules',8],['Team Tulog','Bea & Nico',6]]
const face=(i,fill=colors[i])=>`<svg aria-hidden="true" class="face" viewBox="0 0 48 48" width="42" height="42"><g transform="rotate(${[-9,10,-6,7,-6,8][i]} 24 24)" fill="${fill}">${[
'<circle cx="24" cy="24" r="22"/>',
'<path d="M23 6C37-5 51 11 42 22C55 37 38 51 25 42C12 55-4 38 6 25C-6 11 11-4 23 6Z"/>',
'<rect x="3" y="3" width="42" height="42" rx="12"/>',
'<path d="M16 7q8-12 16 0l14 25q6 12-8 12H10Q-4 44 2 32Z"/>',
'<path d="M5 20L5 5Q6 0 10 4L19 10Q24 9 29 10L39 4Q44 0 43 6V20C54 54-6 54 5 20Z"/>',
'<path d="M5 22C5-4 43-5 43 22V40Q43 47 38 44L31 39L25 44Q24 46 21 44L15 39L9 44Q5 46 5 41Z"/>'
][i]}<g fill="#17171c"><ellipse cx="18" cy="21" rx="2.2" ry="4.2"/>${i===1?'<path d="M27 22q3-9 8 0" stroke="#17171c" stroke-width="2.5" fill="none"/>':'<ellipse cx="30" cy="21" rx="2.2" ry="4.2"/>'}</g><path stroke="#17171c" fill="none" stroke-width="2.5" stroke-linecap="round" d="${['M15 28q9 14 19 0','M18 29q8 7 15-2','M18 31q6-8 12 0','M19 29h10','M17 29q3 6 7 0q4 6 7 0M24 29v-2M7 25l5 1m-5 5 5-2m24-3 5-1m-5 4 5 2','M21 30q3-6 6 0q-3 6-6 0'][i]}"/></g></svg>`
const pizza=`<svg viewBox="0 0 250 275" class="pizza" aria-hidden="true">
<g fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
<path d="M119 187q0 33-30 42M144 176q22 18 20 47"/>
<g fill="currentColor" stroke="none"><path d="M93 222q-17 4-25-2c-28-19-48 7-29 18l47 16q11-8 13-24Z"/><path d="M157 216q-17 7-20 25l46 7c37 2 25-26 1-22l-13-9Z"/></g>
<path d="M87 111Q25 98 31 166M188 112q41 18 39-38"/>
<path d="M24 159q-22 1-17 16l8 11q8 7 11-4 18 7 15-10l-2-11z M218 81c-10-14-21-14-14-22q4-5 13 2l-2-17q0-7 7-7 5 2 6 16c9-20 15-11 13-2l-3 18q-2 9-6 13z" fill="var(--field)"/>
<path d="M37 53Q112 3 192 44L141 193q-6 11-14 0Z" fill="var(--field)"/>
<path d="M38 69Q114 25 191 58C217 64 218 37 195 32Q108 1 32 48C15 56 23 77 38 69Z" fill="currentColor" stroke-width="2"/>
<g fill="currentColor" stroke="none"><circle cx="80" cy="81" r="12"/><circle cx="158" cy="79" r="14"/><circle cx="134" cy="151" r="11"/></g><g fill="currentColor" stroke="none"><ellipse cx="111" cy="93" rx="5" ry="11"/><ellipse cx="130" cy="91" rx="5" ry="11"/></g>
<path d="M104 113q23 22 39-5" stroke-width="5"/>
<path d="M23 223H10m22 22H21m194-33h16" stroke-width="4"/>
</g></svg>`
function orbital(){
let drawing=''
for(let j=0;j<56;j++){
const t=j*Math.PI*2/56, x=180+88*Math.cos(t), y=175+105*Math.sin(t), angle=40+112*Math.sin(t+.5)
drawing+=`<ellipse cx="${x}" cy="${y}" rx="${90+23*Math.sin(t+1)}" ry="${38+14*Math.cos(t)}" transform="rotate(${angle} ${x} ${y})"/>`
}
return `<svg class="orbit" viewBox="0 0 360 350" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6">${drawing}</g></svg>`
}
const vortex=orbital()
const sampleGame=()=>[
 {t:'Which floor did we all get off on by mistake?',a:'17',p:1,answers:['17','','17','21'],tip:'17'},
 {t:'How many chairs did we borrow last time?',a:'Four',p:1,answers:['Two','','Six','Four'],choices:['Two','Four','Six','Eight'],tip:'Six'},
 {t:'Who ordered six boxes of pizza at 2 AM?',a:'Jules',p:2,answers:['Nico','','Jules','The host'],tip:'Nico'},
 {t:'What did we call our first group chat?',a:'Is anyone home?',p:2,answers:['The Regulars','','Is anyone home?','Rent is due'],tip:'The Regulars'},
 {t:'Who fell asleep before the first tiebreaker?',a:'Sam',p:1,answers:['Mia','','Bea','Mia'],choices:['Mia','Jo','Sam','Bea'],tip:'Bea'},
 {t:'How late did the last guest stay?',a:'4 AM',p:3,answers:['Sunrise','','3 AM','All weekend'],tip:'Sunrise'}]
let qs=sampleGame(), idx=2,phase=0,view=location.hash==='#host'?'host':location.hash==='#phones'?'phone':'lobby',solo='',revised=true,seconds=24,running=false,uploadKind='',noticeTimer
const q=()=>qs[idx],time=()=>('0:'+String(seconds).padStart(2,'0')),num=n=>String(n).padStart(2,'0')
const pts=n=>n+(n===1?' pt':' pts')
const palettes={a:['#3149f5','#fde34e','#532599','#006355','#ffacd3','#1a1922'],b:['#b9afff','#cbfc76','#ff9dc1','#86dce3','#dad4fa','#252637']}
const field=(x,k)=>palettes[k][x.swatch??0]
const colorName=i=>['Theme','Bright','Bold','Cool','Soft','Dark'][i]
const rank=()=>teams.map(([name,people,base],i)=>({name,people,i,score:base+qs.reduce((sum,x)=>sum+(x.delta?.[i]||0),0)})).sort((a,b)=>b.score-a.score)
const state=()=>['Question','Boards up','Team answers','Correct answer'][phase]
const action=()=>['Boards up','Show boards','Reveal answer',idx===qs.length-1?'Final scores':'Next question'][phase]
const primary=()=>btn('step',action()+ico(['up','boards','eye','right'][phase],20),'','primary')
const timer=()=>`<div class="timer">${btn('play',ico(running?'pause':'play'),running?'Pause timer':'Start timer','play',phase?'disabled':'')}<b class="time">${time()}</b>${btn('clock',ico('reset',16),'Restart timer','clock',phase?'disabled':'')}</div>`
function slide(k){
 const x=q(),bg=field(x,k)
 const dark=x.bg||['#3149f5','#532599','#006355','#1a1922','#252637'].includes(bg)
 const ink=dark?'#ffffff':'#17171c'
 const asset=x.photo?`<button class="clue" data-go="zoom"><img alt="Question photo" src="${x.photo}">${ico('expand')}</button>`:x.bg?'':k==='a'?(idx===2?pizza:`<div class="boardArt">${mark('a')}</div>`):vortex
 const choices=x.choices && view!=='phone'
 const words=x.t,mode=words.length>76?'long':words.length>48?'mid':''
 const dots=qs.map((_,i)=>`<i class="${i<=idx?'lit':''}"></i>`).join('')
 const content=phase===0?`<div class="question ${mode} ${x.bg&&!x.photo?'pan':''}"><span>${esc(words)}</span>${asset}</div>
 ${choices?`<div class="options">${x.choices.map((c,i)=>`<div><b>${'ABCD'[i]}</b> ${esc(c)}</div>`).join('')}</div>`:''}`
 :phase===1?`<div class="freeze">${ico('boards',70)}Boards up!</div>`
 :phase===2?`<div class="answers count${teams.length}">${teams.map(([n],i)=>`<div ${boardStyle(i,teams[i][3])}>${teamFace(i,teams[i][3])}<span>${esc(n)}<strong class="${x.answers[i].length>17?`lengthy`:`` }">${esc(x.answers[i].trim()?x.answers[i]:view==='phone'?'No answer':'Blank board')}</strong></span></div>`).join('')}</div>`
 :`<div class="correct"><small>Correct answer</small><b>${esc(x.a||'Host’s call')}</b></div>`
 return `<div class="stage"><div class="slide phase${phase} ${choices?'choices':''}" style="--poster:${dark?"#ffeb58":"#191826"};--field:${bg};--ink:${ink};${x.bg?`background-image:linear-gradient(90deg,#080808db,#08080866),url('${x.bg}')`:''}">
 <div class="slideTop"><b><span>Round 02</span> <em></em> ${phase===0?'Inside jokes':state()}</b><b>${pts(x.p)}</b></div>
 ${content}
 <div class="slideFoot"><span>${num(idx+1)} <small>/ ${num(qs.length)}</small></span><div class="dots">${dots}</div>${view==='tv'&&!phase?`<b class="time">${time()}</b>`:''}</div>
 </div></div>`
}

function scoreList(k,final=false){
 const judge=phase===3&&!final
 const places=rank()
 return `<aside class="scores ${judge?'judge':''}"><div class="scoreHead"><h3>${ico('trophy',21)} ${judge?'Award points':'Leaderboard'}</h3>${judge?'':btn('adjust',ico('settings',19),'Adjust scores','subtle')}</div>
 ${places.map(({name,people,i,score})=>`<div class="team"><small>${places.findIndex(t=>t.score===score)+1}</small>${teamFace(i,teams[i][3])}<div><b>${esc(name)}</b><span>${judge?esc(q().answers[i].trim()||'No answer'):esc(people)}</span></div>${judge?btn('award:'+i,q().awarded?.[i]?ico('tick',17):'+'+q().p,'Toggle points for '+esc(name),'award '+(q().awarded?.[i]?'on':'')):`<strong>${score}</strong>`}</div>`).join('')}
 <div class="bottom">${ico('users',17)} ${teams.length} teams <i></i> ${live?totalPlayers(live):8} players ${judge?btn('adjust','Adjust','','subtle'):''}</div></aside>`
}
function top(k){
 return `<div class="top"><div class="wordmark" role="img" aria-label="patalasan" title="patalasan">${mark(k)}<span>patalasan</span></div>
 <div class="innav" role="navigation" aria-label="Host workspace">${[['lobby','Lobby'],['host','Game room'],['edit','Questions'],['history','Past games']].map(([v,label])=>btn('view:'+v,ico(v,20)+`<span>${label}</span>`,label,view===v?'active':'',view===v?'aria-current="page"':'')).join('')}</div>
 ${k==='a'&&!revised?`<div class="identity">${ico('users',18)} The Regulars</div>`:''}<div class="avatar" title="${nameOf(hostId())} · Host">${esc(people[hostId()][0].toUpperCase())}</div></div>`
}
function house(){
 let tools
 const code=btn('code','Room <b>842 619</b>'+ico('copy',16),'Copy sample room code','room')
 if(view==='lobby'){
   tools=code+btn('project',projection?ico('back')+' Host view':ico('tv')+' TV view','','light')
 }else if(view==='host'){
   tools=(live?btn('endGame','Finish game','','light'):'')+code+btn('view:tv',ico('tv')+' TV view','','light')
 }else if(view==='history'&&!live)tools=btn('view:lobby',ico('lobby')+' Lobby','','primary')
 else tools=btn('view:host',ico('host')+' Game room','','primary')
 const label={lobby:'Lobby',host:'Live game',history:'Friend group',edit:'Question editor'}[view]
 const badge=view==='history'?ico('users',16):view==='edit'?ico('edit',16):'<i></i>'
 return `<div class="title"><div><span class="sup">${badge}${label}${revised&&view!=='history'?'<span class="groupName">The Regulars</span>':''}</span>
 <h1>${view==='history'?'The Regulars':'Friday at Wilson’s'}</h1></div><div class="tools">${tools}</div></div>`
}
function host(k){
 return `<div class="hostBody"><div class="left">${slide(k)}
 <div class="bar">${timer()}${primary()}</div></div>
 ${scoreList(k)}</div>
 <div class="upNext">${btn('prev',ico('back'),'Previous question','tiny',idx===0?'disabled':'')}
 <div>${idx===qs.length-1?'Last question':`<b>Up next</b> ${esc(qs[idx+1].t)}`}</div>
 ${btn('next',ico('next'),'Next question','tiny',idx===qs.length-1?'disabled':'')}</div>`
}
function editor(k){
 const x=q()
 return `<div class="editBody"><div class="left">${slide(k)}<div class="slideNav">${qs.map((v,i)=>btn('goto:'+i,num(i+1),'Question '+(i+1),idx===i?'chosen':'',`style="--sw:${field(v,k)}"`)).join('')}</div></div>
 <aside class="settings"><h3>Question ${idx+1}</h3><label>Prompt<textarea data-field="t" rows="3" maxlength="112">${esc(x.t)}</textarea></label>
 <div class="fields"><label>Answer<input data-field="a" value="${esc(x.a)}" maxlength="32"></label><label>Points<input type="number" min="1" max="99" data-field="p" value="${x.p}"></label></div>
 <div class="bgHead"><b>Background</b>${btn('default','Default','','subtle')}</div>
 <div class="swatches">${palettes[k].map((c,i)=>btn('color:'+i,'',colorName(i)+' background','swatch '+(!x.bg&&field(x,k)===c?'chosen':''),`style="--sw:${c}"`)).join('')}${btn('bg',ico('image',17),'Upload background','swatch upload')}</div>
 <small>Only this slide changes.</small>
 ${btn('photo',ico('image',17)+(x.photo?' Remove photo':' Add clue photo'),'','light')}
 </aside></div>`
}
/*LOBBY*/
let activePlayer = 0
let writing = null, writingTimeout
function playerFace(i) {
 const id=people.indexOf(teammates[i])
 if(live||archive.avatars?.[id]!=null)return puck(id)
 if(i===1) return face(1)
 // Both players wear the team's purple badge.
 return `<svg aria-hidden="true" class="face" viewBox="0 0 48 48" width="42" height="42">
 <g transform="rotate(-8 24 24)">
 <path fill="${colors[1]}" d="M23 6C37-5 51 11 42 22C55 37 38 51 25 42C12 55-4 38 6 25C-6 11 11-4 23 6Z"/>
 <g fill="none" stroke="#17171c" stroke-width="2.2" stroke-linecap="round">
 <circle cx="16" cy="20" r="6"/><circle cx="32" cy="20" r="6"/><path d="M22 20q2-2 4 0M18 31q6 6 12-1"/>
 </g><g fill="#17171c"><ellipse cx="16" cy="20" rx="1.8" ry="3"/><ellipse cx="32" cy="20" rx="1.8" ry="3"/></g>
 </g></svg>`
}
function messages(x){
 return x.messages ??= x.tip?[{from:1,text:x.tip}]:[]
}
function suggestionAnswer(x,text){
 return x.choices ? x.choices.find(c=>c.toLowerCase()===text.toLowerCase()) : text
}
function suggestions(x,me){
 return messages(x).map(({from,text},i)=>{
   const answer=suggestionAnswer(x,text)
   const promote = answer ? `<div class="promote" data-answer="${esc(answer)}">
     ${btn('use:'+i,'Use '+ico('up',14),'Use as team answer','use')}
     <small>${ico('tick',14)} In use</small>
   </div>` : ''
   return `<div class="msg">${playerFace(from)}<span><b>${me===from?'You':esc(teammates[from])}</b>${esc(text)}</span>${promote}</div>`
 }).join('')
}
function board(x,me){
 const answer=x.answers[phoneTeam]
 const clear=btn('erase',ico('close',16),'Clear team answer','clearAnswer',answer?'':'hidden')
 const field=x.choices ? `<div class="mc">${x.choices.map((c,i)=>btn('choice:'+i,esc(c),'',c===answer?'on':'',`aria-pressed="${c===answer}"`)).join('')}</div>`
 : `<div class="answerField"><textarea class="boardInput" rows="1" aria-label="Team answer" data-field="board" placeholder="Type an answer" maxlength="32" inputmode="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">${esc(answer)}</textarea>${clear}</div>`
 const look=teams[phoneTeam][3]
 return `<div class="writing" ${look?boardStyle(phoneTeam,look):''}>
   <div class="boardHead">${look?teamFace(phoneTeam,look):ico('users',18)}Team answer
    <span class="byline" role="status"></span>
    ${x.choices?clear:''}
   </div>${field}
   <small>${live&&live[phoneTeam].ids.length!==2?'Editable until boards up.':'Both of you can edit until boards up.'}</small>
 </div>
 <div class="private">
   <h4>${ico('lock',15)}Team only<span class="typing" role="status"></span></h4>
   <div class="messages" role="log" aria-label="Private suggestions">${suggestions(x,me)}</div>
   <form>
    <input aria-label="Team suggestion" name="msg" placeholder="Suggest an answer" maxlength="32" autocomplete="off" value="${esc(x.drafts?.[me]||'')}">
    <button aria-label="Send suggestion" ${x.drafts?.[me]?.trim()?'':'disabled'}>${ico('send',18)}</button>
   </form>
 </div>`
}
function phone(k,me){
 const x=q()
 return `<div class="device" data-player="${me}" role="group" aria-label="${esc(teammates[me])}’s phone">
 <div class="phoneHead">${avatarButton(people.indexOf(teammates[me]),playerFace(me))}
  <span><b>${esc(teammates[me])}</b>${btn('styleTeam',`<small>${esc(teams[phoneTeam][0])}</small>${ico('edit',13)}`,'Customize team','styleLink')}</span>
  <b>${ico('clock',17)} <span class="time">${time()}</span></b>
 </div>
 ${slide(k)}
 ${phase===0 ? board(x,me) :
  `<div class="result">
   <p>${esc(x.t)}</p>
   <div class="boardHead">${ico('lock',16)} Your final answer</div>
   <strong ${teams[phoneTeam][3]?boardStyle(phoneTeam,teams[phoneTeam][3]):''}>${esc(x.answers[phoneTeam].trim()?x.answers[phoneTeam]:'No answer')}</strong>
   <small>${phase===3?'Your team has '+rank().find(t=>t.i===phoneTeam).score+' points.':phase===1?'Waiting for the host to show the boards.':'Waiting for the correct answer.'}</small>
  </div>`}
 </div>`
}
function showPlayer(me){
 activePlayer=me
 all('#players button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===me)))
 all('.device').forEach(d=>{
   d.closest('.option').classList.toggle('otherPlayer',Number(d.dataset.player)!==me)
 })
 scrollMessages()
 markSuggestions()
}
function scrollMessages(){
 all('.messages').forEach(log=>log.scrollTop=log.scrollHeight)
}
function updateActivity(){
 const x=q()
 all('.device').forEach(d=>{
   if(!$('.byline',d))return
   const me=Number(d.dataset.player)
   const other=writing && writing.from!==me
   const name=other?teammates[writing.from]:''
   const live=other && writing.place==='board'
   const by=x.author===me?'you':teammates[x.author]
   $('.byline',d).textContent=live ? name+' is typing…' : x.answers[phoneTeam] && by ? 'By '+by : ''
   $('.typing',d).textContent=other && writing.place==='msg'?name+' is typing…':''
   d.classList.toggle('liveEdit',!!live)
 })
}
function activity(from,place){
 clearTimeout(writingTimeout)
 writing=place?{from,place}:null
 updateActivity()
 if(place)writingTimeout=setTimeout(()=>activity(),1400)
}
function updateSuggestions(){
 all('.messages').forEach(log=>{
   log.innerHTML=suggestions(q(),Number(log.closest('.device').dataset.player))
 })
 scrollMessages()
 markSuggestions()
}
function markSuggestions(){
 all('.promote').forEach(el=>el.classList.toggle('used',el.dataset.answer===q().answers[phoneTeam]))
}
function setBoard(answer,me,source){
 if(phase)return
 const x=q()
 x.answers[phoneTeam]=answer
 x.author=me
 all('.boardInput').forEach(field=>{if(field!==source)field.value=answer})
 all('.mc button').forEach(b=>{
   const selected=b.textContent===answer
   b.classList.toggle('on',selected)
   b.setAttribute('aria-pressed',String(selected))
 })
 all('.clearAnswer').forEach(b=>b.hidden=!answer)
 markSuggestions()
 activity(me,source?'board':null)
}
const names={a:'Clubhouse',b:'After Hours'}
function design(k,me=0){
 const body=['tv','phone'].includes(view)?(view==='tv'?slide(k):phone(k,me)):`<div class="canvas ${view==='lobby'&&projection?'cinema':''}">${view==='lobby'&&projection?'':top(k)}<div class="work">${house()}${view==='lobby'?lobby():view==='host'?host(k):view==='edit'?editor(k):history(k)}</div></div>`
 const label=revised?'':`<div class="label"><span>${k.toUpperCase()}</span><h2>${names[k]}</h2>${btn('solo',solo?ico('compare',16)+' Compare':ico('expand',17)+' Expand',solo?'Compare both designs':'Expand '+names[k],'expand')}</div>`
 return `<section class="option ${k} ${revised||k==='b'?'rail':''}" data-key="${k}">${label}
 <div class="viewport ${view}">${body}</div></section>`
}
function fit(){
 all('.canvas').forEach(box=>{const width=box.parentElement.clientWidth;box.style.zoom=width/1024})
}
function render(){
 document.body.dataset.view=view==='join'?'phone':view
 all('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===(view==='join'?'phone':view==='lobby'&&projection?'tv':view))))
 $('#versions').innerHTML=revised?ico('compare',16)+'Compare':ico('back',16)+'Back to preview'
 const twins=view==='phone' && revised
 const layouts=revised?['a']:solo?[solo]:['a','b']
 $('#versions').hidden=['lobby','join'].includes(view)
 if(view==='join')return renderJoin()
 $('#players').hidden=!twins||teammates.length<2
 $('#players').innerHTML=teammates.map((name,i)=>btn('player:'+i,playerFace(i)+esc(name))).join('')
 $('#pair').className=twins?'twins revised'+(teammates.length===1?' onePhone':''):revised?'single revised':solo?'single':''
 $('#pair').innerHTML=twins?teammates.map((_,me)=>design('a',me)).join(''):layouts.map(k=>design(k,k==='a'||teammates.length===1?0:1)).join('')
 activity()
 showPlayer(activePlayer)
 const arrows=btn('prev',ico('back',17),'Previous question','tiny',idx===0?'disabled':'')+
    '<b class="number">'+num(idx+1)+' / '+num(qs.length)+'</b>'+
    btn('next',ico('next',17),'Next question','tiny',idx===qs.length-1?'disabled':'')
 const controls=phase?btn('again',ico('reset',16)+'Try again','','again'):timer()
 $('#deck').innerHTML=view==='phone'?`<span>Host controls</span><div class="jump">${arrows}</div>${controls}${primary()}`
   :view==='tv'?`<span>Host controls</span>${timer()}${primary()}`:''
 $('#extra').textContent=revised?'':view==='edit'?'Try a color or upload a background. Images stay in this preview.':view==='phone'?'Both designs show the same team answer.':view==='tv'?'The host controls below the slides are for this preview only.':view==='history'?'Sample game history for one friend group.':'Try Boards up, then show the answers and award points.'
 fit()
 mountLobby()
}
function newQ(i){if(i<0||i>=qs.length)return; idx=i;phase=0;running=false;seconds=24;render()}
function go(v){
 if(v==='tv'&&['join','lobby'].includes(view)){view='lobby';projection=true;render();return}
 if(v==='phone'&&['join','lobby'].includes(view)&&!live)v='join'
 if(v==='lobby'){revised=true;solo='';projection=false}
 if(v==='lobby'||v==='history')running=false
 if(v==='edit'){phase=0;running=false;seconds=24}
 view=v
 render()
}
function notify(t){$('#notice').textContent=t;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',2200)}
function modal(html,k='a'){const d=$('dialog');$('#pop').className=k;$('#pop').innerHTML=html;if(!d.open)d.showModal()}
function scores(){
 modal(`<div class="scoreEdit"><h2>Adjust scores</h2>${teams.map(([n],i)=>`<div>${teamFace(i,teams[i][3])}<b>${esc(n)}</b>${btn('dec:'+i,ico('minus'),'Subtract a point from '+esc(n))}<strong>${rank().find(t=>t.i===i).score}</strong>${btn('inc:'+i,ico('plus'),'Add a point to '+esc(n))}</div>`).join('')}${btn('done','Done','','primary')}</div>`)
}
function step(){
 running=false
 if(phase<3){phase++;render();return}
 if(idx===qs.length-1)return finalScores()
 newQ(idx+1)
}
function changeScore(i,value){q().delta??=teams.map(()=>0);q().delta[i]+=value;render()}
all('[data-view]').forEach(b=>{b.innerHTML=ico(b.dataset.view,16)+b.textContent;b.onclick=()=>go(b.dataset.view)})
$('#reset').innerHTML=ico('reset',16)+'<span>Reset demo</span>'
$('.brand').insertAdjacentHTML('afterbegin',boardMark)
$('#versions').onclick=()=>{revised=!revised;solo='';render();window.scrollTo(0,0)}
$('#reset').onclick=()=>{
 teams=demoTeams.map(t=>t.slice());teammates=demoTeammates.slice();phoneTeam=1
 guestId=null;live=null;draw=null;projection=false;room=setupRoom();historyTab='nights'
 qs=sampleGame();if(!['phone','lobby'].includes(view))view='host'
 solo='';activePlayer=0;newQ(2);notify('Demo reset')
}
$('.close').innerHTML=ico('close');$('.close').onclick=()=>$('dialog').close()
$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b)return
 const [a,v]=b.dataset.go.split(':'),k=b.closest('.option')?.dataset.key||'a',x=q(),i=Number(v)
 const me=Number(b.closest('.device')?.dataset.player)
 switch(a){
 case 'view':{
    const keepFocus=b.closest('.innav')&&b.matches(':focus-visible')
    go(v)
    if(keepFocus) $('.'+k+' .innav .active')?.focus({preventScroll:true})
    break
 }
 case 'solo':solo=solo?'':k;render();window.scrollTo(0,0);break
 case 'prev':newQ(idx-1);break
 case 'next':newQ(idx+1);break
 case 'goto':newQ(i);break
 case 'play':running=!running;render();break
 case 'clock':seconds=24;running=false;render();break
 case 'step':step();break
 case 'code':navigator.clipboard?.writeText('842 619').then(()=>notify('Sample code copied')).catch(()=>notify('Sample code 842 619'));if(!navigator.clipboard)notify('Sample code 842 619');break
 case 'color':x.swatch=i;x.bg='';render();break
 case 'default':delete x.swatch;x.bg='';render();break
 case 'photo':case 'bg':if(a==='photo'&&x.photo){x.photo='';render();return}uploadKind=a;$('#file').value='';$('#file').click();break
 case 'zoom':modal(`<img alt="Question photo" src="${x.photo}">`);break
 case 'player':showPlayer(i);break
 case 'choice':setBoard(x.choices[i],me);break
 case 'use':setBoard(b.closest('.promote').dataset.answer,me);break
 case 'erase':setBoard('',me);$('.boardInput',b.closest('.device'))?.focus();break
 case 'again':x.answers[phoneTeam]='';delete x.messages;delete x.drafts;delete x.author;newQ(idx);break
 case 'award':x.awarded??={};x.awarded[i]=!x.awarded[i];changeScore(i,x.awarded[i]?x.p:-x.p);break
 case 'adjust':scores();break
 case 'inc':case 'dec':changeScore(i,a==='inc'?1:-1);scores();break
 case 'done':$('dialog').close();break
 default:lobbyAction(a,v)
 }
})
document.addEventListener('input',e=>{
 const el=e.target,f=el.dataset.field
 if(el.dataset.rename!=null){edits[+el.dataset.rename].name=el.value;el.setCustomValidity('');return}
 if(el.name==='msg'){
   const me=Number(el.closest('.device').dataset.player)
   const x=q()
   x.drafts??=[]
   x.drafts[me]=el.value
   $('button',el.form).disabled=!el.value.trim()
   activity(me,el.value?'msg':null)
   return
 }
 if(!f)return
 if(f==='board'){
   if(el.value.includes('\n'))el.value=el.value.replace(/\n+/g,' ')
   setBoard(el.value,Number(el.closest('.device').dataset.player),el)
   return
 }
 q()[f]=f==='p'?Math.min(99,Math.max(1,Math.trunc(Number(el.value)||1))):el.value
 all('[data-field="'+f+'"]').forEach(t=>{if(t!==el)t.value=f==='p'?q().p:el.value})
 if(view==='edit')all('.option').forEach(box=>{$('.stage',box).outerHTML=slide(box.dataset.key)})
})
document.addEventListener('change',e=>{if(e.target.dataset.field==='p')e.target.value=q().p})
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='joinForm')return joinRoom(e.target)
 if(e.target.id==='guestForm')return addGuest(e.target.elements.guest)
 const form=e.target, field=form.elements.msg
 const me=Number(form.closest('.device').dataset.player)
 const text=field.value.trim()
 if(!text || phase)return
 messages(q()).push({from:me,text})
 q().drafts[me]=''
 field.value=''
 $('button',form).disabled=true
 activity()
 updateSuggestions()
 field.focus()
})
$('#file').onchange=()=>{
 const f=$('#file').files[0],x=q(),key=uploadKind
 if(!f)return
 if(!/^image\/(jpeg|webp|png)$/.test(f.type)||f.size>12582912)return notify('Choose a JPG, PNG or WebP under 12 MB.')
 const r=new FileReader()
 r.onload=()=>{let img=new Image();img.onload=()=>{x[key]=r.result;render()};img.onerror=()=>notify('Could not read this image.');img.src=r.result}
 r.readAsDataURL(f)
}
document.addEventListener('keydown',e=>{
 if(e.key==='Enter' && e.target.matches('.boardInput') && !e.isComposing){e.preventDefault();e.target.blur()}
 if(e.key==='Escape'&&solo&&!$('dialog').open){solo='';render()}
})
setInterval(()=>{if(running&&!phase){seconds--;all('.time').forEach(t=>t.textContent=time());if(!seconds)step()}},1000)
addEventListener('resize',fit)
render()
