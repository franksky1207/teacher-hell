import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {BALANCE_21D,hasBalance21D} from '../src/player/phase21d-balance.js';
import {scaledStoryStateTransition,teacherPolicyTransition} from '../src/player/p-state.js';
import {annualRescueAward,annualRescueDay,rescueCardInventory,lowestRescueState} from '../src/runtime/rescue-card-state.js';
import {drawTgTarget} from '../src/runtime/tg-draw.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {runtimeOf} from '../src/runtime/model.js';
import {generalRecoveryDay} from '../src/runtime/teacher-state-policy.js';
import {calendarDay,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {createSave,restoreSave,encodeSave} from '../src/storage/format.js';
import {daily,n,options,use,readUse,op} from './support/rescue-cards.js';

const opening=difficulty=>createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(75,difficulty),seed:75,difficulty,subject:'數學',
 careerKey:'phase21d-formal-'+difficulty,taipeiDate:'2026-12-11'});
const roundtrip=(w,cp=w)=>restoreSave(encodeSave(createSave(w,cp))).world;
for(const [difficulty,initial,floor,total,negative,positive] of [
 ['easy',98,44,450,1.115,1.0375],['normal',93,50,360,1.19,1],['hard',91,57,270,1+53/200,.9625]
]){
 test('79-15-52 opening, state factors and floor: '+difficulty,()=>{
  const w=opening(difficulty);
  assert.ok(hasBalance21D(w));
  assert.deepEqual(n(w).player.abilities,createDirectAbilityDraft(75,difficulty).abilities);
  assert.equal(ABILITY_NAMES.reduce((a,k)=>a+n(w).player.abilities[k],0),total);
  assert.deepEqual(STATE_NAMES.map(k=>n(roundtrip(w)).teacherStates[k]),Array(4).fill(initial));
  assert.deepEqual(rescueCardInventory(w).supply,{attempts:0,random:null,pending:null});
  const r=scaledStoryStateTransition({精神:-2,熱忱:1,情緒:0,掌控:-1},n(w).teacherStates,total/6,BALANCE_21D);
  assert.deepEqual([r.negative,r.positive],[negative,positive]);
  assert.deepEqual(r.scaled,{精神:-2*negative,熱忱:positive,情緒:0,掌控:-negative});
  const before={精神:floor-1,熱忱:floor,情緒:floor+1,掌控:100};
  const after={...before,精神:floor};
  assert.deepEqual(teacherPolicyTransition('semester',before,difficulty).after,after);
  assert.deepEqual(teacherPolicyTransition('semester',after,difficulty).after,after);
  const failed={...before,情緒:0};
  assert.deepEqual(teacherPolicyTransition('semester',failed,difficulty).after,failed);
  assert.deepEqual(teacherPolicyTransition('holiday',before,difficulty).after,{精神:floor,熱忱:floor+1,情緒:floor+2,掌控:100});
 });
}
test('21-D changes only the 0/3 daily target weights, not the existing odds API',()=>{
 const counts=balanced=>Array.from({length:100},(_,i)=>drawTgTarget({integer:(low,high)=>{assert.deepEqual([low,high],[1,100]);return i+1;}},balanced))
  .reduce((a,k)=>(a[k]++,a),Array(6).fill(0));
 assert.deepEqual(counts(true),[9,15,25,31,15,5]);
 assert.deepEqual(counts(false),[10,15,25,30,15,5]);
});
test('only the exact two first slots qualify; 19 grants 1 and 20 never records a gain',()=>{
 const w=opening('easy');
 for(const date of ['2027-07-19','2028-07-24']){
  assert.equal(annualRescueDay(w,{date,slotId:'early'}),true);
  assert.equal(annualRescueDay(w,{date,slotId:'p1'}),false);
 }
 for(const date of ['2027-01-25','2027-07-18','2028-02-07','2028-07-23','2029-02-19'])
  assert.equal(annualRescueDay(w,{date,slotId:'early'}),false,date);
 assert.deepEqual(annualRescueAward(19),{beforeCount:19,afterCount:20,granted:1});
 assert.deepEqual(annualRescueAward(20),{beforeCount:20,afterCount:20,granted:0});
});
test('integrated progression auto-uses exactly one card for the lowest state, with durable replay',()=>{
 assert.equal(lowestRescueState({精神:9,熱忱:8,情緒:8,掌控:10}),'熱忱');
 assert.equal(lowestRescueState({精神:9,熱忱:8,情緒:0,掌控:10}),null);
 const {opening,closed}=daily(1,3,false);
 const next=nextProgression(closed,options);
 assert.equal(next.automaticRescue,true);
 assert.deepEqual(next.request.operations,[{type:'rescue-card-use',state:'精神'}]);
 assert.throws(()=>prepareWorldOperation(closed,use(closed,'熱忱')),{code:'RESCUE_CARD'});
 const bypass=op(closed,[{type:'advance-time',planId:runtimeOf(closed).plan.id,steps:1}]);
 assert.throws(()=>prepareWorldOperation(closed,bypass),{code:'RESCUE_CARD_PENDING'});
 const spent=prepareWorldOperation(closed,next.request).world;
 assert.equal(n(spent).teacherStates.精神,7);
 assert.equal(rescueCardInventory(spent).count,19);
 const reloaded=roundtrip(spent,opening);
 assert.equal(prepareWorldOperation(reloaded,next.request).duplicate,true);
 const done=readUse(reloaded);
 assert.equal(nextProgression(done,options).request.operations[0].type,'advance-time');
 assert.throws(()=>prepareWorldOperation(done,use(done,'熱忱')),{code:'RESCUE_CARD'});
});
test('formal day classification distinguishes ordinary holidays from protected days',()=>{
 const check=(date,grade,expected)=>assert.equal(generalRecoveryDay(calendarDay(date,grade,SENIOR_CALENDAR_VERSION)),expected,date);
 check('2026-07-25',1,true);
 check('2026-07-20',1,false);
 check('2026-08-22',1,false);
 check('2027-02-06',1,false);
 check('2029-01-19',3,false);
 check('2029-06-10',3,false);
});

