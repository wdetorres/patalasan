import {readFileSync,writeFileSync} from 'node:fs'

// Serve the browser encoder from our own origin, including its MIT notice.
const entry=new URL(import.meta.resolve('uqr'))
const license=readFileSync(new URL('../LICENSE',entry),'utf8')
writeFileSync(new URL('./public/uqr.js',import.meta.url),'/*\n'+license+'*/\n'+readFileSync(entry,'utf8'))
