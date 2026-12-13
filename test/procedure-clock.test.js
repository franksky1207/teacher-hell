// Isolated procedure baselines; no career runner or natural-case claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {procedureWorld,openProcedure,executeProcedure,offices,addOfficialBody,sourceFact,caseStep} from './support/procedure-scenario.js';
import {academicBaseline} from './support/academic-scenario.js';
import {request} from './support/runtime.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {runtimeOf} from '../src/runtime/model.js';
import {institutionState,tickOperation} from '../src/runtime/procedures.js';
import {minuteOfMoment,deadlineMinute} from '../src/runtime/institution-rules.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {calendarDay,nextPosition} from '../src/calendar/calendar.js';

const clockWorld=()=>openProcedure(procedureWorld(74,'2026-10-11','morning'),'teacher-conduct','clock-regression').world;
const acceptNotice=w=>institutionState(w).cases[0].obligations.find(o=>o.id==='accept-notice');
const tickRequest=(w,tag)=>({...request(w,tag,[{type:'institution-tick'}]),calendarContext:{kind:'procedure'}});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

test('procedure clock: Saturday expiry rolls to Monday noon; before and exactly at expiry do not tick',()=>{
 const initial=clockWorld(),o=acceptNotice(initial);
 assert.equal(o.due,'2026-11-02');
 assert.equal(o.dueMinute,deadlineMinute('2026-10-11',{unit:'days',value:20,rollHoliday:true}));
 for(const [date,slot] of [['2026-10-31','afternoon'],['2026-11-01','afternoon'],['2026-11-02','early'],['2026-11-02','lunch']]){
  const w=academicBaseline(initial,date,slot);
  assert.ok(minuteOfMoment(w.position)<=o.dueMinute);
  assert.equal(tickOperation(w),null,date+':'+slot);
 }
 assert.equal(minuteOfMoment(academicBaseline(initial,o.due,'lunch').position),o.dueMinute);
});

test('procedure clock: Monday p5 immediately records overdue once through the production transaction and save reload',()=>{
 let w=academicBaseline(clockWorld(),'2026-11-02','p5');
 assert.ok(minuteOfMoment(w.position)>acceptNotice(w).dueMinute);
 assert.ok(tickOperation(w),'same-day minute expiry must schedule a tick');
 const q=tickRequest(w,'same-day-overdue'),before=structuredClone(w.position),cursor=runtimeOf(w).plan.cursor;
 w=prepareWorldOperation(w,q).world;
 assert.deepEqual(acceptNotice(w).overdueAt,{date:'2026-11-02',slotId:'p5'});
 const overdue=()=>institutionState(w).cases[0].history.filter(h=>h.action==='overdue'&&h.obligationId==='accept-notice');
 assert.equal(overdue().length,1);
 assert.equal(prepareWorldOperation(w,q).duplicate,true);
 const bytes=encodeSave(createSave(w));
 w=restoreSave(bytes).world;
 assert.equal(encodeSave(createSave(w)),bytes);
 assert.equal(tickOperation(w),null);
 w=prepareWorldOperation(w,tickRequest(w,'no-second-overdue')).world;
 assert.equal(overdue().length,1);
 assert.deepEqual(w.position,before);
 assert.equal(runtimeOf(w).plan.cursor,cursor);
});

test('procedure clock: date-only panel obligation retains strict next-date comparison',()=>{
 let out=openProcedure(procedureWorld(74,'2026-10-11','morning'),'bullying','date-only'),w=out.world;
 w=addOfficialBody(w,out.caseId,'bullying-committee').world;
 const body=addOfficialBody(w,out.caseId,'bullying-review');w=body.world;
 const resolution=sourceFact(w,{type:'admission-resolution',caseId:out.caseId,bodyId:body.bodyId,accepted:true,signerIds:body.memberIds},institutionState(w).cases[0].subjectIds,body.memberIds);
 w=caseStep(resolution.world,out.caseId,'accept',resolution.fact.id);
 const panel=institutionState(w).cases[0].obligations.find(o=>o.id==='panel');
 assert.equal(panel.due,'2026-10-16');
 assert.equal(panel.dueMinute,undefined);
 assert.equal(tickOperation(academicBaseline(w,panel.due,'private')),null);
 w=academicBaseline(w,'2026-10-17','morning');
 assert.ok(tickOperation(w));
 w=prepareWorldOperation(w,tickRequest(w,'date-only-overdue')).world;
 assert.deepEqual(institutionState(w).cases[0].obligations.find(o=>o.id==='panel').overdueAt,{date:'2026-10-17',slotId:'morning'});
 assert.equal(tickOperation(w),null);
});

