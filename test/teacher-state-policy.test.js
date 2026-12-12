import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidate,INITIAL_STATES} from '../src/player/creation.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {directTeacherTransition,teacherPolicyTransition} from '../src/player/p-state.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {initializeSemesterReviews,pendingSemesterReview} from '../src/runtime/reviews.js';
import {runtimeOf,restoreWorldState} from '../src/runtime/model.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {nextProgression} from '../src/runtime/progression.js';
import {createSave,restoreSave,encodeSave} from '../src/storage/format.js';
import {calendarDay,gradeAt,yearData} from '../src/calendar/calendar.js';
import {academicAt} from './support/senior-academic.js';
import {applySchoolOperation} from '../src/world/registry.js';
import {eventWorld} from './support/event-fixtures.js';
import {request,id} from './support/runtime.js';

const n=w=>w.numeric.evolution.world;
const values=w=>n(w).teacherStates;
const run=(w,...operations)=>{
 const req={...request(w,'states-'+runtimeOf(w).revision,operations),calendarContext:{kind:'routine'}};
 return {req,...prepareWorldOperation(w,req)};
};
const policy=(w,kind)=>w.numeric.receipts.filter(r=>r.teacherStatePolicy&&JSON.parse(r.request).operation.kind===kind);
const open=(difficulty='normal')=>createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),seed:75,taipeiDate:'2026-11-06',difficulty,subject:'國文',careerKey:'phase20-states'});
const sample={type:'sample',stream:'events',id:'phase20-adopt',weights:[1]};
const retireSources=(w,floor=25)=>{
 delete n(w).teacherStates;
 w.numeric.evolution.clock.lastNaturalDate=w.position.date; // Date-isolated legacy fixture, after that day's natural tick.
 const p=n(w).player.current;
 Object.assign(p.person,{'2-1':100-floor,'2-2':100-floor,'2-3':100-floor,'2-4':floor,'4-1':floor,'9-3':floor});
 Object.assign(p.life,{'7-1':floor,'7-2':100-floor,'7-4':floor});
 Object.assign(p.work,{'11-1':100-floor,'11-2':floor,'11-3':floor});
 p.outlook.values['5-4']=100-floor;
 return restoreWorldState(w);
};
const roundtrip=(w,opening)=>restoreSave(encodeSave(createSave(w,opening))).world;
const finish={type:'finish-slot',completedActivityIds:[]};

test('three difficulty openings persist independent initialized states, with the original six formulas',()=>{
 for(const difficulty of ['easy','normal','hard']){
  const w=open(difficulty),original=deriveWorldPanel(n(w)),legacy=structuredClone(n(w));
  delete legacy.teacherStates;
  assert.deepEqual(values(w),INITIAL_STATES);
  assert.deepEqual(values(roundtrip(w,w)),INITIAL_STATES);
  assert.deepEqual(ABILITY_NAMES.map(k=>original[k]),ABILITY_NAMES.map(k=>deriveWorldPanel(legacy)[k]));
  const changed=structuredClone(n(w));changed.player.current.person['2-1']=100;changed.player.current.life['7-4']=0;
  assert.deepEqual(STATE_NAMES.map(k=>deriveWorldPanel(changed)[k]),STATE_NAMES.map(k=>original[k]));
 }
});

test('legacy v3 reads unchanged; first saved command locks states without RNG drift; ordinary holiday recovers at its last slot only',()=>{
 const opening=open(),academic=prepareWorldOperation(opening,nextProgression(opening).request).world;
 let old=retireSources(academicAt(academic,'2026-07-25','morning'));
 assert.equal(values(roundtrip(old,opening)),undefined);
 const before=deriveWorldPanel(n(old));
 const adopted=run(old,sample);
 assert.deepEqual(values(adopted.world),Object.fromEntries(STATE_NAMES.map(k=>[k,before[k]])));
 assert.deepEqual(adopted.world.numeric.random,old.numeric.random);
 assert.equal(policy(adopted.world,'adopt').length,1);
 assert.equal(prepareWorldOperation(adopted.world,adopted.req).duplicate,true);
 const first=run(adopted.world,{type:'school-action',activity:'rest'}).world;
 assert.deepEqual(values(first),values(adopted.world));
 assert.equal(policy(first,'holiday').length,0);
 const second=run(first,{type:'school-action',activity:'private-life'}).world;
 const lastAction=run(second,{type:'school-action',activity:'rest'}),last=lastAction.world;
 assert.equal(policy(last,'holiday').length,1);
 assert.deepEqual(values(last),Object.fromEntries(STATE_NAMES.map(k=>[k,values(adopted.world)[k]+1])));
 const notice=pendingPanelSettlement(last);assert.deepEqual(notice?.changes.filter(row=>STATE_NAMES.includes(row.name)).map(row=>row.delta),['+1','+1','+1','+1'],JSON.stringify(notice));
 assert.ok(last.numeric.receipts.every(r=>JSON.parse(r.request).operation.type!=='recovery'));
 assert.equal(prepareWorldOperation(roundtrip(last,opening),lastAction.req).duplicate,true);
 const forged=structuredClone(last);n(forged).teacherStates.精神++;
 assert.throws(()=>restoreWorldState(forged),/transaction history/);
});

