/** Numeric T/G exposure preflight: the exact formal exposure policy, no AVG/world.
 * This exercises legal cast tuples as inputs; constructing those tuples from the
 * real changing career registry remains a separate, unresolved requirement.
 */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createRandom} from '../src/numeric/random.js';
import {tgExposureFactor,tgDirectionScore,tgStudentCastWeight,
 tgStoryExposureWeight,tgCastOptions,tgZeroExposureCandidates,tgDrawWeighted}
 from '../src/runtime/tg-exposure-selection.js';

const N=Number(process.env.NUMERIC_TG_EXPOSURE_CASES??10000);
assert.ok(Number.isSafeInteger(N)&&N>=1000&&N<=100000);
const r=createRandom(20261210), ids=Array.from({length:40},(_,i)=>'student-'+String(i).padStart(2,'0'));
const counts=new Uint8Array(40), values=new Float64Array(40*4), reversed=[false,true,false,true];
for(let i=0;i<40;i++){counts[i]=r.integer(0,10);for(let k=0;k<4;k++)values[i*4+k]=r.integer(0,100);}
function factor(i){return 1+Math.min(1,(10-counts[i])/10);}
function score(i,d){let sum=0;for(let k=0;k<4;k++)sum+=reversed[k]?100-values[i*4+k]:values[i*4+k];return d===1?sum/4:100-sum/4;}
let mismatches=0,draws=0,priorityChecks=0,checksum=0;
const t0=performance.now();
for(let n=0;n<N;n++){
 const slots=['student_a','student_b'];
 const casts=[];
 for(let j=0;j<1+n%7;j++){
  const a=r.integer(0,39),b=r.integer(0,39);
  if(a!==b)casts.push({student_a:ids[a],student_b:ids[b]});
 }
 if(!casts.length)casts.push({student_a:ids[0],student_b:ids[1]});
 const exposure=(id)=>counts[ids.indexOf(id)];
 const officialFactor=id=>tgExposureFactor(10,exposure(id));
 const native=tgStoryExposureWeight(casts,slots,officialFactor);
 let numeric=1;
 for(const cast of casts)for(const slot of slots){
  const i=ids.indexOf(cast[slot]);numeric=Math.max(numeric,factor(i));
 }
 assert.equal(numeric,native);
 for(const slot of slots){
  const official=tgCastOptions(casts,slot);
  const local=[...new Set(casts.map(c=>c[slot]))].sort();
  assert.deepEqual(local,official);
 }
 const pending=new Set(n%5===0?[casts[0].student_a]:[]);
 const pools=[{storyId:'G0001',casts,studentSlots:slots}];
 const zero=tgZeroExposureCandidates(pools,pending,exposure);
 const localZero=new Set();
 for(const cast of casts)for(const slot of slots){
  const id=cast[slot];if(!pending.has(id)&&exposure(id)===0)localZero.add(id);
 }
 assert.deepEqual([...zero.keys()].sort(),[...localZero].sort());priorityChecks++;
 const o=ids.indexOf(casts[0].student_a),dir=n%2===0?1:-1;
 assert.equal(score(o,dir),tgDirectionScore([...values.slice(o*4,o*4+4)],reversed,dir));
 assert.equal((10+score(o,dir))*factor(o),tgStudentCastWeight(score(o,dir),officialFactor(ids[o])));
 const options=tgCastOptions(casts,'student_a');
 const rngA=createRandom(n+101),rngB=createRandom(n+101);
 const official=tgDrawWeighted(rngA,options,id=>tgStudentCastWeight(score(ids.indexOf(id),dir),officialFactor(id)),[]);
 let picked=options[0];
 if(options.length>1){
  const weights=options.map(id=>(10+score(ids.indexOf(id),dir))*factor(ids.indexOf(id)));
  const needle=rngB.next()*weights.reduce((a,b)=>a+b,0);
  let lower=0;
  for(let i=0;i<options.length;i++){lower+=weights[i];if(needle<lower){picked=options[i];break;}}
 }
 if(picked!==official.value)mismatches++;
 assert.equal(picked,official.value);
 checksum=(checksum+ids.indexOf(picked)+1)>>>0;draws++;
}
const elapsedMs=performance.now()-t0;
assert.equal(mismatches,0);
console.log('NUMERIC_TG_EXPOSURE_PROOF '+JSON.stringify({status:'PASS',cases:N,draws,priorityChecks,mismatches,
 elapsedMs:+elapsedMs.toFixed(3),checksum,
 limits:['Uses randomized already-legal cast tuples, not formal dynamic eligibility or evolving save histories',
 'Zero exposure priority, per-role exposure and direction weights are verified only at the selection-kernel level',
 'Not a complete three-year simulation or career outcome distribution']}));
