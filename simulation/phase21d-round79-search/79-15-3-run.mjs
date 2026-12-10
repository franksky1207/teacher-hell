import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build,retryCap,seedFor,validate} from './engine.mjs';
import {journal} from './journal.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dir=resolve(process.argv[2]);const out=resolve(process.argv[3]);mkdirSync(dir,{recursive:true});
const source=JSON.parse(readFileSync(new URL('./79-15-2-result.json',import.meta.url))).result;
assert.equal(source.label,'79-15-2');assert.equal(source.summary.E,63);assert.equal(source.retryCap,retryCap);
const parameters={...source.parameters.easy,opening:[97,97,97,97],negativeCenter:99.5};
validate(parameters);
assert.deepEqual(Object.keys(parameters).filter(k=>JSON.stringify(parameters[k])!==JSON.stringify(source.parameters.easy[k])),['opening','negativeCenter']);
const model=build(root,dir);assert.equal(model.activeModelSha,source.activeModelSha);const j=journal(join(dir,'events'));
const meta={label:'79-15-3',source:source.label,only:'easy',retryCap,model:model.activeModelSha,parameters};
try{
 if(!j.events.length)j.add({type:'start',meta});assert.deepEqual(j.events[0].meta,meta);
 const {trajectory,dateCoverage}=await import(pathToFileURL(model.path));
 assert.deepEqual([dateCoverage.catalog,dateCoverage.covered,dateCoverage.uncoveredCount],[2400,2400,0]);
 const rows=j.events.filter(e=>e.type==='career').map(e=>e.row);
 for(const [i,x] of rows.entries()){assert.equal(x.index,i+1);assert.equal(x.seed,seedFor(i+1));}
 while(rows.length<100&&rows.at(-1)?.status!=='FAILED_RETRY_LIMIT_100'){
  const index=rows.length+1,seed=seedFor(index);
  const x=trajectory(seed,'easy',{paired:true,strategy:'lowest',experiment:parameters});
  assert.ok(x.status==='COMPLETED'||x.status==='FAILED_RETRY_LIMIT_100');
  assert.ok(x.status==='COMPLETED'?x.days===1076:x.retryCount===100);
  const semesters=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'].map(k=>x.retriesBySemester[k]??0);
  assert.equal(semesters.reduce((a,b)=>a+b,0),x.retryCount);
  const row={index,seed,status:x.status,retries:x.retryCount,semesters,zeros:Object.values(x.zeroCounts),lastFailedSemester:x.lastFailedSemester};
  rows.push(row);j.add({type:'career',row});
 }
 const total=rows.reduce((a,x)=>a+x.retries,0),done=rows.filter(x=>x.status==='COMPLETED').length;
 const sum=k=>rows[0][k].map((_,i)=>rows.reduce((a,r)=>a+r[k][i],0));
 const summary={attempted:rows.length,completed:done,caps:rows.length-done,retries:total,N:done===100?total/100:null,
  NQualifies:done===100&&total>100&&total<500,zeroRetries:rows.filter(x=>!x.retries).length,maxRetries:Math.max(...rows.map(x=>x.retries)),zeros:sum('zeros'),semesters:sum('semesters'),cap:rows.find(x=>x.status==='FAILED_RETRY_LIMIT_100')??null};
 const result={...meta,summary,changes:{opening:{before:source.parameters.easy.opening,after:parameters.opening},negativeCenter:{before:source.parameters.easy.negativeCenter,after:parameters.negativeCenter}},otherDifficultiesRun:false,eligibleForThreeDifficultyRanking:false};
 if(j.events.at(-1).type==='finished')assert.deepEqual(j.events.at(-1).result,result);else j.add({type:'finished',result});
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{j.close();rmSync(model.temp,{recursive:true,force:true});}
