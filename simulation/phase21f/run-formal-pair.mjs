/** Run one bounded lane with the existing isolated batching preload. */
import assert from 'node:assert/strict';
import {writeFileSync,renameSync,existsSync} from 'node:fs';
import {simulate} from '../phase21d-runner.mjs';
import {manifest} from '../phase21d-contract.mjs';
import {hasBalance21D} from '../../src/player/phase21d-balance.js';
import {careerResult,readCareerCompletion} from '../../src/runtime/career.js';
import {runtimeOf} from '../../src/runtime/model.js';
import {PHASE20_RATING_KEY,validatePhase20RatingData} from '../../src/runtime/phase20-rating-data.js';
const [difficulty,file]=process.argv.slice(2);
assert.ok(['easy','normal','hard'].includes(difficulty)&&file);
// A direct restart can replace a queued run without duplicating the simulation.
if(file.endsWith('/normal-retry.json')&&existsSync(file.replace(/normal-retry\.json$/,'normal-direct.started')))process.exit(0);
let proof=null;
const run=await simulate(manifest.seeds[0],difficulty,{strategy:'lowest',maxMs:2100000,trace:console.error,diagnostic:{
 optionPolicy:'baseline',onBatch:({after})=>{
  const done=careerResult(after);
  if(!done)return;
  const r=runtimeOf(after),data=after.extensions[PHASE20_RATING_KEY];
  assert.ok(hasBalance21D(after));
  assert.equal(after.position.date,'2029-06-29');
  assert.equal(r.history.filter(h=>h.type==='p-career-complete'&&h.data.storyId?.startsWith('P6-')).length,4);
  assert.equal(r.history.filter(h=>h.type==='aftercare-week-summary').length,4);
  assert.equal(r.history.filter(h=>h.type==='semester-review-read').length,6);
  validatePhase20RatingData(data,after.identity.careerId,data.opening.classId,after);
  const projection=readCareerCompletion(after);
  // The archived receipt remains pending; the current read model supplies its own version.
  assert.equal(done.data.rating.status,'pending');
  assert.equal(projection.ratingBreakdown.mode,'formal');
  proof={source:'formal-transaction-terminal',completionId:done.id,archiveId:projection.cohorts[0].qualificationRef,
   versions:after.versions,careerId:after.identity.careerId,completionDate:after.position.date,
   opening:data.opening,terminal:data.terminal,breakdown:projection.ratingBreakdown};
 }}});
assert.equal(Boolean(proof),run.outcome==='complete');
const {seed,seedIndex,strategy,outcome,error,finalPosition,elapsedMs,cpuMs,peakRssBytes,metrics,retries,runnerVersion,manifestSha,fingerprint}=run;
const o={analysisBase:'8f9661dd9c8945277446b05c199950aa54bf7188',difficulty,seed,seedIndex,strategy,outcome,error,finalPosition,elapsedMs,cpuMs,peakRssBytes,metrics,retries,runnerVersion,manifestSha,fingerprint,proof};
writeFileSync(file+'.partial',JSON.stringify(o,null,2)+'\n');renameSync(file+'.partial',file);
console.log(JSON.stringify({difficulty,outcome,error,elapsedMs,peakRssBytes,finalPosition}));
