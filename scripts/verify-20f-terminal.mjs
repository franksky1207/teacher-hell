/** Verify a genuine terminal envelope without playing or regenerating a career.
 * FINISHED=/path/completed.json.gz node --expose-gc scripts/verify-20f-terminal.mjs
 * The input can also be an uncompressed v3 JSON save. Use the real end of the
 * formal 20-E timeline, not a synthetic world advanced by editing its date.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {restoreSave,encodeSave} from '../src/storage/format.js';
import {careerResult,readCareerCompletion} from '../src/runtime/career.js';
import {PHASE20_RATING_KEY,validatePhase20RatingData} from '../src/runtime/phase20-rating-data.js';
import {scorePhase20RatingCandidate} from '../src/runtime/phase20-rating.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {createId} from '../src/contracts/foundation.js';
import {retrySemester} from '../src/runtime/retry-checkpoint.js';
import {canonicalData} from '../src/changes/settlement.js';

assert.ok(process.env.FINISHED,'Set FINISHED to an unchanged, genuine v3 terminal save');
const stored=readFileSync(process.env.FINISHED);
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const actual=stored[0]===0x1f&&stored[1]===0x8b?gunzipSync(stored).toString():stored.toString();
const saved=restoreSave(actual),w=saved.world,r=w.extensions['teacher-hell/world'],h=r.history;
const completion=careerResult(w),result=readCareerCompletion(w),openingSha=sha256(canonicalData(saved.opening));
assert.ok(completion&&result?.ratingBreakdown);
assert.equal(retrySemester(saved.opening),'2029:spring');
assert.equal(w.position.date,'2029-06-29');
assert.equal(h.filter(x=>x.type==='semester-review-read').length,6);
assert.equal(h.filter(x=>x.type==='aftercare-week-summary').length,4);
assert.equal(h.filter(x=>x.type==='p-career-complete'&&x.data.storyId?.startsWith('P6-')).length,4);
assert.equal(h.filter(x=>x.type==='cohort-completion').length,1);
assert.equal(h.filter(x=>x.type==='career-completion').length,1);
const data=w.extensions[PHASE20_RATING_KEY],archive=h.find(x=>x.type==='cohort-completion');
assert.deepEqual(Object.keys(data.terminal.classStudents).sort(),archive.data.outcomes.map(x=>x.personId).sort());
assert.equal(w.numeric.evolution.world.classroom.studentIds.length,0);
assert.deepEqual(result.rating,{status:'pending',grade:null,score:null});
assert.deepEqual(result.rating,completion.data.rating);
assert.deepEqual(result.ratingBreakdown.missing,['k3','k4','gradeThresholds']);
assert.equal(result.ratingBreakdown.components.s3,null);
assert.equal(result.ratingBreakdown.components.s4,null);
const bad=structuredClone(data),first=Object.values(bad.terminal.classStudents)[0];
first['9-3']=first['9-3']===100?99:100;
assert.throws(()=>validatePhase20RatingData(bad,w.identity.careerId,archive.data.classId,w),/verified pre-archive roster/);
const prior=r.commits.find(c=>c.id===completion.operationId);
const replay=prepareWorldOperation(w,JSON.parse(prior.request));
assert.equal(replay.duplicate,true);
assert.deepEqual(replay.receipt,prior);
assert.equal(replay.world.extensions['teacher-hell/world'].revision,r.revision);
const newRequest={...JSON.parse(prior.request),id:createId('operation',[w.identity.attemptId,'20-f-check-frozen']),expectedRevision:r.revision};
assert.throws(()=>prepareWorldOperation(w,newRequest),{code:'CAREER_COMPLETE'});
const demo=scorePhase20RatingCandidate(data,{k3:5,k4:5,gradeThresholds:[{min:0,grade:'trial'}]});
assert.ok(Number.isFinite(demo.score));assert.equal(readCareerCompletion(w).rating.score,null);
const exported=encodeSave(saved);
assert.equal(sha256(exported),sha256(actual),'Nothing about the original v3 save should be rewritten');
const imported=restoreSave(exported);
assert.deepEqual(readCareerCompletion(imported.world),result);
assert.equal(sha256(canonicalData(imported.opening)),openingSha);
console.log(JSON.stringify({inputSha256:sha256(actual),revision:r.revision,date:w.position.date,
 rating:result.ratingBreakdown,completedExactlyOnce:true,identicalRoundTrip:true,unchangedOpening:true,tamperRejected:true}));
