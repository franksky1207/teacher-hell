import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build,retryCap,seedFor,validate} from './engine.mjs';
import {journal} from './journal.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dir=resolve(process.argv[2]),out=resolve(process.argv[3]);mkdirSync(dir,{recursive:true});
const previous=JSON.parse(readFileSync(new URL('./79-15-normal-integer-floor-result.json',import.meta.url)));
const source=JSON.parse(readFileSync(new URL('./79-15-2-result.json',import.meta.url))).result;
const base=source.parameters.normal;
assert.equal(source.label,'79-15-2');assert.equal(source.summary.out.easy.completed,100);assert.equal(source.summary.E,63);assert.equal(source.summary.M,102);assert.equal(previous.rounds.at(-1).label,'79-15-37');
assert.deepEqual(base.floor,[45,45,45,45]);assert.equal(retryCap,100);
const model=build(root,dir);assert.equal(model.activeModelSha,source.activeModelSha);
const meta={only:'normal',source:source.label,fixedEasy:{label:source.label,retries:63,N:.63,parameters:source.parameters.easy},target:189,band:[180,198],sharedNegativeCenter:source.parameters.easy.negativeCenter,retryCap,model:model.activeModelSha};
const j=journal(join(dir,'events'));
const h=[];let current=null,rows=[],done=null;
function consume(e){
 if(e.type==='start'){assert.deepEqual(e.meta,meta);return;}
 if(e.type==='candidate'){assert.equal(current,null);assert.equal(e.candidate.label,'79-15-'+(38+h.length));current=e.candidate;rows=[];return;}
 if(e.type==='career'){assert.ok(current);assert.equal(e.label,current.label);assert.equal(e.row.index,rows.length+1);assert.equal(e.row.seed,seedFor(e.row.index));assert.notEqual(rows.at(-1)?.status,'FAILED_RETRY_LIMIT_100');rows.push(e.row);return;}
 if(e.type==='round'){assert.equal(current.label,e.result.label);assert.ok(rows.length===100||rows.at(-1)?.status==='FAILED_RETRY_LIMIT_100');h.push(e.result);current=null;rows=[];return;}
 if(e.type==='finished'){assert.equal(current,null);done=e.reason;return;}
 throw Error(e.type);
}
const add=e=>consume(j.add(e));
function choose(){
 const key=x=>[x.floor[0],x.opening[0],x.cardHeal,x.cardThreshold].join('/');
 const seen=new Set([...previous.rounds,...h].map(x=>key(x.parameters)));
 const probes=[
  [50,93,6,10], [50,92,6,10], [50,91,6,10], [50,90,6,10],
  [49,97,6,11], [50,97,6,9], [50,96,6,9], [50,95,6,9],
  [51,97,5,10], [51,96,5,10], [49,95,6,11], [50,92,6,9]
 ];
 for(const [floor,opening,cardHeal,cardThreshold] of probes){
  if(seen.has([floor,opening,cardHeal,cardThreshold].join('/')))continue;
  const why=cardHeal===6&&cardThreshold===10?'維持共用中心與救命卡，先驗證整數保底及四項整數初值。':'若僅用整數保底及初值差距仍太大，嘗試普通小幅調卡；保底保持整數。';
  return {floor,opening,cardHeal,cardThreshold,why};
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
   const q=choose();if(!q||h.length>=16){add({type:'finished',reason:'NO_MATCH_IN_TESTED_NEIGHBORHOOD'});break;}
   const parameters={...base,floor:Array(4).fill(q.floor),opening:Array(4).fill(q.opening),cardHeal:q.cardHeal,cardThreshold:q.cardThreshold,negativeCenter:meta.sharedNegativeCenter};validate(parameters);assert.ok(parameters.floor.every(Number.isInteger)&&Number.isInteger(parameters.cardHeal)&&Number.isInteger(parameters.cardThreshold));
   const candidate={label:'79-15-'+(38+h.length),parameters,why:q.why};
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
