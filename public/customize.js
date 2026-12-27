// Personal avatars are tied to player IDs. Team looks belong to one lineup
// for one night. Changing either never changes the key used to count a win.
const inks=[...colors,'#82ddff','#ccf574']
const inkNames=['Yellow','Lilac','Mint','Pink','Sky blue','Lime']
const mascots=['Sunny','Flower','Grump','Triangle','Cat','Ghost']
const prints=['Solid','Dots','Grid','Checks']
const expressions=['Smiley','Glasses','Shocked','Wink','Shades','Smirk','Laugh','Worried']
const inkOf=(i,look)=>inks[look?.ink]||inks[i]
const teamFace=(i,look)=>face(look?.mascot??i,inkOf(i,look))
const boardStyle=(i,look)=>`style="--team:${inkOf(i,look)}" data-print="${prints[look?.print]||'Solid'}"`
const avatarButton=(id,art)=>btn('avatar:'+id,art,'Change '+esc(people[id])+'’s avatar','portrait',draw?'disabled':'')
let styling
function editAvatar(id){

 const current=room.avatars?.[id]??id
 modal(`<div class="roomDialog closet avatarPicker"><h2>Your avatar</h2>
  <p>Just for ${nameOf(id)}. Tap a face to wear it.</p>
  <div>${expressions.map((name,i)=>btn('wear:'+i,`<svg viewBox="-25 -25 50 50" aria-hidden="true">${puckArt(i,false)}</svg>`,name,'',`aria-pressed="${current===i}"`)).join('')}</div>
  </div>`)
}
function editLook(){
 const i=room.team, {name,ids,look}=room.groups[i]
 styling={i,look:{mascot:i,ink:i,print:0,...look}}
 const choices=(key,names)=>`<div class="picker ${key}">${names.map((label,j)=>btn(key+':'+j,'',label,'',`aria-pressed="${j===styling.look[key]}"`)).join('')}</div>`
 modal(`<div class="roomDialog closet teamPicker">
   <h2>Customize team</h2>
   <div class="uniform">
     <div class="emblem"></div>
     <div><strong>${esc(name)}</strong><span>${members(ids)}</span></div>
   </div>
   <label>Team name<input id="clubName" value="${esc(name)}" maxlength="18" autocomplete="off" required></label>
   <fieldset><legend>Mascot</legend>${choices('mascot',mascots)}</fieldset>
   <fieldset><legend>Board color</legend>${choices('ink',inkNames)}</fieldset>
   <fieldset><legend>Pattern</legend>${choices('print',prints)}</fieldset>
   <div class="dialogActions">${btn('done','Cancel','','light')}${btn('saveLook','Save for team','','primary')}</div>
 </div>`)
 const input=$('#clubName')
 input.oninput=()=>{
   input.setCustomValidity('')
   $('.uniform strong').textContent=input.value.trim()||'Team name'
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)saveLook()}
 paintLook()
}
function paintLook(){
 const {i,look}=styling
 const preview=$('.uniform')
 preview.style.setProperty('--team',inkOf(i,look))
 preview.dataset.print=prints[look.print]
 $('.emblem').innerHTML=teamFace(i,look)
 all('.picker.mascot button').forEach((button,j)=>button.innerHTML=face(j,inkOf(i,look)))
 all('.picker.ink button').forEach((button,j)=>button.innerHTML=`<i style="--team:${inks[j]}"></i>`)
 all('.picker.print button').forEach((button,j)=>button.innerHTML=`<i ${boardStyle(i,{...look,print:j})}></i>`)
}
function pickLook(key,index){
 styling.look[key]=index
 all('.picker.'+key+' button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
 paintLook()
}

async function saveLook(){
 const input=$('#clubName')
 if(!input.reportValidity())return
 if(room.team!==styling.i)throw Error('Your team has changed. Reopen the editor.')
 await send('style',{name:input.value.trim(),look:styling.look})
 closeModal()
}
