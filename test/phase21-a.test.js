import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening,createDirectCareerOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {rescueCardTransition,teacherPolicyTransition} from '../src/player/p-state.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {restoreWorldState,runtimeOf} from '../src/runtime/model.js';
import {rescueCardInventory,RESCUE_CARD_KEY,rescueCardFinalSlot} from '../src/runtime/rescue-card-state.js';
import {rescueCardOptions} from '../src/runtime/rescue-card-window.js';
import {nextProgression} from '../src/runtime/progression.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {currentPCareerOccurrence} from '../src/runtime/p-career-state.js';
import {pendingSemesterReview} from '../src/runtime/reviews.js';
import {academicTermStatus} from '../src/runtime/academics.js';
import {createSave,encodeSave,restoreSave,saveToken,sameToken} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {semester,examSchedule,assessmentCalendar} from '../src/calendar/calendar.js';
import {formalSlot} from '../src/runtime/schedule.js';
import {createId} from '../src/contracts/foundation.js';
import {canonicalData} from '../src/changes/settlement.js';
import {teacherStatePolicyId} from '../src/runtime/teacher-state-policy.js';
import {tgCurrentCareerReservation,tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {drawTgCareerResult,loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';
import {readFile} from 'node:fs/promises';
import {academicAt} from './support/senior-academic.js';
import {id,request} from './support/runtime.js';

import {n,options,args,baseline,op,apply,use,readUse,ack,lowFixture,lowValues,opened,daily,ready,memory} from './support/rescue-cards.js';

test('formal integrated opening has 20 and legacy/prepared v3 stays readable without retroactive cards',()=>{
 const w=baseline();
 assert.equal(rescueCardInventory(w).count,20);
 assert.deepEqual(rescueCardInventory(w).supply,{attempts:0,random:null,pending:null});
 assert.equal(rescueCardInventory(createDirectCareerOpening(args)),null);
 const old=structuredClone(w);delete old.extensions[RESCUE_CARD_KEY];
 assert.deepEqual(restoreSave(encodeSave(createSave(old,old))).world,old);
 const bad=structuredClone(w);bad.extensions[RESCUE_CARD_KEY].count=21;
 assert.throws(()=>restoreWorldState(bad),/inventory/);
});
test('eligibility uses true values, untouched other states, no story multiplier',()=>{
 const before={精神:9.999,熱忱:68.12,情緒:78.987,掌控:100};
 assert.deepEqual(rescueCardTransition('精神',before).after,{...before,精神:14.999});
 for(const v of [0,10,10.001,100])assert.throws(()=>rescueCardTransition('精神',{...before,精神:v}));
 assert.throws(()=>rescueCardTransition('精神',{...before,掌控:0}));
 assert.equal(rescueCardTransition('精神',{...before,精神:.04}).after.精神,5.04);
});
test('ordinary operation opens exactly one daily window; consecutive genuine card transactions recheck the threshold',()=>{
 const {closed,end}=ready(); assert.equal(n(closed).teacherStates.精神,4);
 assert.throws(()=>prepareWorldOperation(end,use(end)),{code:'RESCUE_CARD'});
 assert.deepEqual(rescueCardOptions(closed),['精神']);
 const skip=prepareWorldOperation(closed,nextProgression(closed,options).request).world;
 assert.notEqual(skip.position.date,closed.position.date);
 assert.equal(rescueCardInventory(skip).count,20);
 const compound=apply(end,[{type:'campus',activity:'rest'},
  {type:'finish-slot',completedActivityIds:formalSlot(end).slot.activityIds},
  {type:'advance-time',planId:runtimeOf(end).plan.id,steps:1}]);
 assert.deepEqual(compound.position,end.position);
 assert.throws(()=>prepareWorldOperation(closed,use(closed,'熱忱')),{code:'RESCUE_CARD'});
 const q=use(closed),a=prepareWorldOperation(closed,q);
 assert.throws(()=>prepareWorldOperation(a.world,use(a.world)),{code:'RESCUE_CARD_PENDING'});
 assert.throws(()=>prepareWorldOperation(a.world,nextProgression(a.world,options).request),{code:'RESCUE_CARD_PENDING'});
 const read=readUse(a.world),b=prepareWorldOperation(read,use(read));
 assert.equal(n(b.world).teacherStates.精神,14);
 assert.equal(rescueCardInventory(b.world).count,18);
 assert.deepEqual(rescueCardOptions(b.world),[]);
 assert.equal(b.receipt.revision,a.receipt.revision+2);
 assert.equal(b.receipt.historyIds.length,1);
 assert.equal(b.receipt.numericReceiptIds.length,1);
 assert.deepEqual(b.world.numeric.receipts.at(-1).rescueCardState,{version:2,state:'精神',
  before:{...n(closed).teacherStates,精神:9},after:{...n(closed).teacherStates,精神:14}});
 assert.deepEqual(b.world.position,closed.position);
 assert.deepEqual(b.world.random,closed.random);
 assert.deepEqual(b.world.numeric.random,closed.numeric.random);
 assert.deepEqual(n(b.world).player,n(closed).player);
 assert.equal(prepareWorldOperation(b.world,q).duplicate,true);
 const afterRead=readUse(b.world);
 assert.throws(()=>prepareWorldOperation(afterRead,use(afterRead)),{code:'RESCUE_CARD'});
 const next=nextProgression(afterRead,options);
 assert.equal(next.request.operations[0].type,'advance-time');
 assert.notEqual(prepareWorldOperation(afterRead,next.request).world.position.date,b.world.position.date);
});
test('a real 9.999 pauses and settles, exactly 10 follows the original cross-day action',()=>{
 const near=daily(9.999),at=daily(10);
 assert.deepEqual(near.closed.position,near.end.position);
 const after=prepareWorldOperation(near.closed,use(near.closed)).world;
 assert.equal(n(after).teacherStates.精神,14.999);
 assert.notEqual(at.closed.position.date,at.end.position.date);
 assert.throws(()=>prepareWorldOperation(at.closed,use(at.closed)),{code:'RESCUE_CARD'});
});
test('world and receipt tampering, mixed operations and true zero cannot mint a recovery',()=>{
 const {closed}=ready(96);
 const q=use(closed);
 assert.throws(()=>prepareWorldOperation(closed,{...q,operations:[...q.operations,...q.operations]}),{code:'RESCUE_CARD'});
 assert.throws(()=>prepareWorldOperation(closed,{...q,actorId:n(closed).classroom.studentIds[0]}),{code:'RESCUE_CARD'});
 const saved=prepareWorldOperation(closed,q).world;
 let forged=structuredClone(saved);forged.extensions[RESCUE_CARD_KEY].count=20;
 assert.throws(()=>restoreWorldState(forged),/inventory/);
 forged=structuredClone(saved);forged.numeric.receipts.at(-1).rescueCardState.after.精神++;
 assert.throws(()=>restoreWorldState(forged),/rescue card numerical receipt/);
 const {w}=opened(),z=lowFixture(w,{...lowValues(4),熱忱:0});
 assert.equal(n(z).teacherStates.熱忱,0);
 assert.deepEqual(rescueCardOptions(z),[]);
 assert.throws(()=>prepareWorldOperation(z,use(z)),{code:'RESCUE_CARD'});
});
test('v3 CAS keeps retry opening unchanged; failed write, racing caller and exact replay are atomic',async()=>{
 const {closed,opening}=ready();
 const db=memory(createSave(closed,opening)),a=await createStoredSession(db,1),b=await createStoredSession(db,1);
 const before=a.snapshot(),q=use(closed);
 db.fail();await assert.rejects(a.execute(q),/quota/);
 assert.deepEqual(a.snapshot(),before);assert.deepEqual(await db.read(),before);assert.equal(db.writes(),0);
 const first=await a.execute(q);assert.equal(first.committed,true);
 await assert.rejects(b.execute({...q,id:id('operation','stale-other')}),{code:'STALE'});
 assert.equal((await b.execute(q)).duplicate,true);assert.equal(db.writes(),1);
 const persisted=restoreSave(await b.export());assert.equal(rescueCardInventory(persisted.world).count,19);
 assert.equal(n(persisted.world).teacherStates.精神,9);
 assert.deepEqual(rescueCardInventory(persisted.world).pendingUse,{resultId:persisted.world.numeric.receipts.at(-1).id,state:'精神',before:4,after:9});
 assert.deepEqual(persisted.opening,opening);
 const wrong=structuredClone(opening);delete wrong.extensions[RESCUE_CARD_KEY];
 assert.throws(()=>createSave(persisted.world,wrong),/rescue card contract/);
});
test('formal retry discards failed-attempt cards and keeps its original opening',async()=>{
 const {opening,closed}=ready(96,.1);
 let w=readUse(prepareWorldOperation(closed,use(closed)).world);
 w=prepareWorldOperation(w,nextProgression(w,options).request).world;
 // Resolve a real negative result from the next official T/G draw, using
 // the existing pinned source and actual outcome roll, not an injected R.
 const lock=tgDrawRecord(w);
 assert.ok(lock.selected.length);
 w=apply(w,[{type:'tg-career-draw'}],'formal-event');
 w=academicAt(w,w.position.date,lock.selected[0].slotId);
 const row=tgCurrentCareerReservation(w);
 const source=await loadTgCareerResultSource(row,p=>readFile(new URL(p,new URL('../',import.meta.url))));
 w=prepareWorldOperation(w,op(w,[{type:'tg-career-start',storyId:row.storyId}],'formal-event'),{tgSource:source}).world;
 const choice=['A','B','C','D'].find(label=>{
  const raw=drawTgCareerResult(source,label,w.random.events).input.states;
  return ['熱忱','情緒','掌控'].some(k=>raw[k]<0);
 });
 assert.ok(choice);
 w=prepareWorldOperation(w,op(w,[{type:'tg-career-confirm',storyId:row.storyId,optionId:choice,pages:[]}],'formal-event'),{tgSource:source}).world;
 w=prepareWorldOperation(w,op(w,[{type:'tg-career-finish',storyId:row.storyId,pages:[]}],'formal-event'),{tgSource:source}).world;
 assert.ok(failureResult(w));
 assert.throws(()=>prepareWorldOperation(w,use(w)),{code:'YEAR_FAILED'});
 assert.equal(rescueCardInventory(w).count,19);
 while(pendingPhase20Avg(w)){
  const a=pendingPhase20Avg(w);w=apply(w,[a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'}]);
 }
 const failed=failureResult(w);
 const reset=forkWorldAttempt(opening,{attemptId:id('attempt','retry-21a'),failureId:failed.id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,
  expectedRevision:runtimeOf(w).revision,seeds:{settlement:5,streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,7]))}},w);
 assert.deepEqual(n(reset).teacherStates,n(opening).teacherStates);
 assert.deepEqual(rescueCardInventory(reset),rescueCardInventory(opening));
 assert.equal(runtimeOf(reset).history.some(h=>h.type==='rescue-card-use'),false);
 assert.deepEqual(restoreSave(encodeSave(createSave(reset,opening))).world,reset);
});
test('winter opening captures the remaining 19 cards without refilling',async()=>{
 const {closed,opening}=ready();
 let w=readUse(prepareWorldOperation(closed,use(closed)).world);
 const termId='2026:autumn',policy=assessmentCalendar(termId,1);
 w=academicAt(w,semester(termId).start);
 if(!academicTermStatus(w,termId))w=apply(w,[{type:'academic',action:'open',termId}]);
 const exams=[...examSchedule(termId,1),...(policy.ordinaryAssessmentDates?[{round:0,dates:policy.ordinaryAssessmentDates}]:[])];
 for(const exam of exams.filter(x=>x.dates.at(-1)<'2027-01-22').sort((a,b)=>a.dates.at(-1).localeCompare(b.dates.at(-1)))){
  w=academicAt(w,exam.dates.at(-1),'private');
  w=apply(w,[{type:'academic',action:'assess',termId,round:exam.round}]);
 }
 w=academicAt(w,'2027-01-22','early');
 w=apply(w,[{type:'p-draw'}],'formal-event');
 const p=currentPCareerOccurrence(w);
 if(p.status==='selected'){
  w=academicAt(w,w.position.date,p.startSlot);
  for(let i=1;i<p.pageCount;i++)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}],'formal-event');
  w=ack(apply(w,[{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event'));
 }
 w=academicAt(w,'2027-01-22','private');
 w=ack(apply(w,[{type:'school-action',activity:'rest'}]));
 const review=pendingSemesterReview(w);
 assert.ok(review);
 assert.deepEqual(rescueCardOptions(w),[]);
 assert.throws(()=>prepareWorldOperation(w,use(w)),{code:'RESCUE_CARD'});
 const bag=memory(createSave(w,opening)),session=await createStoredSession(bag,1);
 await session.execute(op(w,[{type:'read-semester-review',reviewId:review.id}]));
 w=session.snapshot().payload.world;
 for(let i=0;pendingPhase20Avg(w)&&i<10;i++){
  const a=pendingPhase20Avg(w);
  await session.execute(op(w,[a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'}]));
  w=session.snapshot().payload.world;
 }
 const checkpoint=session.snapshot().payload.opening;
 assert.notDeepEqual(checkpoint.position,opening.position);
 assert.equal(rescueCardInventory(checkpoint).count,19);
 assert.equal(rescueCardInventory(w).count,19);
 assert.equal(n(checkpoint).teacherStates.精神,40);
 assert.deepEqual(restoreSave(await session.export()).opening,checkpoint);
});

test('weekly long vacation and H4 are not treated as individual use-card days',()=>{
 const w=baseline();
 assert.equal(rescueCardFinalSlot(w,{date:'2026-08-22',slotId:'vacation-day'}),false);
 assert.equal(rescueCardFinalSlot(w,{date:'2029-06-04',slotId:'vacation-day'}),false);
 assert.equal(rescueCardFinalSlot(w,{date:'2026-07-25',slotId:'evening'}),true);
});
