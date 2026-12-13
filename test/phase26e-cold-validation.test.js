import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {canonicalData} from '../src/changes/settlement.js';
import {sameCheckedJson} from '../src/runtime/retry-checkpoint.js';
import {academicState,checkedAcademicProjection} from '../src/runtime/academics.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {WORLD_KEY,runtimeOf,validateWorldState} from '../src/runtime/model.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {eventWorld} from './support/event-fixtures.js';
import {request} from './support/runtime.js';

const openRequest=w=>({...request(w,'26e-cold-validation-open',[{type:'academic',action:'open'}]),calendarContext:{kind:'routine'}});
const historical=(w,history)=>({...w,extensions:{...w.extensions,[WORLD_KEY]:{...runtimeOf(w),history}}});

test('canonical equality retains sorted-key, dense array, numeric, and own-key semantics',()=>{
 const values=[null,0,-0,1,'0',false,true,[],[0,false],[false,0],['0'],{},
  {z:1,a:'x'},{a:'x',z:1},JSON.parse('{"__proto__":1,"a":0}'),{a:0},
  {'2':'b','1':'a'},{'1':'a','2':'b'},[['中文','😀'],null]];
 for(const a of values)for(const b of values)assert.equal(sameCheckedJson(a,b),canonicalData(a)===canonicalData(b));
 assert.throws(()=>sameCheckedJson({},undefined),TypeError);
});

test('formal academic proof only serves its exact prefix, returns detached data, and expires',()=>{
 const opening=eventWorld(74),w=prepareWorldOperation(opening,openRequest(opening)).world,history=runtimeOf(w).history;
 const checked=validateWorldState(w,proof=>{
  const expected=academicState(w);
  const supplied=checkedAcademicProjection(historical(w,history.slice()),proof);
  assert.deepEqual(supplied,expected);
  supplied.terms={};
  assert.deepEqual(checkedAcademicProjection(w,proof),expected);
  assert.equal(checkedAcademicProjection(historical(w,structuredClone(history)),proof),undefined);
  assert.equal(checkedAcademicProjection(historical(w,history.slice(0,-1)),proof),undefined);
  assert.equal(checkedAcademicProjection(w,{}),undefined);
  return proof;
 });
 assert.equal(checkedAcademicProjection(w,checked),undefined);
});

test('directed official transaction, v3 bytes, and corrupted prefix rejection agree with baseline when supplied',async()=>{
 const opening=eventWorld(74),op=openRequest(opening);
 const candidate=prepareWorldOperation(opening,op);
 const text=encodeSave(createSave(candidate.world,opening));
 assert.deepEqual(restoreSave(text).world,candidate.world);
 const invalid=JSON.parse(text),row=runtimeOf(invalid.world).history.find(h=>h.type==='academic');
 row.data.randomAfter.index=(row.data.randomAfter.index??0)+1;
 let rejection;try{restoreSave(JSON.stringify(invalid));}catch(error){rejection={name:error.name,code:error.code};}
 assert.ok(rejection,'corrupted academic RNG receipt must be rejected');
 const root=process.env.PHASE26E_BASELINE;
 if(root){
  const base=pathToFileURL(resolve(root)+'/').href;
  const [transactions,format]=await Promise.all([import(base+'src/runtime/transactions.js'),import(base+'src/storage/format.js')]);
  const ordinary=transactions.prepareWorldOperation(opening,op);
  assert.deepEqual(candidate,ordinary);
  assert.equal(text,format.encodeSave(format.createSave(ordinary.world,opening)));
  assert.throws(()=>format.restoreSave(JSON.stringify(invalid)),error=>error.name===rejection.name&&error.code===rejection.code);
 }
});

test('missing, duplicated, forged, reordered, other-person and other-semester academy data keep their rejection class',async()=>{
 const opening=eventWorld(74),world=prepareWorldOperation(opening,openRequest(opening)).world;
 const text=encodeSave(createSave(world,opening));
 const root=process.env.PHASE26E_BASELINE;
 const base=root?await import(pathToFileURL(resolve(root)+'/src/storage/format.js').href):null;
 const variants=[
  ['missing',(_journal,h)=>delete h.data.input.roster],
  ['duplicate',(journal,h)=>journal.splice(journal.indexOf(h)+1,0,structuredClone(h))],
  ['forged',(_journal,h)=>{h.operationId='operation:["forged-26e"]';}],
  ['out of order',(_journal,h)=>{h.order=0;}],
  ['other person',(_journal,h)=>{h.data.input.roster[0].personId='person:unrelated';}],
  ['other semester',(_journal,h)=>{h.data.input.termId='2099:spring';}],
 ];
 for(const [name,change] of variants){
  const x=JSON.parse(text),journal=runtimeOf(x.world).history,h=journal.find(row=>row.type==='academic');
  change(journal,h);
  const invalid=JSON.stringify(x);
  let rejected;
  try{restoreSave(invalid);}catch(error){rejected={name:error.name,code:error.code};}
  assert.ok(rejected,name);
  if(base)assert.throws(()=>base.restoreSave(invalid),error=>error.name===rejected.name&&error.code===rejected.code,name);
 }
});