test('annual award ledger must be owned by opening time, cap truthfully, and occur once',async()=>{
 const {validateTeacherStateHistory}=await import('../src/runtime/teacher-state-policy.js');
 // Unit-level ledger projection: isolated opening records, not an annual playthrough.
 const w=opening('easy'),rt=runtimeOf(w),attemptId=w.identity.attemptId;
 for(const [i,date] of ['2027-07-19','2028-07-24'].entries()){
  const operationId='entry-'+i,cursor=i+10,at={date,slotId:'early'};
  const core={attemptId,operationId,cursor,at,eventId:null,stageId:null,factIds:[]};
  rt.history.push({...core,id:'time-'+i,order:rt.history.length+1,type:'time',data:{}});
  rt.history.push({...core,id:'reward-'+i,order:rt.history.length+1,type:'rescue-annual-award',data:annualRescueAward(20)});
 }
 const ok=()=>validateTeacherStateHistory(w,new Map(),new Map());
 assert.doesNotThrow(ok);
 const saved=rt.history.pop();
 assert.throws(ok,/Missing annual/);
 rt.history.push(saved);
 rt.history.push({...saved,id:'duplicate',order:saved.order+1});
 assert.throws(ok,/Invalid annual/);
 rt.history.pop();
 saved.data.granted=1;
 assert.throws(ok,/Invalid annual/);
});

