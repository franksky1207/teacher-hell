import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { STATE_NAMES } from '../src/player/panel.js';
import { nextProgression } from '../src/runtime/progression.js';
import { PHASE20_AVG_PAGES,pendingPhase20Avg } from '../src/runtime/phase20-avg-state.js';
import { tgCurrentCareerReservation,tgDrawRecord } from '../src/runtime/tg-career-state.js';
import { loadTgCareerResultSource } from '../src/runtime/tg-career-result.js';
import { rescueCardInventory } from '../src/runtime/rescue-card-state.js';
import { daily,lowFixture,n,opened,op,options,use } from './support/rescue-cards.js';
import { academicAt } from './support/senior-academic.js';
import assert from 'node:assert/strict';
import { failureOpening,runFailure,failureRequest,failureApply } from './support/failure-scenario.js';
import { failureResult,crisisContext,HOMEROOM_KEY } from '../src/runtime/homeroom.js';
import { prepareWorldOperation,forkWorldAttempt } from '../src/runtime/transactions.js';
import { runtimeOf,restoreWorldState,WorldError } from '../src/runtime/model.js';
import { createSave,restoreSave,sameToken,saveToken } from '../src/storage/format.js';
import { createStoredSession } from '../src/storage/session.js';
import { readAnnualFailure } from '../src/runtime/views.js';
import { id } from './support/runtime.js';
const clone=structuredClone;
let social;
function objectiveLegacyOutcome(){return social??=runFailure(failureOpening(),{route:'social'}).world;}
function memory(){const slots=new Map();let fail=false;return {fail(){fail=true;},async read(slot){return clone(slots.get(slot)??{payload:null,token:null});},async write(slot,payload,expected){const previous=await this.read(slot);if(!sameToken(previous.token,expected))throw new WorldError('STALE','changed');if(fail){fail=false;throw Error('quota');}const token=saveToken({payload,generation:(previous.token?.generation??0)+1}),saved={payload:restoreSave(payload),token};slots.set(slot,saved);return clone(saved);}};}
const retryOptions=(w,n)=>({attemptId:id('attempt','formal-retry-'+n),seeds:{settlement:33+n,streams:Object.fromEntries(Object.keys(failureOpening().random).map(k=>[k,n]))},failureId:failureResult(w).id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,expectedRevision:runtimeOf(w).revision});

test('failure: real healthy teacher, notice, cross-day executed unfair replacement, unique known terminal and no success grade',()=>{
 const w=objectiveLegacyOutcome(),h=failureResult(w);assert.ok(h);assert.equal(crisisContext(w).risk.band,'一般');
 const notice=runtimeOf(w).history.find(h=>h.type==='homeroom-result'&&h.data.kind==='notice');assert.ok(notice.at.date<h.at.date);assert.equal(h.data.kinds[0],'replaced');assert.equal(h.data.score,null);assert.equal(h.data.grade,null);
 assert.equal(runtimeOf(w).history.filter(h=>h.type==='annual-failure').length,1);assert.equal(runtimeOf(w).history.some(h=>h.type==='annual-success'),false);
 const baseline=w.extensions[HOMEROOM_KEY],a=w.numeric.evolution.world.registry.assignments.find(a=>a.id===baseline.assignmentId);assert.equal(a.until,h.at.date);assert.equal(w.numeric.evolution.world.player.year,1);assert.equal(w.numeric.evolution.world.classroom.studentIds.length,40);
 const visible=readAnnualFailure(w);assert.equal(Object.keys(visible.comparison).length,10);for(const k of ['memory','risk','sourceHistoryIds','attemptId','playerId','factIds'])assert.equal(k in visible,false);assert.match(visible.summary,/爭議/);
 const last=JSON.parse(runtimeOf(w).commits.at(-1).request);assert.equal(prepareWorldOperation(w,last).duplicate,true);
 const missing=clone(w);runtimeOf(missing).history.find(row=>row.type==='homeroom-result'&&row.data.kind==='replaced').data.effectiveAt=null;
 assert.throws(()=>restoreWorldState(missing),'legacy objective receipt still needs its effective date');
 const observation=clone(w);runtimeOf(observation).history.find(row=>row.type==='crisis-observation').data.memory++;
 assert.throws(()=>restoreWorldState(observation),'legacy crisis observation cannot be rewritten');

 for(const ops of [[{type:'advance-time',planId:runtimeOf(w).plan.id,steps:1}],[{type:'settle-school-year'}],[{type:'sample',stream:'events',id:'after-failure',weights:[1]}]])assert.throws(()=>prepareWorldOperation(w,failureRequest(w,ops,'routine')),{code:'YEAR_FAILED'});
});

