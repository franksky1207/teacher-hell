import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build,retryCap,seedFor,validate} from './engine.mjs';
import {journal} from './journal.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dir=resolve(process.argv[2]),out=resolve(process.argv[3]);mkdirSync(dir,{recursive:true});
const previous=JSON.parse(readFileSync(new URL('./79-15-normal-n063-result.json',import.meta.url)));
const source=JSON.parse(readFileSync(new URL('./79-15-2-result.json',import.meta.url))).result;
const base=source.parameters.normal;
assert.equal(source.label,'79-15-2');assert.equal(source.summary.out.easy.completed,100);assert.equal(source.summary.E,63);assert.equal(source.summary.M,102);assert.equal(previous.rounds.at(-1).label,'79-15-16');
assert.deepEqual(base.floor,[45,45,45,45]);assert.equal(retryCap,100);
const model=build(root,dir);assert.equal(model.activeModelSha,source.activeModelSha);
const meta={only:'normal',source:source.label,fixedEasy:{label:source.label,retries:63,N:.63,parameters:source.parameters.easy},target:189,band:[180,198],sharedNegativeCenter:source.parameters.easy.negativeCenter,retryCap,model:model.activeModelSha};
const j=journal(join(dir,'events'));
const h=[];let current=null,rows=[],done=null;
function consume(e){
 if(e.type==='start'){assert.deepEqual(e.meta,meta);return;}
 if(e.type==='candidate'){assert.equal(current,null);assert.equal(e.candidate.label,'79-15-'+(17+h.length));current=e.candidate;rows=[];return;}
 if(e.type==='career'){assert.ok(current);assert.equal(e.label,current.label);assert.equal(e.row.index,rows.length+1);assert.equal(e.row.seed,seedFor(e.row.index));assert.notEqual(rows.at(-1)?.status,'FAILED_RETRY_LIMIT_100');rows.push(e.row);return;}
 if(e.type==='round'){assert.equal(current.label,e.result.label);assert.ok(rows.length===100||rows.at(-1)?.status==='FAILED_RETRY_LIMIT_100');h.push(e.result);current=null;rows=[];return;}
 if(e.type==='finished'){assert.equal(current,null);done=e.reason;return;}
 throw Error(e.type);
}
const add=e=>consume(j.add(e));
function choose(){
 const seen=new Set(h.map(r=>r.parameters.floor[0]));
 const propose=(floor,why)=>({floor,why});
 if(!seen.has(45))return propose(45,'對照：普通跟簡單共用中心 98、同保底 45。');
 if(!seen.has(51))return propose(51,'測試普通保底增加到 51，檢查較高起跑緩衝能否避免重跑尾端。');
 const sorted=[...h].sort((a,b)=>a.parameters.floor[0]-b.parameters.floor[0]);
 const high=sorted.filter(x=>x.summary.caps||x.summary.retries>meta.target).at(-1);
 const l=high?.parameters.floor[0]??45;
 const low=sorted.find(x=>x.summary.completed===100&&x.summary.retries<meta.target&&x.parameters.floor[0]>l);
 const u=low?.parameters.floor[0]??Math.min(l+4,66);
 for(const delta of [0,.25,-.25,.5,-.5,1,-1,1.5,-1.5,2,-2,3,-3]){
  const v=Math.round(((low?(l+u)/2:u)+delta)*32)/32;
  if(v<45||v>66||seen.has(v)||low&&(v<=l||v>=u))continue;
  return propose(v,'依已實測的觸頂或重跑量縮小區間；只改普通四項保底。');
 }
 const closest=[...h].filter(a=>a.summary.completed===100).sort((a,b)=>Math.abs(a.summary.retries-189)-Math.abs(b.summary.retries-189))[0];
 if(closest)for(const delta of [.125,-.125,.25,-.25,.5,-.5,1,-1]){
  const v=closest.parameters.floor[0]+delta;if(v>=45&&v<=66&&!seen.has(v))return propose(v,'靠近已跑滿且最接近目標的一輪做細步重測。');
 }
 return null;
}
function snapshot(){
 const full=h.filter(x=>x.summary.completed===100).sort((a,b)=>Math.abs(a.summary.retries-meta.target)-Math.abs(b.summary.retries-meta.target));
 const data={meta,rounds:h,status:done??'RUNNING',best:full[0]??null,current,completedInCurrent:rows.length};
 writeFileSync(out+'.tmp',JSON.stringify(data,null,2)+'\n');const x=out+'.tmp';
 // Atomic checkpoint view; the chained journal is authoritative.
 renameSync(x,out);
}
import {renameSync} from 'node:fs';
try{
 if(!j.events.length)j.add({type:'start',meta});for(const e of j.events)consume(e);
 const {trajectory,dateCoverage}=await import(pathToFileURL(model.path));
 assert.deepEqual([dateCoverage.catalog,dateCoverage.covered,dateCoverage.uncoveredCount],[2400,2400,0]);
 while(!done){
  if(!current){
   const q=choose();if(!q||h.length>=12){add({type:'finished',reason:'NO_MATCH_IN_TESTED_NEIGHBORHOOD'});break;}
   const parameters={...base,floor:Array(4).fill(q.floor),negativeCenter:meta.sharedNegativeCenter};validate(parameters);
   const candidate={label:'79-15-'+(17+h.length),parameters,why:q.why};
   add({type:'candidate',candidate});snapshot();
  }
  if(rows.length===100||rows.at(-1)?.status==='FAILED_RETRY_LIMIT_100'){
   const retries=rows.reduce((a,b)=>a+b.retries,0),completed=rows.filter(x=>x.status==='COMPLETED').length;
   const sum=k=>rows[0][k].map((_,i)=>rows.reduce((a,x)=>a+x[k][i],0));
   const summary={attempted:rows.length,completed,caps:rows.length-completed,retries,average:completed===100?retries/100:null,
    relativeToEasy:completed===100?retries/63:null,zeroRetries:rows.filter(x=>!x.retries).length,maxRetries:Math.max(...rows.map(x=>x.retries)),
    zeros:sum('zeros'),semesters:sum('semesters'),cap:rows.find(x=>x.status==='FAILED_RETRY_LIMIT_100')??null};
   const result={...current,summary};add({type:'round',result});console.log(JSON.stringify(result));
   if(completed===100&&retries>=meta.band[0]&&retries<=meta.band[1])add({type:'finished',reason:'NEAR_TARGET'});
   snapshot();continue;
  }
  const index=rows.length+1,seed=seedFor(index);
  const x=trajectory(seed,'normal',{paired:true,strategy:'lowest',experiment:current.parameters});
  assert.ok(x.status==='COMPLETED'||x.status==='FAILED_RETRY_LIMIT_100');assert.ok(x.status==='COMPLETED'?x.days===1076:x.retryCount===retryCap);
  const semesters=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'].map(k=>x.retriesBySemester[k]??0);
  assert.equal(semesters.reduce((a,b)=>a+b,0),x.retryCount);
  add({type:'career',label:current.label,row:{index,seed,status:x.status,retries:x.retryCount,semesters,zeros:Object.values(x.zeroCounts),lastFailedSemester:x.lastFailedSemester}});
 }
 snapshot();
}finally{j.close();rmSync(model.temp,{recursive:true,force:true});}