test('formal G outcome retains its story values and writes the 79-15-52 state receipt, then reloads',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {academicAt}=await import('./support/senior-academic.js');
 const {tgDrawRecord,tgCurrentCareerReservation}=await import('../src/runtime/tg-career-state.js');
 const {loadTgCareerResultSource,drawTgCareerResult}=await import('../src/runtime/tg-career-result.js');
 const root=opening('easy');
 const date='2026-10-12',w=academicAt(root,date),lock=tgDrawRecord(w);
 const row=lock.selected.find(r=>r.type==='G');assert.ok(row,'A genuine G route must be drawn for this fixture');
 const draw=prepareWorldOperation(w,op(w,[{type:'tg-career-draw'}],'formal-event')).world;
 const selected=academicAt(draw,date,row.slotId),reservation=tgCurrentCareerReservation(selected);
 const source=await loadTgCareerResultSource(reservation,p=>readFile(new URL(p,new URL('../',import.meta.url))));
 const started=prepareWorldOperation(selected,op(selected,[{type:'tg-career-start',storyId:row.storyId}],'formal-event'),{tgSource:source}).world;
 const expected=drawTgCareerResult(source,'A',started.random.events);
 const confirm=op(started,[{type:'tg-career-confirm',storyId:row.storyId,optionId:'A',pages:[]}],'formal-event');
 const confirmed=prepareWorldOperation(started,confirm,{tgSource:source}).world;
 const receipt=confirmed.numeric.receipts.find(r=>r.tgTeacherState);
 assert.deepEqual(JSON.parse(receipt.request).operation.raw,expected.input.states);
 assert.equal(JSON.parse(receipt.request).operation.balance,BALANCE_21D);
 assert.deepEqual(receipt.tgTeacherState,scaledStoryStateTransition(expected.input.states,n(started).teacherStates,75,BALANCE_21D));
 assert.deepEqual(roundtrip(confirmed,root),confirmed);
 assert.equal(prepareWorldOperation(confirmed,confirm).duplicate,true);
});

test('formal P outcome uses the same multiplier, without modifying its original deltas',async()=>{
 const {academicAt}=await import('./support/senior-academic.js');
 const {currentPCareerStory,pCareerHistory}=await import('../src/runtime/p-career-state.js');
 const {apply}=await import('./support/rescue-cards.js');
 const root=opening('hard'),date='2026-09-25';
 let w=apply(academicAt(root,date),[{type:'p-adopt'}],'formal-event');
 w=apply(w,[{type:'p-draw'}],'formal-event');
 const s=pCareerHistory(w).at(-1);
 assert.ok(s?.teacherDelta,'a genuine P3 state effect is required');
 w=academicAt(w,date,s.startSlot);
 while(currentPCareerStory(w).page<s.pageCount-1)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:s.occurrenceKey}],'formal-event');
 const before=n(w).teacherStates;
 const complete=op(w,[{type:'p-complete',occurrenceKey:s.occurrenceKey}],'formal-event');
 const ended=prepareWorldOperation(w,complete).world;
 const receipt=ended.numeric.receipts.find(r=>r.pTeacherState);
 assert.deepEqual(JSON.parse(receipt.request).operation.raw,s.teacherDelta);
 assert.deepEqual(receipt.pTeacherState,scaledStoryStateTransition(s.teacherDelta,before,45,BALANCE_21D));
 assert.deepEqual(roundtrip(ended,root),ended);
 assert.equal(prepareWorldOperation(ended,complete).duplicate,true);
});

