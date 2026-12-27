// Bunutan only plays back a draw. All the motion follows a single clock so
// pausing, projecting and rejoining pick up at the same point.
const laneX=(i,n)=>24+(i+.5)*712/n
const homeX=id=>laneX(room.roster.indexOf(id),room.roster.length)
const mix=(a,b,p)=>a+(b-a)*p
const unit=p=>Math.max(0,Math.min(1,p))
const ease=p=>p*p*(3-2*p)
const arc=p=>4*p*(1-p)
const pose=(el,x,y,angle=0)=>el.setAttribute('transform',`translate(${x} ${y}) rotate(${angle})`)
function moveFace(ball,x,y,angle,size,squash=1){
 pose(ball,x,y)
 ball.firstElementChild.setAttribute('transform',`rotate(${angle}) scale(${size/squash} ${size*squash})`)
 // Fade the name on entry so the newly filled team stays legible.
 ball.lastElementChild.setAttribute('opacity',unit((395-y)/38))
}
function arena(){
 const n=room.count, show=draw?.show||pegShow
 const slots=teamNames.slice(0,n).map((name,i)=>{
   const w=712/n-7
   return `<g transform="translate(${laneX(i,n)} 403)">
     <rect x="${-w/2}" width="${w}" height="107" rx="16" fill="${colors[i]}"/>
     <g class="slot" data-lane="${i}"></g>
   </g>`
 }).join('')
 const balls=room.roster.map((id,i)=>{
   const {x,y}=show.spawn(id)
   const font=Math.min(20,1050/room.roster.length/Math.max(4,people[id].length))
   return `<g data-ball="${id}" transform="translate(${x} ${y})">
    <g transform="rotate(${i%2?10:-9}) scale(${room.roster.length>10?1:1.15})">${puckArt(id)}</g>
    ${show===raceShow?runningShoes:''}
    <text y="49" text-anchor="middle" font-size="${Math.max(14,font)}" fill="white" font-weight="700" stroke="${show.color}" stroke-width="5" paint-order="stroke">${nameOf(id)}</text>
   </g>`
 }).join('')
 return `<svg class="machine" style="background:${show.color}" data-show="${show.name}" viewBox="0 0 760 496" aria-label="Bunutan, ${draw?show.name+', ':''}${layoutText()}" role="img">
   <text x="30" y="59" fill="white" class="machineTitle">Bunutan</text>
   ${draw?`<text x="238" y="53" font-size="22" fill="white" font-weight="650">${show.name}</text>`:''}
   <text id="drawCount" x="730" y="53" text-anchor="end" font-size="22" fill="white" font-weight="650">${draw?'':layoutText()}</text>
   ${show.scene()}
   ${slots}<g>${balls}</g>
   ${show.foreground||''}
 </svg>`
}
function drawSlots(){
 const n=room.count
 all('.slot').forEach(el=>{
   const i=+el.dataset.lane, ids=draw?draw.landed[i]:[]
   const position=ids.length?25:66
   const size=ids.length?17:35
   const badge=face(i).replace('width="42" height="42"',`width="${size}" height="${size}" x="${-size/2}" y="${ids.length?5:10}"`)
   const names=ids.map(id=>people[id]).join(' + ')
   const fontSize=Math.min(24,(712/n-30)/Math.max(1,names.length)*1.85)
   const lines=fontSize<15?[ids.slice(0,Math.ceil(ids.length/2)),ids.slice(Math.ceil(ids.length/2))].map(row=>row.map(id=>people[id]).join(' + ')):[names]
   el.innerHTML=`${ids.length?'':badge}<text y="${position}" text-anchor="middle" font-size="${ids.length?17:18}" font-weight="680">${esc(teamNames[i])}</text>`+
    lines.map((row,j)=>`<text text-anchor="middle" y="${lines.length===1?63:50+j*22}" font-size="${Math.min(24,(712/n-26)/Math.max(1,row.length)*1.72)}" font-weight="800">${esc(row)}</text>`).join('')
 })
}

