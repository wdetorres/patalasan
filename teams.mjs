export const teamNames=['Sinigang Gang','Rice to Meet You','Quiz Ko Lang','Team Tulog']
export const shuffled=items=>{
 const a=items.slice()
 for(let i=a.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
export function keepTeams(room,previous){
 const returning=new Set(room.roster)
 const groups=previous.map(g=>({name:g.name,look:g.look,ids:g.ids.filter(id=>returning.delete(id))}))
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
export function drawBlocks(ids,previous){
 const waiting=new Set(ids)
 const blocks=previous.map(g=>g.ids.filter(id=>waiting.delete(id))).filter(b=>b.length)
 return blocks.concat([...waiting].map(id=>[id]))
}
export function makeDraw(ids,count,previous=[]){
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
