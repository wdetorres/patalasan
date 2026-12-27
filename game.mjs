import {randomBytes} from 'node:crypto'
import {makeDraw, drawBlocks, keepTeams, shuffled} from './teams.mjs'

export const secret=()=>randomBytes(24).toString('hex')
export class GameError extends Error {}
export function check(ok,message='Invalid request.'){
 if(!ok)throw new GameError(message)
}
function text(value,max,required=true){
 check(typeof value==='string'&&value.length<=max&&(!required||value.trim()),'Check the text and try again.')
 return value.trim()
}
function integer(value,min,max){
 check(Number.isInteger(value)&&value>=min&&value<=max,'Number out of range.')
 return value
}
function identify(room,value){
 const name=text(value,14)
 let id=room.people.findIndex((n,i)=>!room.linked?.includes(i)&&n.toLowerCase()===name.toLowerCase())
 if(id<0)id=room.people.push(name)-1
 return id
}
export function newRoom(code,req,club){
 const room={
  code,hostKey:secret(),clubKey:secret(),clubName:club?.name||text(req.club,36),
  title:text(req.title,48),people:club?.people||[],avatars:club?.avatars||{},nights:club?.nights||[],
  shows:club?.shows||[],lastShow:club?.lastShow??0,
  roster:[],tokens:{},count:2,auto:true,avoid:false,mode:'draw',groups:null,draw:null,
  questions:[],status:'lobby',index:0,phase:0,version:0
 }
 if(club?.members)room.linked=club.members.flatMap(m=>m.playerId==null?[]:[m.playerId])
 room.host=identify(room,req.name)
 return room
}
function resetTeams(r){
 r.draw=null
 r.groups=null
 r.mode='draw'
 if(r.auto)r.count=Math.ceil(r.roster.length/2)
 r.count=Math.max(2,Math.min(4,r.count,r.roster.length))
}
function sameName(r,id,name){
 return r.people[id].toLowerCase()===name.toLowerCase()
}
function addPlayer(r,name,member){
 name=text(name,14)
 check(!sameName(r,r.host,name)&&(!member||member.id!==r.hostAccount),'The host sits out. Choose a player name.')
 let id=r.roster.find(i=>sameName(r,i,name))
 if(id!=null){
  check(!r.playerAccounts?.[id]||r.playerAccounts[id]===member?.id||r.playerAccounts[id]===member?.previousGuest,'That seat belongs to another player.')
 }else if(member){
  // Reuse the member's number from this room's snapshot for team draws.
  id=r.linked?.includes(member.playerId)?member.playerId:r.people.length
  r.people[id]=name
 }else id=identify(r,name)
 if(!r.roster.includes(id)){
  check(r.status==='lobby'&&!r.groups,'The teams are set. Ask the host to reopen the lobby.')
  check(r.roster.length<12,'This room already has 12 players.')
  r.roster.push(id)
  resetTeams(r)
 }
 return id
}
export function join(r,name,member){
 check(r.status!=='finished','This game has ended.')
 const id=addPlayer(r,name,member)
 check(!Object.values(r.tokens).includes(id),'That name is in use. Resume on your device or ask the host to reconnect you.')
 if(member){
  r.playerAccounts??={}
  check(!r.roster.some(i=>i!==id&&r.playerAccounts[i]&&(r.playerAccounts[i]===member.id||r.playerAccounts[i]===member.previousGuest)),'You already have a seat in this game.')
  r.playerAccounts[id]=member.id
 }
 const token=secret()
 r.tokens[token]=id
 return token
}
export function who(r,token){
 if(token===r.hostKey)return {role:'host'}
 if(token==='tv')return {role:'tv'}
 check(typeof token==='string'&&Object.hasOwn(r.tokens,token),'Please rejoin this room.')
 const me=r.tokens[token]
 return {role:'player',me,team:r.groups?.findIndex(g=>g.ids.includes(me))??-1}
}
function question(q){
 check(q&&typeof q==='object')
 const result={t:text(q.t,120),round:text(q.round,32),a:text(q.a,48,false),
  p:integer(q.p,1,99),swatch:integer(q.swatch,0,5)}
 if(q.choices){
  check(Array.isArray(q.choices)&&q.choices.length>=2&&q.choices.length<=4,'Add two to four choices.')
  result.choices=q.choices.map(c=>text(c,24))
  check(new Set(result.choices.map(c=>c.toLowerCase())).size===result.choices.length,'Use different choices.')
 }
 for(const k of ['photo','bg']){
  if(!q[k])continue
  check(typeof q[k]==='string'&&/^[0-9a-f]{48}$/.test(q[k]))
  result[k]=q[k]
 }
 return result
}
function teamStyle(g,index,groups,data){
 const name=text(data.name,18)
 check(!groups.some((other,i)=>i!==index&&other.name.toLowerCase()===name.toLowerCase()),'Another team has that name.')
 const {mascot,ink,print}=data.look||{}
 g.look={mascot:integer(mascot,0,5),ink:integer(ink,0,5),print:integer(print,0,3)}
 g.name=name
}
const emptyBoard=()=>({answer:'',author:null,messages:[]})
function openQuestion(r){
 r.phase=0
 r.clock={left:30000,end:0}
 r.awarded=[]
 r.boards=r.groups.map(emptyBoard)
}
function finish(r,winner){
 const high=Math.max(...r.groups.map(g=>g.score))
 check(r.groups[winner]?.score===high,'Choose a team tied for first.')
 const groups=r.groups.map(({name,score,look,ids})=>({name,score,look,ids}))
 const date=new Date().toISOString()
 r.nights.unshift({n:r.nights.length+1,title:r.title,date,host:r.people[r.host],hostId:r.host,groups,winner})
 if(r.friendGroup)r.resultKey=secret()
 r.status='finished'
 delete r.boards
 delete r.clock
 r.questions=[]
}
export function clubFrom(r){
 return {key:r.clubKey,name:r.clubName,people:r.people,nights:r.nights,avatars:r.avatars,shows:r.shows,lastShow:r.lastShow}
}
export function elapsed(draw,now=Date.now()){
 return draw.elapsed+(draw.paused?0:Math.max(0,now-draw.at))
}
export function act(r,user,m){
 const {op}=m
 check(r.status!=='finished','This game is already saved.')
 const host=user.role==='host'
 const player=user.role==='player'
 const playing=r.status==='playing'
 const questionNow=r.questions[r.index]
 const last=r.nights[0]?.groups||[]
 const i=m.i
 if(player){
  if(op==='avatar'){
   check(!r.draw)
   r.avatars[user.me]=integer(i,0,7)
   return
  }
  const g=r.groups?.[user.team]
  check(g&&!r.draw&&g.ids.includes(user.me),'Wait for the team draw.')
  if(op==='style')return teamStyle(g,user.team,r.groups,m)
  check(playing&&r.index===m.index&&r.phase===0,'Boards are closed for that question.')
  const board=r.boards[user.team]
  if(op==='answer'){
   check(typeof m.value==='string'&&m.value.length<=32)
   check(!m.value||!questionNow.choices||questionNow.choices.includes(m.value),'Pick one of the choices.')
   board.answer=m.value
   board.author=user.me
  }else if(op==='suggest'){
   board.messages.push({from:user.me,text:text(m.value,32)})
   board.messages=board.messages.slice(-40)
  }else check(false)
  return
 }
 check(host,'Host controls only.')
 if(op==='putQuestion'){
  check(i===r.questions.length||!playing||i>r.index,'The current question is already live.')
  integer(i,0,Math.min(99,r.questions.length))
  r.questions[i]=question(m.question)
  return
 }
 if(op==='release'){
  check(r.roster.includes(i))
  for(const [k,v] of Object.entries(r.tokens))if(v===i)delete r.tokens[k]
  return
 }
 if(!playing){
  if(r.draw){
   if(op==='revealTeams')r.draw=null
   else if(op==='pauseDraw'){
    r.draw.elapsed=elapsed(r.draw)
    r.draw.at=Date.now()
    r.draw.paused=!r.draw.paused
   }else check(false,'Finish the draw first.')
   return
  }
  switch(op){
   case 'deleteQuestion':
    r.questions.splice(integer(i,0,r.questions.length-1),1)
    break
   case 'add':
    check(!r.groups,'Reopen the lobby to add someone.')
    check(!r.roster.some(id=>sameName(r,id,text(m.name,14))),'Already in the room.')
    addPlayer(r,m.name)
    break
   case 'remove':
    check(r.roster.includes(i))
    for(const [k,v] of Object.entries(r.tokens))if(v===i)delete r.tokens[k]
    if(r.playerAccounts)delete r.playerAccounts[i]
    r.roster=r.roster.filter(id=>id!==i)
    resetTeams(r)
    break
   case 'open':resetTeams(r);break
   case 'settings':
    integer(m.count,2,Math.max(2,Math.min(4,r.roster.length)))
    if(r.count!==m.count)r.auto=false
    r.count=m.count
    r.avoid=!!m.avoid
    resetTeams(r)
    break
   case 'keep':{
    const kept=keepTeams(r,last)
    check(kept,'At least two returning teams are needed.')
    r.mode='keep'
    r.groups=kept
    break
   }
   case 'draw':{
    check(r.roster.length>=r.count,'Add more players first.')
    const plan=makeDraw(r.roster,r.count,r.avoid?last:[])
    check(plan,'Use more teams or turn off repeat avoidance.')
    if(!r.shows.length){
     r.shows=shuffled([0,1,2])
     if(r.shows.at(-1)===r.lastShow)r.shows.unshift(r.shows.pop())
    }
    r.mode='draw'
    r.lastShow=r.shows.pop()
    r.groups=plan.groups
    r.draw={drops:plan.drops,show:r.lastShow,seed:Math.floor(Math.random()*2147483646)+1,at:Date.now(),paused:false,elapsed:0}
    break
   }
   case 'lineup':{
    check(r.groups&&Array.isArray(m.groups)&&m.groups.length===r.groups.length)
    const names=new Set()
    const ids=new Set(r.roster)
    r.groups=m.groups.map((g,j)=>{
     const name=text(g.name,18)
     check(!names.has(name.toLowerCase()),'Choose different names for each team.')
     names.add(name.toLowerCase())
     check(Array.isArray(g.ids)&&g.ids.length===r.groups[j].ids.length&&g.ids.every(id=>ids.delete(id)))
     check(r.mode==='keep'||!r.avoid||!drawBlocks(g.ids,last).some(b=>b.length>1),'Those players were teammates last time.')
     return {...r.groups[j],ids:g.ids,name}
    })
    check(!ids.size)
    break
   }
   case 'launch':
    check(r.groups&&r.questions.length,'Set the teams and add at least one question first.')
    r.status='playing'
    r.groups.forEach(g=>g.score=0)
    openQuestion(r)
    break
   default:check(false,'That control is unavailable in the lobby.')
  }
  return
 }
 check(m.index===r.index&&m.phase===r.phase,'The game has moved on. Try again.')
 switch(op){
  case 'step':
   if(r.phase===3){
    check(r.index+1<r.questions.length,'No more questions.')
    r.index++
    openQuestion(r)
   }else{
    r.phase++
    r.clock.end=0
   }
   break
  case 'timer':
   check(r.phase===0)
   if(m.reset)r.clock={left:30000,end:0}
   else if(r.clock.end>Date.now())r.clock={left:r.clock.end-Date.now(),end:0}
   else r.clock.end=Date.now()+(r.clock.end?30000:r.clock.left)
   break
  case 'award':{
   integer(i,0,r.groups.length-1)
   check(r.phase===3)
   const on=r.awarded.includes(i)
   r.groups[i].score+=questionNow.p*(on?-1:1)
   r.awarded=on?r.awarded.filter(j=>j!==i):[...r.awarded,i]
   break
  }
  case 'adjust':
   integer(i,0,r.groups.length-1)
   check([1,-1].includes(m.delta))
   r.groups[i].score+=m.delta
   break
  case 'finish':finish(r,integer(i,0,r.groups.length-1));break
  default:check(false,'This action is unavailable during a game.')
 }
}

