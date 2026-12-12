/** Read the single existing genuine 20-E career. No new simulation, saves
 * or calibration. OPENINGS=dir,dir FINISHED=save.gz node --test this script. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {restoreSave} from '../src/storage/format.js';
import {runtimeOf} from '../src/runtime/model.js';
import {readCareerCompletion} from '../src/runtime/career.js';
import {validateRetryCheckpoint,retrySemester} from '../src/runtime/retry-checkpoint.js';
import {PHASE20_RATING_WEIGHTS,PHASE20_RATING_POLICY} from '../src/runtime/phase20-rating.js';
const dates=['2026-07-20','2027-01-22','2027-07-19','2028-01-21','2028-07-24','2029-01-19'];
const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const dirs=(process.env.OPENINGS??'').split(',');
const digest=b=>createHash('sha256').update(b).digest('hex');
test('H03: current validator and rating read the authentic six-term career without replaying it',()=>{
 assert.ok(process.env.FINISHED,'Supply the original 20-E terminal evidence');
 const stored=readFileSync(process.env.FINISHED),bytes=gunzipSync(stored),loaded=restoreSave(bytes.toString()),w=loaded.world,r=runtimeOf(w),h=r.history;
 const milestones=dates.map((date,i)=>{
  const file=dirs.map(d=>resolve(d,`opening-${date}.json.gz`)).find(existsSync);assert.ok(file,date);
  const stored=readFileSync(file),o=JSON.parse(gunzipSync(stored)).opening,prior=runtimeOf(o);
  // Terminal validation above validates the entire history. Do not repeat it
  // six times: each real archived checkpoint must form a byte-equivalent prefix.
  validateRetryCheckpoint(o);
  assert.deepEqual(o.identity,w.identity);assert.equal(o.position.date,date);assert.equal(retrySemester(o),terms[i]);
  assert.deepEqual(prior.commits,r.commits.slice(0,prior.commits.length));
  assert.deepEqual(prior.history,h.slice(0,prior.history.length));
  return {date,term:terms[i],revision:prior.revision,sha256:digest(stored)};
 });
 const all=t=>h.filter(x=>x.type===t);
 assert.equal(all('annual-success').length,3);assert.equal(all('year-transition').length,2);
 assert.equal(all('semester-review-read').length,6);assert.equal(all('semester-review').length,6);
 const academic=all('academic').map(h=>h.data.input);
 for(const term of terms)for(const action of ['open','assess','close'])assert.ok(academic.some(x=>x.termId===term&&x.action===action),term+' '+action);
 assert.ok(academic.some(x=>x.action==='entrance'));
 assert.ok(academic.some(x=>x.termId==='2029:spring'&&x.action==='review'));
 assert.equal(all('aftercare-week-summary').length,4);
 const p6=all('p-career-complete').filter(x=>x.data.storyId?.startsWith('P6-'));
 assert.deepEqual(p6.map(x=>x.data.occurrenceKey),['p6:week-1','p6:week-2','p6:week-3','p6:week-4']);
 assert.ok(p6.every(x=>x.data.receiptId===null));
 assert.equal(all('cohort-completion').length,1);assert.equal(all('career-completion').length,1);
 assert.equal(w.position.date,'2029-06-29');
 const result=readCareerCompletion(w);assert.equal(result.rating.status,'rated');
 assert.ok(Number.isFinite(result.rating.score));assert.equal(result.ratingBreakdown.policyVersion,'21-f-standardized-six-v1');
 assert.deepEqual(all('career-completion')[0].data.rating,{status:'pending',grade:null,score:null});
 assert.deepEqual(PHASE20_RATING_WEIGHTS,{s1:.35,s2:.10,s3:.30,s4:.25});
 assert.equal(PHASE20_RATING_POLICY.version,'21-f-standardized-six-v1');
 assert.deepEqual(result.ratingBreakdown.original,{A:60,H:100,delta3:0,delta4:0});
 assert.deepEqual(result.ratingBreakdown.components,{s1:0,s2:100,s3:50,s4:50});
 assert.deepEqual(result.rating,{status:'rated',grade:'C',score:37.5});
 assert.equal(w.numeric.evolution.world.classroom.studentIds.length,0);
 console.log(JSON.stringify({sha256:digest(stored),payloadSha256:digest(bytes),milestones,revision:r.revision,date:w.position.date,
  p6:p6.map(x=>x.data.storyId),exams:academic.filter(x=>x.action==='assess').length,entrance:academic.filter(x=>x.action==='entrance').length,
  roster:all('cohort-completion')[0].data.outcomes.length,rating:result.ratingBreakdown}));
});
process.on('exit',()=>console.log('maxRSSKiB',process.resourceUsage().maxRSS));
