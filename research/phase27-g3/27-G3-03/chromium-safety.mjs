/** Served only by the isolated diagnostic harness. The fixture is a short
 * existing test-world V3; these checkpoints are not natural career evidence. */
export async function verifyBackupSafety(json){
 const [{createIndexedDBStorage},{prepareVerifiedImport},{sameToken}]=await Promise.all([
  import('/src/storage/indexeddb.js'),import('/src/storage/verified-import.js'),import('/src/storage/format.js')
 ]);
 const prefix={factory:indexedDB,namespace:'test',testId:'preview-no-events'};
 const storage=createIndexedDBStorage(prefix);
 const code=async(fn)=>{
  try{await fn();return 'UNEXPECTED_SUCCESS';}catch(error){return error.code??error.name;}
 };
 const check=(condition,message)=>{if(!condition)throw Error(message);};
 const gzip=await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
 const prepare=()=>prepareVerifiedImport(gzip);
 const write=async(s,slot,expected,generation)=>{
  const {capsule}=await prepare();
  return s.writeVerified(slot,capsule,expected,{expectedGeneration:generation});
 };
 const worker=()=>new Worker('/web/progress-worker.js',{type:'module'});
 const send=(w,data)=>new Promise((yes,no)=>{w.onmessage=e=>yes(e.data);w.onerror=no;w.postMessage(data);});
 const out={};
 try{
  const seeded=await write(storage,1,null,0),before=await storage.inspect(1);
  const sealed=await storage.read(1,{readView:true,exportRead:true});
  check(sameToken(sealed.token,seeded.token)&&JSON.stringify(sealed.payload)===json,'bounded snapshot changed bytes');
  out.boundedSnapshotExact=true;
  const archiveWorker=worker();
  try{
   const rejected=await send(archiveWorker,{slot:1,openArchive:true,token:seeded.token});
   check(rejected.code==='STALE'&&sameToken((await storage.inspect(1)).token,before.token),
    'an unfinished fixture unexpectedly produced an archive projection');
   out.unfinishedRejectedByArchiveOpen='STALE';
  }finally{archiveWorker.terminate();}
  const victim=worker();
  const pending=send(victim,{slot:1,reviewImport:gzip});
  victim.terminate();
  // A replacement worker cannot use a prior uncompleted review and must not
  // perform a write on the basis of the supplied token alone.
  const replacement=worker();
  try{
   const bad=await send(replacement,{slot:1,reviewedImport:{id:'lost',sha256:'lost'},expectedToken:seeded.token,confirmed:true});
   check(bad.code==='STALE'&&sameToken((await storage.inspect(1)).token,before.token),'interrupted review changed slot');
   out.workerInterrupted='STALE';
  }finally{replacement.terminate();}
  void pending;
  const stale=worker();
  try{
   const reviewed=await send(stale,{slot:1,reviewImport:gzip});
   check(reviewed.ok,'gzip review failed');
   const changed=await write(storage,1,before.token,before.generation);
   const confirm={slot:1,reviewedImport:{id:reviewed.review.reviewId,sha256:reviewed.review.sourceSha256},
    expectedToken:reviewed.review.token,confirmed:true};
   const rejected=await send(stale,confirm);
   check(rejected.code==='STALE'&&sameToken((await storage.inspect(1)).token,changed.token),'stale review changed slot');
   out.staleReview='STALE';
   out.replay=(await send(stale,confirm)).code;
   check(out.replay==='STALE','reused gzip review');
  }finally{stale.terminate();}
  const empty=await storage.inspect(2);
  const {capsule}=await prepare();
  const created=await write(storage,2,null,empty.generation);
  await storage.write(2,null,created.token); // Only a dedicated, disposable test slot.
  out.emptySlotABA=await code(()=>storage.writeVerified(2,capsule,null,{expectedGeneration:empty.generation}));
  check(out.emptySlotABA==='STALE'&&(await storage.inspect(2)).token===null,'ABA succeeded');
  const fault=createIndexedDBStorage({...prefix,faults:{beforeCommit({transaction}){transaction.abort();}}});
  try{
   const current=await storage.inspect(1);
   out.idbAbort=await code(()=>write(fault,1,current.token,current.generation));
   const preserved=await storage.read(1);
   check(out.idbAbort==='ABORT'&&sameToken(preserved.token,current.token)
    &&JSON.stringify(preserved.payload)===json,'abort changed original bytes');
   check((await storage.inspect(3)).token===null,'cross-slot change');
   out.originalBytesAndOtherSlotsPreserved=true;
  }finally{await fault.close();}
  const slot2=await storage.inspect(2);
  await write(storage,2,null,slot2.generation);
  // Fault injection in the disposable browser DB: only a physical row hash
  // differs. Token/head remain intact and must NOT be the sole export check.
  const torn=await new Promise((yes,no)=>{
   const req=indexedDB.open(storage.namespace+':slot2',1);
   req.onsuccess=()=>yes(req.result);req.onerror=()=>no(req.error);
  });
  try{
   await new Promise((yes,no)=>{
    const tx=torn.transaction('pages','readwrite'),pages=tx.objectStore('pages'),q=pages.openCursor();
    q.onsuccess=()=>{const c=q.result;c.update({...c.value,hash:'0'.repeat(64)});};
    tx.oncomplete=yes;tx.onabort=()=>no(tx.error);
   });
   out.modifiedRowRefused=await code(()=>storage.read(2,{readView:true,exportRead:true}));
   check(out.modifiedRowRefused==='CORRUPT','bounded export accepted a modified fragment');
  }finally{torn.close();}
  return out;
 }finally{await storage.close();}
}
