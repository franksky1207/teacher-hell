import assert from 'node:assert/strict';
import {awards} from './policy.mjs';
import {parentPort,workerData} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {validate,retryCap} from '../engine.mjs';
const {trajectory,dateCoverage,saturdaySchedule}=await import(pathToFileURL(workerData.model));
assert.deepEqual([dateCoverage.catalog,dateCoverage.covered,dateCoverage.uncoveredCount],[2400,2400,0]);
const keys=['精神','熱忱','情緒','掌控'];
const sem=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
parentPort.postMessage({ready:true,coverage:dateCoverage,saturdaySchedule});
parentPort.on('message',({gate,seed,difficulty,params,index})=>{
 try{
  validate(params);
  const shared=new Int32Array(gate);
  Atomics.add(shared,0,1);Atomics.notify(shared,0);
  const deadline=Date.now()+20000;
  while(Atomics.load(shared,0)<3){
   const n=Atomics.load(shared,0);
   if(n<3&&Atomics.wait(shared,0,n,Math.max(0,deadline-Date.now()))==='timed-out') throw Error('pair start barrier stalled');
  }
  const start=performance.timeOrigin+performance.now();
  const r=trajectory(seed,difficulty,{paired:true,strategy:'lowest',experiment:params});
  const end=performance.timeOrigin+performance.now();
  assert.ok(r.status==='COMPLETED'||r.status==='FAILED_RETRY_LIMIT_'+retryCap);
  if(r.status==='COMPLETED') assert.equal(r.days,1076);
  else assert.equal(r.retryCount,retryCap);
  const semCounts=sem.map(k=>r.retriesBySemester[k]??0);
  assert.equal(r.failedDates.length,r.retryCount);
  assert.equal(semCounts.reduce((a,b)=>a+b,0),r.retryCount);
  assert.deepEqual(semCounts,sem.map(k=>r.failedDates.filter(f=>f.semester===k).length));
  const zeros=keys.map(k=>r.zeroCounts[k]);
  assert.deepEqual(zeros,keys.map(k=>r.failedDates.filter(f=>f.zeroStates.includes(k)).length));
  assert.ok(r.failedDates.every(f=>f.zeroStates.length&&new Set(f.zeroStates).size===f.zeroStates.length));
  assert.equal(r.saturday.reached,r.saturday.granted+r.saturday.blockedAtCap);
  assert.equal(r.saturday.failuresInventory.reduce((a,b)=>a+b,0),semCounts[4]);
  const visits=Object.values(r.saturday.byTerm);
  assert.ok(Object.keys(r.saturday.byTerm).every(k=>awards.some(([,term])=>term===k)));
  for(const key of ['reached','granted','blockedAtCap'])assert.equal(visits.reduce((t,v)=>t+v[key],0),r.saturday[key]);
  if(r.status==='COMPLETED')assert.equal(r.saturday.scheduledVisitsRetained,awards.length);
  parentPort.postMessage({index,seed,difficulty,start,end,saturday:r.saturday,status:r.status,retries:r.retryCount,semesters:semCounts,zeros,lastFailedSemester:r.lastFailedSemester});
 }catch(e){parentPort.postMessage({technical:true,index,difficulty,error:String(e.stack??e)});}
});
