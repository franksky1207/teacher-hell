import assert from 'node:assert/strict';
import test from 'node:test';
import {exactRecord,validateWorld} from '../src/world/validation.js';
import {historicalSchoolBasis,historicalSchoolBasisIndex} from '../src/world/registry.js';
import {createSettlementSession} from '../src/changes/settlement.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {baseline,options} from './support/rescue-cards.js';
import {prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';

test('21-D efficient exact-record validation still rejects null, alien, nonfinite and accessor fields',()=>{
 assert.doesNotThrow(()=>exactRecord({'1-1':0,'1-2':100},['1-1','1-2']));
 assert.throws(()=>exactRecord({'1-1':null},['1-1']),/unset/);
 assert.throws(()=>exactRecord({'1-1':Infinity},['1-1']));
 assert.throws(()=>exactRecord({'1-2':60},['1-1']));
 assert.throws(()=>exactRecord({get '1-1'(){throw Error('must not invoke getter');}},['1-1']),/enumerable data/);
 const invalid=baseline().numeric.evolution.world;
 const values=Object.values(invalid.people)[0].values;
 values[Object.keys(values)[0]]=null;
 assert.throws(()=>validateWorld(invalid,{stage:'runtime'}),/unset/);
});
test('21-D indexed provenance matches all actual formal relationships and a mismatched class',()=>{
 const w=baseline().numeric.evolution.world,index=historicalSchoolBasisIndex(w);
 for(const r of Object.values(w.relationships))assert.equal(historicalSchoolBasis(w,r,index),historicalSchoolBasis(w,r));
 const r=structuredClone(Object.values(w.relationships)[0]);r.basis.referenceId='wrong-class';
 assert.equal(historicalSchoolBasis(w,r,index),false);
});
test('21-D numeric projection reports immutable direct value copies and changes its generation on a formal clock step',()=>{
 const w=baseline(),n=createSettlementSession(w.numeric);
 assert.equal(n.projectionGeneration(),0);
 const small=n.directPanel(),checked=deriveWorldPanel(n.world());
 assert.deepEqual(small,checked);
 small.精神=-99;assert.deepEqual(n.directPanel(),checked);
 const c=n.checkpoint();
 n.advanceDay({date:c.evolution.clock.date,schoolYearId:c.evolution.clock.schoolYearId,openingId:c.evolution.clock.openingId,serviceYear:1,teacherTenure:10});
 assert.equal(n.projectionGeneration(),1);
 assert.deepEqual(n.directPanel(),deriveWorldPanel(n.world()));
});
test('21-D headless append-only draft replays the same formal commands as the ordinary ordered batch',async()=>{
 const opening=baseline();
 const run=headless=>prepareWorldSequenceWithStories(opening,c=>({request:planProgression(c).request}),{
  limit:3,returnAt:2,headless,progressionOptions:options
 });
 const normal=await run(false),indexed=await run(true);
 assert.deepEqual(normal,indexed);
});

test('21-D ordered P settlement makes its real visible receipt available before a later notice',async()=>{
 const [{opened,lowFixture,apply,op},{academicAt},{currentPCareerOccurrence},{prepareWorldOperation},{pendingPanelSettlement}]=await Promise.all([
  import('./support/rescue-cards.js'),import('./support/senior-academic.js'),import('../src/runtime/p-career-state.js'),
  import('../src/runtime/transactions.js'),import('../src/runtime/panel-settlement.js')]);
 const made=opened();
 let w=lowFixture(made.w,{精神:45,熱忱:45,情緒:45,掌控:45});
 w=apply(academicAt(w,'2026-09-25'),[{type:'p-draw'}],'formal-event');
 const p=currentPCareerOccurrence(w);assert.equal(p.category,'P3');
 w=academicAt(w,w.position.date,p.startSlot);
 for(let i=1;i<p.pageCount;i++)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}],'formal-event');
 const finish=op(w,[{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event');
 const completed=prepareWorldOperation(w,finish).world;
 const notice=pendingPanelSettlement(completed);assert.ok(notice?.receiptId);
 const read=op(completed,[{type:'panel-settlement-read',receiptId:notice.receiptId}]);
 const oneByOne=prepareWorldOperation(completed,read).world;
 let i=0;
 const headless=await prepareWorldSequenceWithStories(w,c=>{
  if(i++===0)return {request:finish};
  assert.equal(c.panelReceiptId,notice.receiptId);
  return {request:read};
 },{limit:2,returnAt:2,headless:true,progressionOptions:options});
 assert.deepEqual(headless.world,oneByOne);
});

test('21-D retry seeds follow the formal opening, not streams added in the failed attempt',async()=>{
 const {retrySeedInputs}=await import('../simulation/phase21d-runner.mjs');
 const opening=baseline(),streams=retrySeedInputs(opening,123,'2026:autumn',1);
 assert.deepEqual(Object.keys(streams.streams),Object.keys(opening.random));
 assert.notDeepEqual(retrySeedInputs(opening,123,'2026:autumn',2),streams);
 assert.deepEqual(retrySeedInputs(opening,123,'2026:autumn',1),streams);
});