test('holiday day-end checks the lowest raw value before the separate +1 holiday recovery',async()=>{
 const {academicAt}=await import('./support/senior-academic.js');
 const {opened,lowFixture,apply,ack}=await import('./support/rescue-cards.js');
 const {currentPCareerStory}=await import('../src/runtime/p-career-state.js');
 const {formalSlot}=await import('../src/runtime/schedule.js');
 const {w:began}=opened('phase21d-formal-holiday',false),date='2026-07-25';
 let w=lowFixture(began,{精神:9,熱忱:68,情緒:100,掌控:100});
 w=apply(academicAt(w,date),[{type:'p-draw'}],'formal-event');
 const p=currentPCareerStory(w);
 if(p&&!p.completed){
  w=academicAt(w,date,p.startSlot);
  for(let i=1;i<p.pageCount;i++)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}],'formal-event');
  w=ack(apply(w,[{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event'));
 }
 const slot=formalSlot(w).day.slots.at(-1).id;
 w=academicAt(w,date,slot);
 w=ack(prepareWorldOperation(w,nextProgression(w,options).request).world);
 assert.equal(w.position.date,date);
 assert.equal(n(w).teacherStates.精神,9);
 const auto=nextProgression(w,options);
 assert.equal(auto.automaticRescue,true);
 w=readUse(prepareWorldOperation(w,auto.request).world);
 assert.equal(n(w).teacherStates.精神,15);
 w=prepareWorldOperation(w,nextProgression(w,options).request).world;
 assert.equal(w.position.date,'2026-07-26');
 assert.deepEqual(n(w).teacherStates,{精神:16,熱忱:69,情緒:100,掌控:100});
 const rt=runtimeOf(w).history;
 assert.equal(rt.filter(h=>h.type==='teacher-state-policy'&&h.data.kind==='holiday'&&h.at.date===date).length,1);
});

test('21-D actual state-zero T/G failure restores the same checkpoint inventory and discards the spend',async()=>{
 const {forkWorldAttempt}=await import('../src/runtime/transactions.js');
 const {academicAt}=await import('./support/senior-academic.js');
 const {apply}=await import('./support/rescue-cards.js');
 const {pendingPhase20Avg}=await import('../src/runtime/phase20-avg-state.js');
 const {failureResult}=await import('../src/runtime/homeroom.js');
 const {tgDrawRecord,tgCurrentCareerReservation}=await import('../src/runtime/tg-career-state.js');
 const {loadTgCareerResultSource,drawTgCareerResult}=await import('../src/runtime/tg-career-result.js');
 const {readFile}=await import('node:fs/promises');
 const {createId}=await import('../src/contracts/foundation.js');
 const {opening,closed}=daily(4,.1,false),auto=nextProgression(closed,options);
 const healed=auto.request.operations[0].state;
 let w=readUse(prepareWorldOperation(closed,auto.request).world);
 w=prepareWorldOperation(w,nextProgression(w,options).request).world;
 const lock=tgDrawRecord(w);
 const row=lock.selected[0];assert.ok(row);
 w=apply(w,[{type:'tg-career-draw'}],'formal-event');
 w=academicAt(w,w.position.date,row.slotId);
 const source=await loadTgCareerResultSource(tgCurrentCareerReservation(w),p=>readFile(new URL(p,new URL('../',import.meta.url))));
 const tx=operation=>prepareWorldOperation(w,op(w,[operation],'formal-event'),{tgSource:source}).world;
 w=tx({type:'tg-career-start',storyId:row.storyId});
 const choice=['A','B','C','D'].find(label=>{
  const raw=drawTgCareerResult(source,label,w.random.events).input.states;
  return STATE_NAMES.some(k=>k!==healed&&n(w).teacherStates[k]<1&&raw[k]<0);
 });
 assert.ok(choice);
 w=tx({type:'tg-career-confirm',storyId:row.storyId,optionId:choice,pages:[]});
 w=tx({type:'tg-career-finish',storyId:row.storyId,pages:[]});
 assert.ok(failureResult(w)?.data.kinds.includes('state-zero'));
 assert.equal(rescueCardInventory(w).count,19);
 while(pendingPhase20Avg(w)){
  const a=pendingPhase20Avg(w);
  w=apply(w,[a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'}]);
 }
 const reset=forkWorldAttempt(opening,{attemptId:createId('attempt',['21d-verified-rollback']),
  failureId:failureResult(w).id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,
  expectedRevision:runtimeOf(w).revision,seeds:{settlement:1,streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,2]))}},w);
 assert.deepEqual(rescueCardInventory(roundtrip(reset,opening)),rescueCardInventory(opening));
 assert.deepEqual(n(reset).teacherStates,n(opening).teacherStates);
 assert.ok(hasBalance21D(reset));
 assert.ok(!runtimeOf(reset).history.some(h=>h.type==='rescue-card-use'));
});