// Test-owned validated adoption and date/slot projection, as in the existing
// 21-D fixture. The checked catalogue, day lock and actual T/G choice alone
// settle the state and create the terminal; no terminal or recovery is injected.
const readResource=path=>readFile(new URL(path,new URL('../',import.meta.url)));
const loadSource=w=>loadTgCareerResultSource(tgCurrentCareerReservation(w),readResource);
async function zeroThroughFormalStory(state,date,storyId,optionId){
 const {opening,w}=opened('state-zero-exact',false);
 const positioned=academicAt(w,date),lock=tgDrawRecord(positioned);
 const reservation=lock.selected.find(item=>item.storyId===storyId);
 assert.ok(reservation,'the real deterministic day lock includes this case');
 const locked=prepareWorldOperation(positioned,op(positioned,[{type:'tg-career-draw'}],'formal-event')).world;
 const low=Object.fromEntries(STATE_NAMES.map(k=>[k,k===state ? 0.01 : 80]));
 const before=lowFixture(academicAt(locked,date,reservation.slotId),low);
 assert.deepEqual(n(before).teacherStates,low);
 assert.equal(failureResult(before),null,'even a near-zero nonzero state is not failure');
 assert.equal(tgCurrentCareerReservation(before)?.storyId,storyId);
 const db=memory();const session=await createStoredSession(db,1,{loadTgSource:loadSource});
 await session.import(createSave(before,opening),{expectedToken:null});
 const world=()=>session.snapshot().payload.world;
 for(const operation of [{type:'tg-career-start',storyId},{type:'tg-career-confirm',storyId,optionId,pages:[]}])
  await session.execute(op(world(),[operation],'formal-event'));
 const confirm=runtimeOf(world()).commits.at(-1);
 assert.equal(JSON.parse(confirm.request).operations[0].optionId,optionId);
 const numeric=world().numeric.receipts.filter(r=>confirm.numericReceiptIds.includes(r.id)&&r.tgTeacherState);
 assert.equal(numeric.length,1);
 assert.ok(JSON.parse(numeric[0].request).operation.raw[state]<0);
 assert.equal(failureResult(world()),null,'the terminal waits for formal story completion');
 const last=op(world(),[{type:'tg-career-finish',storyId,pages:[]}],'formal-event');
 await session.execute(last);
 const terminal=world(),h=failureResult(terminal);
 assert.ok(h);
 assert.deepEqual(h.data.kinds,['state-zero']);
 assert.equal(h.data.grade,null);assert.equal(h.data.score,null);
 assert.deepEqual(STATE_NAMES.filter(name=>n(terminal).teacherStates[name]===0),[state]);
 assert.equal(runtimeOf(terminal).history.filter(x=>x.type==='annual-failure').length,1);
 const owner=runtimeOf(terminal).commits.find(x=>x.id===h.operationId);
 assert.ok(owner.historyIds.includes(h.id));
 assert.equal(h.operationId,last.id);
 const duplicate=await session.execute(last);
 assert.equal(duplicate.duplicate,true);
 assert.deepEqual(world(),terminal);
 return {db,session,world,opening,terminal,h};
}
const normalStep=w=>op(w,[{type:'school-action',activity:'automatic'}]);
async function finishFailureAvg(session,world,h){
 assert.equal(nextProgression(world(),options).status,'phase20-avg-required');
 await assert.rejects(session.execute(normalStep(world())),e=>['YEAR_FAILED','PHASE20_AVG_PENDING'].includes(e.code));
 await assert.rejects(session.execute(op(world(),[{type:'phase20-avg-finish',sourceId:h.id}])),{code:'PHASE20_AVG_PENDING'});
 for(let page=0;page<PHASE20_AVG_PAGES;page++){
  const pending=pendingPhase20Avg(world());
  assert.deepEqual([pending.id,pending.kind,pending.page],[h.id,'failure',page]);
  await session.execute(op(world(),[page===PHASE20_AVG_PAGES-1
   ?{type:'phase20-avg-finish',sourceId:h.id}:{type:'phase20-avg-page',sourceId:h.id,direction:'next'}]));
 }
 assert.equal(pendingPhase20Avg(world()),null);
 assert.equal(nextProgression(world(),options).status,'failed');
 assert.deepEqual(failureResult(world()),h,'presentation does not change the terminal source');
 await assert.rejects(session.execute(normalStep(world())),{code:'YEAR_FAILED'});
}
const retryFrom=(w,h,label,opening)=>({attemptId:id('attempt',label),seeds:{settlement:37,
 streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,9]))},failureId:h.id,failedAttemptId:w.identity.attemptId,
 schoolYearId:w.position.schoolYearId,expectedRevision:runtimeOf(w).revision});

