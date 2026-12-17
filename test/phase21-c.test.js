import test from 'node:test';
import assert from 'node:assert/strict';
import {addDays,weekday} from '../src/calendar/civil.js';
import {runtimeOf} from '../src/runtime/model.js';
import {createSave,restoreSave} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {currentPCareerStory} from '../src/runtime/p-career-state.js';
import {nextVacationOperation} from '../src/runtime/schedule.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {rescueCardInventory,rescueCardEligibleStates} from '../src/runtime/rescue-card-state.js';
import {rescueCardOptions,rescueCardSupplyOpportunity} from '../src/runtime/rescue-card-window.js';
import {displayPlayerValue} from '../web/phase20-panel-format.js';
import {id} from './support/runtime.js';
import {academicAt} from './support/senior-academic.js';
import {apply,lowFixture,lowValues,memory,n,op,opened,readUse,ready,use} from './support/rescue-cards.js';
import {ackSupply,fiveEventDay,supplyRequest} from './support/rescue-supply.js';
import {drainAndFind,playLocked,closeDay} from './support/rescue-career-run.js';
import {winterCheckpoint} from './support/rescue-winter.js';

test('21-C uses true state values independently of the tenths shown to the player',()=>{
 const values=v=>({精神:v,熱忱:50,情緒:50,掌控:50});
 for(const [v,eligible] of [[0,false],[.001,true],[4,true],[9,true],[9.999,true],[10,false],[10.001,false],[100,false]]){
  assert.deepEqual(rescueCardEligibleStates(values(v)),eligible?['精神']:[],String(v));
 }
 assert.equal(displayPlayerValue(9.96,'精神'),'10.0');assert.equal(displayPlayerValue(.04,'精神'),'0.0');
 for(const v of [9.96,.04]){
  const {closed}=ready(100-v);
  assert.deepEqual(rescueCardOptions(closed),['精神']);
  const next=prepareWorldOperation(closed,use(closed)).world;
  assert.ok(Math.abs(n(next).teacherStates.精神-(v+5))<1e-10);
  assert.equal(failureResult(next),null);
 }
 assert.deepEqual(rescueCardEligibleStates({...values(4),掌控:0}),[]);
});

test('21-C confirms persisted use and supply after interrupted publication and rejects stale peers',async()=>{
 for(const fixture of ['use','supply']){
  const {closed,opening}=fixture==='use'?ready():await fiveEventDay();
  const command=fixture==='use'?use(closed):supplyRequest(closed);
  const bag=memory(createSave(closed,opening)),a=await createStoredSession(bag,1,{afterPersist(){throw Error('simulated lost response');}});
  const b=await createStoredSession(bag,1);
  const original=a.snapshot().token;
  const result=await a.execute(command);
  assert.equal(result.committed,true);assert.equal(result.recoveryRequired,true);
  assert.throws(()=>a.snapshot(),{code:'RECOVERY_REQUIRED'});
  await assert.rejects(b.execute({...command,id:id('operation','21c-stale-'+fixture)}),{code:'STALE'});
  assert.equal((await b.execute(command)).duplicate,true);
  await a.recover();
  const actual=restoreSave(await a.export()),inv=rescueCardInventory(actual.world);
  assert.deepEqual(actual.opening,opening);
  assert.equal(bag.writes(),1);
  assert.equal(inv.count,fixture==='use'?19:20);
  assert.ok(fixture==='use'?inv.pendingUse:inv.supply.pending);
  assert.notDeepEqual(a.snapshot().token,original);
  const fresh=await createStoredSession(memory(createSave(opening,opening)),1);
  const imported=await fresh.reviewImport(await a.export());
  await fresh.import(await a.export(),{expectedToken:imported.token,confirmed:true});
  assert.deepEqual(fresh.snapshot().payload,actual);
 }
});

test('21-C full save and reload: both actual supply outcomes after legitimately spending all cards',async()=>{
 const verify=async({w,opening,award})=>{
  const bag=memory(createSave(w,opening)),a=await createStoredSession(bag,1),q=supplyRequest(w);
  const h=runtimeOf(w).history;
  assert.equal(rescueCardInventory(w).count,0);
  assert.equal(h.filter(x=>x.type==='rescue-card-use').length-
   h.filter(x=>x.type==='rescue-supply-draw'&&x.data.success).length,20);
  assert.equal((await a.execute(q)).committed,true);
  const saved=restoreSave(await a.export()).world;
  assert.deepEqual(rescueCardInventory(saved).supply.pending,award);
  assert.equal(rescueCardInventory(saved).count,award.success?1:0);
  assert.equal((await a.execute(q)).duplicate,true);assert.equal(bag.writes(),1);
  assert.equal(rescueCardSupplyOpportunity(ackSupply(saved)),null);
 };
 for(const goal of [false,true]){
  const {zero}=await drainAndFind({goal,beforeSupply:verify});
  assert.ok(zero.some(x=>x.award.success===goal));
 }
});

