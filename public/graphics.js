const $ = (s,root=document)=>root.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const esc = s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icons={
 qr:'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h2v2h-2z M21 14v3 M14 21h3 M21 21h-1v-1',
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
 camera:'M2 9q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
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
const colors=['#ffdf49','#bcabff','#80e7bc','#ff99c7']
const face=(i,fill=colors[i])=>`<svg aria-hidden="true" class="face" viewBox="0 0 48 48" width="42" height="42"><g transform="rotate(${[-9,10,-6,7,-6,8][i]} 24 24)" fill="${fill}">${[
'<circle cx="24" cy="24" r="22"/>',
'<path d="M23 6C37-5 51 11 42 22C55 37 38 51 25 42C12 55-4 38 6 25C-6 11 11-4 23 6Z"/>',
'<rect x="3" y="3" width="42" height="42" rx="12"/>',
'<path d="M16 7q8-12 16 0l14 25q6 12-8 12H10Q-4 44 2 32Z"/>',
'<path d="M5 20L5 5Q6 0 10 4L19 10Q24 9 29 10L39 4Q44 0 43 6V20C54 54-6 54 5 20Z"/>',
'<path d="M5 22C5-4 43-5 43 22V40Q43 47 38 44L31 39L25 44Q24 46 21 44L15 39L9 44Q5 46 5 41Z"/>'
][i]}<g fill="#17171c"><ellipse cx="18" cy="21" rx="2.2" ry="4.2"/>${i===1?'<path d="M27 22q3-9 8 0" stroke="#17171c" stroke-width="2.5" fill="none"/>':'<ellipse cx="30" cy="21" rx="2.2" ry="4.2"/>'}</g><path stroke="#17171c" fill="none" stroke-width="2.5" stroke-linecap="round" d="${['M15 28q9 14 19 0','M18 29q8 7 15-2','M18 31q6-8 12 0','M19 29h10','M17 29q3 6 7 0q4 6 7 0M24 29v-2M7 25l5 1m-5 5 5-2m24-3 5-1m-5 4 5 2','M21 30q3-6 6 0q-3 6-6 0'][i]}"/></g></svg>`
const puckColors=['#ffe456','#ffabcf','#9cf1cd','#c6b4ff','#8de4ff','#ffb5ba','#dbf58b','#ffdf72','#fface7','#b4e5ff','#a8efd8','#cdc1ff']
function puckArt(id,custom=true){
 if(custom)id=(room?.avatars??friendGroup?.avatars)?.[id]??id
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