test('failure: any single formal state reaches zero through source-checked T/G, saves one terminal and retries the semester',async()=>{
 for(const [state,date,storyId,optionId] of [
  ['精神','2026-07-20','T1-024','A'],['熱忱','2026-07-24','T1-015','A'],
  ['情緒','2026-07-20','T1-014','C'],['掌控','2026-07-20','T1-014','C']
 ]){
  const {db,session,world,opening,terminal,h}=await zeroThroughFormalStory(state,date,storyId,optionId);
  assert.deepEqual((await createStoredSession(db,1)).snapshot().payload.world,terminal);
  const corrupted=clone(terminal);
  failureResult(corrupted).data.kinds=['resigned'];
  assert.throws(()=>restoreWorldState(corrupted));
  await finishFailureAvg(session,world,h);
  const exhausted=world(),retained=(await createStoredSession(db,1)).snapshot().payload.world;
  assert.deepEqual(failureResult(retained),h);
  const stale=await createStoredSession(db,1);
  const retry=retryFrom(exhausted,h,'four-state-retry-'+state,opening);
  const saved=await session.retry(retry);
  assert.equal(saved.committed,true);
  assert.notEqual(world().identity.attemptId,exhausted.identity.attemptId);
  assert.deepEqual(n(world()).teacherStates,n(opening).teacherStates);
  assert.deepEqual(world().position,opening.position);
  assert.equal(failureResult(world()),null);
  const retryRow=runtimeOf(world()).history.findLast(row=>row.type==='retry');
  assert.equal(retryRow.data.abandonedAttemptId,exhausted.identity.attemptId);
  assert.ok(retryRow.data.attemptIds.includes(exhausted.identity.attemptId));
  const retryOwner=runtimeOf(world()).commits.find(row=>row.id===retryRow.operationId);
  assert.equal(JSON.parse(retryOwner.request).authorization.failureId,h.id);
  assert.equal((await session.retry(retry)).duplicate,true);
  await assert.rejects(stale.retry(retry),{code:'STALE'});
  assert.deepEqual((await createStoredSession(db,1)).snapshot(),session.snapshot());
  assert.equal(runtimeOf(exhausted).history.filter(x=>x.type==='annual-failure').length,1,
   'retry keeps the immutable terminal prerequisite, not the failed history in the new live attempt');
 }
});

