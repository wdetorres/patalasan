// Demo identities are stable even if a team is renamed or two people swap places.
const teamNames=teams.map(t=>t[0])
const demoTeams=teams.map(t=>t.slice())
const libraryKey='patalasan.demo.nights.v1'
function sampleArchive(){
 const night=(n,date,host,members,scores)=>({
   n,date,host,winner:scores.indexOf(Math.max(...scores)),
   groups:members.map((ids,i)=>({ids,name:teamNames[i],score:scores[i]}))
 })
 return {people:['Dani','Luis','Kai','Jo','Sam','Jules','Bea','Nico','Mia','Wilson'],nights:[
   night(3,'Dec 12','Mia',[[0,1],[2,3],[4,5],[6,7]],[15,19,21,17]),
   night(2,'Nov 21','Sam',[[0,1],[5,3],[2,8],[6,7]],[13,16,12,18]),
   night(1,'Oct 16','Luis',[[0,8],[2,3],[6,4],[5,7]],[23,19,18,21])
 ]}
}
function loadNights(){
 try{
   const data=JSON.parse(localStorage.getItem(libraryKey))
   if(data?.nights?.length && data.people?.length)return data
 }catch{}
 return sampleArchive()
}
const archive=loadNights()
const {people,nights}=archive
for(const name of demoTeammates)if(!people.includes(name))people.push(name)
const nameOf=id=>esc(people[id])
const members=ids=>ids.map(nameOf).join(' &amp; ')
const keyOf=ids=>ids.slice().sort((a,b)=>a-b).join('-')
const totalPlayers=groups=>groups.reduce((n,g)=>n+g.ids.length,0)
const times=(n,word)=>n+' '+word+(n===1?'':'s')
const tally=(lineups=false)=>{
 const results=new Map()
 for(const night of nights){
  night.groups.forEach((g,i)=>{
   for(const ids of lineups?[g.ids]:g.ids.map(id=>[id])){
     const key=keyOf(ids)
     const stat=results.get(key)||{ids,wins:0,played:0,name:g.name,icon:i,look:g.look}
     stat.played++
     if(i===night.winner)stat.wins++
     results.set(key,stat)
   }
  })
 }
 return results
}
const lineupRecord=(ids,stats)=>{
 const previous=stats.get(keyOf(ids))
 if(!previous)return ids.length===1?'Solo debut':'First time together'
 return times(previous.wins,'win')+' in '+times(previous.played,'game')
}
const seededPeople=()=>nights[0].groups.flatMap(g=>g.ids)
function setupRoom(){
 const roster=seededPeople()
 return {roster,host:nights[0].hostId??9,count:Math.max(2,Math.min(4,Math.ceil(roster.length/2))),mode:'draw',avoid:false,groups:null}
}
let room=setupRoom(), draw=null, projection=false, live=null, historyTab='nights'
let liveSource,attendance,edits,swapFrom,phoneTeam=1,liveHost=9,guestId=null
const hostId=()=>view==='lobby'||view==='join'?room.host:live?liveHost:9
const shuffled=items=>{
 const a=items.slice()
 for(let i=a.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
function keepTeams(){
 const returning=new Set(room.roster)
 const groups=nights[0].groups.map(g=>({name:g.name,look:g.look,ids:g.ids.filter(id=>returning.delete(id))}))
 if(returning.size===room.roster.length)return null
 // Prioritize intact groups. Fill vacancies before adding a third teammate.
 for(const id of returning){
   const smallest=groups.reduce((a,b)=>b.ids.length<a.ids.length?b:a)
   smallest.ids.push(id)
 }
 const filled=groups.filter(g=>g.ids.length)
 if(filled.length<2)return null
 return filled
}
function chooseMode(mode){
 room.mode=mode
 room.groups=mode==='keep'?keepTeams():null
 if(mode==='keep'&&!room.groups){room.mode='draw';notify('At least two returning teams are needed.')}
 render()
}
function drawBlocks(ids,previous){
 const waiting=new Set(ids)
 const blocks=previous.map(g=>g.ids.filter(id=>waiting.delete(id))).filter(b=>b.length)
 return blocks.concat([...waiting].map(id=>[id]))
}
function drawProblem(){
 if(!room.avoid||room.mode!=='draw')return ''
 const biggest=Math.max(...drawBlocks(room.roster,nights[0].groups).map(b=>b.length))
 if(biggest<=room.count)return ''
 const fix=biggest>4?'Turn off the switch or edit the guest list.':`Use at least ${biggest} teams or turn off the switch.`
 return `${biggest} players were teammates in Game ${num(nights[0].n)}. ${fix}`
}
function repeatPair(groups){
 if(!room.avoid||room.mode!=='draw')return
 for(const group of groups){
   const shared=drawBlocks(group.ids,nights[0].groups).find(b=>b.length>1)
   if(shared)return shared.slice(0,2)
 }
}
function makeDraw(ids,count,previous=[]){
 const groups=teamNames.slice(0,count).map(name=>({name,ids:[]}))
 const lanes=groups.map((_,i)=>i)
 // Each old team gets distinct seats. Filling the shortest lanes first keeps
 // sizes within one, even when some guests are new or someone sits out.
 for(const block of shuffled(drawBlocks(ids,previous))){
   if(block.length>count)return null
   const open=shuffled(lanes).sort((a,b)=>groups[a].ids.length-groups[b].ids.length)
   shuffled(block).forEach((id,i)=>groups[open[i]].ids.push(id))
 }
 // Playback order is independent of who got paired.
 groups.forEach(g=>g.ids=shuffled(g.ids))
 const drops=[]
 for(let wave=0;wave<Math.ceil(ids.length/count);wave++){
   for(const lane of shuffled(lanes)){
     const id=groups[lane].ids[wave]
     if(id!==undefined)drops.push({id,lane,wave})
   }
 }
 return {groups,drops}
}
function layoutText(){
 const count=room.count,n=room.roster.length
 const size=Math.floor(n/count),rest=n%count
 return rest?times(rest,'team')+' of '+(size+1)+' · '+times(count-rest,'team')+' of '+size:times(count,'team')+' of '+size
}
const puckColors=['#ffe456','#ffabcf','#9cf1cd','#c6b4ff','#8de4ff','#ffb5ba','#dbf58b','#ffdf72','#fface7','#b4e5ff','#a8efd8','#cdc1ff']
function puckArt(id,custom=true){
 if(custom)id=archive.avatars?.[id]??id
 const ink='#161627', c=puckColors[id%puckColors.length]
 const eye=(x,y=0)=>`<ellipse cx="${x}" cy="${y-4}" rx="2.65" ry="5"/>`
 const happy='M-10 5Q0 19 11 5'
 const looks=[
  [eye(-8)+eye(8),happy],
  [eye(-8)+eye(8),'M-7 8q8 5 14-2 M-1-4a7 7 0 1 1-14 0a7 7 0 1 1 14 0M1-4a7 7 0 1 0 14 0a7 7 0 1 0-14 0M-1-4h2'],
  ['<ellipse cy="9" rx="5" ry="6"/>','M-14-2l6-4-6-4 M14-2L8-6l6-4'],
  [eye(-8),'M4-3Q9-11 14-3 M-7 7Q1 15 10 4'],
  ['<path d="M-17-9h34q-2 16-16 6h-2q-14 10-16-6"/>','M-6 8q7 5 13-1'],
  [eye(-8,1)+eye(8,1),'M-14-11l9 2 M14-11l-9 2 M-8 7q10 5 16-2'],
  ['<path d="M-12 4h23Q7 21-5 13Z"/>','M-14-3q5-9 10 0 M4-3q5-9 10 0'],
  [eye(-8)+eye(8),'M-8 8q9-7 16 1']
 ]
 const [eyes,mouth]=looks[id%looks.length]
 return `<circle r="23" fill="${c}"/><g fill="${ink}">${eyes}</g><path d="${mouth}" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
}
const puck=id=>`<svg class="puck" aria-hidden="true" viewBox="-25 -25 50 50" width="38" height="38">${puckArt(id)}</svg>`
function revealTeams(){
 const stats=tally(true)
 return `<div class="revealed"><div><h2>Tonight’s teams</h2><span>${room.roster.length} players</span></div>
 <div class="lineupGrid n${room.groups.length}">${room.groups.map((g,i)=>`
   <div class="lineup${g.ids.map(id=>people[id]).join(" & ").length>22?' many':''}" ${boardStyle(i,g.look)}>
    <div>${teamFace(i,g.look)} ${esc(g.name)}</div><b>${members(g.ids)}</b>
    <small>${lineupRecord(g.ids,stats)}</small>
   </div>`).join('')}</div></div>`
}
function rosterList(){
 const problem=drawProblem()
 return `<aside class="roster">
 <div class="rosterHead"><h2>In the room <span>${room.roster.length}</span></h2>${btn('attendance','Edit','Edit players','textLink',draw?'disabled':'')}</div>
 <div class="attendees">${room.roster.map(id=>`<div>${puck(id)}<b>${nameOf(id)}</b></div>`).join('')}</div>
 <div class="teamOptions">
   <h2>Team setup</h2>
   <div class="modeChoice">${[['draw','Random draw'],['keep','Keep last teams']].map(([key,label])=>btn('mode:'+key,label,'','',`aria-pressed="${room.mode===key}" ${draw?'disabled':''}`)).join('')}</div>
   ${room.mode==='draw'?`<div class="sizeChoice"><b>Teams</b>${btn('size:-1',ico('minus',17),'Fewer teams','tiny',draw||room.count===2?'disabled':'')}<strong>${room.count}</strong>${btn('size:1',ico('plus',17),'More teams','tiny',draw||room.count>=Math.min(room.roster.length,4)?'disabled':'')}</div>
   ${btn('avoid','Avoid repeat teammates<i aria-hidden="true"></i>','','avoid',`role="switch" aria-checked="${room.avoid}" aria-describedby="avoidNote" ${draw?'disabled':''}`)}
   <p id="avoidNote" class="${problem?'drawProblem':room.avoid?'':'sr'}" role="status">${problem||`Keep Game ${num(nights[0].n)} teammates apart.`}</p>`:
   `<div class="returning">${retentionNote()}</div>`}
 </div></aside>`
}
function retentionNote(){
 const old=nights[0].groups.flatMap(g=>g.ids)
 const missing=old.filter(id=>!room.roster.includes(id)), joined=room.roster.filter(id=>!old.includes(id))
 if(!missing.length&&!joined.length)return 'From Game '+num(nights[0].n)+'. Scores start at zero.'
 return [missing.length?members(missing)+' out':'',joined.length?members(joined)+' in':''].filter(Boolean).join(' · ')+'. Check the lineup before starting.'
}
function lobby(){
 const ready=!!room.groups
 const blocked=drawProblem()
 let actions
 if(draw)actions=btn('pauseDraw',ico(draw.paused?'play':'pause',16)+(draw.paused?'Resume':'Pause'),'','light')+btn('skipDraw','Show teams '+ico('right'),'','primary')
 else if(ready)actions=btn('rosterEdit',ico('settings',17)+' Edit teams','','light')+
   (room.mode==='draw'?btn('draw',ico('reset',17)+' Draw again','','redraw'):'')+
   btn('launch','Start game '+ico('right'),'','primary')
 else if(blocked&&projection)actions='<span>Last game’s teammates won’t fit.</span>'+btn('project','Edit setup','','primary')
 else actions=`<span>Hosted by ${nameOf(room.host)}</span>`+btn('draw',ico('shuffle',20)+' Draw teams','','primary',blocked?'disabled':'')
 return `<div class="lobbyBody ${projection?'projected':''}">
   <div class="lobbyLeft">
    <div class="playSpace">${ready?revealTeams():arena()}</div>
    <div class="lobbyFoot">${actions}</div>
    <span class="sr" aria-live="polite" id="announcer">${ready?'Teams ready':''}</span>
   </div>
   ${projection?'':rosterList()}
 </div>`
}
function mountLobby(){
 cancelAnimationFrame(drawFrame)
 if(!['lobby','join'].includes(view)||room.groups||!$('.machine'))return
 drawSlots()
 if(draw){
   draw.tick=performance.now()
   drawFrame=requestAnimationFrame(animateDraw)
 }
}
function editAttendance(){
 const list=attendance.available
 modal(`<div class="roomDialog"><h2>Who’s playing?</h2>
 <label class="hostPick">Host <select id="hostPick">${list.map((name,i)=>`<option value="${i}" ${attendance.host===i?'selected':''}>${esc(name)}</option>`).join('')}</select></label><p>Select 2 to 12 players. The host sits out.</p>
 <div class="guestList">${list.map((name,id)=>id===attendance.host?'':btn('guest:'+id,puck(id)+esc(name)+ico('tick',15),'','',`aria-pressed="${attendance.selected.has(id)}"`)).join('')}</div>
 <form id="guestForm"><input name="guest" aria-label="New player name" placeholder="Player name" maxlength="10" autocomplete="off" required><button aria-label="Add player">${ico('plus')}</button></form>
 <div class="dialogActions">${btn('done','Cancel','','light')}${btn('confirmGuests','Done · '+attendance.selected.size+' playing','','primary',attendance.selected.size<2?'disabled':'')}</div></div>`)
}
function addGuest(input){
 const name=input.value.trim()
 const existing=attendance.available.findIndex(n=>n.toLowerCase()===name.toLowerCase())
 if(!name||existing!==-1||attendance.selected.size>=12){
  input.setCustomValidity(!name?'Enter a name.':existing!==-1?'Choose an existing player or use a different name.':'This preview fits 12 players.')
  input.reportValidity()
  input.oninput=()=>input.setCustomValidity('')
  return
 }
 attendance.selected.add(attendance.available.length)
 attendance.available.push(name)
 editAttendance()
 $('#guestForm input').focus()
}
function editTeams(){
 const pair=repeatPair(edits)
 modal(`<div class="roomDialog"><h2>Edit teams</h2><p>${swapFrom==null?'Rename a team or tap two players to swap them.':'Swap '+nameOf(swapFrom)+' with another player.'}</p>
 ${edits.map((g,i)=>`<div class="editGroup">${teamFace(i,g.look)}<input aria-label="Team ${i+1} name" data-rename="${i}" value="${esc(g.name)}" maxlength="18">
 <div>${g.ids.map(id=>btn('swap:'+id,nameOf(id),'','',`aria-pressed="${swapFrom===id}"`)).join('')}</div></div>`).join('')}
 ${pair?`<p class="drawProblem" role="alert">${members(pair)} played together in Game ${num(nights[0].n)}. Split them up or turn off “Avoid repeat teammates” in the lobby.</p>`:''}
 <div class="dialogActions">${btn('done','Cancel','','light')}${btn('applyTeams','Done','','primary',pair?'disabled':'')}</div></div>`)
}
function beginGame(){
 liveHost=room.host
 liveSource=room.groups
 live=room.groups.map(g=>({...g,ids:g.ids.slice()}))
 teams=live.map(g=>[g.name,g.ids.map(id=>people[id]).join(' & '),0,g.look])
 // The phones preview shows the first two members of one team, preferring Jo's.
 phoneTeam=live.findIndex(g=>g.ids.includes(guestId??3)&&(guestId!==null||g.ids.length>1))
 if(phoneTeam<0)phoneTeam=Math.max(0,live.findIndex(g=>g.ids.length>1))
 const preview=live[phoneTeam].ids.slice()
 if(preview.includes(guestId))preview.unshift(...preview.splice(preview.indexOf(guestId),1))
 teammates=preview.slice(0,2).map(id=>people[id])
 activePlayer=0
 qs=qs.map(({t,a,p,photo,bg,swatch,choices})=>({t,a,p,photo,bg,swatch,choices,answers:teams.map(()=>''),tip:''}))
 projection=false
 view='host'
 newQ(0)
}
function finalScores(){
 const ranking=rank(),leaders=ranking.filter(t=>t.score===ranking[0].score)
 const tied=live&&leaders.length>1
 const rows=ranking.map(t=>{
   const content=`${teamFace(t.i,teams[t.i][3])}<b>${esc(t.name)}</b><strong>${t.score}</strong>`
   if(!tied||!leaders.includes(t))return `<div>${content}</div>`
   return `<label>${content}<input type="radio" name="tieWinner" value="${t.i}" aria-label="${esc(t.name)}"></label>`
 }).join('')
 const save=tied?btn('confirmWinner','Save to history','','primary','disabled'):btn('saveNight:'+leaders[0].i,'Save to history','','primary')
 modal(`<div class="standings"><h2>Final scores</h2>
  <fieldset class="${tied?'tied':''}">${tied?'<legend>Who won the tiebreaker?</legend>':''}${rows}</fieldset>
  ${live?save:btn('done','Close','','primary')}
  ${live?'<p class="storageNote">Teams and scores are saved in this browser.</p>':''}</div>`)
}
function saveNight(winner){
 if(!live)return
 const scores=rank()
 const groups=live.map((g,i)=>({ids:g.ids.slice(),name:g.name,look:g.look,score:scores.find(t=>t.i===i).score}))
 nights.unshift({host:people[liveHost],hostId:liveHost,n:nights[0].n+1,date:new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'}),winner,groups})
 try{localStorage.setItem(libraryKey,JSON.stringify(archive));notify('Game saved in this browser')}
 catch{notify('Storage unavailable. Saved for this tab only.')}
 live=null
 guestId=null
 room=setupRoom()
 historyTab='nights'
 $('dialog').close()
 go('history')
}
function history(){
 const nightsView=historyTab==='nights',lineups=historyTab==='lineups'
 const rows=[...tally(lineups).values()].sort((a,b)=>b.wins-a.wins || (a.wins?a.played-b.played:0) || people[a.ids[0]].localeCompare(people[b.ids[0]]))
 return `<div class="records">
 <div class="recordTabs">${[['nights','Past games'],['players','Players'],['lineups','Lineups']].map(([k,n])=>btn('records:'+k,n,'','',`aria-pressed="${historyTab===k}"`)).join('')}</div>
 ${nightsView?`<div class="nightRow recordLabels"><span>Game</span><span>Host</span><span>Winner</span><span>Score</span></div>
 ${nights.map((night,i)=>{
    const g=night.groups[night.winner]
    return btn('night:'+i,`<span>Game ${num(night.n)}<small>${esc(night.date)}</small></span><span>${esc(night.host)}</span><span>${teamFace(night.winner,g.look)}<span>${esc(g.name)}<small>${members(g.ids)}</small></span></span><span>${pts(g.score)}</span>${ico('next',16)}`,'','nightRow')
 }).join('')}`:
 `<p>${lineups?'The exact same people share a record, even if they change their team name.':'A team win counts once for each player. Hosting a game doesn’t count as playing.'}</p>
 <div class="statsRow recordLabels"><span>${lineups?'Lineup':'Player'}</span><span>Wins</span><span>Played</span><span>Win rate</span></div>
 ${rows.map((s,i)=>{
   const place=rows.findIndex(r=>r.wins===s.wins&&(!s.wins||r.played===s.played))+1
   return `<div class="statsRow"><span><small>${place}</small>${lineups?teamFace(s.icon,s.look):puck(s.ids[0])}<b>${members(s.ids)}${lineups?`<small>Last played as ${esc(s.name)}</small>`:''}</b></span><strong>${s.wins}</strong><span>${s.played}</span><span>${Math.round(100*s.wins/s.played)}%</span></div>`
 }).join('')}`}
 </div>`
}
function pastGame(i){
 const night=nights[i]
 const rows=night.groups.map((g,j)=>({...g,i:j})).sort((a,b)=>b.score-a.score||Number(b.i===night.winner)-Number(a.i===night.winner))
 modal(`<div class="roomDialog"><h2>Game ${num(night.n)}</h2><p>${esc(night.date)} · Hosted by ${esc(night.host)}</p>
 ${rows.map(g=>`<div class="snapshot">${teamFace(g.i,g.look)}<span><b>${esc(g.name)}</b><small>${members(g.ids)}</small></span>${g.i===night.winner?ico('trophy',18):''}<strong>${g.score}</strong></div>`).join('')}
 ${rows[0].score===rows[1].score?'<p>Won by tiebreaker</p>':''}
 <div class="dialogActions">${btn('done','Close','','light')}</div></div>`)
}
function lobbyAction(a,v){
 const i=Number(v)
 switch(a){
 case 'avatar':editAvatar(i);break
 case 'wear':wearAvatar(i);break
 case 'styleTeam':editLook();break
 case 'mascot':case 'ink':case 'print':pickLook(a,i);break
 case 'saveLook':saveLook();break
 case 'project':projection=!projection;render();break
 case 'mode':if(!draw&&v!==room.mode)chooseMode(v);break
 case 'avoid':
   if(draw||room.mode!=='draw')break
   room.avoid=!room.avoid
   if(room.groups&&repeatPair(room.groups)){
     room.groups=null
     notify('Draw again to separate last game’s teammates.')
   }
   render()
   $('[data-go="avoid"]').focus({preventScroll:true})
   break
 case 'size':room.count+=i;room.groups=null;render();break
 case 'attendance':attendance={available:people.slice(),host:room.host,selected:new Set(room.roster)};editAttendance();break
 case 'guest':{
   const selected=attendance.selected
   if(selected.has(i))selected.delete(i)
   else if(selected.size<12)selected.add(i)
   else return
   editAttendance()
   break
 }
 case 'confirmGuests':{
   people.splice(0,people.length,...attendance.available)
   room.host=attendance.host
   if(!attendance.selected.has(guestId))guestId=null
   const changed=keyOf(room.roster)!==keyOf([...attendance.selected])
   $('dialog').close()
   if(changed){
     room.roster=[...attendance.selected]
     room.count=Math.min(room.count,room.roster.length)
     chooseMode(room.mode)
   }
   break
 }
 case 'rosterEdit':edits=room.groups.map(g=>({...g,ids:g.ids.slice()}));swapFrom=null;editTeams();break
 case 'swap':
   if(swapFrom==null)swapFrom=i
   else{
     for(const g of edits)g.ids=g.ids.map(id=>id===i?swapFrom:id===swapFrom?i:id)
     swapFrom=null
   }
   editTeams();break
 case 'applyTeams':{
   const used=new Set()
   for(const [j,g] of edits.entries()){
     const name=g.name.trim().toLowerCase()
     if(!name||used.has(name)){
       const field=$('[data-rename="'+j+'"]')
       field.setCustomValidity('Choose a unique team name.')
       field.reportValidity()
       return
     }
     used.add(name)
   }
   room.groups=edits.map(g=>({...g,name:g.name.trim()}))
   $('dialog').close()
   render();break
 }
 case 'draw':startDraw();break
 case 'skipDraw':if(draw)finishDraw();break
 case 'pauseDraw':if(draw){draw.paused=!draw.paused;render()}break
 case 'launch':
   if(live)modal(`<div class="roomDialog"><h2>Start over?</h2><p>The current game’s unsaved answers and scores will be cleared.</p><div class="dialogActions">${btn('done','Cancel','','light')}${btn('replaceGame','Start over','','primary')}</div></div>`)
   else beginGame()
   break
 case 'replaceGame':$('dialog').close();beginGame();break
 case 'records':historyTab=v;render();break
 case 'night':pastGame(i);break
 case 'endGame':finalScores();break
 case 'confirmWinner':{
   const winner=$('input[name="tieWinner"]:checked')
   if(winner)saveNight(Number(winner.value))
   break
 }
 case 'saveNight':saveNight(i);break
 }
}
document.addEventListener('change',event=>{
 if(event.target.name==='tieWinner'){
   $('[data-go="confirmWinner"]').disabled=false
   return
 }
 if(event.target.id!=='hostPick')return
 const next=Number(event.target.value)
 if(attendance.selected.delete(next))attendance.selected.add(attendance.host)
 attendance.host=next
 editAttendance()
 $('#hostPick').focus()
})
function joinRoom(form){
 const field=form.elements.player, code=form.elements.room
 const fail=(el,message)=>{
   el.setCustomValidity(message)
   el.reportValidity()
   el.oninput=()=>el.setCustomValidity('')
 }
 if(code.value.replace(/\s/g,'')!=='842619')return fail(code,'Use room 842 619 for this preview.')
 const name=field.value.trim()
 if(!name)return fail(field,'Enter a player name.')
 const id=people.findIndex(n=>n.toLowerCase()===name.toLowerCase())
 if(id===room.host)return fail(field,'The host sits out. Choose a player.')
 if(!room.roster.includes(id)){
   if(draw||room.groups)return fail(field,'The draw has started. Choose a name in the room.')
   if(room.roster.length>=12)return fail(field,'The preview is full. Choose a name in the room.')
   guestId=id<0?people.push(name)-1:id
   room.roster.push(guestId)
 }else guestId=id
 render()
}
function renderJoin(){
 const joined=guestId!=null
 const team=room.groups?.find(g=>g.ids.includes(guestId))
 const joinedNames=room.roster.map(id=>people[id]).join(', ')
 const guest=`<div class="joinGuest">
   <div class="phoneHead">${avatarButton(guestId,puck(guestId))}<span><b>${nameOf(guestId)}</b><small>Room 842 619</small></span></div>
   <div class="playSpace">${team?revealTeams():arena()}</div>
   <h2>${team?esc(team.name):draw?'Drawing teams…':'You’re in!'}</h2>
   <p>${team?members(team.ids):esc(joinedNames)}</p>
   ${team?btn('styleTeam',ico('edit',17)+' Customize team','','light customizeTeam'):''}
   <span class="sr" aria-live="polite" id="announcer"></span></div>`
 const join=`<div class="joinIntro">
    <div>${puck(0)}${puck(1)}${puck(3)}</div>
    <h2>Friday at Wilson’s</h2>
    <span>Hosted by ${nameOf(room.host)}</span>
   </div>
   <form id="joinForm">
    <label>Room code<input inputmode="numeric" autocomplete="off" name="room" value="842 619" required maxlength="7"></label>
    <label>Your name<input name="player" list="inRoom" autocomplete="off" placeholder="Choose or enter a name" maxlength="10" required></label>
    <datalist id="inRoom">${room.roster.map(id=>`<option value="${nameOf(id)}"></option>`).join('')}</datalist>
    <p>${room.groups||draw?'Enter the name you used in the lobby.':'Joining on another device? Use the same name.'}</p>
    <button class="primary">Join room ${ico('right')}</button>
   </form>`
 $('#pair').className='single revised'
 $('#players').hidden=true
 $('#pair').innerHTML=`<section class="option a"><div class="viewport phone"><div class="device joinPhone">${joined?guest:join}</div></div></section>`
 const controls=draw?btn('skipDraw','Show teams','','primary'):team?btn('launch','Start game','','primary'):drawProblem()?btn('view:lobby','Edit setup','','primary'):btn('draw','Draw teams','','primary')
 $('#deck').innerHTML=btn('view:lobby',ico('back',16)+' Lobby','','light')+(joined?`<span>Host controls</span>${controls}`:'')
 $('#extra').textContent=''
 mountLobby()
}
