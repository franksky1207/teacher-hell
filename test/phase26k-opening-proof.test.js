import test from 'node:test';
import assert from 'node:assert/strict';
import { runtimeScenario,request,id,event,open,fact } from './support/runtime.js';
import { prepareWorldOperation } from '../src/runtime/transactions.js';
import { runtimeOf } from '../src/runtime/model.js';
import { claimCheckedOpening,createSave,createSaveForStoredTransaction,encodeSave,restoreOwnedText,restoreSave } from '../src/storage/format.js';

const operation=(w,tag)=>request(w,tag,[{type:'sample',stream:'events',id:tag,weights:[1,2,3]}]);
const advance=(w,tag)=>prepareWorldOperation(w,operation(w,tag)).world;
const read=(save,transactionSource=true)=>restoreOwnedText(()=>encodeSave(save),{transactionSource});

test('immutable fully restored checkpoint evidence produces the exact same detached envelope',async()=>{
 const opening=runtimeScenario(),start=createSave(advance(opening,'prior'),opening),checked=await read(start);
 const changed=advance(checked.world,'normal-next'),proof=claimCheckedOpening(checked);
 assert.ok(Object.isFrozen(checked)&&Object.isFrozen(checked.opening)&&Object.isFrozen(checked.opening.random.events));
 assert.throws(()=>{checked.opening.random.events.state=0;},TypeError);
 assert.ok(proof);assert.deepEqual(Object.keys(proof),[]);
 assert.equal(claimCheckedOpening(checked),null);
 const ordinary=createSave(changed,checked.opening);
 const improved=createSaveForStoredTransaction(changed,checked.opening,proof);
 assert.notEqual(improved.opening,checked.opening);
 assert.equal(encodeSave(improved),encodeSave(ordinary));
 assert.equal(encodeSave(createSaveForStoredTransaction(changed,checked.opening,proof)),encodeSave(ordinary));
});

test('only a strictly verified transaction envelope can create one opening proof, not portable data or a forged flag',async()=>{
 const opening=runtimeScenario(),start=createSave(advance(opening,'prior'),opening),ordinary=await read(start,false);
 for(const fake of [ordinary,{...ordinary,trusted:true},restoreSave(encodeSave(start)),Object.freeze(structuredClone(start))])
  assert.equal(claimCheckedOpening(fake),null);
 const malformed=structuredClone(start);
 malformed.opening.position.slotId='invalid';
 await assert.rejects(restoreOwnedText(()=>JSON.stringify(malformed),{transactionSource:true}));
});

test('a valid opening proof does not authorize a new world with a different historical prefix',async()=>{
 const opening=runtimeScenario(),prior=advance(opening,'first'),different=advance(opening,'different-first');
 const checked=await read(createSave(prior,prior));
 const rival=advance(different,'second');
 assert.doesNotThrow(()=>createSave(rival,different));
 assert.equal(runtimeOf(rival).revision,runtimeOf(checked.world).revision+1);
 const proof=claimCheckedOpening(checked);
 assert.ok(proof);
 assert.throws(()=>createSaveForStoredTransaction(rival,checked.opening,proof),{code:'SNAPSHOT'});
});

test('replacement checkpoints and mutated prior evidence receive the full checker',async()=>{
 const opening=runtimeScenario(),p=advance(opening,'prior');
 const checked=await read(createSave(p,opening)),valid=advance(p,'next'),fresh=structuredClone(p);
 assert.equal(encodeSave(createSaveForStoredTransaction(valid,fresh,claimCheckedOpening(checked))),encodeSave(createSave(valid,fresh)));
 const evidence=await read(createSave(p,p)),invalid=structuredClone(evidence.opening);
 runtimeOf(invalid).commits.at(-1).draws[0].index=999;
 assert.throws(()=>createSaveForStoredTransaction(valid,invalid,claimCheckedOpening(evidence)),{code:'LEDGER'});
});

test('old history, commits, RNG and changed attempts in a proposal are still checked',async()=>{
 const opening=runtimeScenario(),e=event(opening);
 const withHistory=prepareWorldOperation(opening,request(opening,'event',[open(e),fact(e)])).world;
 const prior=advance(withHistory,'prior'),start=createSave(prior,opening);
 for(const corrupt of [
   w=>runtimeOf(w).history.pop(),
   w=>{runtimeOf(w).commits[0].historyIds=['history:absent'];},
   w=>{runtimeOf(w).commits.find(c=>c.draws.length).draws[0].index=999;},
   w=>{w.identity.attemptId=id('attempt','unrelated');},
   w=>{w.identity.careerId=id('career','unrelated');},
 ]){
  const checked=await read(start),w=advance(checked.world,'candidate');
  corrupt(w);
  let error;
  assert.throws(()=>createSave(w,checked.opening),e=>{error=e;return true;});
  assert.throws(()=>createSaveForStoredTransaction(w,checked.opening,claimCheckedOpening(checked)),
   e=>e.code===error.code&&e.message===error.message);
 }
});