// The pegboard. A little hop before each release, then increasingly quick
// rebounds. Save the route once so a pause cannot change a bounce.
const pegX=(row,col)=>row%2?64+col*79:103.5+col*79
const pegY=row=>219+row*46
const pegShow={
 name:'Peg drop',color:'#3149f5',
 spawn:id=>({x:homeX(id),y:120+(room.roster.indexOf(id)%2?13:-9)}),
 scene(){
  const pegs=Array.from({length:4},(_,row)=>Array.from({length:row%2?9:8},(_,col)=>
    `<circle data-peg="${row}-${col}" cx="${pegX(row,col)}" cy="${pegY(row)}" r="6" fill="#fff" opacity=".78"/>`).join('')).join('')
  return `<g>${pegs}</g>
   <g fill="none" stroke="#8a9eff" stroke-linecap="round" stroke-width="12">
    <path d="M25 202l22 22m688-22-22 22M25 296l22 22m688-22-22 22"/>
   </g>`
 },
 prepare(drops){
  let start=0
  drops.forEach((drop,i)=>{
   const last=drops.length-1
   if(i)start+=i===last?160:i===last-1?2260:drop.wave===drops[i-1].wave?760:1240
   const home=this.spawn(drop.id), points=[home]
   for(let row=0;row<4;row++){
     const target=mix(home.x,drop.goal,(row+1)/5)+(drawRandom()-.5)*(row===3?120:250)
     const col=Math.min(row%2?8:7,Math.max(0,Math.round((target-pegX(row,0))/79)))
     points.push({x:pegX(row,col),y:pegY(row)-32,peg:row+'-'+col})
   }
   points.push({x:drop.goal,y:414})
   Object.assign(drop,{start,end:start+2150,points})
  })
 },
 move(ball,drop,local){
   const beats=[0,540,1000,1410,1790,2150]
   const segment=beats.findIndex(ms=>ms>local)-1
   const p=(local-beats[segment])/(beats[segment+1]-beats[segment])
   const a=drop.points[segment],b=drop.points[segment+1]
   if(a.peg && drop.hit!==segment){
     drop.hit=segment
     const peg=$('[data-peg="'+a.peg+'"]')
     peg.animate([{r:'14px',fill:'#ffe356'},{r:'6px',fill:'#fff'}],{duration:310})
   }
   const x=mix(a.x,b.x,p), y=mix(a.y,b.y,p)-[36,45,38,31,25][segment]*arc(p)
   const tilt=Math.sign(b.x-a.x)*arc(p)*(Math.abs(b.x-a.x)>150?360:40)
   moveFace(ball,x,y,tilt,1.12,1-.2*unit(1-p*7)+.06*Math.sin(p*Math.PI))
 }
}

