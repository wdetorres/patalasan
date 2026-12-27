import * as blob from '@vercel/blob'
import {hostedApp} from '../hosted.mjs'

const namespace=process.env.VERCEL_ENV==='production'?'live':'preview'
export default {fetch:hostedApp(blob,namespace)}