test('21-C retry restores the second-semester 19-card opening and keeps its prior supply ledger',async()=>{
 const {closed,opening}=await fiveEventDay({careerKey:'21-b-supply-59'});
 const prior=ackSupply(prepareWorldOperation(closed,supplyRequest(closed)).world);
 const inventory=rescueCardInventory(prior);
 assert.equal(inventory.count,19);assert.equal(inventory.supply.attempts,1);
 const {w:start,checkpoint}=await winterCheckpoint(prior,opening);
 assert.deepEqual(rescueCardInventory(checkpoint),inventory);
 assert.ok(Object.values(n(checkpoint).teacherStates).every(x=>x>=40));
 assert.equal(checkpoint.position.date,'2027-01-22');
 let w=start,spent=false;
 for(let i=0;i<45&&!failureResult(w);i++){
  const date=addDays('2027-02-22',i);
  if(weekday(date)>5)continue;
  const at=academicAt(w,date);
  if(!tgCareerDay(at).eligible)continue;
  const lock=tgDrawRecord(at);
  w=apply(at,[{type:'tg-career-draw'}],'formal-event');
  w=await playLocked(w,lock,{failState:'精神'});
  if(failureResult(w))break;
  if(lock.selected.length===5||!spent&&n(w).teacherStates.精神<10){
   w=closeDay(w);
   if(rescueCardSupplyOpportunity(w))w=ackSupply(prepareWorldOperation(w,supplyRequest(w)).world);
   if(!spent&&rescueCardOptions(w).includes('精神')){
    w=readUse(prepareWorldOperation(w,use(w)).world);spent=true;
   }
  }
 }
 const failure=failureResult(w);
 assert.ok(failure?.data.kinds.includes('state-zero'));assert.ok(spent);
 assert.ok(runtimeOf(w).history.some(h=>h.type==='rescue-card-use'&&h.at.date>checkpoint.position.date));
 assert.throws(()=>prepareWorldOperation(w,use(w)),{code:'YEAR_FAILED'});
 while(pendingPhase20Avg(w)){
  const x=pendingPhase20Avg(w);
  w=apply(w,[x.page===9?{type:'phase20-avg-finish',sourceId:x.id}:{type:'phase20-avg-page',sourceId:x.id,direction:'next'}]);
 }
 const session=await createStoredSession(memory(createSave(w,checkpoint)),1);
 await session.retry({attemptId:id('attempt','21c-spring'),failureId:failure.id,failedAttemptId:w.identity.attemptId,
  schoolYearId:w.position.schoolYearId,expectedRevision:runtimeOf(w).revision,
  seeds:{settlement:5,streams:Object.fromEntries(Object.keys(checkpoint.random).map(k=>[k,7]))}});
 const restored=restoreSave(await session.export());
 assert.deepEqual(restored.opening.position,checkpoint.position);
 assert.deepEqual(n(restored.world).teacherStates,n(checkpoint).teacherStates);
 assert.deepEqual(rescueCardInventory(restored.world),inventory);
 const supplyRows=x=>runtimeOf(x).history.filter(h=>h.type==='rescue-supply-draw');
 assert.deepEqual(supplyRows(restored.world),supplyRows(checkpoint));
});

test('21-C P2 stays a cross-date vacation occurrence, with no rescue-card transaction at either date',()=>{
 let {w}=opened();
 w=lowFixture(w,lowValues(.04));
 w=academicAt(w,'2026-08-17');
 w=apply(w,[{type:'plan-vacation',id:'21c-p2',weeks:2,direction:'rest'}]);
 const draw=nextVacationOperation(w);
 assert.equal(draw.status,'p-draw-required');w=prepareWorldOperation(w,draw.request).world;
 const story=currentPCareerStory(w);
 assert.ok(story?.storyId.startsWith('P2-'));assert.equal(nextVacationOperation(w).status,'p-story-required');
 assert.equal(rescueCardSupplyOpportunity(w),null);
 assert.throws(()=>prepareWorldOperation(w,use(w)),{code:'RESCUE_CARD'});
 for(let page=1;page<story.pageCount;page++)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:story.occurrenceKey}],'formal-event');
 w=apply(w,[{type:'p-complete',occurrenceKey:story.occurrenceKey}],'formal-event');
 w=prepareWorldOperation(w,nextVacationOperation(w).request).world;
 assert.equal(w.position.date,'2026-08-18');assert.equal(nextVacationOperation(w).status,'advance');
 assert.equal(rescueCardSupplyOpportunity(w),null);assert.deepEqual(rescueCardOptions(w),[]);
 assert.equal(rescueCardInventory(w).count,20);assert.equal(rescueCardInventory(w).supply.random,null);
});

