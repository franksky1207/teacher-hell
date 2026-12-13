import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation,prepareWorldDraftForStoredCommit} from '../src/runtime/transactions.js';
import {runtimeOf,validateWorldState} from '../src/runtime/model.js';
import {claimCheckedOpening,createSave,encodeSave,restoreOwnedText} from '../src/storage/format.js';
import {consumeVerifiedImport,prepareVerifiedStoredCommit} from '../src/storage/verified-import.js';

const seed=26006,difficulty='normal';
const newOpening=()=>createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase26l-test',
 taipeiDate:'2026-12-13',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
const requestOf=w=>nextProgression(w,{enablePCareer:true,enableTGCareer:true,enableP6:true}).request;
const read=(world,opening)=>restoreOwnedText(()=>encodeSave(createSave(world,opening)),{transactionSource:true});
const finish=(draft,source)=>consumeVerifiedImport(prepareVerifiedStoredCommit(draft,source.opening,claimCheckedOpening(source),{resident:true}));

test('formal P, academic and T/G operations append shared immutable canonical history and equal strict output',async()=>{
 const opening=newOpening();let base=opening;
 for(const mode of ['p-adopt','academic','tg-career-draw']){
  const source=await read(base,opening),request=requestOf(base);
  assert.equal(request.operations[0].type,mode);
  const next=prepareWorldDraftForStoredCommit(source.world,request,{shareLedger:true});
  const strict=prepareWorldOperation(base,request);
  for(const key of ['history','commits']){
   const rows=runtimeOf(source.world)[key],draft=runtimeOf(next.world)[key];
   assert.notEqual(draft,rows);
   assert.ok(rows.length&&rows.every((row,i)=>Object.isFrozen(row)&&row===draft[i]));
  }
  assert.deepEqual(next.receipt,strict.receipt);
  assert.equal(encodeSave(finish(next.world,source)),encodeSave(createSave(strict.world,opening)));
  base=strict.world;
 }
});

test('the retained ledger rejects prefix replacement, reordering and modification, without accepting an external flag',async()=>{
 const opening=newOpening(),base=prepareWorldOperation(opening,requestOf(opening)).world;
 for(const change of [
  r=>{r.history[0]=structuredClone(r.history[0]);},
  r=>{r.commits[0]=structuredClone(r.commits[0]);},
  r=>{[r.history[0],r.history[1]]=[r.history[1],r.history[0]];},
  r=>{r.commits.splice(0,1);},
  r=>{r.history[0]={...r.history[0],id:'history:wrong'};}
 ]){
  const source=await read(base,opening),draft=prepareWorldDraftForStoredCommit(source.world,requestOf(base),{shareLedger:true}).world;
  // V5 seals the native compiler result before this call. A direct write
  // must fail there; an externally detached copy must not inherit its proof.
  assert.throws(()=>change(runtimeOf(draft)),TypeError);
  const detached=structuredClone(draft);
  change(runtimeOf(detached));
  assert.throws(()=>prepareWorldDraftForStoredCommit(detached,requestOf(base),{shareLedger:true}),{code:'UNVERIFIED_TRANSACTION'});
  assert.equal(encodeSave(finish(draft,source)),encodeSave(createSave(prepareWorldOperation(base,requestOf(base)).world,opening)));
 }
 const plain={...base,trusted:true};
 assert.throws(()=>prepareWorldDraftForStoredCommit(plain,requestOf(base),{shareLedger:true}),{code:'UNVERIFIED_TRANSACTION'});
});

test('a warmed prefix is single-use and does not bypass checking changed dynamic game data',async()=>{
 const opening=newOpening(),source=await read(opening,opening);
 const next=prepareWorldDraftForStoredCommit(source.world,requestOf(opening),{shareLedger:true});
 assert.throws(()=>prepareWorldDraftForStoredCommit(source.world,requestOf(opening),{shareLedger:true}),{code:'UNVERIFIED_TRANSACTION'});
 assert.throws(()=>{runtimeOf(next.world).commits[0].request='{}';},TypeError);
 assert.throws(()=>{next.world.position.slotId='invalid';},TypeError);
 const forged=structuredClone(next.world);forged.position.slotId='invalid';
 assert.throws(()=>finish(forged,source));
 assert.throws(()=>validateWorldState(forged));
});