// A prize crane. The magnet sometimes sails past the destination, then
// doubles back. The jaws move independently of the face and its name.
const clawShow={
 name:'Claw machine',color:'#6633bc',
 spawn:id=>({x:homeX(id),y:294}),
 scene(){
  const shadows=room.roster.map(id=>`<ellipse cx="${homeX(id)}" cy="320" rx="27" ry="6" fill="#390f83"/>`).join('')
  return `<rect x="23" y="82" width="714" height="15" rx="7" fill="#3f188e"/>
   <path stroke="#b795ff" stroke-width="5" stroke-linecap="round" d="M30 87h700"/>
   <path d="M0 300H760V380H0Z" fill="#5825af"/>${shadows}
   <path stroke="#bd9bff" stroke-dasharray="10 20" stroke-width="5" stroke-linecap="round" d="M0 373h760"/>`
 },
 foreground:`<g id="crane" stroke-linecap="round" stroke-linejoin="round">
    <path id="cord" stroke="#241541" stroke-width="8"/>
    <rect x="-32" width="64" y="-11" height="23" rx="9" fill="#ffb2d7" stroke="#241541" stroke-width="4"/>
    <path d="M-20 0h.1 M20 0h.1" stroke-width="6" stroke="#241541"/>
    <g id="grip">
     ${[-1,1].map(s=>`<g transform="scale(${s} 1)"><g class="jaw" fill="none">
       <path d="M10 0L34 25 34 48 19 61" stroke-width="13" stroke="#241541"/>
       <path d="M10 0L34 25 34 48 19 61" stroke-width="6" stroke="white"/>
     </g></g>`).join('')}
     <rect x="-25" y="-11" width="50" height="24" rx="9" fill="#ffdf49" stroke="#241541" stroke-width="4"/>
     <path d="M-9 -2v4M9 -2v4" stroke="#241541" stroke-width="5"/>
    </g>
   </g>`,
 prepare(drops){
  let start=0
  drops.forEach((d,i)=>{
   const fake=i===drops.length-2 || drawRandom()<.2
   const release=start+(fake?1830:1280)
   const from=i?drops[i-1].goal:380
   const feint=fake?d.goal+(d.goal<380?1:-1)*712/room.count:d.goal
   Object.assign(d,{start,from,feint,release,end:release+385})
   start=release
  })
 },
 grip(d,t){
   const home=homeX(d.id), to=ms=>ease(unit(ms))
   const take=to((t-170)/240), rise=to((t-490)/260), carry=to((t-610)/610)
   const feint=d.feint!==d.goal?to((t-1320)/420):0
   const x=mix(mix(mix(d.from,home,to(t/290)),d.feint,carry),d.goal,feint)
   const y=181+113*(take-rise)-19*arc(carry)-9*arc(feint)
   const swing=(Math.sign(home-d.feint)*arc(carry)+Math.sign(d.feint-d.goal)*arc(feint))*14
   return {x,y,swing}
 },
 props(t){
   const d=draw.drops.find(drop=>t<drop.release)||draw.drops.at(-1)
   const time=t-d.start
   const {x,y,swing}=this.grip(d,time)
   pose($('#crane'),x,89)
   $('#cord').setAttribute('d',`M0 0V${y-128}`)
   pose($('#grip'),0,y-128,swing)
   const open=1-ease(unit((time-320)/145))+ease(unit((t-d.release+100)/100))
   for(const jaw of all('.jaw'))jaw.setAttribute('transform',`rotate(${-18*open} 10 0)`)
 },
 move(ball,d,time){
   const {x,y,swing}=this.grip(d,time)
   const fall=unit((d.start+time-d.release)/385)
   const squeeze=arc(unit((time-370)/210))
   moveFace(ball,x-39*Math.sin(swing*Math.PI/180),mix(y,414,fall*fall),swing+fall*18,1.12,1-.14*squeeze+.13*fall)
 }
}

