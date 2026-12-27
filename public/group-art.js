'use strict'
const groupAvatar=(value=4)=>{
 const art=typeof value==='string'?`<img alt="" src="${esc(value)}">`:face(value,inks[[0,1,2,3,3,4][value]])
 return `<span class="groupAvatar">${art}</span>`
}
const groupCover=value=>`<img alt="" class="groupCover${value?' customCover':''}" src="${esc(value||'/condo.svg')}">`

// Reframe locally. The preview canvas is also the only image we send.
function framePhoto(canvas,zoom,pic){
 const {width:w,height:h}=canvas
 const ctx=canvas.getContext('2d',{alpha:false})
 if(w===h){
  // Only the visible circle of a profile photo belongs in storage.
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,w,h)
  ctx.beginPath()
  ctx.arc(w/2,h/2,w/2,0,2*Math.PI)
  ctx.clip()
 }
 const fit=Math.max(w/pic.width,h/pic.height)
 let x=0,y=0,drag
 function paint(dx=0,dy=0){
  const scale=fit*zoom.valueAsNumber
  const width=pic.width*scale,height=pic.height*scale
  const clamp=(v,max)=>Math.min(max,Math.max(-max,v))
  x=clamp(x+dx,(width-w)/2)
  y=clamp(y+dy,(height-h)/2)
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,w,h)
  ctx.drawImage(pic,(w-width)/2+x,(h-height)/2+y,width,height)
 }
 zoom.value=1
 zoom.oninput=()=>paint()
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag=e
 }
 canvas.onlostpointercapture=()=>{drag=null}
 canvas.onpointermove=e=>{
  if(!drag||drag.pointerId!==e.pointerId)return
  const factor=w/canvas.getBoundingClientRect().width
  paint((e.clientX-drag.clientX)*factor,(e.clientY-drag.clientY)*factor)
  drag=e
 }
 canvas.onkeydown=e=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!dir)return
  e.preventDefault()
  paint(dir[0]*w/40,dir[1]*h/40)
 }
 paint()
}

function editGroupArt(slot){
 const avatar=slot==='avatar',current=friendGroup[slot]
 const choices=avatar?`<div class="groupFaces" role="group" aria-label="Group mascots">${mascots.map((name,i)=>
  `<button type="button" aria-label="${name}" aria-pressed="${current===i}" title="${name}">${groupAvatar(i)}</button>`).join('')}</div>`:''
 modal(`<div class="roomDialog artEditor">
  <h2>${avatar?'Group avatar':'Group cover'}</h2>
  <p>Only members of ${esc(friendGroup.name)} can see this.</p>
  <div class="artPreview">${avatar?groupAvatar(current):groupCover(current)}</div>
  <div class="artCrop" hidden>
   <canvas width="${avatar?240:1440}" height="${avatar?240:450}" tabindex="0" aria-label="Reposition photo with arrow keys"></canvas>
   <p>Drag the photo or use the arrow keys to move it.</p>
   <label>Zoom <input type="range" min="1" max="3" step=".01" value="1"></label>
  </div>
  ${choices}
  <input type="file" accept="image/jpeg,image/png,image/webp" hidden>
  <button type="button" class="pickPhoto light">${ico('image')} Choose a photo</button>
  ${avatar?'':'<button type="button" class="useScene textLink">Use original cover</button>'}
  <div class="dialogActions">${btn('done','Cancel','','light')}<button type="button" class="primary" disabled>Save</button></div>
 </div>`)
 const editor=$('.artEditor'),preview=$('.artPreview',editor),crop=$('.artCrop',editor)
 const canvas=$('canvas',crop),file=$('[type=file]',editor),pick=$('.pickPhoto',editor)
 const save=$('.primary',editor),reset=$('.useScene',editor),error=$('#dialogError')
 const buttons=all('.groupFaces button')
 let value=current,busy=false,bitmap
 $('dialog').addEventListener('close',()=>bitmap?.close(),{once:true})
 function refresh(){
  pick.disabled=busy
  save.disabled=busy||value===current
  if(reset){
   reset.hidden=value===null
   reset.disabled=busy
  }
  buttons.forEach((button,i)=>{
   button.disabled=busy
   button.setAttribute('aria-pressed',String(value===i))
  })
 }
 function select(next){
  error.textContent=''
  value=next
  preview.hidden=value===canvas
  crop.hidden=!preview.hidden
  if(!preview.hidden)preview.innerHTML=avatar?groupAvatar(value):groupCover(value)
  refresh()
 }
 buttons.forEach((button,i)=>button.onclick=()=>select(i))
 if(reset)reset.onclick=()=>{if(!busy)select(null)}
 pick.onclick=()=>file.click()
 file.onchange=async()=>{
  const photo=file.files[0]
  file.value=''
  if(!photo||busy)return
  busy=true
  refresh()
  try{
   if(photo.size>20000000)throw Error('Choose a photo under 20 MB.')
   if(!['image/jpeg','image/png','image/webp'].includes(photo.type))throw Error('Choose a JPG, PNG or WebP photo.')
   const pic=await createImageBitmap(photo).catch(()=>{throw Error('Couldn’t read this photo. Try another one.')})
   if(!editor.isConnected||!$('dialog').open){pic.close();return}
   bitmap?.close()
   bitmap=pic
   framePhoto(canvas,$('input',crop),pic)
   select(canvas)
   canvas.focus()
  }catch(e){if(editor.isConnected)report(e)}
  finally{busy=false;refresh()}
 }
 save.onclick=async()=>{
  if(busy)return
  busy=true
  refresh()
  save.textContent='Saving…'
  try{
   let next=value
   if(value===canvas){
    for(const quality of [.88,.75,.6,.45]){
     next=canvas.toDataURL('image/jpeg',quality)
     if(next.length<=(avatar?45000:600000))break
    }
   }
   await api('setGroupArt',{id:friendGroup.id,slot,value:next})
   friendGroup[slot]=next
   if(editor.isConnected&&$('dialog').open)closeModal()
   showGroup(friendGroup)
   $(`[data-go="groupArt:${slot}"]`)?.focus({preventScroll:true})
   notice(avatar?'Group avatar saved':'Group cover saved')
  }catch(e){report(e)}
  finally{busy=false;save.textContent='Save';refresh()}
 }
 refresh()
}
