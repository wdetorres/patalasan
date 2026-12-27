const palette=['#3149f5','#fde34e','#532599','#006355','#ffacd3','#1a1922']
const colorNames=['Blue','Yellow','Violet','Green','Pink','Black']
function slide(q,phase=0,idx=room.index,total=room.total){
 const phone=room.role==='player'
 const dark=q.bg||![1,4].includes(q.swatch)
 const background=q.bg?`background-image:linear-gradient(#090819a6,#090819a6),url(/media/${q.bg})`:''
 const choices=phase===0&&q.choices&&!phone
 const art=q.photo?`<button class="clue" data-go="zoom" aria-label="Enlarge photo"><img src="/media/${q.photo}" alt="Question photo">${ico('expand')}</button>`:q.bg?'':`<div class="boardArt">${boardMark}</div>`
 const mode=q.t.length>76?'long':q.t.length>46?'mid':''
 const dots=total<=16?Array.from({length:total},(_,i)=>`<i class="${i<=idx?'lit':''}"></i>`).join(''):''
 const content=[
  ()=>`<div class="question ${mode} ${q.bg&&!q.photo?'pan':''}"><span>${esc(q.t||'Your question goes here')}</span>${art}</div>
   ${choices?`<div class="options">${q.choices.map((c,i)=>`<div><b>${'ABCD'[i]}</b>${esc(c)}</div>`).join('')}</div>`:''}`,
  ()=>`<div class="freeze">${ico('boards',70)}Boards up!</div>`,
  ()=>`<div class="answers count${room.groups.length}">${room.groups.map((g,i)=>`<div ${boardStyle(i,g.look)}>${teamFace(i,g.look)}<span>${esc(g.name)}<strong class="${room.answers[i].length>17?'lengthy':''}">${esc(room.answers[i].trim()?room.answers[i]:'No answer')}</strong></span></div>`).join('')}</div>`,
  ()=>`<div class="correct"><small>Correct answer</small><b>${esc(q.a||'Host’s call')}</b></div>`
 ]
 return `<div class="stage"><div class="slide phase${phase} ${choices?'choices':''}" style="--field:${palette[q.swatch]};--poster:${dark?'#ffeb58':'#17171c'};--ink:${dark?'#fff':'#17171c'};${background}">
 <div class="slideTop"><b>${esc(q.round||'Round 1')}${phase?`<em></em> ${['','Boards up','Team answers','Answer'][phase]}`:''}</b><b>${pts(q.p)}</b></div>
 ${content[phase]()}
 <div class="slideFoot"><span>${num(idx+1)} <small>/ ${num(total)}</small></span><div class="dots">${dots}</div>${room.role==='tv'&&!phase?'<b class="time"></b>':''}</div>
 </div></div>`
}
function fitSlide(){
 const adjust=(el,box)=>{
  if(!el||!box)return
  el.style.fontSize=''
  let size=parseFloat(getComputedStyle(el).fontSize)
  while(size>8&&(el.scrollHeight>box.clientHeight+1||el.scrollWidth>box.clientWidth+1)){
   size-=.6
   el.style.fontSize=size+'px'
  }
 }
 adjust($('.question>span'),$('.question'))
 adjust($('.correct b'),$('.correct'))
}
window.addEventListener('resize',fitSlide)
let draft,editIndex=0,dirty=false,uploading=false
function openQuestion(i){
 const old=room.questions.at(-1)
 editIndex=i
 draft=structuredClone(room.questions[i]||{t:'',a:'',round:old?.round||'Round 1',p:old?.p||1,swatch:0})
 if(draft.choices)while(draft.choices.length<4)draft.choices.push('')
 dirty=false
}
function draftPreview(){
 const choices=draft.choices?.filter(c=>c.trim())
 return slide({...draft,choices:choices?.length?choices:null},0,editIndex,Math.max(room.total,editIndex+1))
}
function editor(){
 if(!draft)openQuestion(room.status==='playing'?room.total:0)
 const item=(key,label,max)=>`<label>${label}<input name="${key}" data-field="${key}" maxlength="${max}" value="${esc(draft[key])}" ${key==='round'?'required':''}></label>`
 const tab=btn('new',ico('plus',19),'New question','newSlide',room.total>=100?'disabled':'')
 return `<div class="editBody"><div class="left">
 ${draftPreview()}
 <div class="slideNav">${room.questions.map((q,i)=>btn('question:'+i,num(i+1),'Question '+(i+1),i===editIndex?'chosen':'',`style="--sw:${palette[q.swatch]}" ${room.status==='playing'&&i<=room.index?'disabled':''}`)).join('')}${tab}</div>
 <div class="swatches">${palette.map((c,i)=>btn('swatch:'+i,'',colorNames[i]+' background','swatch '+(!draft.bg&&draft.swatch===i?'chosen':''),`style="--sw:${c}"`)).join('')}
 ${btn('background',ico('image',18),'Upload slide background','swatch upload')}
 ${draft.bg?btn('clearBg','Remove image','','textLink'):''}</div>
 <p class="hint">Background for this slide</p>
 </div>
 <form class="settings" id="editor">
 <h3>Question ${editIndex+1}</h3>
 <div class="fields">${item('round','Round',32)}<label>Points<input type="number" name="p" data-field="p" min="1" max="99" value="${draft.p}" required></label></div>
 <label>Prompt<textarea name="t" data-field="t" placeholder="What do you want to ask?" rows="3" maxlength="120" required>${esc(draft.t)}</textarea></label>
 <div class="modeChoice">${['Type an answer','Multiple choice'].map((label,i)=>btn('kind:'+i,label,'','',`aria-pressed="${!!draft.choices===!!i}"`)).join('')}</div>
 ${draft.choices?`<div class="choiceEditor">${draft.choices.map((c,i)=>`<input aria-label="Choice ${i+1}" data-choice="${i}" maxlength="24" value="${esc(c)}" placeholder="${'ABCD'[i]}${i>1?' (optional)':''}" ${i<2?'required':''}>`).join('')}</div>`:''}
 ${item('a','Answer for the reveal',48)}
 <input type="file" id="image" accept="image/png,image/webp,image/jpeg" hidden>
 <div class="editorActions">${btn('photo',ico('image',17)+(draft.photo?' Remove photo':' Add photo'),'','light')}
 <button type="submit" class="primary">Save question</button></div>
 ${room.total>editIndex&&room.status==='lobby'?btn('delete','Delete question','','danger'):''}
 </form></div>`
}
function redrawDraft(){
 $('.editBody .stage').outerHTML=draftPreview()
 fitSlide()
}
function canDiscard(){
 return !dirty||confirm('Discard unsaved question changes?')
}
function updateDraft(el){
 if(el.dataset.choice!==undefined)draft.choices[Number(el.dataset.choice)]=el.value
 else if(el.dataset.field)draft[el.dataset.field]=el.dataset.field==='p'?Number(el.value):el.value
 else return
 dirty=true
 redrawDraft()
}
async function saveDraft(){
 if(uploading)throw Error('Wait for the photo to finish uploading.')
 const question={...draft}
 if(draft.choices)question.choices=draft.choices.map(x=>x.trim()).filter(Boolean)
 await send('putQuestion',{i:editIndex,question})
 openQuestion(editIndex)
 render()
 notice('Question saved')
}
async function putPhoto(file,key){
 if(!file)return
 uploading=true
 const target=draft
 try{
  if(file.size>20000000)throw Error('Choose a photo under 20 MB.')
  const pic=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1600/Math.max(pic.width,pic.height))
  canvas.width=Math.max(1,Math.round(pic.width*scale))
  canvas.height=Math.max(1,Math.round(pic.height*scale))
  canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height)
  pic.close()
  const {id}=await api('upload',{...session,image:canvas.toDataURL('image/jpeg',.86)})
  if(draft===target){
   draft[key]=id
   dirty=true
   render()
  }
 }finally{uploading=false}
}
async function editAction(action,i){
 switch(action){
  case 'new':case 'question':
   if(!canDiscard())return
   openQuestion(action==='new'?room.total:i)
   break
  case 'delete':
   if(!confirm('Delete this question?'))return
   await send('deleteQuestion',{i:editIndex})
   openQuestion(Math.max(0,editIndex-1))
   break
  case 'swatch':draft.swatch=i;delete draft.bg;dirty=true;break
  case 'kind':
   if(i)draft.choices??=['','','','']
   else delete draft.choices
   dirty=true
   break
  case 'clearBg':delete draft.bg;dirty=true;break
  case 'photo':case 'background':
   if(action==='photo'&&draft.photo){delete draft.photo;dirty=true;break}
   $('#image').onchange=e=>putPhoto(e.target.files[0],action==='photo'?'photo':'bg').catch(report)
   $('#image').click()
   return
 }
 render()
}