// Zoomies. One heat per pass, with staggered sprints and a very eager dog.
const runningShoes=`<g class="shoes" fill="white" stroke="#132a27" stroke-width="3" stroke-linecap="round">
 <path d="M0 20v11q16-1 11 7h-16v-5l3-2V20Z"/>
 <path d="M0 20v11q16-1 11 7h-16v-5l3-2V20Z"/>
</g>`
const pup=`<g id="pup" stroke="#1d1c2c" stroke-linecap="round" stroke-width="4" fill="#ffdf76">
 <path d="M-77 11h-25m24 13h-11m24-29h-23" stroke="white" opacity=".75"/>
 <path id="tail" d="M-35 9Q-70 6-69-19Q-66-31-55-13Q-48-5-28-6Z"/>
 <g id="legs">${[-30,25].map(x=>`<g transform="translate(${x} 10)">
  <path fill="#bd8327" d="M-8 0v27q8 10 21 2q4-6-5-9V0Z"/>
  <path d="M-8 0v27q8 10 21 2q4-6-5-9V0Z"/></g>`).join('')}</g>
 <rect x="-50" y="-15" width="93" height="43" rx="22"/>
 <path d="M-27-13q-5 21 11 20Q0 6-2-13Z" fill="#1d1c2c"/>
 <g id="dogHead">
  <path d="M16 7l30 5" stroke="#fa6087" stroke-width="12"/>
  <circle cx="40" cy="16" r="6" fill="white"/>
  <path d="M7-16q-1-30 26-29q21-1 26 22l16 1Q86 2 55 6H29Q10 5 7-16Z"/>
  <path id="ear" d="M18-37C12-57-29-51-29-34Q-29-19 7-17Q22-17 18-37Z" fill="#1d1c2c"/>
  <ellipse cx="45" cy="-25" rx="4" ry="7" fill="#1d1c2c" stroke="none"/>
  <ellipse cx="73" cy="-19" rx="8" ry="7" fill="#1d1c2c"/>
  <path d="M39-9Q46 4 61 0" fill="none"/>
  <path d="M46-2q-3 20 9 19Q66 16 59 0Z" fill="#ff83ae" stroke-width="3"/>
 </g>
</g>`
const raceShow={
 name:'Zoomies',color:'#006751',
 spawn:()=>({x:-240,y:220}),
 scene(){
  return `<defs><pattern id="checks" patternUnits="userSpaceOnUse" width="24" height="24"><path d="M0 0h12v12H0Zm12 12h12v12H12Z" fill="white"/></pattern></defs>
   <path d="M0 76h760v308H0Z" fill="#007b5c"/>
   <path d="M0 76h760M0 384h760" stroke="#8eeaca" stroke-width="4"/>
   <path d="M0 153h760M0 230h760M0 307h760" stroke="white" stroke-width="3" opacity=".42" stroke-dasharray="18 15"/>
   <rect x="612" y="78" width="24" height="304" fill="url(#checks)" opacity=".75"/>
   ${pup}`
 },
 prepare(drops){
  let start=0
  for(let wave=0;wave<=drops.at(-1).wave;wave++){
   const heat=drops.filter(d=>d.wave===wave)
   const tracks=shuffled(heat.map((_,i)=>i))
   heat.forEach((d,i)=>{
     const track=tracks[i], y=223+(track-(heat.length-1)/2)*77
     const sprint=1850+i*495
     Object.assign(d,{start,y,track,sprint,end:start+sprint+735})
   })
   start=heat.at(-1).end+160
  }
 },
 runX(d,t){
   const p=unit(t/d.sprint)
   // A quick entrance, a few changes of lead, then a dash over the line.
   return -72+245*ease(unit(t/460))+451*p+arc(p)*(65*Math.sin(9*p+d.track*2)+50*(d.track%2))
 },
 props(t){
   const heat=draw.drops.filter(d=>t>=d.start&&t<d.end)
   if(!heat.length){pose($('#pup'),950,220);return}
   const tail=heat.at(-1), local=t-tail.start
   const closing=ease(unit((local-tail.sprint)/675))
   const behind=Math.min(...heat.map(d=>this.runX(d,local)))
   const beat=local/52, stride=Math.sin(beat)
   pose($('#pup'),mix(behind-136,916,closing),232+17*Math.sin(local/325)-9*stride*stride,5*stride)
   $('#tail').setAttribute('transform',`rotate(${24*stride} -37 4)`)
   $('#ear').setAttribute('transform',`rotate(${18*Math.cos(beat)} 15 -30)`)
   pose($('#dogHead'),0,3*stride,3*stride)
   all('#legs path').forEach((leg,i)=>leg.setAttribute('transform',`rotate(${(i===0||i===3?1:-1)*stride*57})`))
 },
 move(ball,d,t){
   const p=unit((t-d.sprint)/735), jump=arc(p), stride=Math.sin(t/47+d.track)
   const x=mix(this.runX(d,t),d.goal,p),y=mix(d.y-5*stride*stride,414,p)-jump*Math.min(185,d.y-96)
   moveFace(ball,x,y,p?360*ease(p):stride*9,1.08)
   const label=ball.lastElementChild
   label.setAttribute('x',p?0:36)
   label.setAttribute('y',p?-34:6)
   label.setAttribute('text-anchor',p?'middle':'start')
   label.setAttribute('font-size',Math.min(23,174/people[d.id].length))
   const shoes=ball.children[1]
   shoes.setAttribute('transform',`scale(${1-unit(p*6)})`)
   shoes.firstElementChild.setAttribute('transform',`rotate(${stride*54} 0 19)`)
   shoes.lastElementChild.setAttribute('transform',`rotate(${-stride*54} 0 19)`)
 }
}

