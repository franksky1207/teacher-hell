/** Consolidate the already-run bounded pair; this never starts a new run. */
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {recommended} from './study.mjs';
import {scorePhase20RatingCandidate} from '../../src/runtime/phase20-rating.js';
import {validatePhase20RatingData} from '../../src/runtime/phase20-rating-data.js';

const dir=process.argv[2];
assert.ok(dir&&existsSync(join(dir,'all-ended')),'wait until supervisor records the end of all lanes');
const diffs=['easy','normal','hard'];
const collect=(difficulty,stem=difficulty)=>{
 const input=join(dir,stem+'.json'),ex=join(dir,stem+'.exit');
 const exit=existsSync(ex)?Number(readFileSync(ex,'utf8').trim()):null;
 if(!existsSync(input)){
  const log=readFileSync(join(dir,stem+'.log'),'utf8');
  const monthly=[...log.matchAll(/date: '([\d-]+)', steps: (\d+)/g)].at(-1);
  return {difficulty,seed:3948848584,seedIndex:1,strategy:'lowest',outcome:'no-final-record',exit,
   lastLoggedDate:monthly?.[1]??null,lastLoggedStep:monthly?+monthly[2]:null,proof:null,score:null};
 }
 const o=JSON.parse(readFileSync(input,'utf8'));
 assert.equal(o.difficulty,difficulty);assert.equal(o.seed,3948848584);
 assert.equal(o.seedIndex,1);assert.equal(o.strategy,'lowest');
 assert.equal(o.analysisBase,'8f9661dd9c8945277446b05c199950aa54bf7188');
 if(o.outcome!=='complete'){assert.equal(o.proof,null);return {...o,exit,score:null};}
 const p=o.proof;
 assert.equal(exit,0);
 assert.equal(p.source,'formal-transaction-terminal');assert.ok(p.completionId&&p.archiveId);
 assert.equal(p.completionDate,'2029-06-29');assert.equal(o.finalPosition.date,'2029-06-29');
 const data={version:1,opening:p.opening,terminal:p.terminal};
 validatePhase20RatingData(data,p.careerId,p.opening.classId);
 const score=scorePhase20RatingCandidate(data,recommended);
 assert.equal(score.classManagement.delta,p.breakdown.classManagement.delta);
 assert.equal(score.relationships.delta,p.breakdown.relationships.delta);
 return {...o,exit,score};
};
const original=diffs.map(d=>collect(d));
const retryStem=existsSync(join(dir,'normal-direct.started'))?'normal-direct':existsSync(join(dir,'normal-retry.queued'))?'normal-retry':null;
if(retryStem)assert.ok(existsSync(join(dir,retryStem+'.ended')),'wait until the authorized normal retry ends');
const out=retryStem?original.map(x=>x.difficulty==='normal'?collect('normal',retryStem):x):original;
const retry=retryStem?{original:original.find(x=>x.difficulty==='normal'),mode:retryStem==='normal-direct'?'direct-on-request':'queued',
 startedAt:readFileSync(join(dir,retryStem+'.started'),'utf8').trim(),endedAt:readFileSync(join(dir,retryStem+'.ended'),'utf8').trim()}:null;
const valid=out.filter(x=>x.score);
assert.ok(new Set(valid.map(x=>JSON.stringify(x.proof.versions))).size<=1,'mixed verified versions');
const candidateComparisons=[3,4,5].map(k=>{
 const rows=valid.map(({proof,difficulty})=>{
  const r=scorePhase20RatingCandidate({version:1,opening:proof.opening,terminal:proof.terminal},{...recommended,k3:k,k4:k});
  return {difficulty,terms:r.components,T:r.score,grade:r.grade,saturated:['s3','s4'].filter(s=>[0,100].includes(r.components[s]))};
 });
 return {k3:k,k4:k,rows,order:[...rows].sort((a,b)=>b.T-a.T).map(x=>x.difficulty)};
});
// The existing runner deliberately reuses the seed-derived career key across difficulty variants.
// Match each terminal against its own opening above, and deduplicate by lane and full-world fingerprint.
assert.equal(new Set(valid.map(x=>JSON.stringify([x.seed,x.difficulty,x.proof.careerId]))).size,valid.length);
assert.equal(new Set(valid.map(x=>x.fingerprint)).size,valid.length,'duplicate terminal world');
console.log(JSON.stringify({selection:'one paired fixed seed; at most one separately authorized normal retry',policy:'79-15-52 formal lowest',formalCompleted:valid.length,
 combinedInference:valid.length?'single matched seed, no population distribution':'no formal terminal distribution',
 retry,candidateComparisons,scores:out.map(({difficulty,score})=>({difficulty,n:score?1:0,score})),lanes:out},null,2));
