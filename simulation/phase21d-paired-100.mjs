/** Isolated paired numeric calendar experiment. Run from the repository root. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {isMainThread,parentPort,Worker} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {trajectory,dateCoverage,pairedStream} from './phase21d-three-year-numeric-exploratory.mjs';
const levels=['easy','normal','hard'];
const semesters=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const states=['精神','熱忱','情緒','掌控'];
const spec='21d-paired-100-v1';
const strategy='lowest';
// Only this numerical experiment uses the amplified factor; source game rules remain unchanged.
const multiplierProfile='amplified-v1';
const seedFor=i=>createHash('sha256').update(JSON.stringify([spec,'pair',i])).digest().readUInt32BE(0);
const sum=xs=>xs.reduce((a,b)=>a+b,0);

function verify(r){
 assert.ok(['COMPLETED','FAILED_RETRY_LIMIT_2000'].includes(r.status));
 if(r.status==='COMPLETED') assert.equal(r.days,1076);
 else {
  assert.equal(r.retryCount,2000);
  assert.equal(r.lastFailedSemester,r.failedDates.at(-1).semester);
 }
 assert.equal(r.retryCount,r.failedDates.length);
 assert.equal(r.zeroRetries,r.retryCount===0);
 assert.ok(Object.keys(r.retriesBySemester).every(k=>semesters.includes(k)));
 const reconstructed=Object.fromEntries(semesters.map(k=>[k,0]));
 const zeros=Object.fromEntries(states.map(k=>[k,0]));
 for(const [i,f] of r.failedDates.entries()){
  assert.equal(f.attempt,i+1); assert.ok(f.zeroStates.length&&new Set(f.zeroStates).size===f.zeroStates.length);
  reconstructed[f.semester]++;
  for(const key of f.zeroStates) {assert.ok(states.includes(key));zeros[key]++;}
 }
 assert.deepEqual(r.zeroCounts,zeros);
 assert.deepEqual(semesters.map(k=>r.retriesBySemester[k]??0),Object.values(reconstructed));
 for(const n of Object.values(r.zeroCounts))assert.ok(Number.isInteger(n)&&n>=0&&n<=r.retryCount);
}
function run({index,difficulty,fixture,gate}){
 const a=new Int32Array(gate);
 // All three workers have already loaded source data. No worker runs until all
 // three have reached the same group barrier, irrespective of scheduler order.
 Atomics.add(a,0,1);Atomics.notify(a,0);
 while(Atomics.load(a,0)<3){const n=Atomics.load(a,0);if(n<3)Atomics.wait(a,0,n,30000);}
 const began=performance.timeOrigin+performance.now();
 const seed=seedFor(index), trace=[], injected=new Set();
 const probe=fixture==='retry-cap'&&difficulty==='easy'?x=>{
  const first=x.semester===semesters[0]&&x.attempt<1999&&x.phase==='tg';
  const second=x.semester===semesters[1]&&x.attempt===0&&x.phase==='day-end';
  if(first||second){
   const key=x.semester+'/'+x.attempt;
   if(injected.has(key))return;
   injected.add(key);
   x.states[first?0:1]=0;
   x.states[first?2:3]=0;
  }
 }:undefined;
 const r=trajectory(seed,difficulty,{paired:true,strategy,multiplierProfile,probe,trace:fixture?x=>{if(trace.length<100)trace.push(x);}:undefined});
 verify(r);
 if(fixture){
  const replay=trajectory(seed,difficulty,{paired:true,strategy,multiplierProfile,probe:probe&&((injected.clear(),probe))});
  assert.deepEqual(r,replay);
 }
 return {index,seed,difficulty,status:r.status,
  retryCount:r.retryCount,zeroCounts:r.zeroCounts,semesterRetries:semesters.map(k=>r.retriesBySemester[k]??0),
  zeroRetries:r.zeroRetries,lastFailedSemester:r.lastFailedSemester,failedDates:r.failedDates,
  diagnostics:{actorEffects:r.actorEffects,days:r.days,lastDate:r.lastDate,counts:r.counts,workerStartMs:began,workerEndMs:performance.timeOrigin+performance.now()},
  ...(fixture?{trace}:{}),
 };
}
if(!isMainThread){
 parentPort.on('message',job=>{
  try{parentPort.postMessage(run(job));}
  catch(e){parentPort.postMessage({index:job.index,seed:seedFor(job.index),difficulty:job.difficulty,status:'INCOMPLETE_EXECUTION_ERROR',error:String(e.stack??e)});}
 });
 parentPort.postMessage({ready:true,dateCoverage});
}else{
 const isProof=process.argv.includes('--preflight');
 const out=new URL(`./phase21d/${isProof?'paired-100-amplified-v1-preflight':'paired-100-amplified-v1-results'}.json`,import.meta.url);
 const indices=isProof?[0,-1]:Array.from({length:100},(_,i)=>i+1);
 assert.equal(new Set(indices.map(seedFor)).size,indices.length);
 const startedAt=new Date().toISOString(), careers=[];
 const url=new URL(import.meta.url);
 async function start(){
  const w=new Worker(url);
  try{
   await new Promise((resolve,reject)=>{
    w.once('error',reject);
    w.once('exit',code=>reject(new Error('worker exited at startup: '+code)));
    w.once('message',m=>{try{assert.equal(m.ready,true);assert.deepEqual(m.dateCoverage,dateCoverage);resolve();}catch(e){reject(e);}});
   });
   return w;
  }catch(e){await w.terminate();throw e;}
 }
 let workers=await Promise.all(levels.map(start));
 function submit(w,job){
  return new Promise(resolve=>{
   const fallback=(error)=>{
    clean();resolve({index:job.index,seed:seedFor(job.index),difficulty:job.difficulty,status:'INCOMPLETE_EXECUTION_ERROR',error:String(error),workerLost:true});
   };
   const reply=(m)=>{clean();resolve(m);};
   const exit=(code)=>fallback('worker exited: '+code);
   function clean(){w.off('message',reply);w.off('error',fallback);w.off('exit',exit);}
   w.once('message',reply);w.once('error',fallback);w.once('exit',exit);
   try{w.postMessage(job);}catch(e){fallback(e);}
  });
 }
 const preflightChecks={};
 try{
  for(const index of indices){
   const gate=new SharedArrayBuffer(4);
   const fixture=isProof?(index===-1?'retry-cap':'paired-replay'):null;
   const rows=await Promise.all(workers.map((w,i)=>submit(w,{gate,index,difficulty:levels[i],fixture})));
   if(isProof){
    assert.ok(rows.every(x=>x.diagnostics),JSON.stringify(rows.filter(x=>!x.diagnostics)));
    assert.ok(Math.max(...rows.map(x=>x.diagnostics.workerStartMs))<Math.min(...rows.map(x=>x.diagnostics.workerEndMs)),'Three workers did not overlap');
    if(index===0){
     assert.ok(rows.every(x=>x.status==='COMPLETED'));
     assert.ok(rows.every(x=>x.diagnostics.actorEffects.student>0&&x.diagnostics.actorEffects.caregiver>0));
     const project=r=>r.trace.filter(x=>x.attempt===0).slice(0,30);
     assert.deepEqual(project(rows[0]),project(rows[1]));
     assert.deepEqual(project(rows[1]),project(rows[2]));
     assert.notEqual(pairedStream(seedFor(index),semesters[0],0,'2026-08-20','tg-day').snapshot().state,
      pairedStream(seedFor(index),semesters[0],1,'2026-08-20','tg-day').snapshot().state);
     preflightChecks.pairedFirst30DayAndEventRecordsMatch=true;
    }else{
     const [limited,...siblings]=rows;
     assert.equal(limited.status,'FAILED_RETRY_LIMIT_2000');
     assert.equal(limited.retryCount,2000);
     assert.deepEqual(limited.semesterRetries,[1999,1,0,0,0,0]);
     assert.deepEqual(Object.values(limited.zeroCounts),[1999,1,1999,1]);
     assert.equal(limited.lastFailedSemester,semesters[1]);
     assert.ok(siblings.every(x=>x.status==='COMPLETED'));
     preflightChecks.capAndSiblings={retryCount:limited.retryCount,semesterRetries:limited.semesterRetries,zeroCounts:limited.zeroCounts,lastFailedSemester:limited.lastFailedSemester,siblings:siblings.map(x=>x.status)};
    }
   }
   careers.push(...rows);
   if(rows.some(x=>x.workerLost)){
    await Promise.all(workers.map(w=>w.terminate()));
    workers=await Promise.all(levels.map(start));
   }
   if(isProof||index%10===0)console.log(JSON.stringify({pairsRecorded:careers.length/3,completed:careers.filter(r=>r.status==='COMPLETED').length,other:careers.filter(r=>r.status!=='COMPLETED').length}));
  }
 } finally {await Promise.all(workers.map(w=>w.terminate()));}
 const completed=careers.filter(r=>r.status==='COMPLETED');
 const limits=careers.filter(r=>r.status==='FAILED_RETRY_LIMIT_2000');
 const incomplete=careers.filter(r=>r.status==='INCOMPLETE_EXECUTION_ERROR');
 assert.equal(completed.length+limits.length+incomplete.length,indices.length*3);
 const aggregate=Object.fromEntries(levels.map(d=>{
  const rows=careers.filter(r=>r.difficulty===d);
  const ok=rows.filter(r=>r.status==='COMPLETED');
  const observed=rows.filter(r=>r.status==='COMPLETED'||r.status==='FAILED_RETRY_LIMIT_2000');
  const completionRetries=ok.map(r=>r.retryCount).sort((a,b)=>a-b);
  return [d,{completed:ok.length,limitFailures:observed.length-ok.length,incomplete:rows.length-observed.length,
   retryCount:sum(observed.map(r=>r.retryCount)),
   completedMean:ok.length?sum(completionRetries)/ok.length:null,
   completedMedian:ok.length?(completionRetries[Math.floor((ok.length-1)/2)]+completionRetries[Math.floor(ok.length/2)])/2:null,
   zeroCounts:Object.fromEntries(states.map(s=>[s,sum(observed.map(r=>r.zeroCounts[s]))])),
   semesterRetries:semesters.map((_,i)=>sum(observed.map(r=>r.semesterRetries[i]))),
   zeroRetries:{count:ok.filter(r=>r.zeroRetries).length,denominator:observed.length}}];
 }));
 mkdirSync(new URL('./phase21d/',import.meta.url),{recursive:true});
 const result={schema:spec,sourceCommit:'e5054c15470a08dc49acfc479f192883b4c49a98',startedAt,finishedAt:new Date().toISOString(),strategy,multiplierProfile,semesters,dateCoverage,
  pairsRecorded:indices.length,pairsFullyCompleted:indices.filter(i=>careers.filter(r=>r.index===i&&r.status==='COMPLETED').length===3).length,
  completed:completed.length,limitFailures:limits.length,incomplete:incomplete.length,aggregate,...(isProof?{preflightChecks}:{}),careers};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...result,careers:undefined}));
}