test('failure: thoughts, pending resignation, interim notice and effective pre-execution remedy do not end the year',()=>{
 const thought=runFailure(failureOpening(),{route:'pressure',option:'think',maxDays:0}).world;assert.equal(failureResult(thought),null);assert.ok(runtimeOf(thought).history.some(h=>h.type==='homeroom-result'&&h.data.kind==='thought'));
 const pending=runFailure(failureOpening(),{route:'social',option:'pending',stopBeforeFailure:true}).world;assert.equal(failureResult(pending),null);assert.ok(runtimeOf(pending).history.some(h=>h.type==='homeroom-result'&&h.data.kind==='resignation-pending'));
 const preserved=runFailure(failureOpening(),{route:'social',option:'review',maxDays:2}).world;assert.equal(failureResult(preserved),null);assert.ok(runtimeOf(preserved).history.some(h=>h.type==='homeroom-result'&&h.data.kind==='restored'));
 const w=objectiveLegacyOutcome();assert.throws(()=>forkWorldAttempt(failureOpening(),retryOptions(w,1),pending),{code:'RETRY_UNAUTHORIZED'});
});

test('failure: a legal rescue restores a positive state only; terminal recovery requires the verified retry',async()=>{
 const {opening,closed,end}=daily(4,80,false);
 const db=memory(),session=await createStoredSession(db,1);
 await session.import(createSave(closed,opening),{expectedToken:null});
 const world=()=>session.snapshot().payload.world;
 assert.equal(n(world()).teacherStates.精神,4);
 assert.equal(failureResult(world()),null);
 assert.throws(()=>prepareWorldOperation(end,use(end,'精神')),{code:'RESCUE_CARD'});
 await assert.rejects(session.execute(use(world(),'掌控')),{code:'RESCUE_CARD'});
 assert.deepEqual(world(),closed,'no eligible source means no recovery commit');
 const request=use(world(),'精神');
 await session.execute(request);
 assert.deepEqual(n(world()).teacherStates,{...n(closed).teacherStates,精神:10});
 assert.equal(rescueCardInventory(world()).count,rescueCardInventory(closed).count-1);
 assert.ok(runtimeOf(world()).history.some(h=>h.type==='rescue-card-use'&&h.operationId===request.id));
 assert.ok(world().numeric.receipts.some(r=>r.rescueCardState?.before.精神===4&&r.rescueCardState?.after.精神===10));
 assert.equal(failureResult(world()),null);
 assert.equal((await session.execute(request)).duplicate,true);
 assert.deepEqual((await createStoredSession(db,1)).snapshot(),session.snapshot());

 // Independent terminal fixture: recovery cannot silently clear saved failure.
 const failed=await zeroThroughFormalStory('精神','2026-07-20','T1-024','A');
 await finishFailureAvg(failed.session,failed.world,failed.h);
 const before=failed.session.snapshot();
 await assert.rejects(failed.session.execute(use(failed.world(),'精神')),{code:'YEAR_FAILED'});
 assert.deepEqual(failed.session.snapshot(),before);
 assert.deepEqual(failureResult((await createStoredSession(failed.db,1)).snapshot().payload.world),failed.h);
 const retry=retryFrom(failed.world(),failed.h,'state-recovery-needs-retry',failed.opening);
 await assert.rejects(failed.session.retry({...retry,failureId:'unowned-failure'}),{code:'RETRY_UNAUTHORIZED'});
 await failed.session.retry(retry);
 assert.equal(failureResult(failed.world()),null);
 assert.deepEqual(n(failed.world()).teacherStates,n(failed.opening).teacherStates);
});

test('failure: older legitimate temporary cover receipts remain valid without a new player failure route',()=>{
 const opening=failureOpening(),before=runFailure(opening,{route:'physical',maxDays:2}).world;
 assert.equal(crisisContext(before).ordinary,3);
 const supported=runFailure(before,{route:'support',option:'leave',maxDays:0}).world;
 const temporary=runtimeOf(supported).history.filter(h=>h.type==='homeroom-result'&&h.data.kind==='temporary');
 assert.equal(temporary.length,1);
 assert.equal(temporary[0].data.effectiveAt,null);
 assert.equal(failureResult(supported),null);
 assert.deepEqual(restoreSave(createSave(supported,opening)).world,supported);
});

