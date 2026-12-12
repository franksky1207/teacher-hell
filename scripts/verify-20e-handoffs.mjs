/** Requires actual serialized openings produced by verify-20e-timeline.mjs.
 * No skipped placeholders or synthesized annual credentials. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {restoreSave,encodeSave,SAVE_KIND,SAVE_VERSION} from '../src/storage/format.js';
import {runtimeOf} from '../src/runtime/model.js';
import {retrySemester,validateRetryCheckpoint} from '../src/runtime/retry-checkpoint.js';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {tgZeroExposureChance} from '../src/runtime/tg-exposure-selection.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
const root=process.env.OUT??'/tmp/teacher20e-run';
const cases=[['2027-07-19',2,0],['2028-07-24',3,.5]];
if(process.env.GRADE)assert.ok(['2','3'].includes(process.env.GRADE));
for(const [date,grade,priority] of cases.filter(([,g])=>!process.env.GRADE||Number(process.env.GRADE)===g))test(`grade ${grade}: real prior annual close → saved summer opening → official story draw`,async()=>{
 const payload=restoreSave(gunzipSync(await readFile(root+'/opening-'+date+'.json.gz')).toString());
 const {world,opening}=payload,history=runtimeOf(world).history;
 global.gc?.();
 assert.deepEqual(world,opening);validateRetryCheckpoint(opening);
 assert.equal(world.position.date,date);assert.equal(world.position.slotId,'early');
 assert.equal(retrySemester(world),date.slice(0,4)+':autumn');
 assert.equal(history.filter(h=>h.type==='annual-success').length,grade-1);
 assert.equal(history.filter(h=>h.type==='semester-review-read').length,2*(grade-1));
 for(const year of history.filter(h=>h.type==='annual-success')){
  assert.equal(year.data.coverage.missing.length,0);assert.equal(year.data.evidence,null);
 }
 assert.equal(world.numeric.evolution.world.registry.academicYear,Number(date.slice(0,4)));
 assert.equal(tgCareerDay(world).grade,grade);assert.equal(tgCareerDay(world).eligible,true);
 assert.equal(tgZeroExposureChance(date),priority);
 const op=nextProgression(world,{enableTGCareer:true}).request;
 assert.equal(op.operations[0].type,'tg-career-draw');
 const prepared=prepareWorldOperation(world,op);
 const saved=encodeSave({kind:SAVE_KIND,version:SAVE_VERSION,world:prepared.world,opening});
 global.gc?.();
 const reloaded=restoreSave(saved);
 assert.deepEqual(reloaded.opening,opening);
 assert.equal(prepareWorldOperation(prepared.world,op).duplicate,true);
 global.gc?.();
});
