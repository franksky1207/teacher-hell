// Served only at the isolated lab origin, never part of the player build.
import {createIndexedDBStorage} from '/src/storage/indexeddb.js';
import {createStoredSession} from '/src/storage/session.js';
import {createSave,encodeSave} from '/src/storage/format.js';
import {createIntegratedDirectOpening} from '/src/runtime/opening.js';
import {createDirectAbilityDraft} from '/src/player/direct-ability-draft.js';
import {nextProgression} from '/src/runtime/progression.js';
import {runtimeOf} from '/src/runtime/model.js';

const digest=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))]
 .map(v=>v.toString(16).padStart(2,'0')).join('');
const require=(ok,label)=>{if(!ok)throw Error(label);};

self.onmessage=async({data:{mode}})=>{
 const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'resident-k-'+crypto.randomUUID()});
 const seed=26006,difficulty='normal',lab=[];
 try{
  const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase26k-resident',
   taipeiDate:'2026-12-13',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
  await db.write(1,createSave(opening,opening),null);
  let reads=0,claims=0;const validators=[];
  globalThis.phase26kLabValidator=(w,ms)=>validators.push({revision:runtimeOf(w).revision,history:runtimeOf(w).history.length,ms});
  const counted={...db,read(...a){reads++;return db.read(...a);},claimTransactionSource(...a){
   const c=db.claimTransactionSource(...a);if(c?.residentCommitted)claims++;return c;
  }};
  async function corruptAfterClaim(){
   const raw=await new Promise((resolve,reject)=>{
    const request=indexedDB.open(db.namespace+':slot1');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
   });
   try{await new Promise((resolve,reject)=>{
    const tx=raw.transaction('pages','readwrite'),pages=tx.objectStore('pages'),get=pages.get(0);
    get.onsuccess=()=>{const bytes=get.result;bytes[bytes.length-1]^=1;pages.put(bytes,0);};
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
   });}finally{raw.close();}
  }
  let corrupt=false;
  const store={...counted,async writeVerified(...a){if(corrupt)await corruptAfterClaim();return db.writeVerified(...a);}};
  let session;
  for(let i=0;i<3;i++){
   const t=performance.now(),reads0=reads,claims0=claims,v0=validators.length;
   if(i===0||mode==='fresh')session=await createStoredSession(store,1,{transactionSource:true});
   const {payload:{world},token}=session.playerSnapshot();
   const step=nextProgression(world,{enablePCareer:true,enableTGCareer:true,enableP6:true});
   require(step.status==='action'&&step.request,'official short request unavailable');
   if(mode==='tamper'&&i===1){
    corrupt=true;
    try{await session.execute(step.request,{expectedToken:token});throw Error('physical bytes changed without rejection');}
    catch(e){require(e.code==='STALE','expected stale on true byte CAS');}
    require((await db.inspect(1)).token.generation===token.generation,'failed commit advanced slot');
    self.postMessage({mode,ok:true,failedCommitDidNotAdvance:true});
    return;
   }
   const settled=await session.execute(step.request,{expectedToken:token});
   require(settled.committed&&!settled.duplicate&&settled.token.generation===token.generation+1,'no durable promotion');
   lab.push({order:i+1,ops:step.request.operations.map(op=>op.type),revision:settled.token.revision,
    generation:settled.token.generation,strictSlotReads:reads-reads0,durableWitnessClaims:claims-claims0,
    validators:validators.slice(v0),prepareAndCommitMs:performance.now()-t});
  }
  const final=await db.read(1);
  self.postMessage({mode,ok:true,operations:lab,portableSha256:await digest(encodeSave(final.payload))});
 }catch(error){self.postMessage({mode,ok:false,code:error.code??error.name,message:error.message});}
 finally{await db.close();}
};
