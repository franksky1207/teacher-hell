/** Validate six real saved opening snapshots and a terminal v3 payload.
 * Use the unchanged outputs of verify-20e-timeline.mjs from both segments.
 * OPENINGS=...,... FINISHED=... node --expose-gc scripts/verify-20e-complete.mjs
 */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {readCareerCompletion} from '../src/runtime/career.js';
import {validateRetryCheckpoint,retrySemester} from '../src/runtime/retry-checkpoint.js';
import {PHASE20_RATING_KEY} from '../src/runtime/phase20-rating-data.js';
import {restoreSave} from '../src/storage/format.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {createId} from '../src/contracts/foundation.js';
const dateAndTerm=[['2026-07-20','2026:autumn'],['2027-01-22','2027:spring'],['2027-07-19','2027:autumn'],
 ['2028-01-21','2028:spring'],['2028-07-24','2028:autumn'],['2029-01-19','2029:spring']];
const dirs=(process.env.OPENINGS??'').split(',');
const runtime=w=>w.extensions['teacher-hell/world'];
const open=p=>restoreSave(gunzipSync(readFileSync(p)).toString());
const milestones=[];
let career;
for(const [date,term] of dateAndTerm){
 const path=dirs.map(d=>resolve(d,`opening-${date}.json.gz`)).find(existsSync);
 assert.ok(path,`Missing verified checkpoint: ${date}`);
 const {world,opening}=open(path);
 validateRetryCheckpoint(opening);
 assert.equal(world.identity.careerId,career??world.identity.careerId);career=world.identity.careerId;
 assert.equal(world.position.date,date);
 assert.equal(retrySemester(opening),term);
 assert.equal(runtime(world).revision,runtime(opening).revision);
 milestones.push({date,term,revision:runtime(world).revision});
}
const {world:w,opening}=open(process.env.FINISHED), r=runtime(w), h=r.history, result=readCareerCompletion(w);
assert.ok(result);assert.equal(w.position.date,'2029-06-29');assert.equal(w.identity.careerId,career);
assert.equal(retrySemester(opening),'2029:spring');
assert.deepEqual(h.find(row=>row.type==='career-completion').data.rating,{status:'pending',grade:null,score:null});
assert.equal(result.rating.status,'rated');
assert.equal(result.ratingBreakdown.policyVersion,'21-f-standardized-six-v1');
assert.equal(h.filter(x=>x.type==='annual-success').length,3);
assert.equal(h.filter(x=>x.type==='semester-review-read').length,6);
const p6=h.filter(x=>x.type==='p-career-complete'&&x.data.storyId?.startsWith('P6-'));
assert.deepEqual(p6.map(row=>row.data.occurrenceKey),['p6:week-1','p6:week-2','p6:week-3','p6:week-4']);
assert.ok(p6.every(row=>row.data.receiptId===null));
assert.equal(h.filter(x=>x.type==='aftercare-week-summary').length,4);
const ratings=w.extensions[PHASE20_RATING_KEY];
assert.equal(ratings.opening.value,50);assert.equal(ratings.terminal.date,'2029-06-29');
const a=h.find(x=>x.type==='cohort-completion');
assert.ok(a&&w.numeric.evolution.world.classroom.studentIds.length===0);
assert.equal(Object.keys(ratings.terminal.classStudents).length,a.data.outcomes.length);
const request={id:createId('operation',[w.identity.attemptId,'ensure-closed']),attemptId:w.identity.attemptId,
 expectedRevision:r.revision,actorId:w.identity.playerId,preconditions:[],calendarContext:{kind:'routine'},operations:[{type:'settle-school-year'}]};
assert.throws(()=>prepareWorldOperation(w,request),{code:'CAREER_COMPLETE'});
console.log(JSON.stringify({milestones,revision:r.revision,date:w.position.date,p6:p6.map(x=>x.data.storyId),terminalRoster:a.data.outcomes.length,readOnly:true}));
