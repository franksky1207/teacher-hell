/** Isolated, read-only proof of official authored T/G outcome draws.
 * Does NOT implement story/day eligibility or a three-year career.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {loadTgCareerResultSource,drawTgCareerResult} from '../src/runtime/tg-career-result.js';
import {createRandom} from '../src/numeric/random.js';
import {scaledStoryStateTransition,storyAbilityAverage} from '../src/player/p-state.js';
import {OPENING_ABILITY_TOTALS} from '../src/player/direct-abilities.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {TG_DAILY_WEIGHTS,drawTgTarget} from '../src/runtime/tg-draw.js';

const t0=performance.now(), approved=JSON.parse(readFileSync('simulation/g1752-balanced-study.json','utf8'));
const lookup=new Map(approved.outcomes.map(x=>[x.storyId+'/'+x.resultId,x.balanced]));
assert.equal(lookup.size,7008);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const counts={T:0,G:0},results={T:0,G:0},trace=[];
const ability=Object.fromEntries(ABILITY_NAMES.map(k=>[k,OPENING_ABILITY_TOTALS.easy/6]));
const average=storyAbilityAverage(ability);
const initial=Object.fromEntries(STATE_NAMES.map(k=>[k,75]));
const rng=createRandom(20261210),draws=Number(process.env.NUMERIC_OUTCOME_DRAWS||50000);
for(const meta of TG_CAREER_CATALOG){
 const bytes=readFileSync(meta.sourcePath);
 assert.equal(hash(bytes),meta.sha256,'authored source digest mismatch: '+meta.id);
 const handle=await loadTgCareerResultSource(
  {storyId:meta.id,type:meta.type,sourceSha256:meta.sha256},
  async path=>readFileSync(path)
 );
 counts[meta.type]++;
 for(const opt of 'ABCD'){
  const receipt=drawTgCareerResult(handle,opt,rng.snapshot());
  assert.equal(receipt.storyId,meta.id);
  assert.equal(receipt.optionId,opt);
  if(meta.type==='G') assert.equal(receipt.resultId,'R'+('ABCD'.indexOf(opt)+1));
  else assert.match(receipt.resultId,/^R[1-8]$/);
  const raw=receipt.input.states;
  const values=STATE_NAMES.map(k=>raw[k]);
  if(meta.type==='G') assert.deepEqual(values,lookup.get(meta.id+'/'+receipt.resultId));
  const settled=scaledStoryStateTransition(raw,initial,average);
  for(const k of STATE_NAMES)assert.ok(settled.after[k]>=0&&settled.after[k]<=100);
  results[meta.type]++;
  if(trace.length<6)trace.push({story:meta.id,option:opt,result:receipt.resultId,raw:values});
 }
}
assert.deepEqual(counts,{T:648,G:1752});
assert.deepEqual(results,{T:2592,G:7008});
const tLoad=performance.now();
const sampleCounts={T:Array(8).fill(0),G:Array(4).fill(0)},daily=Array(6).fill(0);
const all=TG_CAREER_CATALOG;const tStories=all.filter(r=>r.type==='T'),gStories=all.filter(r=>r.type==='G');
const handles=new Map();
for(const row of [tStories[0],gStories[0]]){
 const handle=await loadTgCareerResultSource({storyId:row.id,type:row.type,sourceSha256:row.sha256},async p=>readFileSync(p));
 handles.set(row.type,handle);
}
let current=rng.snapshot();
for(let i=0;i<draws;i++){
 // Draw selection of 0..5 events via official RNG. This is NOT a legal calendar draw.
 daily[drawTgTarget(rng)]++;
 const kind=i%2?'T':'G',handle=handles.get(kind),opt='ABCD'[Math.floor(i/2)%4];
 const receipt=drawTgCareerResult(handle,opt,current);
 const idx=Number(receipt.resultId.slice(1))-1;
 sampleCounts[kind][idx]++;
 current=receipt.randomAfter;
}
const tEnd=performance.now();
console.log('OFFICIAL_TG_OUTCOME_PROOF '+JSON.stringify({
 status:'PASS',sourceCommit:process.env.GITHUB_SHA,officialStories:counts,
 officialOptionResultsChecked:results,approvedGOutcomes:lookup.size,
 simpleDifficultyAverage:average,samples:draws,dailyTargets:daily,
 optionResultCounts:sampleCounts,trace,
 sourceLoadAndVerificationMs:+(tLoad-t0).toFixed(3),
 outcomeDrawMs:+(tEnd-tLoad).toFixed(3),
 totalMs:+(tEnd-t0).toFixed(3),
 limitations:['Not complete T story matrix frequency test: only the first T story sampled','Outcome draws do not implement calendar story eligibility or dynamic NPC casting','No P events, evolving six abilities or full three-year career']
}));
