/** 21-F research only; never imported by the game. */
import assert from 'node:assert/strict';
import {appendFileSync,existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads';
import {buildFast} from './fast-model.mjs';
import {officialOpening,readRoster} from './fast-cast.mjs';
import {nine,grade} from './fast-batch.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const base='082f954d366be5f4b38f4f3fc5471243e1c182c4';
const weights={S1:.35,S2:.10,S3:.30,S4:.25};
const levels=['easy','normal','hard'];
const policy={model:'21f-fast-proxy-v1',rules:'79-15-52 / paired-21d / supported formal roles',strategy:'lowest-once'};
const codePaths=['fast-model.mjs','fast-cast.mjs','fast-batch.mjs'].map(x=>'simulation/phase21f/'+x);
const digest=s=>createHash('sha256').update(s).digest('hex');
const readj=p=>JSON.parse(readFileSync(p,'utf8'));
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const key=r=>r.difficulty+':'+r.seed;
const clamp=x=>Math.min(100,Math.max(0,x));
export function evaluate({A,H,delta3,delta4}){
 for(const [x,lo,hi] of [[A,0,100],[H,0,100],[delta3,-50,50],[delta4,-50,50]])assert(Number.isFinite(x)&&x>=lo&&x<=hi);
 const S1=clamp(100-3*(100-A)),S2=100*Math.min(1,(H/60)**.65);
 // Stable equivalent of the requested exponential identity, including extremes.
 const S3=50+50*Math.tanh(.9*delta3),S4=50+50*Math.tanh(1.75*delta4);
 const scores={S1,S2,S3,S4},R=Object.entries(weights).reduce((sum,[k,w])=>sum+w*scores[k],0);
 return {scores,R,grade:grade(R)};
}
export function samplePlan(seedFor,old){
 assert.equal(old.seeds.length,10);
 assert.deepEqual(old.seeds.slice(1),Array.from({length:9},(_,i)=>seedFor(i+101)));
 const pairs=[{seed:old.seeds[0],index:null,origin:'matched formal seed / 21-F previous 10-pair study'},
  ...Array.from({length:99},(_,i)=>({index:i+101,seed:seedFor(i+101),origin:'21d-paired-100-v1 seedFor'}))];
 assert.equal(new Set(pairs.map(x=>x.seed)).size,100);
 return pairs;
}
const statusSet=['COMPLETED','FAILED_RETRY_LIMIT_100','TECHNICAL'];
export function checkRow(r,source,seed){
 assert.equal(r.seed,seed);assert(levels.includes(r.difficulty));assert.equal(r.fastSha,source.fastSha);
 for(const [k,v] of Object.entries(policy))assert.equal(r[k],v,k);
 assert(statusSet.includes(r.status));assert.equal(!!r.rating,r.status==='COMPLETED');
 if(r.status!=='TECHNICAL'){
  assert(Number.isSafeInteger(r.retries)&&r.retries>=0&&r.retries<=100);assert.equal(Object.values(r.retriesBySemester).reduce((a,b)=>a+b,0),r.retries);
  assert.equal(r.lastFailedSemester===null,r.retries===0);
 }
 if(r.status==='FAILED_RETRY_LIMIT_100')assert.equal(r.retries,100);
 if(r.rating){
  assert.equal(r.date,'2029-06-29');assert(r.rating.studentCount>0&&r.rating.caregiverCount>0);
  const t=r.rating;assert(Math.abs(t.delta4-(.8*t.delta4Students+.2*t.delta4Caregivers))<1e-12);
  evaluate({A:t.s1,H:t.s2,delta3:t.delta3,delta4:t.delta4});
 }
 return r;
}
export function toScored(r){
 const {rating,...meta}=r;
 const raw=rating?{A:rating.s1,H:rating.s2,delta3:rating.delta3,delta4:rating.delta4,delta4Students:rating.delta4Students,
  delta4Caregivers:rating.delta4Caregivers,studentCount:rating.studentCount,caregiverCount:rating.caregiverCount,actorClips:rating.actorClips}:null;
 return {...meta,raw,...(raw?evaluate(raw):{scores:null,R:null,grade:null})};
}
async function lane({history,difficulty,out,old}){
 const started=performance.now(),model=await buildFast(history);
 try{
  assert.deepEqual(model.reference,old.source);
  assert.deepEqual(model.parameters,old.experiment);
  assert.deepEqual(model.dateCoverage,old.calendarPool);
  assert.deepEqual(model.proxyCoverage,old.proxyPool);
  assert.deepEqual(model.saturdaySchedule.planned,old.schedule);
  const pairs=samplePlan(model.seedFor,old);
  const journal=join(out,difficulty+'.jsonl'),statsPath=join(out,difficulty+'.timing.json');
  const rowMap=new Map();
  if(existsSync(journal))for(const line of readFileSync(journal,'utf8').trim().split('\n').filter(Boolean)){
   const row=JSON.parse(line);assert.equal(row.provenance,'new');assert.equal(row.node,process.version);
   assert.equal(row.difficulty,difficulty);checkRow(row,model.reference,row.seed);
   assert(pairs.slice(10).some(x=>x.seed===row.seed));assert(!rowMap.has(row.seed));rowMap.set(row.seed,row);
  }
  const initializationMs=performance.now()-started;
  parentPort.postMessage({type:'ready',difficulty,initializationMs,retained:rowMap.size});
  if(rowMap.size===90&&existsSync(statsPath))return;
  for(const {seed} of pairs.slice(10)){
   if(rowMap.has(seed))continue;
   let row={seed,difficulty,fastSha:model.reference.fastSha,node:process.version,...policy,provenance:'new'};
   const t=performance.now();
   try{
    const roster=readRoster(officialOpening(seed,difficulty)),open=performance.now(),r=model.trajectory(seed,difficulty,
     {paired:true,strategy:'lowest',experiment:model.parameters[difficulty],roster});
    row={...row,status:r.status,date:r.lastDate,retries:r.retryCount,retriesBySemester:r.retriesBySemester,lastFailedSemester:r.lastFailedSemester,
     rating:r.rawRating,cards:r.cards,openingMs:open-t,ms:performance.now()-open,elapsedMs:performance.now()-t};
   }catch(e){
    row={...row,status:'TECHNICAL',date:null,retries:null,retriesBySemester:null,lastFailedSemester:null,rating:null,elapsedMs:performance.now()-t,
     technical:{name:e.name,code:e.code??null,message:e.message}};
   }
   checkRow(row,model.reference,seed);
   appendFileSync(journal,JSON.stringify(row)+'\n',{flush:true});rowMap.set(seed,row);
   if(rowMap.size%15===0)parentPort.postMessage({type:'progress',difficulty,done:rowMap.size});
  }
  writeFileSync(statsPath,JSON.stringify({initializationMs,laneWallMs:performance.now()-started}));
 }finally{model.cleanup();}
}
export async function collect(history,out){
 out=resolve(out);mkdirSync(out,{recursive:true});
 const start=performance.now(),oldBytes=readFileSync(new URL('./fast-nine-results.json',import.meta.url)),old=JSON.parse(oldBytes);
 assert.equal(old.node,process.version);
 const previousSha=digest(oldBytes);
 const scope=['src','content','data','package.json'];
 assert.equal(execFileSync('git',['diff','--name-only',base,'--',...scope],{cwd:root,encoding:'utf8'}),'','Inputs drifted from the previously verified model');
 for(const path of [...codePaths,'simulation/phase21f/fast-nine-results.json']){
  const committed=execFileSync('git',['show',base+':'+path],{cwd:root});
  assert.equal(digest(committed),digest(readFileSync(join(root,path))));
 }
 assert.equal(old.rows.length,30);
 const set=new Set(old.rows.map(key));assert.equal(set.size,30);
 for(const d of levels)for(const seed of old.seeds){
  const r=old.rows.find(x=>key(x)===d+':'+seed);
  assert.equal(r.node,process.version);checkRow(r,old.source,seed);
 }
 const sessionPath=join(out,'session.json');
 const session={previousSha,fastSha:old.source.fastSha,node:process.version,codeSha:digest(readFileSync(fileURLToPath(import.meta.url)))};
 if(existsSync(sessionPath))assert.deepEqual(readj(sessionPath),session);
 else writeFileSync(sessionPath,JSON.stringify(session));
 const ws=levels.map(difficulty=>new Worker(new URL(import.meta.url),{
  workerData:{history:resolve(history),difficulty,out,old},resourceLimits:{maxOldGenerationSizeMb:550}}));
 try{
  await Promise.all(ws.map(w=>new Promise((ok,no)=>{
   w.on('message',m=>console.log(JSON.stringify(m)));w.once('error',no);
   w.once('exit',code=>code===0?ok():no(Error('Worker stopped with exit '+code+'; completed checkpoints retained')));
  })));
 }finally{await Promise.allSettled(ws.map(w=>w.terminate()));}
 const fresh=levels.flatMap(d=>readFileSync(join(out,d+'.jsonl'),'utf8').trim().split('\n').map(JSON.parse));
 assert.equal(fresh.length,270);
 const pin=old.source.baseline;
 const seedFor=i=>createHash('sha256').update(JSON.stringify(['21d-paired-100-v1','pair',i])).digest().readUInt32BE(0);
 const pairs=samplePlan(seedFor,old);
 const byKey=new Map([...old.rows.map(x=>({...x,provenance:'reused'})),...fresh].map(r=>[key(r),r]));
 assert.equal(byKey.size,300);
 const rows=pairs.flatMap(p=>levels.map(difficulty=>toScored({...checkRow(byKey.get(key({...p,difficulty})),old.source,p.seed),seedIndex:p.index})));
 const fingerprints={inputModel:old.source,historicalPolicy:pin,sharedFiles:Object.fromEntries(codePaths.map(p=>[p,digest(readFileSync(join(root,p)))])),
  previous30Sha256:previousSha,scoredRowsSha256:digest(JSON.stringify(rows))};
 const payload={model:policy,fingerprints,pairs,experiment:old.experiment,weights,thresholds:nine,
  execution:{tested:300,reused:30,new:270,node:process.version,parallelLanes:3,
   wallMs:performance.now()-start,peakRssBytes:process.resourceUsage().maxRSS*1024,
   lanes:Object.fromEntries(levels.map(d=>[d,readj(join(out,d+'.timing.json'))]))},
  summary:summarize(rows),rows};
 const target=join(out,'standardized-300-results.json');
 writeFileSync(target+'.partial',JSON.stringify(payload,null,2)+'\n');renameSync(target+'.partial',target);
 console.log(JSON.stringify({type:'done',target,execution:payload.execution}));
}
export function distribution(xs){
 if(!xs.length)return null;
 const a=[...xs].sort((v,w)=>v-w),mean=avg(a);
 const percentile=p=>{const i=(a.length-1)*p,j=Math.floor(i);return a[j]+(a[Math.ceil(i)]-a[j])*(i-j);};
 return {n:a.length,mean,median:percentile(.5),sd:Math.sqrt(avg(a.map(x=>(x-mean)**2))),
  min:a[0],max:a.at(-1),p10:percentile(.1),p25:percentile(.25),p75:percentile(.75),p90:percentile(.9)};
}
const tally=(xs,fn)=>Object.fromEntries([...xs.reduce((m,x)=>{const k=fn(x);m.set(k,(m.get(k)??0)+1);return m;},new Map())].sort(([a],[b])=>String(a).localeCompare(String(b),'en',{numeric:true})));
const covariance=(x,y)=>{const a=avg(x),b=avg(y);return avg(x.map((v,i)=>(v-a)*(y[i]-b)));};
const bins=[[0,0],[1,1],[2,4],[5,9],[10,24],[25,49],[50,99],[100,100]];
const gradeIndex=new Map(nine.map(([g],i)=>[g,i]));
export function summarize(rows){
 const groups={};
 for(const difficulty of [...levels,'all']){
  const attempted=rows.filter(x=>difficulty==='all'||x.difficulty===difficulty),complete=attempted.filter(x=>x.status==='COMPLETED'),capped=attempted.filter(x=>x.status===statusSet[1]),technical=attempted.filter(x=>x.status==='TECHNICAL');
  const scores=complete.map(x=>x.R),varR=scores.length?covariance(scores,scores):null;
  const numbers=attempted.filter(r=>Number.isSafeInteger(r.retries));
  const counts=Object.values(attempted.reduce((a,r)=>{for(const [k,v] of Object.entries(r.retriesBySemester??{}))a[0][k]=(a[0][k]??0)+v;return a;},[{}]))[0];
  const g=Object.fromEntries(nine.map(([g])=>[g,complete.filter(x=>x.grade===g).length]));
  groups[difficulty]={attempted:attempted.length,complete:complete.length,gameFailures:0,retryCapped:capped.length,technical:technical.length,
   completionRate:attempted.length?complete.length/attempted.length:null,gradeCount:g,
   gradeShare:Object.fromEntries(Object.entries(g).map(([k,v])=>[k,complete.length?v/complete.length:null])),
   R:distribution(scores),raw:Object.fromEntries(['A','H','delta3','delta4','delta4Students','delta4Caregivers'].map(k=>[k,distribution(complete.map(r=>r.raw[k]))])),
   components:Object.fromEntries(Object.entries(weights).map(([k,w])=>{
    const vals=complete.map(x=>x.scores[k]),weighted=vals.map(v=>v*w);
    return [k,{...distribution(vals),at0:vals.filter(x=>x===0).length,at100:vals.filter(x=>x===100).length,
     weighted:distribution(weighted),varianceShare:varR>0?covariance(weighted,scores)/varR:null}];
   })),
   originalAtLimits:{A0:complete.filter(r=>r.raw.A===0).length,A100:complete.filter(r=>r.raw.A===100).length,
    H0:complete.filter(r=>r.raw.H===0).length,H100:complete.filter(r=>r.raw.H===100).length,
    actorClips:complete.reduce((a,r)=>{for(const [k,v] of Object.entries(r.raw.actorClips))a[k]=(a[k]??0)+v;return a;},{})},
   greatest:{top:complete.length?complete.reduce((a,b)=>a.R>=b.R?a:b):null,bottom:complete.length?complete.reduce((a,b)=>a.R<=b.R?a:b):null},
   retry:{completed:distribution(complete.map(r=>r.retries)),includingCapped:distribution(numbers.map(r=>r.retries)),
    distribution:Object.fromEntries(bins.map(([lo,hi])=>[lo===hi?String(lo):lo+'–'+hi,numbers.filter(r=>r.retries>=lo&&r.retries<=hi).length])),
    exact:tally(numbers,r=>r.retries),bySemester:counts,capsByLastSemester:tally(capped,r=>r.lastFailedSemester),
    caps: capped.map(r=>({seed:r.seed,difficulty:r.difficulty,retries:r.retries,lastFailedSemester:r.lastFailedSemester}))}};
 }
 const paired=Object.values(rows.reduce((a,r)=>{(a[r.seed]??={})[r.difficulty]=r;return a;},{})).filter(x=>levels.every(d=>x[d]?.status==='COMPLETED'));
 const pairwise=Object.fromEntries([['easy','normal'],['normal','hard'],['easy','hard']].map(([a,b])=>{
  const diff=paired.map(x=>x[a].R-x[b].R);
  return [a+'Minus'+b,{R:distribution(diff),higher:diff.filter(x=>x>0).length,equal:diff.filter(x=>x===0).length,lower:diff.filter(x=>x<0).length,
   gradeHigher:paired.filter(x=>gradeIndex.get(x[a].grade)<gradeIndex.get(x[b].grade)).length,
   gradeEqual:paired.filter(x=>x[a].grade===x[b].grade).length,gradeLower:paired.filter(x=>gradeIndex.get(x[a].grade)>gradeIndex.get(x[b].grade)).length}];
 }));
 const completed=rows.filter(x=>x.raw);
 const marginal=(k,c,w)=>distribution(completed.map(r=>50*c*w*(1-Math.tanh(c*r.raw[k])**2)));
 return {groups,paired:{completeTriplets:paired.length,pairwise,strictEasyNormalHard:paired.filter(x=>x.easy.R>x.normal.R&&x.normal.R>x.hard.R).length,
  nonIncreasingEasyNormalHard:paired.filter(x=>x.easy.R>=x.normal.R&&x.normal.R>=x.hard.R).length,
  rankOrders:tally(paired,x=>[...levels].sort((a,b)=>x[b].R-x[a].R).join('>'))},
  marginalAtObserved:{weightedS3PerPoint:marginal('delta3',.9,.30),weightedS4PerPoint:marginal('delta4',1.75,.25),
   theoreticalMaxPerPoint:{delta3:13.5,delta4:21.875}}};
}
if(!isMainThread)await lane(workerData);
else if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2]==='--summarize'){
  const j=readj(process.argv[3]);assert.equal(digest(JSON.stringify(j.rows)),j.fingerprints.scoredRowsSha256);
  for(const row of j.rows)if(row.raw)assert.deepEqual(evaluate(row.raw),{scores:row.scores,R:row.R,grade:row.grade});
  const s=summarize(j.rows);assert.deepEqual(s,j.summary);console.log(JSON.stringify(s,null,2));
 }else{
  const [history,out]=process.argv.slice(2);assert(history&&out,'Pass historical checkout and output directory');await collect(history,out);
 }
}