function animateDraw(now){
 if(!draw||!$('.machine'))return
 if(!draw.paused)draw.elapsed+=Math.max(0,now-draw.tick)
 draw.tick=now
 let done=0,changed=false
 const t=draw.elapsed
 draw.show.props?.(t)
 for(const drop of draw.drops){
   const ball=$('[data-ball="'+drop.id+'"]')
   if(t<drop.start)continue
   if(t>=drop.end){
     done++
     ball.style.visibility='hidden'
     if(!drop.landed){
       drop.landed=true
       draw.landed[drop.lane].push(drop.id)
       const tray=$('[data-lane="'+drop.lane+'"]').parentElement.firstElementChild
       tray.animate([{transform:'translateY(0)'},{transform:'translateY(10px)'},{transform:'translateY(0)'}],{duration:260})
       changed=true
       $('#announcer').textContent=people[drop.id]+' joins '+teamNames[drop.lane]
     }
     continue
   }
   draw.show.move(ball,drop,t-drop.start)
   if(!ball.hasAttribute('data-falling')){
     ball.setAttribute('data-falling','')
     ball.parentNode.append(ball)
   }
 }
 if(changed)drawSlots()
 const status=$('#drawCount')
 const remaining=draw.drops.length-done
 const label=draw.paused?'Paused':remaining===2?'Last two!':done+' / '+room.roster.length+' landed'
 if(status.textContent!==label)status.textContent=label
 if(!remaining&&t>=draw.drops.at(-1).end+450)return finishDraw()
 if(!draw.paused)drawFrame=requestAnimationFrame(animateDraw)
}

let draw=null,drawFrame,randomState
// One shared seed makes the animation follow the same path on all screens.
function drawRandom(){
 randomState=(randomState*16807)%2147483647
 return randomState/2147483647
}
function shuffled(list){
 const result=list.slice()
 for(let i=result.length-1;i>0;i--){
  const j=Math.floor(drawRandom()*(i+1))
  ;[result[i],result[j]]=[result[j],result[i]]
 }
 return result
}
function prepareDraw(){
 cancelAnimationFrame(drawFrame)
 draw=null
 if(!room.draw)return
 const plan=room.draw
 randomState=plan.seed
 draw={...plan,elapsed:plan.elapsed+(plan.paused?0:performance.now()-receivedAt),
  show:[pegShow,clawShow,raceShow][plan.show],landed:room.groups.map(()=>[]),
  drops:plan.drops.map(d=>({...d,goal:laneX(d.lane,room.count)}))}
 draw.show.prepare(draw.drops)
 draw.tick=performance.now()
}
function mountDraw(){
 if(!$('.machine'))return
 drawSlots()
 if(!draw)return
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
  $('.machine').outerHTML=revealTeams()
  if(room.role==='host')finishDraw()
  return
 }
 drawFrame=requestAnimationFrame(animateDraw)
}
function finishDraw(){
 if(room.role==='host')send('revealTeams').catch(report)
 else if($('.machine'))$('.machine').outerHTML=revealTeams()
}