test('procedure clock: completed minute obligations do not activate the clock',()=>{
 const out=openProcedure(procedureWorld(74,'2026-10-11','morning'),'gender','completed-clock');
 let w=caseStep(out.world,out.caseId,'accept');
 w=academicBaseline(w,'2026-11-02','p5');
 assert.ok(acceptNotice(w).completedAt);
 assert.ok(minuteOfMoment(w.position)>acceptNotice(w).dueMinute);
 assert.equal(tickOperation(w),null);
});

test('procedure clock: sourced suspension excludes an expired investigation',()=>{
 const out=openProcedure(procedureWorld(74,'2026-10-11','morning'),'employment','suspended-clock');
 let w=addOfficialBody(out.world,out.caseId,'teacher-appeal-panel').world;
 const c=institutionState(w).cases[0],basis=sourceFact(w,{type:'appeal-clock-basis',caseId:c.id,reason:'related-litigation'},c.subjectIds,['official:education']);
 w=executeProcedure(basis.world,{action:'appeal-clock',caseId:c.id,mode:'suspend',reasonFactId:basis.fact.id},c.handlerId).world;
 w=academicBaseline(w,'2027-01-12','early');
 const o=institutionState(w).cases[0].obligations.find(o=>o.id==='investigation');
 assert.ok(o.suspendedAt);
 assert.ok(minuteOfMoment(w.position)>o.dueMinute);
 assert.equal(tickOperation(w),null);
});

test('procedure clock: pre-fix pending and late-overdue save bytes retain their historical replay',()=>{
 const pending=academicBaseline(clockWorld(),'2026-11-02','p5');
 const late=executeProcedure(academicBaseline(pending,'2026-11-03','early'),{action:'tick'},offices(pending,3)[0],'legacy-late-tick').world;
 // SHA-256 captured on the unchanged main before applying this fix.
 for(const [world,digest] of [[pending,'60dc99ebf23aed5350fdb068a770fd111b09086522cbadccdfa1378ea70f1660'],[late,'704a92e46ff06ed7f904933dbce75d8ddba6b7807b135c708a3ce8de1ea3a159']]){
  const saved=createSave(world),bytes=encodeSave(saved),history=structuredClone(runtimeOf(world).history);
  assert.equal(sha(bytes),digest);
  const restored=restoreSave(bytes);
  assert.deepEqual(restored,saved);
  assert.equal(encodeSave(restored),bytes);
  assert.deepEqual(runtimeOf(restored.world).history,history);
 }
 assert.equal(acceptNotice(restoreSave(encodeSave(createSave(pending))).world).overdueAt,null,'loading must not backfill history');
 assert.deepEqual(acceptNotice(restoreSave(encodeSave(createSave(late))).world).overdueAt,{date:'2026-11-03',slotId:'early'});
});

test('procedure clock: existing daily slot layouts and next-position progression remain unchanged',()=>{
 const expected=[
  ['2026-10-11',['morning','afternoon','evening']],
  ['2026-10-31',['morning','afternoon','evening']],
  ['2026-11-01',['morning','afternoon','evening']],
  ['2026-11-02',['early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8','private']],
  ['2026-11-03',['early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8','dinner','study1','study2','study3','private']],
 ];
 const baseline=clockWorld();
 for(const [date,slots] of expected){
  assert.deepEqual(calendarDay(date,1).slots.map(s=>s.id),slots);
  const w=academicBaseline(baseline,date,slots[0]),position=structuredClone(w.position),cursor=runtimeOf(w).plan.cursor;
  for(const slot of slots){
   assert.deepEqual([w.position.date,w.position.slotId],[date,slot]);
   const before=structuredClone(w.position);tickOperation(w);assert.deepEqual(w.position,before);
   w.position=nextPosition(w.position,2026);
  }
  assert.notEqual(w.position.date,date);
  assert.deepEqual(position.slotId,slots[0]);
  assert.equal(runtimeOf(w).plan.cursor,cursor,'read-only clock inspection does not advance the plan');
 }
});

test('procedure clock: finishing an ordinary school period records same-day expiry through the automatic runtime hook',()=>{
 const initial=academicBaseline(clockWorld(),'2026-11-02','p5');
 const restored=restoreSave(encodeSave(createSave(initial))).world;
 const command={...request(restored,'period-finish-overdue',[{type:'finish-slot',completedActivityIds:[]}]),calendarContext:{kind:'routine'}};
 const result=prepareWorldOperation(restored,command);
 assert.deepEqual(acceptNotice(result.world).overdueAt,{date:'2026-11-02',slotId:'p5'});
 assert.equal(institutionState(result.world).cases[0].history.filter(h=>h.action==='overdue'&&h.obligationId==='accept-notice').length,1);
 assert.equal(prepareWorldOperation(restoreSave(encodeSave(createSave(result.world))).world,command).duplicate,true);
});