test('failure: full three retries, reload/export/import, CAS, wrong authorization, rollback and pristine opening isolation',async()=>{
 const opening=failureOpening(),db=memory(),s=await createStoredSession(db,1);await s.initialize(opening);
 const empty=s.snapshot();await assert.rejects(s.retry({attemptId:id('attempt','unfailed'),seeds:{}}),{code:'RETRY_UNAUTHORIZED'});assert.deepEqual(s.snapshot(),empty);
 let w=objectiveLegacyOutcome();
 // Retry validates frozen source branches and returns an independently owned
 // world; reducing large temporary copies must not weaken isolation.
 const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const x of Object.values(v))freeze(x);}return v;},frozenOpening=freeze(clone(opening)),frozenFailure=freeze(clone(w));
 const detached=forkWorldAttempt(frozenOpening,retryOptions(w,99),frozenFailure);detached.events.push({id:'discarded-isolation-probe'});
 assert.deepEqual(frozenOpening,opening);assert.deepEqual(frozenFailure,w);assert.equal(detached.events.length,opening.events.length+1);
 for(let n=1;n<=3;n++){
  if(n>1)w=runFailure(s.snapshot().payload.world,{route:'social',maxDays:5}).world;
  await s.import(createSave(w,opening),{expectedToken:s.snapshot().token,confirmed:true});
  const text=await s.export(),copy=await createStoredSession(db,2);await copy.import(text,{expectedToken:copy.snapshot().token,confirmed:!!copy.snapshot().payload});const reloaded=await createStoredSession(db,2);assert.ok(failureResult(reloaded.snapshot().payload.world));
  const opts=retryOptions(w,n),before=s.snapshot();
  for(const change of [{failureId:'forged'},{failedAttemptId:id('attempt','wrong')},{schoolYearId:'wrong'},{expectedRevision:0}])await assert.rejects(s.retry({...opts,...change}),{code:'RETRY_UNAUTHORIZED'});
  db.fail();await assert.rejects(s.retry(opts),/quota/);assert.deepEqual(s.snapshot(),before);assert.deepEqual(await db.read(1),before);
  const stale=await createStoredSession(db,1);await s.retry(opts);const fresh=s.snapshot();assert.equal((await s.retry(opts)).duplicate,true);assert.deepEqual(s.snapshot(),fresh);await assert.rejects(stale.retry(opts),{code:'STALE'});
  assert.deepEqual(fresh.payload.opening,opening);assert.deepEqual(fresh.payload.world.numeric.evolution,opening.numeric.evolution);assert.deepEqual(fresh.payload.world.events,opening.events);assert.equal(failureResult(fresh.payload.world),null);assert.equal(runtimeOf(fresh.payload.world).facts.length,0);assert.equal(runtimeOf(fresh.payload.world).commits.length,2);
  for(let old=1;old<n;old++)assert.throws(()=>forkWorldAttempt(opening,{...opts,attemptId:id('attempt','formal-retry-'+old)},w),{code:'ATTEMPT'});
  await assert.rejects(s.execute(failureRequest(w,[{type:'sample',stream:'events',id:'old',weights:[1]}])),{code:'ATTEMPT'});
  await s.execute(failureRequest(fresh.payload.world,[{type:'academic',action:'open',termId:'2026:autumn'}],'routine'));assert.ok(s.snapshot().payload.world.numeric.evolution.world.registry);
 }
});

test('failure: legacy annual saves remain compatible, explicit opening-only opt-in and unknown extension versions reject',()=>{
 const w=failureOpening(),unowned=clone(w);unowned.numeric.evolution.world.registry.assignments.find(a=>a.id===unowned.extensions[HOMEROOM_KEY].assignmentId).until=w.position.date;assert.throws(()=>restoreWorldState(unowned));const bad=clone(w);bad.extensions[HOMEROOM_KEY].version=2;assert.throws(()=>restoreWorldState(bad));const stripped=clone(w);delete stripped.extensions[HOMEROOM_KEY];assert.deepEqual(restoreSave(createSave(stripped,stripped)).world,stripped);assert.throws(()=>createSave(w,stripped));
});