test('no four-state recovery on weekday, long vacation, Spring Festival or H4',()=>{
 const root=eventWorld();
 for(const [date,slot] of [['2026-08-24','p1'],['2026-08-22','vacation-day'],['2027-02-06','festival-day'],['2029-06-10','vacation-day']]){
  const w=retireSources(academicAt(root,date,slot));
  const a=run(w,sample).world;
  const after=date>='2029-06-02'?run(a,{type:'aftercare-week'}).world:run(a,finish).world;
  assert.deepEqual(values(after),values(a),date);
  assert.equal(policy(after,'holiday').length,0,date);
 }
});

test('semester floor is committed with the winter opening snapshot, dedupes and survives retry',()=>{
 const upper=initializeSemesterReviews(eventWorld()),date=yearData(2027).winterFinal;
 const day=calendarDay(date,gradeAt(date,2026));
 const old=retireSources(academicAt(upper,date,day.slots.at(-1).id));
 const completed=run(run(old,sample).world,finish).world;
 assert.ok(Object.values(values(completed)).every(x=>x<40));
 const {req,world:checkpoint}=run(completed,{type:'read-semester-review',reviewId:pendingSemesterReview(completed).id});
 assert.deepEqual(values(checkpoint),{精神:40,熱忱:40,情緒:40,掌控:40});
 assert.equal(policy(checkpoint,'semester').length,1);
 assert.deepEqual(values(roundtrip(checkpoint,checkpoint)),values(checkpoint));
 assert.equal(prepareWorldOperation(checkpoint,req).duplicate,true);
 const retry=forkWorldAttempt(checkpoint,{attemptId:id('attempt','phase20-winter'),seeds:{settlement:42,streams:Object.fromEntries(Object.keys(checkpoint.random).map(k=>[k,45]))}});
 assert.deepEqual(values(retry),values(checkpoint));
 assert.deepEqual(roundtrip(retry,checkpoint),retry);
});

test('summer floor is part of entry into the next legal semester, not a holiday credit',()=>{
 const date='2027-07-18',base=eventWorld(74,date,'vacation-day');
 applySchoolOperation(n(base),{type:'school-year',academicYear:2027},date);
 const legacy=retireSources(base),ready=run(legacy,sample).world;
 const advanced=run(ready,finish,{type:'advance-time',planId:runtimeOf(ready).plan.id,steps:1}).world;
 assert.equal(advanced.position.date,yearData(2027).summerCamp);
 assert.equal(policy(advanced,'holiday').length,0);
 assert.equal(policy(advanced,'semester').length,1);
 assert.deepEqual(values(advanced),{精神:40,熱忱:40,情緒:40,掌控:40});
 assert.deepEqual(teacherPolicyTransition('semester',{精神:39,熱忱:40,情緒:99,掌控:100}).after,{精神:40,熱忱:40,情緒:99,掌控:100});
});

test('fractional nonzero is legal; true zero fails before holiday or opening recovery can erase it',()=>{
 const fractional={精神:.5,熱忱:30,情緒:100,掌控:99.5};
 const result=directTeacherTransition({精神:-1,熱忱:0,情緒:0,掌控:0},fractional);
 assert.equal(result.after.精神,0);
 assert.deepEqual(teacherPolicyTransition('holiday',result.after).after,result.after);
 assert.deepEqual(teacherPolicyTransition('semester',result.after).after,result.after);
 const opening=open(),old=retireSources(academicAt(opening,'2026-07-25','evening'),0);
 const {world:failed}=run(old,finish);
 assert.deepEqual(values(failed),{精神:0,熱忱:0,情緒:0,掌控:0});
 assert.ok(failureResult(failed)?.data.kinds.includes('state-zero'));
 assert.equal(policy(failed,'holiday').length,0);
 const retry=forkWorldAttempt(opening,{attemptId:id('attempt','phase20-zero'),failureId:failureResult(failed).id,failedAttemptId:failed.identity.attemptId,schoolYearId:failed.position.schoolYearId,expectedRevision:runtimeOf(failed).revision,seeds:{settlement:1,streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,2]))}},failed);
 assert.deepEqual(values(retry),INITIAL_STATES);
});
