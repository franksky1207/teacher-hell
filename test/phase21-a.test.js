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

const n=w=>w.numeric.evolution.world;
const options={enablePCareer:true,enableTGCareer:true,enableP6:true};
const args={abilityDraft:createDirectAbilityDraft(75,'normal'),seed:75,difficulty:'normal',subject:'數學',
 careerKey:'21-a-isolated-0',taipeiDate:'2026-12-10'};
const baseline=()=>createIntegratedDirectOpening(args);
const op=(w,o,kind='routine',name=o[0].type)=>({...request(w,name+'-'+runtimeOf(w).revision,o),calendarContext:{kind}});
const apply=(w,o,kind,name)=>prepareWorldOperation(w,op(w,o,kind,name)).world;
const use=(w,state='精神')=>op(w,[{type:'rescue-card-use',state}]);
const ack=w=>{const p=pendingPanelSettlement(w);return p?apply(w,[{type:'panel-settlement-read',receiptId:p.receiptId}]):w;};

// Isolated setup: a deterministic adoption projection supplies low input
// values. It is a test-owned, validated v3 fixture, not an official R result.
function lowFixture(w,values){
 const out=apply(w,[{type:'sample',stream:'events',id:'21a-fixture-setup',weights:[1]}]);
 const rt=runtimeOf(out),owner=rt.commits.at(-1),attemptId=out.identity.attemptId,date=out.position.date;
 const receiptId=teacherStatePolicyId(attemptId,owner.id,'adopt',date);
 const transition=teacherPolicyTransition('adopt',values);
 const numerical={attemptId,id:receiptId,date,sequence:1,operation:{type:'teacher-state-policy',kind:'adopt'}};
 out.numeric.receipts.push({id:receiptId,date,sequence:1,request:canonicalData(numerical),changes:[],recovery:null,teacherStatePolicy:transition});
 n(out).teacherStates=transition.after;
 const order=rt.history.length+1,h={id:createId('history',[attemptId,owner.id,String(order)]),order,operationId:owner.id,attemptId,
  type:'teacher-state-policy',eventId:null,stageId:null,factIds:[],at:{date,slotId:out.position.slotId},cursor:rt.plan.cursor,data:{kind:'adopt',receiptId}};
 rt.history.push(h);owner.historyIds.push(h.id);owner.numericReceiptIds.push(receiptId);
 return restoreWorldState(out);
}
const lowValues=(v,rest=100)=>({精神:v,熱忱:rest,情緒:rest,掌控:rest});
function chooseZeroTg(w,first='2026-07-20'){
 for(let d=Number(first.slice(-2));d<=31;d++){
  const at=academicAt(w,first.slice(0,-2)+String(d).padStart(2,'0'));
  const day=formalSlot(at).day;
  if(day.kind!=='summer-camp')continue;
  if(tgDrawRecord(at).selected.length===0)return apply(at,[{type:'tg-career-draw'}],'formal-event');
 }
 throw new Error('Fixed sample lacks a zero-draw summer class day');
}
function opened(){
 const opening=baseline();
 let w=apply(opening,[{type:'p-adopt'}],'formal-event');
 w=apply(w,[{type:'academic',action:'open'}]);
 return {opening,w};
}
function daily(value=4,rest=100){
 const {opening,w}=opened();const drawn=chooseZeroTg(w);
 const thin=lowFixture(drawn,lowValues(value,rest));
 // Date/slot isolation follows the project's existing academic test helper.
 // The real hold/window is established by school-action → finish-slot below.
 const end=academicAt(thin,thin.position.date,formalSlot(thin).day.slots.at(-1).id);
 assert.equal(rescueCardFinalSlot(end),true);
 const next=nextProgression(end,options);
 assert.equal(next.request.operations[0].type,'school-action');
 const closed=ack(prepareWorldOperation(end,next.request).world);
 return {opening,closed,end};
}
function ready(amount=96,rest=100){
 const data=daily(100-amount,rest);
 assert.deepEqual(data.closed.position,data.end.position);
 return data;
}
function memory(initial){
 let payload=structuredClone(initial),generation=1,writes=0,fail=false;
 let token=saveToken({payload,generation});
 return {fail(){fail=true;},writes(){return writes;},async read(){return structuredClone({payload,token});},async inspect(){return {token:structuredClone(token)};},
  async write(slot,next,expected){if(!sameToken(expected,token))throw Object.assign(Error('CAS'),{code:'STALE'});
   if(fail){fail=false;throw Error('simulated quota failure');}payload=structuredClone(next);token=saveToken({payload,generation:++generation});writes++;return this.read();}};
}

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
 const q=use(closed),a=prepareWorldOperation(closed,q),b=prepareWorldOperation(a.world,use(a.world));
 assert.equal(n(b.world).teacherStates.精神,14);
 assert.equal(rescueCardInventory(b.world).count,18);
 assert.deepEqual(rescueCardOptions(b.world),[]);
 assert.equal(b.receipt.revision,a.receipt.revision+1);
 assert.equal(b.receipt.historyIds.length,1);
 assert.equal(b.receipt.numericReceiptIds.length,1);
 assert.deepEqual(b.world.numeric.receipts.at(-1).rescueCardState,{version:2,state:'精神',
  before:{...n(closed).teacherStates,精神:9},after:{...n(closed).teacherStates,精神:14}});
 assert.deepEqual(b.world.position,closed.position);
 assert.deepEqual(b.world.random,closed.random);
 assert.deepEqual(b.world.numeric.random,closed.numeric.random);
 assert.deepEqual(n(b.world).player,n(closed).player);
 assert.equal(prepareWorldOperation(b.world,q).duplicate,true);
 assert.throws(()=>prepareWorldOperation(b.world,use(b.world)),{code:'RESCUE_CARD'});
 const next=nextProgression(b.world,options);
 assert.equal(next.request.operations[0].type,'advance-time');
 assert.notEqual(prepareWorldOperation(b.world,next.request).world.position.date,b.world.position.date);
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
 assert.deepEqual(persisted.opening,opening);
 const wrong=structuredClone(opening);delete wrong.extensions[RESCUE_CARD_KEY];
 assert.throws(()=>createSave(persisted.world,wrong),/rescue card contract/);
});
test('formal retry discards failed-attempt cards and keeps its original opening',async()=>{
 const {opening,closed}=ready(96,.1);
 let w=prepareWorldOperation(closed,use(closed)).world;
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
 let w=prepareWorldOperation(closed,use(closed)).world;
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
