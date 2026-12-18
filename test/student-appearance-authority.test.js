import test from 'node:test';
import assert from 'node:assert/strict';
import {createId} from '../src/contracts/foundation.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {prepareWorldOperation,prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {nextProgression,planProgression} from '../src/runtime/progression.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {studentAppearanceOpportunity,studentAppearanceRequest,studentAppearanceState,studentAppearancePending,studentAppearanceUnit} from '../src/runtime/student-appearance.js';
import {selectStudentAppearance,studentAppearanceRoster,studentAppearanceArt} from '../src/runtime/student-appearance-journal.js';
import {privateTimeRequest,canRollPrivateTime} from '../src/runtime/private-time.js';
import {privateTimeState} from '../src/runtime/private-time-journal.js';
import {calendarDay,gradeAt,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {studentArtForActor} from '../web/story-scene.js';
import {boundaryKind,finishBeforeBoundary} from '../web/calendar-boundary-view.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {playbackStorageLayout,STUDENT_APPEARANCE_LAYOUT,PRIVATE_TIME_LAYOUT} from '../src/storage/p23-version.js';
const K='teacher-hell/world';
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const p29=(w,type,options)=>prepareWorldOperation(w,studentAppearanceRequest(w,type,options));
function opening(careerKey='p29-formal-fixture'){
 const seed=25025,difficulty='normal';
 return createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey,abilityDraft:createDirectAbilityDraft(seed,difficulty),taipeiDate:'2026-12-17'});
}
let fixture;
async function firstDay(key){
 if(!key&&fixture)return fixture;
 const original=opening(key);let w=original,pending;
 assert.equal(studentAppearanceOpportunity(original),null);
 while((pending=pendingPhase21dNarration(w))){
  const {revision}=w.extensions[K],{attemptId,playerId}=w.identity,type='phase21d-narration-page';
  w=prepareWorldOperation(w,{id:createId('operation',[attemptId,type,String(revision)]),actorId:playerId,attemptId,expectedRevision:revision,
   calendarContext:{kind:'routine'},preconditions:[],operations:[{type,sourceId:pending.sourceId,page:pending.page+1}]}).world;
 }
 // Stop at the *first actual legal* appointment, with the normal configured day.
 const {world}=await prepareWorldSequenceWithStories(w,c=>{
  assert.equal(c.position.date,original.position.date);
  if(c.appearance)return null;
  const next=planProgression(c);assert.ok(next.request,next.status);
  const day=calendarDay(c.position.date,gradeAt(c.position.date,c.plan.startYear),c.plan.calendarVersion);
  return {request:boundaryKind(c.position,c.plan,day,next.request)==='day'?finishBeforeBoundary(next.request,day.slots.at(-1)):next.request};
 },{limit:40,progressionOptions:{...policy,enableP29:true},headless:true});
 assert.ok(studentAppearanceOpportunity(world));
 const value={original,world};if(!key)fixture=value;return value;
}
test('P12 daily/week units are 936+22 including the three GSAT days',()=>{
 const plan={validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION};
 let days=0,weekly=[];
 for(let date='2026-07-20';date<='2029-06-29';date=addDays(date,1)){const u=studentAppearanceUnit(plan,date);if(u?.weekly)weekly.push(date);else if(u)days++;}
 assert.equal(days,936);assert.equal(weekly.length,22);
 assert.deepEqual(weekly.filter(d=>d>='2029-01-01'&&d<='2029-02-11'),['2029-01-26','2029-02-02','2029-02-09','2029-02-11']);
 for(const d of ['2029-01-20','2029-01-21','2029-01-22'])assert.equal(studentAppearanceUnit(plan,d).weekly,false);
 for(const d of ['2029-06-04','2029-06-29'])assert.equal(studentAppearanceUnit(plan,d),null);
});
test('legal first-day reserve, cold restore, idempotency, strict phases and one receipt',async()=>{
 const {original,world}=await firstDay(),candidate=studentAppearanceOpportunity(world);
 const request=studentAppearanceRequest(world,'p29-reserve'),r=p29(world,'p29-reserve').world;
 assert.deepEqual(studentAppearanceState(r).current,candidate);
 assert.equal(studentAppearancePending(r),true);
 assert.deepEqual(r.random,world.random);assert.deepEqual(r.numeric,world.numeric);assert.deepEqual(r.events,world.events);assert.deepEqual(r.position,world.position);
 assert.equal(r.extensions[K].history.length,world.extensions[K].history.length+1);
 assert.ok(prepareWorldOperation(r,request).duplicate);
 assert.throws(()=>p29(r,'p29-complete'),/STUDENT_APPEARANCE/);
 assert.throws(()=>prepareWorldOperation(r,nextProgression(r,policy).request),/STUDENT_APPEARANCE_PENDING/);
 const restored=restoreSave(encodeSave(createSave(r,original))).world;
 assert.deepEqual(studentAppearanceState(restored).current,candidate);
 const d=p29(restored,'p29-displayed').world;
 assert.equal(studentAppearanceState(d).counts[candidate.actorId],undefined);
 assert.equal(studentAppearanceState(d).current.phase,'displayed');
 assert.throws(()=>p29(d,'p29-displayed'),/STUDENT_APPEARANCE/);
 const c=p29(d,'p29-complete').world;
 assert.equal(studentAppearanceState(c).counts[candidate.actorId],1);
 assert.equal(studentAppearancePending(c),false);assert.equal(studentAppearanceOpportunity(c),null);
 assert.deepEqual(c.random,world.random);assert.deepEqual(c.numeric,world.numeric);assert.deepEqual(c.events,world.events);assert.deepEqual(c.position,world.position);
 assert.equal(playbackStorageLayout(createSave(c,original)),STUDENT_APPEARANCE_LAYOUT);
 for(const field of ['actorId','artId','expression','wear','name','seatNo','mode']){
  const tampered=structuredClone(c);tampered.extensions[K].history.at(-1).data[field]='tampered';
  assert.throws(()=>createSave(tampered,original),/appearance|STUDENT_APPEARANCE/i);
 }
 const markerless=structuredClone(c);delete markerless.extensions[K].studentAppearance;
 assert.throws(()=>createSave(markerless,original),/appearance/i);
 const advance1=prepareWorldOperation(world,nextProgression(world,policy).request).world;
 const advance2=prepareWorldOperation(c,nextProgression(c,policy).request).world;
 assert.deepEqual(advance2.position,advance1.position);assert.deepEqual(advance2.random,advance1.random);
 assert.deepEqual(advance2.numeric.evolution.world,advance1.numeric.evolution.world);
});
test('resource cancellation is final for the unit, does not consume a combination',async()=>{
 const {original,world}=await firstDay();
 const r=p29(world,'p29-reserve').world;
 const c=p29(r,'p29-cancel',{reason:'resource-failed'}).world;
 assert.equal(studentAppearanceState(c).current.phase,'cancelled');assert.deepEqual(Object.keys(studentAppearanceState(c).counts),[]);
 assert.equal(studentAppearanceOpportunity(c),null);
 assert.equal(studentAppearancePending(c),false);
 assert.throws(()=>p29(r,'p29-cancel',{reason:'departed'}),/STUDENT_APPEARANCE/);
 assert.equal(studentAppearanceState(restoreSave(encodeSave(createSave(c,original))).world).current.reason,'resource-failed');
});

