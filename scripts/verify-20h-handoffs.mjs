/** Bounded H01/H02 replay of actual 20-E v3 evidence. No dates, school
 * credentials, failures, checkpoints or story draws are fabricated.
 * START=... EXPECTED=... FAILURE=... GRADE=2|3 node --expose-gc --test scripts/verify-20h-handoffs.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf} from '../src/runtime/model.js';
import {prepareWorldSequence,prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {captureRetryCheckpoint,retrySemester,validateRetryPair,validateRetryCheckpoint} from '../src/runtime/retry-checkpoint.js';
import {restoreSave,encodeSave,SAVE_KIND,SAVE_VERSION} from '../src/storage/format.js';
import {nextProgression} from '../src/runtime/progression.js';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {tgZeroExposureChance} from '../src/runtime/tg-exposure-selection.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {calendarDay} from '../src/calendar/calendar.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=env=>{
 assert.ok(process.env[env],env+' must name the original isolated 20-E evidence');
 const b=readFileSync(process.env[env]);
 return {sha256:hash(b),world:JSON.parse((b[0]===31&&b[1]===139?gunzipSync(b):b).toString()).world};
};
const n=w=>w.numeric.evolution.world;
const count=(xs,type)=>xs.filter(x=>x.type===type).length;
const format=(world,opening)=>({kind:SAVE_KIND,version:SAVE_VERSION,world,opening});
const grade=Number(process.env.GRADE);
assert.ok([2,3].includes(grade));
const date=grade===2?'2027-07-19':'2028-07-24';
const term=date.slice(0,4)+':autumn';
if(process.env.PART!=='retry')test(`H0${grade-1}: legal prior-year transactions → ${date} opening → draw and v3 restore`,()=>{
 let start=raw('START'),base=start.world,old=runtimeOf(base);
 const baseRevision=old.revision,baseDate=base.position.date,startSha256=start.sha256;
 const priorHistoryDigest=hash(JSON.stringify(old.history)), priorHistoryLength=old.history.length;
 let expected=raw('EXPECTED');
 const expectedSha256=expected.sha256;let ref=runtimeOf(expected.world);const refRevision=ref.revision;
 assert.ok(baseDate<date);
 assert.equal(base.identity.careerId,expected.world.identity.careerId);
 assert.equal(base.identity.attemptId,expected.world.identity.attemptId);
 assert.deepEqual(ref.commits.slice(0,old.commits.length),old.commits);
 const suffix=ref.commits.slice(old.commits.length);
 assert.ok(suffix.length>=2&&suffix.length<=1500,'bounded authentic replay');
 const requests=suffix.map(x=>JSON.parse(x.request));
 const keys=['people','families','careLinks','relationships','registry','classroom','formalStoryValues'];
 const expectedValues=Object.fromEntries(keys.map(key=>[key,hash(JSON.stringify(n(expected.world)[key]))]));
 const expectedWorldHash=grade===3?hash(JSON.stringify(expected.world)):null;
 const expectedPosition=expected.world.position;
 expected.world=null;expected=null;ref=null;start.world=null;start=null;
 assert.equal(requests.at(-2).operations[0].type,'transition-school-year');
 assert.equal(requests.at(-1).operations[0].type,'advance-time');
 // Replay bounded sections of actual commands so long-world validation does
 // not retain two complete archived states and the growing draft together.
 let used=0,prior=base;const opts={enablePCareer:false,enableP6:false};
 base=null;old=null;global.gc?.();
 while(used<requests.length-1){
  const until=Math.min(used+600,requests.length-1);
  prior=prepareWorldSequence(prior,c=>{
   if(used>=until)return null;
   const q=requests[used++];assert.equal(q.expectedRevision,c.revision);return q;
  },{limit:until-used,progressionOptions:opts}).world;
  console.log('PREFIX',grade,used,prior.position.date);global.gc?.();
 }
 assert.equal(used,suffix.length-1);
 assert.equal(count(runtimeOf(prior).history,'annual-success'),grade-1);
 assert.ok(runtimeOf(prior).history.filter(x=>x.type==='annual-success').every(x=>x.data.coverage.missing.length===0));
 assert.equal(count(runtimeOf(prior).history,'semester-review-read'),2*(grade-1));
 const actual=prepareWorldOperation(prior,requests.at(-1)),w=actual.world;
 assert.equal(w.position.date,date);assert.equal(w.position.slotId,'early');
 assert.equal(retrySemester(w),term);assert.equal(w.position.statisticsPeriodId,term);
 assert.equal(n(w).registry.academicYear,Number(date.slice(0,4)));
 assert.equal(captureRetryCheckpoint(prior,w,prior),true);
 validateRetryCheckpoint(w);validateRetryPair(w,w);
 // Historical student/family/relationship/enrollment/academic records and all
 // handoff receipts are equal to the genuine recorded 20-E checkpoint.
 if(grade===3)assert.equal(hash(JSON.stringify(w)),expectedWorldHash);
 else{
  // The post-20-E Q27 change applies at the first new academic open (Jan 25),
  // not retroactively to the prefix. Its anonymous outcomes need not equal the
  // old recording. Compare saved data unaffected by that decision separately.
  const academic=h=>h.type==='academic';
  const open=runtimeOf(w).history.find(h=>academic(h)&&h.data.input.action==='open'&&h.data.input.termId==='2027:spring');
  assert.equal(open.data.input.anonymousPolicy,'fixed-anonymous-term-v1');
  assert.equal(hash(JSON.stringify(runtimeOf(w).history.slice(0,priorHistoryLength))),priorHistoryDigest);
  assert.deepEqual(runtimeOf(w).history.filter(academic),runtimeOf(prior).history.filter(academic));
  for(const key of keys)assert.equal(hash(JSON.stringify(n(w)[key])),expectedValues[key],key);
  assert.deepEqual(w.position,expectedPosition);
 }
 assert.deepEqual(n(w).teacherStates,n(prior).teacherStates);
 const newRows=runtimeOf(w).history.slice(runtimeOf(prior).history.length);
 const floor=newRows.filter(x=>x.type==='teacher-state-policy');
 assert.equal(floor.length,1);assert.equal(floor[0].data.kind,'semester');
 assert.equal(floor[0].at.date,date);
 assert.equal(tgCareerDay(w).grade,grade);assert.equal(tgCareerDay(w).eligible,true);
 assert.equal(calendarDay(date,grade,runtimeOf(w).plan.calendarVersion).kind,'summer-camp');
 assert.equal(tgZeroExposureChance(date),grade===2?0:.5);
 const op=nextProgression(w,{enableTGCareer:true}).request;
 assert.equal(op.operations[0].type,'tg-career-draw');
 const planned=tgDrawRecord(w), drawn=prepareWorldOperation(w,op);
 const save=encodeSave(format(drawn.world,w)),reloaded=restoreSave(save);
 assert.deepEqual(reloaded.opening,w);assert.deepEqual(reloaded.world,drawn.world);
 assert.equal(prepareWorldOperation(reloaded.world,op).duplicate,true);
 console.log(JSON.stringify({grade,base:baseDate,baseRevision,before:prior.position,opening:w.position,
  startSha256,expectedSha256,replayed:suffix.length,openingRevision:refRevision,annual:grade-1,
  reviews:2*(grade-1),roster:n(w).classroom.studentIds.length,states:n(w).teacherStates,floor:floor[0].data,draw:planned.selected.map(x=>x.storyId),savedSha256:hash(save)}));
});
if(process.env.PART!=='handoff')test(`H0${grade-1}: authentic failure uses the exact saved ${term} opening`,()=>{
 const input=readFileSync(process.env.FAILURE),inputSha256=hash(input);
 const unpack=b=>JSON.parse((b[0]===31&&b[1]===139?gunzipSync(b):b).toString());
 let {world:w,opening}=unpack(input);
 // Compare exact archived opening plus full prefix through the formal fork
 // validator, rather than loading/validating another full world copy.
 const expectedDigest=hash(JSON.stringify(unpack(readFileSync(process.env.EXPECTED)).opening));
 assert.equal(hash(JSON.stringify(opening)),expectedDigest);
 const f=failureResult(w);assert.ok(f);
 assert.ok(Object.values(n(w).teacherStates).includes(0));
 const rev=runtimeOf(w).revision;
 let i=0;
 w=prepareWorldSequence(w,c=>{
  if(!c.specialAvg)return null;
  assert.ok(i++<10);
  const avg=c.specialAvg;
  return {id:createId('operation',[c.identity.attemptId,'20H-failure-avg',String(c.revision)]),attemptId:c.identity.attemptId,
   expectedRevision:c.revision,actorId:c.identity.playerId,calendarContext:{kind:'routine'},preconditions:[],operations:[
    avg.page===9?{type:'phase20-avg-finish',sourceId:avg.id}:{type:'phase20-avg-page',sourceId:avg.id,direction:'next'}]};
 },{limit:10}).world;
 assert.equal(runtimeOf(w).revision-rev,10);
 assert.equal(pendingPhase20Avg(w),null);
 assert.equal(failureResult(w).id,f.id);assert.equal(retrySemester(w),term);
 global.gc?.();
 const chosen={failureId:f.id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,
  expectedRevision:runtimeOf(w).revision,attemptId:createId('attempt',[w.identity.attemptId,'20H',date]),
  seeds:{settlement:4,streams:Object.fromEntries(Object.keys(w.random).map(k=>[k,4]))}};
 const retry=forkWorldAttempt(opening,chosen,w);
 w=null;global.gc?.();
 assert.deepEqual(retry.position,opening.position);
 assert.deepEqual(n(retry),n(opening));assert.deepEqual(retry.random,opening.random);
 assert.deepEqual(runtimeOf(retry).history.slice(0,-1),runtimeOf(opening).history);
 assert.equal(runtimeOf(retry).history.at(-1).type,'retry');
 // The fork already validated the candidate. A single recorded v3 readback
 // exercises the save-envelope validator without redundant serialization-time revalidation.
 const reloaded=restoreSave(JSON.stringify(format(retry,opening)));
 assert.equal(hash(JSON.stringify(reloaded.opening)),expectedDigest);
 assert.equal(runtimeOf(reloaded.world).revision,runtimeOf(retry).revision);
 assert.deepEqual(n(reloaded.world),n(opening));
 assert.equal(failureResult(reloaded.world),null);
 console.log(JSON.stringify({grade,failed:f.at,retry:retry.position,openingRevision:runtimeOf(opening).revision,inputSha256,abandonedRevisions:rev-runtimeOf(opening).revision}));
});

process.on('exit',()=>console.log('maxRSSKiB',process.resourceUsage().maxRSS));
