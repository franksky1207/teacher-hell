import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {evaluate,toScored,distribution,summarize,samplePlan,checkRow} from './standardized-300.mjs';
import {grade,nine} from './fast-batch.mjs';
import {PHASE20_RATING_POLICY,PHASE20_RATING_WEIGHTS} from '../../src/runtime/phase20-rating.js';

const raw={A:90,H:30,delta3:1,delta4:.5};
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-11,x+' != '+y);

test('user formula is exact on a nontrivial case and retains 35/10/30/25',()=>{
 const x=evaluate(raw),t=v=>(Math.exp(2*v)-1)/(Math.exp(2*v)+1);
 const ex={S1:70,S2:100*(.5)**.65,S3:50+50*t(.9),S4:50+50*t(.875)};
 for(const k of Object.keys(ex))close(x.scores[k],ex[k]);
 close(x.R,.35*70+.1*ex.S2+.30*ex.S3+.25*ex.S4);
 assert.deepEqual(PHASE20_RATING_WEIGHTS,{s1:.35,s2:.10,s3:.30,s4:.25});
 assert.deepEqual(PHASE20_RATING_POLICY,{k3:null,k4:null,gradeThresholds:null});
});
test('all components have intended zero, neutral and upper behavior',()=>{
 assert.deepEqual(evaluate({A:0,H:0,delta3:0,delta4:0}).scores,{S1:0,S2:0,S3:50,S4:50});
 assert.deepEqual(evaluate({A:100,H:60,delta3:50,delta4:50}),{scores:{S1:100,S2:100,S3:100,S4:100},R:100,grade:'SSS'});
 assert.equal(evaluate({A:50,H:100,delta3:-50,delta4:-50}).grade,'F');
 assert.equal(evaluate({...raw,A:60}).scores.S1,0);
 assert.equal(evaluate({...raw,H:100}).scores.S2,100);
 assert.throws(()=>evaluate({...raw,H:-1}));
});
test('inclusive grade boundaries are not rounded; F is only a terminal grade',()=>{
 for(const [i,[g,m]] of nine.entries()){
  assert.equal(grade(m),g);
  if(i<nine.length-1)assert.equal(grade(m-1e-8),nine[i+1][0]);
 }
 for(const status of ['FAILED_RETRY_LIMIT_100','TECHNICAL']){
  const x=toScored({status,rating:null});
  assert.equal(x.R,null);assert.equal(x.grade,null);
 }
});
test('seed plan preserves the 10 original pairs exactly, adds 90 unique seeds',()=>{
 const old=JSON.parse(readFileSync(new URL('./fast-nine-results.json',import.meta.url)));
 const seedFor=i=>createHash('sha256').update(JSON.stringify(['21d-paired-100-v1','pair',i])).digest().readUInt32BE(0);
 const p=samplePlan(seedFor,old);
 assert.equal(p.length,100);assert.deepEqual(p.slice(0,10).map(x=>x.seed),old.seeds);
 assert.equal(p[0].seed,3948848584);assert.equal(p[10].index,110);assert.equal(p.at(-1).index,199);
 assert.equal(new Set(p.map(x=>x.seed)).size,100);
 assert.throws(()=>samplePlan(i=>i,old));
 for(const r of old.rows)assert.equal(checkRow(r,old.source,r.seed),r);
});
test('quantiles and population SD use actual unrounded values',()=>{
 const x=distribution([0,2,4,6,8]);
 assert.equal(x.p25,2);assert.equal(x.median,4);assert.equal(x.p75,6);close(x.p10,.8);close(x.p90,7.2);close(x.sd,Math.sqrt(8));
});
test('summary separates a rated F, capped attempts and technical stops; only whole triplets compare',()=>{
 const done=(seed,difficulty)=>toScored({seed,difficulty,status:'COMPLETED',retries:0,retriesBySemester:{},rating:{
  s1:0,s2:0,delta3:-2,delta4:-2,delta4Students:-2,delta4Caregivers:-2,studentCount:40,caregiverCount:76,actorClips:{student:0,caregiver:0}}});
 const cap=toScored({seed:2,difficulty:'normal',status:'FAILED_RETRY_LIMIT_100',retries:100,lastFailedSemester:'2028:autumn',retriesBySemester:{'2028:autumn':100},rating:null});
 const e=toScored({seed:2,difficulty:'hard',status:'TECHNICAL',retries:null,rating:null});
 const x=summarize([done(1,'easy'),done(1,'normal'),done(1,'hard'),done(2,'easy'),cap,e]);
 assert.equal(x.paired.completeTriplets,1);assert.equal(x.paired.nonIncreasingEasyNormalHard,1);assert.equal(x.paired.strictEasyNormalHard,0);
 assert.equal(x.groups.all.gradeCount.F,4);assert.equal(x.groups.all.retryCapped,1);assert.equal(x.groups.all.technical,1);
 assert.equal(x.groups.all.retry.bySemester['2028:autumn'],100);
});
