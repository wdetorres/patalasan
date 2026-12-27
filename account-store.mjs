import {setTimeout as wait} from 'node:timers/promises'
import {GameError} from './game.mjs'

export function blobDocuments(blob,namespace){
 const path=key=>namespace+'/accounts/'+key+'.json'
 async function get(key){
  const file=await blob.get(path(key),{access:'private',useCache:false})
  return file?new Response(file.stream).json():null
 }
 async function update(key,change,ttlDays){
  for(let attempt=0;attempt<8;attempt++){
   const head=await blob.head(path(key)).catch(e=>{
    if(e instanceof blob.BlobNotFoundError)return null
    throw e
   })
   const old=await get(key)
   if(Boolean(head)!==Boolean(old))continue
   const value=change(old)
   try{
    await blob.put(path(key),JSON.stringify(value),{
     access:'private',contentType:'application/json',addRandomSuffix:false,
     allowOverwrite:!!head,ifMatch:head?.etag,ttlDays
    })
    return value
   }catch(e){
    if(!(e instanceof blob.BlobPreconditionFailedError)&&!(!head&&await get(key)))throw e
    await wait(25*(1+attempt))
   }
  }
  throw new GameError('The group is busy. Try again.')
 }
 return {get,update,remove:key=>blob.del(path(key))}
}

export function sqliteDocuments(db){
 db.exec('CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER)')
 const read=db.prepare('SELECT data FROM accounts WHERE id=? AND (expires IS NULL OR expires>?)')
 const write=db.prepare('INSERT OR REPLACE INTO accounts VALUES (?,?,?)')
 const remove=db.prepare('DELETE FROM accounts WHERE id=?')
 const clear=db.prepare('DELETE FROM accounts WHERE expires<=?')
 function get(key){
  const row=read.get(key,Date.now())
  return row?JSON.parse(row.data):null
 }
 function update(key,change,ttlDays){
  const data=change(get(key))
  clear.run(Date.now())
  write.run(key,JSON.stringify(data),ttlDays?Date.now()+ttlDays*86400000:null)
  return data
 }
 return {get,update,remove:key=>remove.run(key)}
}
