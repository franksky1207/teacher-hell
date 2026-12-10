import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build,retryCap,seedFor,validate} from './engine.mjs';
import {journal} from './journal.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dir=resolve(process.argv[2]),out=resolve(process.argv[3]);mkdirSync(dir,{recursive:true});
const previous=JSON.parse(readFileSync(new URL('./79-15-normal-search-result.json',import.meta.url)));
const source=JSON.parse(readFileSync(new URL('./79-15-2-result.json',import.meta.url))).result;
const base=source.parameters.normal;
assert.equal(source.label,'79-15-2');assert.equal(source.summary.out.easy.completed,100);assert.equal(source.summary.E,63);assert.equal(source.summary.M,102);assert.equal(previous.rounds.at(-1).label,'79-15-15');
assert.deepEqual(base.floor,[45,45,45,45]);assert.equal(retryCap,100);
const model=build(root,dir);assert.equal(model.activeModelSha,source.activeModelSha);
const meta={only:'normal',source:source.label,fixedEasy:{label:source.label,retries:63,N:.63,parameters:source.parameters.easy},target:189,band:[180,198],retryCap,model:model.activeModelSha};
const j=journal(join(dir,'events'));
const h=[];let current=null,rows=[],done=null;
function consume(e){
 if(e.type==='start'){assert.deepEqual(e.meta,meta);return;}
 if(e.type==='candidate'){assert.equal(current,null);assert.equal(e.candidate.label,'79-15-'+(16+h.length));current=e.candidate;rows=[];return;}
 if(e.type==='career'){assert.ok(current);assert.equal(e.label,current.label);assert.equal(e.row.index,rows.length+1);assert.equal(e.row.seed,seedFor(e.row.index));assert.notEqual(rows.at(-1)?.status,'FAILED_RETRY_LIMIT_100');rows.push(e.row);return;}
 if(e.type==='round'){assert.equal(current.label,e.result.label);assert.ok(rows.length===100||rows.at(-1)?.status==='FAILED_RETRY_LIMIT_100');h.push(e.result);current=null;rows=[];return;}
 if(e.type==='finished'){assert.equal(current,null);done=e.reason;return;}
 throw Error(e.type);
}
const add=e=>consume(j.add(e));
function choose(){
 const seen=new Set([...h,...previous.rounds].map(r=>r.parameters.opening[0]+'/'+r.parameters.negativeCenter));
 const obs=[{parameters:base,summary:{completed:100,retries:102},label:source.label},...previous.rounds,...h];
 if(!h.length)return {opening:97,center:91.75,why:'同初值的負效中心 91.5 已跑出 175 次；往 189 目標微調。'};
 const candidates=[];
 for(const opening of [97,96,98,95,99]){
  const ls=obs.filter(q=>q.parameters.opening[0]===opening),full=ls.filter(r=>r.summary.completed===100).sort((a,b)=>a.parameters.negativeCenter-b.parameters.negativeCenter);
  const capped=ls.filter(x=>x.summary.caps).map(x=>x.parameters.negativeCenter);
  const low=full.filter(x=>x.summary.retries<meta.target).at(-1);
  const high=full.find(x=>x.summary.retries>meta.target&&(!low||x.parameters.negativeCenter>low.parameters.negativeCenter));
  const cap=Math.min(...capped,96);
  const l=low?.parameters.negativeCenter??89,u=Math.min(high?.parameters.negativeCenter??96,cap);
  const c=low&&high?(l+(u-l)*.5):low?(l+Math.min(u,l+2))*.5:capped.length?(89+u)/2:91.25;
  const near=Math.min(...full.map(x=>Math.abs(x.summary.retries-meta.target)),400);
  for(const delta of [0,.25,-.25,.5,-.5,.75,-.75,1,-1,1.5,-1.5,2,-2,-2.5]){
   const center=Math.round((c+delta)*8)/8;
   if(center<88||center>95||center>=cap||seen.has(opening+'/'+center))continue;
   candidates.push({opening,center,why:cap<96?'用已觸頂的參考中心作上界，向下微調後重測。':'用已完成的結果縮小距離，僅改普通四項初值及負效參考中心。',
    priority:Math.abs(delta)*10+near/25+Math.abs(opening-97)*6+ls.length*1.5});
  }
 }
 return candidates.sort((a,b)=>a.priority-b.priority)[0];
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
   const parameters={...base,opening:Array(4).fill(q.opening),negativeCenter:q.center};validate(parameters);
   const candidate={label:'79-15-'+(16+h.length),parameters,why:q.why};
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
