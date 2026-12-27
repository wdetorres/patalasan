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
function records(){
 const nightsView=historyTab==='nights',lineups=historyTab==='lineups'
 const rows=[...tally(lineups).values()].sort((a,b)=>b.wins-a.wins || (a.wins?a.played-b.played:0) || people[a.ids[0]].localeCompare(people[b.ids[0]]))
 return `<div class="records">
 <div class="recordTabs">${[['nights','Past games'],['players','Players'],['lineups','Lineups']].map(([k,n])=>btn('records:'+k,n,'','',`aria-pressed="${historyTab===k}"`)).join('')}</div>
 ${nightsView?`<div class="nightRow recordLabels"><span>Game</span><span>Host</span><span>Winner</span><span>Score</span></div>
 ${nights.map((night,i)=>{
    const g=night.groups[night.winner]
    return btn('night:'+i,`<span>Game ${num(night.n)}<small>${new Date(night.date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</small></span><span>${esc(night.host)}</span><span>${teamFace(night.winner,g.look)}<span>${esc(g.name)}<small>${nightNames(g)}</small></span></span><span>${pts(g.score)}</span>${ico('next',16)}`,'','nightRow')
 }).join('')}`:
 `<p>${lineups?'The exact same people share a record, even if they change their team name.':'A team win counts once for each player. Hosting a game doesn’t count as playing.'}</p>
 ${!lineups?claimTools():''}
 <div class="statsRow recordLabels"><span>${lineups?'Lineup':'Player'}</span><span>Wins</span><span>Played</span><span>Win rate</span></div>
 ${rows.map((s,i)=>{
   const place=rows.findIndex(r=>r.wins===s.wins&&(!s.wins||r.played===s.played))+1
   return `<div class="statsRow"><span><small>${place}</small>${lineups?teamFace(s.icon,s.look):puck(s.ids[0])}<b>${members(s.ids)}${lineups?`<small>Last played as ${esc(s.name)}</small>`:playerTag(s.ids[0])}</b></span><strong>${s.wins}</strong><span>${s.played}</span><span>${Math.round(100*s.wins/s.played)}%</span></div>`
 }).join('')}`}
 </div>`
}
function pastGame(i){
 const night=nights[i]
 const rows=night.groups.map((g,j)=>({...g,i:j})).sort((a,b)=>b.score-a.score||Number(b.i===night.winner)-Number(a.i===night.winner))
 modal(`<div class="roomDialog"><h2>${esc(night.title)}</h2><p>${new Date(night.date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})} · Hosted by ${esc(night.host)}</p>
 ${rows.map(g=>`<div class="snapshot">${teamFace(g.i,g.look)}<span><b>${esc(g.name)}</b><small>${nightNames(g)}</small></span>${g.i===night.winner?ico('trophy',18):''}<strong>${g.score}</strong></div>`).join('')}
 ${rows[0].score===rows[1].score?'<p>Won by tiebreaker</p>':''}
 <div class="dialogActions">${btn('done','Close','','light')}</div></div>`)
}
