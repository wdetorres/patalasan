const {chromium}=require('playwright')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const fs=require('node:fs')

;(async()=>{
 // Replace Google's network script and verifier only in this isolated test process.
 const {createApp}=await import('../server.mjs')
 const server=createApp(':memory:',{clientId:'example',ownerEmail:'mia@example.com',verify:async data=>JSON.parse(data)})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const origin='http://127.0.0.1:'+server.address().port+'/'
 const browser=await chromium.launch()
 const errors=[]
 fs.mkdirSync('test-results',{recursive:true})
 async function page(name,width){
  const p=await browser.newPage({viewport:{width,height:830},reducedMotion:'reduce'})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('https://accounts.google.com/gsi/client',r=>r.fulfill({
   contentType:'text/javascript',
   body:`let config
    window.google={accounts:{id:{
     initialize(c){config=c},
     renderButton(target){
      const b=document.createElement('button')
      b.textContent='Google test'
      b.onclick=()=>config.callback({credential:JSON.stringify({
       sub:'${name}',given_name:'${name}',email:'${name}@example.com',email_verified:true,
       nonce:config.nonce,aud:config.client_id
      })})
      target.append(b)
     }
    }}}
   `
  }))
  return p
 }
 const shot=async(p,key)=>{
  await p.evaluate(()=>document.fonts.ready)
  const fits=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
  assert(fits,key+' should fit screen')
  await p.screenshot({path:'test-results/'+key+'.png',fullPage:true})
 }
 try{
  const owner=await page('Mia',1280),member=await page('Jo',360)
  await owner.goto(origin)
  await owner.click('.myGroups')
  await owner.getByText('Google test').click()
  await owner.fill('#friendsName','Friday barkada')
  await owner.click('#newFriends button')
  await owner.getByText('0 games played').waitFor()
  assert.doesNotMatch(await owner.innerText('.groupContent'),/trial|complimentary/i)
  await owner.locator('.groupCover').evaluate(img=>img.decode())
  await shot(owner,'friends')
  await owner.setViewportSize({width:320,height:640})
  await shot(owner,'friends-small')
  await owner.setViewportSize({width:390,height:844})
  await shot(owner,'friends-phone')
  const photo={name:'friends.png',mimeType:'image/png',buffer:await owner.locator('.groupCover').screenshot()}
  const saveArt=async()=>{
   await owner.click('.artEditor .primary')
   await owner.locator('.artEditor').waitFor({state:'detached'})
  }
  for(const slot of ['avatar','cover']){
   await owner.click(`[data-go="groupArt:${slot}"]`)
   if(slot==='avatar')await shot(owner,'friends-choose')
   const picker=owner.locator('.artEditor input[type=file]')
   await picker.setInputFiles({...photo,buffer:Buffer.from('invalid image')})
   await owner.getByText(/Couldn’t read/).waitFor()
   await picker.setInputFiles(photo)
   const crop=owner.locator('.artCrop canvas')
   await crop.waitFor()
   const initial=await crop.evaluate(el=>el.toDataURL())
   await owner.getByRole('slider').press('ArrowRight')
   await crop.press(slot==='avatar'?'ArrowLeft':'ArrowDown')
   assert(initial!==await crop.evaluate(el=>el.toDataURL()))
   if(slot==='cover')await shot(owner,'friends-crop')
   await saveArt()
  }
  await owner.reload()
  await owner.locator('.customCover').evaluate(img=>img.decode())
  await owner.locator('.groupAvatar img').evaluate(img=>img.decode())
  await owner.getByRole('button',{name:'1 member'}).click()
  const ownerList=owner.getByRole('dialog',{name:'Members'})
  await ownerList.getByText('Mia (you)').waitFor()
  await ownerList.getByText('Owner',{exact:true}).waitFor()
  await ownerList.getByRole('button',{name:'Invite friends'}).click()
  const link=await owner.inputValue('#share')
  assert.equal(link.split('#')[0],origin+'i')
  const code=new URL(link).hash.slice(1)
  assert.match(code,/^[A-Za-z0-9_-]{22}$/)
  // A crawler that runs no script can read the card without the invite or cookies.
  const headers={'User-Agent':'facebookexternalhit/1.1'}
  for(const path of ['i','']){
   const response=await member.request.get(origin+path,{headers})
   assert.equal(response.status(),200)
   const html=await response.text()
   assert(html.includes('property="og:url" content="https://patalasan.wilsondetorres.com/'+path+'"'))
   assert(html.includes('property="og:image" content="https://patalasan.wilsondetorres.com/share.png"'))
   assert(!html.includes(code)&&!html.includes('Friday barkada'))
   if(path)assert(html.includes('property="og:title" content="You’re invited to trivia night!"'))
  }
  const card=await member.request.get(origin+'share.png',{headers})
  assert.equal(card.headers()['content-type'],'image/png')
  const png=await card.body()
  assert.equal(png.readUInt32BE(16),1200)
  assert.equal(png.readUInt32BE(20),630)
  await member.goto(link.replace('/i#','/i?fbclid=test#'))
  await member.getByText('Google test').click()
  await member.click('[data-go=acceptFriends]')
  await member.waitForSelector('.groupTitle')
  assert.equal(await member.locator('[data-go=friendInvite]').count(),0)
  assert.equal(await member.locator('[data-go^=groupArt]').count(),0)
  const groupUrl=member.url()
  for(const selector of ['.customCover','.groupAvatar img']){
   await member.locator(selector).evaluate(img=>img.decode())
   assert.equal(await member.getAttribute(selector,'src'),await owner.getAttribute(selector,'src'))
  }
  await member.getByRole('button',{name:'2 members'}).click()
  const mobileList=member.getByRole('dialog',{name:'Members'})
  await mobileList.getByText('Jo (you)').waitFor()
  assert.equal(await mobileList.locator('li').count(),2)
  assert.equal(await mobileList.locator('li').first().locator('b').innerText(),'Owner')
  assert.equal(await mobileList.getByText('Invite friends').count(),0)
  await shot(member,'members-phone')
  await member.keyboard.press('Escape')
  await owner.click('dialog .close')
  // Reopen without reloading the original page after Jo accepted the invitation.
  await owner.getByRole('button',{name:'1 member'}).press('Enter')
  await ownerList.getByText('Jo',{exact:true}).waitFor()
  await ownerList.getByText('Mia (you)').waitFor()
  await owner.keyboard.press('Escape')
  await owner.getByRole('button',{name:'2 members'}).waitFor()
  await owner.click('.editCover')
  await owner.click('.useScene')
  await owner.getByRole('button',{name:'Cancel'}).click()
  await owner.locator('.customCover').waitFor()
  await owner.click('.editCover')
  await owner.click('.useScene')
  await saveArt()
  await owner.click('.editGroupAvatar')
  await owner.getByRole('button',{name:'Flower'}).click()
  await saveArt()
  await owner.setViewportSize({width:1280,height:830})
  await member.reload()
  await member.locator('.groupTitle .groupAvatar svg').waitFor()
  assert.equal(await member.getAttribute('.groupCover','src'),'/condo.svg')
  await member.click('.groupHost')
  await member.fill('#entry [name=name]','Jo')
  await member.click('#entry button')
  await member.waitForSelector('.waiting')
  await member.goto(groupUrl)
  await member.waitForSelector('.openNight')
  await shot(member,'friends-mobile')
  await member.click('[data-go^=resumeGroup]')
  await member.waitForSelector('.waiting')
  // Exercise the normal room API from this browser to set up the result.
  await member.evaluate(async()=>{
   const code=location.hash.split('/')[1]
   const token=localStorage.getItem('patalasan.host/'+code)
   async function send(op,data={}){
    const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,token,op,...data})})
    if(!r.ok)throw Error((await r.json()).error)
   }
   for(const name of ['Lee','Sam'])await send('add',{name})
   await send('putQuestion',{i:0,question:{t:'Q',a:'A',round:'First',p:1,swatch:0}})
   await send('draw')
  })
  await member.click('[data-go=launch]')
  await member.click('[data-go=endGame]')
  await member.locator('input[name=tieWinner]').first().check()
  await member.click('.standings .primary')
  await member.locator('.nextHost a').click()
  await member.waitForSelector('button.nightRow')
  await member.click('[data-go="records:players"]')
  await member.locator('.statsRow').nth(2).waitFor()
  await shot(member,'friends-players')
  await owner.reload()
  await owner.waitForSelector('button.nightRow')
  await shot(owner,'friends-scores')
  await owner.click('button.nightRow')
  await owner.getByText('Won by tiebreaker').waitFor()
  await owner.click('dialog .close')
  // Jo sits out games one and four. The other two games repeat the
  // same pair in reverse order under a new name, with a different winner.
  const play=async(p,name,players,team,winner)=>p.evaluate(async({name,players,team,winner})=>{
   const host=await api('create',{friendGroup:location.hash.split('/')[1],name,title:team+' night'})
   const call=(op,data={})=>api(op,{...host,...data})
   for(const name of players)await call('add',{name})
   await call('putQuestion',{i:0,question:{t:'Q',a:'A',round:'First',p:2,swatch:0}})
   await call('draw')
   const {roster}=await call('revealTeams')
   await call('lineup',{groups:[{name:team,ids:roster.slice(0,2)},{name:'Team B',ids:roster.slice(2)}]})
   await call('launch')
   for(const phase of [0,1,2])await call('step',{index:0,phase})
   const result={index:0,phase:3,i:winner}
   await call('award',result)
   await call('finish',result)
  },{name,players,team,winner})
  await play(owner,'Mia',['Jo','Bea','Nico','Kim'],'Halo Halo',0)
  await play(owner,'Mia',['Bea','JO','Kim','Nico'],'Sundaes',1)
  await play(member,'Jo',['Mia','Bea','Kim','Nico'],'Ube',0)
  await owner.reload()
  await owner.locator('button.nightRow').nth(3).waitFor()
  const games=owner.locator('button.nightRow')
  assert.equal(await games.count(),4)
  assert.equal(await owner.innerText('.groupCount'),'4 games played')
  assert.match(await games.first().innerText(),/Game 04[\s\S]*Jo[\s\S]*Ube[\s\S]*2 pts/)
  await shot(owner,'friends-history')
  await owner.click('.groupMembers')
  await ownerList.getByText('Mia (you)').waitFor()
  assert.deepEqual(await ownerList.locator('li strong').allTextContents(),['Mia (you)','Jo'])
  await shot(owner,'members-desktop')
  await owner.click('dialog .close')
  await games.last().click()
  await owner.getByText('Won by tiebreaker').waitFor()
  await owner.click('dialog .close')
  async function stats(tab,label,expected){
   await owner.click(`[data-go="records:${tab}"]`)
   const row=owner.locator('.statsRow').filter({hasText:label})
   assert.deepEqual(await row.locator(':scope > *:not(:first-child)').allTextContents(),expected)
   return row
  }
  await stats('players','Jo',['1','2','50%'])
  await stats('players','Bea',['2','3','67%'])
  await stats('players','Mia',['1','1','100%'])
  const duo=await stats('lineups','Bea & Jo',['1','2','50%'])
  assert.match(await duo.innerText(),/Last played as Sundaes/)
  await shot(owner,'friends-lineups')
  await owner.click('.backGroups')
  await owner.getByText(/2 members · 4 games/).waitFor()
  await owner.locator('.groupList .groupAvatar svg').waitFor()
  // Check that ordinary groups get the same experience.
  await owner.fill('#friendsName','Second group')
  await owner.click('#newFriends button')
  await owner.getByText('0 games played').waitFor()
  assert.doesNotMatch(await owner.innerText('.groupContent'),/trial|complimentary/i)
  await owner.click('[data-go=logout]')
  await owner.waitForSelector('.myGroups')
  await owner.goto(groupUrl)
  await owner.getByText('Google test').waitFor()
  assert.deepEqual(errors,[])
  console.log('Group photos, invitation, cross-device hosting, tiebreak, four-game player and lineup totals, sign-out and layout passed')
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