test('21-C an actual five-target thin day and an actual four-of-five completion cannot supply',async()=>{
 let {w}=opened('21-b-supply-18');w=lowFixture(w,lowValues(8.96));
 w=apply(academicAt(w,'2026-07-25'),[{type:'p-draw'}],'formal-event');
 w=closeDay(w);w=readUse(prepareWorldOperation(w,use(w)).world);
 assert.equal(rescueCardInventory(w).count,19);
 // The new full-day allocator can legally fit all 5 in the former early
 // fixture. Use the existing date-isolated late slot to verify true capacity
 // shortage instead: the actual planner then has just four legal carriers.
 const at=academicAt(w,'2026-09-01','p5');
 const lock=tgDrawRecord(at);assert.equal(lock.target,5);assert.equal(lock.selected.length,4);
 assert.deepEqual(lock.selected.map(row=>row.slotId).sort(),['p5','p6','p7','p8']);
 assert.equal(lock.unfilled.length,1);
 assert.equal(lock.unfilled[0].reason,'maximal-allocation-capacity');
 const thin=closeDay(await playLocked(apply(at,[{type:'tg-career-draw'}],'formal-event'),lock));
 assert.equal(rescueCardSupplyOpportunity(thin),null);assert.throws(()=>prepareWorldOperation(thin,supplyRequest(thin)),{code:'RESCUE_CARD'});
 const unfinished=(await fiveEventDay({limit:4})).early;
 assert.equal(rescueCardSupplyOpportunity(unfinished),null);
 assert.throws(()=>prepareWorldOperation(unfinished,supplyRequest(unfinished)),{code:'RESCUE_CARD'});
});

test('21-C consecutive official Spring Festival P days are not supply dates or general holiday recovery',()=>{
 const {closed}=ready();
 let w=readUse(prepareWorldOperation(closed,use(closed)).world);
 assert.equal(rescueCardInventory(w).count,19);
 for(const date of ['2027-02-05','2027-02-06']){
  w=apply(academicAt(w,date),[{type:'p-draw'}],'formal-event');
  const p=currentPCareerStory(w);assert.equal(p.category,'P3');
  assert.deepEqual(rescueCardOptions(w),[]);
  assert.throws(()=>prepareWorldOperation(w,supplyRequest(w)),{code:'RESCUE_CARD'});
  for(let page=1;page<p.pageCount;page++)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}],'formal-event');
  w=apply(w,[{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event');
  const panel=runtimeOf(w).history.findLast(h=>h.type==='panel-settlement-record'&&h.at.date===date);
  if(panel)w=apply(w,[{type:'panel-settlement-read',receiptId:panel.data.receiptId}]);
  w=closeDay(w);
  assert.equal(rescueCardSupplyOpportunity(w),null);
 }
 assert.equal(runtimeOf(w).history.filter(h=>h.type==='teacher-state-policy'&&h.data.kind==='holiday').length,0);
 assert.equal(rescueCardInventory(w).supply.attempts,0);
});

test('21-C winter transfer-out and next real transfer-in leave rescue eligibility behind the institutional AVG',async()=>{
 const {w,opening}=opened('phase20-e-transfers-34');
 const out=await winterCheckpoint(w,opening);
 assert.equal(out.institutionalPages,10);
 let day=apply(academicAt(out.w,'2027-01-23'),[{type:'p-draw'}],'formal-event');
 const p=currentPCareerStory(day);
 if(p&&!p.completed){
  day=academicAt(day,day.position.date,p.startSlot);
  for(let i=1;i<p.pageCount;i++)day=apply(day,[{type:'p-page',occurrenceKey:p.occurrenceKey,direction:'next'}],'formal-event');
  day=apply(day,[{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event');
 }
 for(const tomorrow of ['2027-01-24','2027-01-25']){
  day=closeDay(day);
  day=prepareWorldOperation(day,op(day,[{type:'advance-time',planId:runtimeOf(day).plan.id,steps:1}])).world;
  assert.equal(day.position.date,tomorrow);
 }
 let act=pendingPhase20Avg(day);
 assert.equal(act?.kind,'in');
 const original=structuredClone(rescueCardInventory(day));
 assert.throws(()=>prepareWorldOperation(day,supplyRequest(day)),{code:'PHASE20_AVG_PENDING'});
 assert.throws(()=>prepareWorldOperation(day,use(day)),{code:'PHASE20_AVG_PENDING'});
 let pages=0;
 while(act){
  day=apply(day,[act.page===9?{type:'phase20-avg-finish',sourceId:act.id}:{type:'phase20-avg-page',sourceId:act.id,direction:'next'}]);
  act=pendingPhase20Avg(day);pages++;
 }
 assert.equal(pages,10);assert.deepEqual(rescueCardInventory(day),original);
 assert.deepEqual(runtimeOf(day).history.filter(r=>r.type==='school-movement-check').map(r=>r.data.direction),['out','in']);
});
