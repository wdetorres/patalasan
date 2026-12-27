const {chromium}=require('playwright')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const fs=require('node:fs')

;(async()=>{
 // Replace Google's network script and verifier only in this isolated test process.
 const {createApp}=await import('../server.mjs')
 const server=createApp(':memory:',{clientId:'example',ownerEmail:'one@example.com',verify:async data=>JSON.parse(data)})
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
  const owner=await page('one',1280),member=await page('two',360)
  await owner.goto(origin)
  await owner.click('.myGroups')
  await owner.getByText('Google test').click()
  await owner.fill('#friendsName','Friday barkada')
  await owner.click('#newFriends button')
  await owner.getByText('Complimentary').waitFor()
  await shot(owner,'friends')
  await owner.click('[data-go=friendInvite]')
  const link=await owner.inputValue('#share')
  await member.goto(link)
  await member.getByText('Google test').click()
  await member.click('[data-go=acceptFriends]')
  await member.waitForSelector('.groupTitle')
  assert.equal(await member.locator('[data-go=friendInvite]').count(),0)
  const groupUrl=member.url()
  await member.click('.groupHost')
  await member.fill('#entry [name=name]','Host')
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
  await owner.click('[data-go=logout]')
  await owner.waitForSelector('.myGroups')
  await owner.goto(groupUrl)
  await owner.getByText('Google test').waitFor()
  assert.deepEqual(errors,[])
  console.log('Group creation, invitation, cross-device hosting, history, sign-out and layout passed')
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
