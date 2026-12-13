import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {runtimeScenario,request,event,open,fact,result} from './support/runtime.js';
import {prepareWorldOperation,prepareWorldDraftForStoredCommit} from '../src/runtime/transactions.js';
import {parseStoredTransactionSource,runtimeOf} from '../src/runtime/model.js';
import {createSave,restoreOwnedText,encodeSave} from '../src/storage/format.js';
import {prepareVerifiedCommit,consumeVerifiedImport} from '../src/storage/verified-import.js';

const operation=(w,tag='26i')=>request(w,tag,[{type:'sample',stream:'events',id:tag,weights:[1,2,3]}]);
const restore=save=>restoreOwnedText(()=>JSON.stringify(save),{transactionSource:true});
const finish=(w,opening)=>consumeVerifiedImport(prepareVerifiedCommit(w,opening));

test('strictly restored immutable source prepares an identical detached v3 proposal, opening and receipt',async()=>{
 const w=runtimeScenario(),initial=createSave(w,w),base=await restore(initial),q=operation(w);
 assert.ok(Object.isFrozen(base.world.random.events)&&Object.isFrozen(base.world.identity)&&Object.isFrozen(base.opening));
 assert.throws(()=>{base.world.random.events.state=0;},TypeError);
 const a=prepareWorldOperation(w,q),b=prepareWorldDraftForStoredCommit(base.world,q);
 assert.deepEqual(b.receipt,a.receipt);
 assert.equal(encodeSave(finish(b.world,base.opening)),encodeSave(createSave(a.world,initial.opening)));
 assert.equal(encodeSave(base),encodeSave(initial));
 // The prepared proposal is not a proof about its own output.
 assert.throws(()=>prepareWorldDraftForStoredCommit(b.world,q),{code:'UNVERIFIED_TRANSACTION'});
 assert.throws(()=>prepareWorldDraftForStoredCommit(base.world,q),{code:'UNVERIFIED_TRANSACTION'});
});

test('plain JSON, fake proof, clone, cold model, and a spent source never confer verification',async()=>{
 const w=runtimeScenario(),initial=createSave(w,w),checked=await restore(initial),q=operation(w);
 for(const value of [w,{...w,trusted:true},structuredClone(checked.world),
    parseStoredTransactionSource(encodeSave(initial)).world,JSON.parse(JSON.stringify(checked.world))])
  assert.throws(()=>prepareWorldDraftForStoredCommit(value,q),{code:'UNVERIFIED_TRANSACTION'});
 const ordinary=await restoreOwnedText(()=>encodeSave(initial));
 assert.throws(()=>prepareWorldDraftForStoredCommit(ordinary.world,q),{code:'UNVERIFIED_TRANSACTION'});
});

test('old revisions, retired attempts and failed commands reject identically and consume the proof',async()=>{
 const w=runtimeScenario(),q=operation(w),initial=createSave(w,w);
 for(const [bad,code] of [[{...q,expectedRevision:666},'STALE'],[{...q,attemptId:'attempt:another'},'ATTEMPT'],
    [{...q,operations:[{type:'unknown'}]},null]]){
  const base=await restore(initial);let expected;
  assert.throws(()=>prepareWorldOperation(w,bad),error=>{expected=error.code;return code===null||expected===code;});
  assert.throws(()=>prepareWorldDraftForStoredCommit(base.world,bad),{code:expected});
  assert.throws(()=>prepareWorldDraftForStoredCommit(base.world,q),{code:'UNVERIFIED_TRANSACTION'});
  assert.equal(encodeSave(base),encodeSave(initial));
 }
});

test('duplicate and conflict rules use the original canonical request and do not change revision',async()=>{
 const w=runtimeScenario(),q=operation(w),after=prepareWorldOperation(w,q);
 const initial=createSave(after.world,w),base=await restore(initial);
 const duplicate=prepareWorldDraftForStoredCommit(base.world,q);
 assert.equal(duplicate.duplicate,true);assert.deepEqual(duplicate.receipt,after.receipt);
 assert.equal(runtimeOf(duplicate.world).revision,runtimeOf(after.world).revision);
 const conflict={...q,operations:[{...q.operations[0],weights:[2,1,3]}]};
 const other=await restore(initial);
 assert.throws(()=>prepareWorldOperation(after.world,conflict),{code:'CONFLICT'});
 assert.throws(()=>prepareWorldDraftForStoredCommit(other.world,conflict),{code:'CONFLICT'});
});

test('attestation requires the original strict V3 checks, including world/older opening pairing',async()=>{
 const w=runtimeScenario(),q=operation(w),initial=createSave(prepareWorldOperation(w,q).world,w);
 for(const change of [
   p=>{p.world.identity.careerId='career:other';},p=>{runtimeOf(p.world).commits.at(-1).historyIds=['history:missing'];},
   p=>{runtimeOf(p.world).commits.at(-1).draws[0].index=999;},
   p=>{p.opening=structuredClone(p.world);p.opening.identity.careerId='career:foreign';},
   p=>{p.world.versions.rules='arbitrary';},
 ]){
  const broken=structuredClone(initial);change(broken);let code;
  assert.throws(()=>createSave(broken.world,broken.opening),error=>{code=error.code;return true;});
  await assert.rejects(restore(broken),error=>error.code===code);
 }
 const verified=await restore(initial),draft=prepareWorldDraftForStoredCommit(verified.world,operation(initial.world,'next'));
 runtimeOf(draft.world).commits.at(-1).historyIds=['history:missing'];
 assert.throws(()=>finish(draft.world,verified.opening));
});

test('modified numeric and academic receipt evidence fails both strict paths',async()=>{
 const plain=runtimeScenario(),e=event(plain);
 const started=prepareWorldOperation(plain,request(plain,'26i-open',[open(e),fact(e)])).world;
 const yes=prepareWorldOperation(started,request(started,'26i-effect',[result(e,e.participantIds[1],'trust')])).world;
 const numeric=createSave(yes,plain);
 assert.ok(numeric.world.numeric.receipts.length);
 numeric.world.numeric.receipts[0].changes[0].delta+=1;
 const {eventWorld}=await import('./support/event-fixtures.js');
 const prev=eventWorld(74),next=prepareWorldOperation(prev,{...request(prev,'26i-academic',[{type:'academic',action:'open'}]),calendarContext:{kind:'routine'}}).world;
 const academic=createSave(next,prev);
 const ledger=runtimeOf(academic.world).history.find(h=>h.type==='academic');
 ledger.data.input.roster[0].personId='person:unrelated';
 for(const broken of [numeric,academic]){
  const old=process.env.PHASE26E_BASELINE
    ?await import(new URL('src/storage/format.js',pathToFileURL(process.env.PHASE26E_BASELINE+'/')))
    :{createSave};
  let type;
  assert.throws(()=>old.createSave(broken.world,broken.opening),error=>{type=[error.name,error.code];return true;});
  await assert.rejects(restore(broken),error=>error.name===type[0]&&error.code===type[1]);
 }
});
