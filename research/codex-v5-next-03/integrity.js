async ()=>{
 const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
 const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 const result=[];
 for(const slot of [1,2,3]){
  const {token,generation,authority}=await db.inspect(slot,{readView:true});
  if(!token){result.push({slot,empty:true});continue}
  const {payload}=await db.read(slot,{readView:true,exportRead:true});
  const bytes=new TextEncoder().encode(JSON.stringify(payload));
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  result.push({slot,bytes:bytes.length,sha256,version:payload.version,revision:token.revision,generation,stage:payload.postGraduation?.stage,history:payload.world.extensions['teacher-hell/world'].history.length});
 }
 await db.close();return result;
}
