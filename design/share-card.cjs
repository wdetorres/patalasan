// Run with node design/share-card.cjs after changing the brand artwork.
const {chromium}=require('playwright')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const asset=name=>resolve(__dirname,'../public',name)

async function render(){
 const browser=await chromium.launch()
 try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  const font=readFileSync(asset('fonts/fraunces.woff2')).toString('base64')
  await page.setContent(`<!doctype html><style>
   @font-face{font-family:Fraunces;src:url(data:font/woff2;base64,${font});font-weight:100 900}
   body{margin:0;background:#3149f5;color:white;--face-ink:#3149f5;overflow:hidden}
   header{display:flex;justify-content:center;align-items:center;gap:21px;height:318px;
    font:760 106px/1 Fraunces;letter-spacing:-.055em}
   header svg{width:114px;height:auto}
   .face{position:absolute;overflow:visible;height:auto}
   .face:nth-child(1){width:369px;left:-71px;top:310px;transform:rotate(-9deg)}
   .face:nth-child(2){width:399px;left:219px;top:313px;transform:rotate(3deg)}
   .face:nth-child(3){width:374px;left:565px;top:265px;transform:rotate(-10deg)}
   .face:nth-child(4){width:411px;left:852px;top:316px;transform:rotate(4deg)}
  </style><header>patalasan</header><main></main>`)
  await page.addScriptTag({path:asset('graphics.js')})
  await page.evaluate(async()=>{
   document.querySelector('header').insertAdjacentHTML('afterbegin',boardMark)
   document.querySelector('main').innerHTML=[2,0,1,3].map(i=>face(i)).join('')
   await document.fonts.ready
  })
  await page.screenshot({path:asset('share.png')})
 }finally{await browser.close()}
}
render().catch(error=>{console.error(error);process.exitCode=1})