// Selector policy unit test. The roster comes from a real initialized career;
// injected P29-only seed domains and unit keys exercise the exact production
// picker. This is not a natural three-year transaction or save fixture.
const empty=()=>({current:null,counts:{},used:{}});
function count(s,choice){
 const actor=choice.actorId,key=choice.wear+':'+choice.expression;
 const used=s.used[actor]??=[]; assert.ok(!used.includes(key));used.push(key);
 s.counts[actor]=(s.counts[actor]??0)+1;
}
test('actual selector policy: 30 independent seed domains × 958 ideal appearances, no repeated combinations',async()=>{
 const {original}=await firstDay(),roster=studentAppearanceRoster(original);
 assert.equal(roster.length,40);
 for(const id of roster)assert.equal(studentAppearanceArt(original.numeric.evolution.world.registry,id),studentArtForActor(original.numeric.evolution.world.registry,id));
 for(let seed=0;seed<30;seed++){
  const w={...original,identity:{...original.identity,careerId:'selector-test-'+seed}};
  const s=empty(),units=[];
  for(let date='2026-07-20';date<='2029-06-01';date=addDays(date,1)){
   const unit=studentAppearanceUnit(w.extensions[K].plan,date);if(unit)units.push(unit.unitKey);
  }
  assert.equal(units.length,958);
  for(const unit of units){
   const pick=selectStudentAppearance(w,s,roster,w.identity.attemptId,unit);
   assert.ok(pick);
   assert.equal(s.counts[pick.actorId]??0,Math.min(...roster.map(id=>s.counts[id]??0)));
   count(s,pick);
  }
  assert.deepEqual(Object.values(s.counts).sort((a,b)=>a-b),[23,23,...Array(38).fill(24)]);
  for(let i=0;i<2;i++)count(s,selectStudentAppearance(w,s,roster,w.identity.attemptId,'exhaustion:'+i));
  assert.equal(selectStudentAppearance(w,s,roster,w.identity.attemptId,'exhausted'),null);
 }
});
test('selector excludes departed actors, makes zero-count arrivals catch up, and retry state uses only checkpoint prefix (isolated selector inputs)',async()=>{
 const {original}=await firstDay(),w=structuredClone(original),registry=w.numeric.evolution.world.registry,roster=studentAppearanceRoster(w),s=empty();
 const first=roster[0],remaining=roster.filter(id=>id!==first);
 for(let i=0;i<120;i++)count(s,selectStudentAppearance(w,s,roster,w.identity.attemptId,'unit:'+i));
 const checkpoint=structuredClone(s);
 for(let i=0;i<10;i++){
  const pick=selectStudentAppearance(w,s,remaining,w.identity.attemptId,'departed:'+i);
  assert.notEqual(pick.actorId,first);count(s,pick);
 }
 assert.equal(s.counts[first],3);
 // Explicit isolated selector fixture: no assertion of actual transfer or
 // checkpoint transactions. Use an unused art prototype and next seat.
 const actor='selector-fixture-new-arrival';
 registry.profiles[actor]={...registry.profiles[first],displayName:'測試學生',appearance:{...registry.profiles[first].appearance,portraitIndex:41}};
 registry.enrollments.push({...registry.enrollments.find(e=>e.personId===first),id:'school-enrollment:99999',personId:actor,reason:'transfer-in',from:'2026-09-01'});
 const active=[...remaining,actor],pick=selectStudentAppearance(w,s,active,w.identity.attemptId,'arrival');
 assert.equal(pick.actorId,actor);assert.equal(pick.artId,'student-041');assert.equal(pick.artId,studentArtForActor(registry,actor));assert.equal(pick.seatNo,41);
 assert.equal(checkpoint.used[actor],undefined);
 const retry=selectStudentAppearance(w,checkpoint,roster,'retry-attempt','same-date');
 assert.ok(!(checkpoint.used[retry.actorId]??[]).includes(retry.wear+':'+retry.expression));
 assert.equal(Object.values(checkpoint.counts).reduce((a,b)=>a+b,0),120);
});
test('real P29 completion leaves subsequent legal P23 dice and chosen scene identical',async()=>{
 const {world}=await firstDay('p23-formal-fixture-14');
 const dressed=p29(p29(p29(world,'p29-reserve').world,'p29-displayed').world,'p29-complete').world;
 const finishDay=async start=>(await prepareWorldSequenceWithStories(start,c=>{
  assert.equal(c.position.date,world.position.date);
  if(c.position.slotId==='private'&&c.slotComplete)return null;
  const next=planProgression(c);assert.ok(next.request,next.status);
  const day=calendarDay(c.position.date,gradeAt(c.position.date,c.plan.startYear),c.plan.calendarVersion);
  return {request:boundaryKind(c.position,c.plan,day,next.request)==='day'?finishBeforeBoundary(next.request,day.slots.at(-1)):next.request};
 },{limit:40,progressionOptions:policy,headless:true})).world;
 const baseline=await finishDay(world),modified=await finishDay(dressed);
 assert.ok(canRollPrivateTime(baseline)&&canRollPrivateTime(modified));
 const roll=w=>prepareWorldOperation(w,privateTimeRequest(w,'p23-roll')).world;
 assert.deepEqual(privateTimeState(roll(baseline)),privateTimeState(roll(modified)));
 assert.deepEqual(baseline.random,modified.random);assert.deepEqual(baseline.numeric.evolution.world,modified.numeric.evolution.world);
});
