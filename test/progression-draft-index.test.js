import test from 'node:test';
import assert from 'node:assert/strict';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf} from '../src/runtime/model.js';
import {nextProgression,progressionContext} from '../src/runtime/progression.js';
import {currentPCareerStory,indexProgressionDraft,pCareerHistory} from '../src/runtime/p-career-state.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {pDay} from '../src/runtime/p-career.js';
import {eventWorld} from './support/event-fixtures.js';
import {academicAt} from './support/senior-academic.js';

const opts={enablePCareer:true,enableTGCareer:true,enableP6:true};
const pRequest=(w,op)=>({id:createId('operation',['p-draft-index',String(runtimeOf(w).revision),op.type]),attemptId:w.identity.attemptId,expectedRevision:runtimeOf(w).revision,actorId:w.identity.playerId,preconditions:[],calendarContext:{kind:'formal-event'},operations:[op]});
function forward(draft,world){
 const journal=runtimeOf(draft).history, next=structuredClone(world), nextRuntime=runtimeOf(next);
 assert.deepEqual(journal,nextRuntime.history.slice(0,journal.length));
 journal.push(...nextRuntime.history.slice(journal.length));
 nextRuntime.history=journal;
 Object.assign(draft,next);
}
test('append-only progression cache agrees with fresh reads after legal P adoption, draw, page, and detached context edits',()=>{
 const date='2026-10-01';
 const start=academicAt(eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'}),date,pDay(date).firstSlot);
 const draft=structuredClone(start);indexProgressionDraft(draft);
 let world=start;
 const check=()=>{
  const projection=progressionContext(draft,opts);
  assert.deepEqual(projection,progressionContext(world,opts));
  assert.deepEqual(pCareerHistory(draft),pCareerHistory(world));
  projection.catalogueIds.push('synthetic');
  if(projection.pStory)projection.pStory.page=-1;
  assert.deepEqual(progressionContext(draft,opts),progressionContext(world,opts));
 };
 for(const expected of ['p-adopt','p-draw']){
  check();const action=nextProgression(world,opts);
  assert.equal(action.request.operations[0].type,expected);
  world=prepareWorldOperation(world,action.request).world;forward(draft,world);
 }
 check();
 const selected=pCareerHistory(world).at(-1);
 world=academicAt(world,date,selected.interlude?.beforeSlot??selected.startSlot);forward(draft,world);
 assert.equal(currentPCareerStory(draft).page,0);
 world=prepareWorldOperation(world,pRequest(world,{type:'p-page',direction:'next',occurrenceKey:selected.occurrenceKey})).world;forward(draft,world);
 assert.equal(currentPCareerStory(draft).page,1);check();
 Object.assign(draft,structuredClone(start));
 assert.deepEqual(progressionContext(draft,opts),progressionContext(start,opts));
 assert.equal(pCareerHistory(draft).length,0);
});