// Explicit allowlist. Never stream host credentials, private notes, future
// questions or unrevealed answers to a different role.
export function project(r,user){
 const {role,me,team}=user
 const host=role==='host'
 const now=Date.now()
 const state={role,me,team,now,code:r.code,title:r.title,host:r.host,clubName:r.clubName,
  version:r.version,status:r.status,count:r.count,mode:r.mode,avoid:r.avoid,people:r.people,
  roster:r.roster,avatars:r.avatars,groups:r.groups,index:r.index,phase:r.phase,total:r.questions.length}
 if(host){
  state.questions=r.questions
  state.claimed=Object.values(r.tokens)
 }
 if(role==='tv'||(r.friendGroup&&!host)){
  const visible=new Set([...r.roster,r.host])
  state.people=r.people.map((name,i)=>visible.has(i)?name:null)
  state.avatars=Object.fromEntries(Object.entries(r.avatars).filter(([id])=>visible.has(Number(id))))
 }
 if(r.draw)state.draw={...r.draw,elapsed:elapsed(r.draw,now)}
 if(host||(role==='player'&&!r.friendGroup))state.nights=r.nights
 if(host&&r.friendGroup)state.friendGroup=r.friendGroup
 if(r.status==='finished'){
  state.result=r.nights[0]
  if(r.friendGroup&&role==='player')state.groupResult=true
  if(host&&!r.friendGroup)state.clubKey=r.clubKey
 }
 if(r.status==='playing'){
  const {a,...clue}=r.questions[r.index]
  state.question=r.phase===3?{...clue,a}:clue
  state.clock=r.clock
  state.awarded=r.awarded
  if(role==='player')state.board=r.boards[team]
  if(r.phase>=2)state.answers=r.boards.map(b=>b.answer)
  if(host)state.written=r.boards.filter(b=>b.answer.trim()).length
 }
 return state
}
