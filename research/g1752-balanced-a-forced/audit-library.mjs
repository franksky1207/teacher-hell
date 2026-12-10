#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {loadMatrices,stateOrder,SCORE_VERSION} from './rank.mjs';
const [cache,pins,root,archives,out,tracePath,full]=process.argv.slice(2);
const fullMode=full==='--full'||tracePath==='--full';
assert.ok(cache&&pins&&root&&archives&&out,'Usage: node audit-library.mjs CACHE PINS REPO ARCHIVES OUT [PILOT_TRACE_GZ] [--full]');
const sha=b=>createHash('sha256').update(b).digest('hex');
const parse=b=>b.toString('utf8').split('\n').filter(x=>x.trim()).map(JSON.parse);
const gz=(file,bytes)=>file.endsWith('.gz')?gunzipSync(bytes):bytes;
const source=parse(gz(pins,await readFile(pins)));
assert.equal(source.length,1752);
const ids=new Map(source.map(s=>[s.id,s]));
assert.equal(ids.size,1752);
assert.equal(sha(await readFile(cache)),'9d087fbee7aaf2098d5408b2c675d9a74fc663ab9fa2b3eeddd331b509de0408');
const matrices=await loadMatrices(cache), keys=new Map(matrices.map(x=>[`${x.setIndex}/${x.orderIndex}`,x.matrix]));
assert.equal(keys.size,35184);
function valid(r){
 const {matrix:m,setIndex,orderIndex}=r;
 assert.deepEqual(m,keys.get(`${setIndex}/${orderIndex}`));
 assert.equal(m.length,4);
 assert.equal(new Set(m.map(a=>a.join(','))).size,4);
 for(const a of m)assert.ok(a.length===4&&a.every(x=>Number.isInteger(x)&&Math.abs(x)<=2)&&a.some(x=>x>0)&&a.some(x=>x<0)&&a.filter(x=>x===0).length<=1&&a.reduce((x,y)=>x+y,0)===-2);
 for(let i=0;i<4;i++)assert.equal(m.reduce((sum,a)=>sum+a[i],0),-2);
}
const files=(await readdir(archives)).filter(f=>/^B\d{2}\.jsonl\.gz$/.test(f)).sort();
const finalize=s=>({...s,mean:s.n?s.sum.map(x=>x/s.n):null,negativeRate:s.n?s.negative.map(x=>x/s.n):null,zeroRate:s.n?s.zero.map(x=>x/s.n):null,positiveRate:s.n?s.positive.map(x=>x/s.n):null});
const make=()=>({n:0,sum:[0,0,0,0],negative:[0,0,0,0],zero:[0,0,0,0],positive:[0,0,0,0]});
const add=(s,a)=>{s.n++;a.forEach((x,i)=>{s.sum[i]+=x;s[x>0?'positive':x<0?'negative':'zero'][i]++;});};
const g=['high_fit','reasonable_fit','compromise_fit','minimum_conflict'];
const byGrade=Object.fromEntries(g.map(s=>[s,0])),seen=new Set(),accepted=new Map(),flagged=[];
const candidates=make(),prior=make(),byIndex={},byR={},byField={};let allNegativeBefore=0,allNegativeAfter=0;
const inc=(o,k)=>o[k]=(o[k]??0)+1;
for(const [batch,f] of files.entries()){
 assert.equal(f,`B${String(batch+1).padStart(2,'0')}.jsonl.gz`,'Missing prior batch');
 const rows=parse(gunzipSync(await readFile(join(archives,f))));
 assert.equal(rows.length,24);
 for(const [i,r] of rows.entries()){
  const p=source[batch*24+i], id=p.id;
  assert.equal(r.id,id);assert.equal(p.batch,batch+1);
  assert.ok(!seen.has(id));seen.add(id);
  assert.equal(r.sourceSha256,p.sourceSha256);assert.equal(r.evidenceSha256,p.evidenceSha256);
  assert.equal(sha(await readFile(join(root,p.sourcePath))),p.sourceSha256);
  assert.equal(sha(await readFile(join(root,p.evidencePath))),p.evidenceSha256);
  if(!g.includes(r.status)){assert.ok(batch===files.length-1&&!fullMode,'Incomplete checkpoint before last batch');continue;}
  assert.equal(r.scoreVersion,SCORE_VERSION);assert.equal(r.scannedMatrices,35184);
  assert.ok(r.phase.analyst&&r.phase.independentBlind&&r.phase.analystShortlist&&r.phase.independentShortlist);
  assert.equal(r.candidates.length,3);
  assert.equal(new Set(r.candidates.map(c=>`${c.setIndex}/${c.orderIndex}`)).size,3);
  for(const c of r.candidates){valid(c);assert.deepEqual(c.delta,c.matrix.map((a,x)=>a.map((v,y)=>v-r.original[x][y])));}
  assert.deepEqual(r.best,r.candidates[0]);assert.equal(r.best.grade,r.status);
  accepted.set(id,r);byGrade[r.status]++;
  r.original.forEach(a=>add(prior,a));r.best.matrix.forEach(a=>add(candidates,a));
  allNegativeBefore+=Number(r.original.every(a=>a[0]<0));allNegativeAfter+=Number(r.best.matrix.every(a=>a[0]<0));
  inc(byIndex,`${r.best.setIndex}/${r.best.orderIndex}`);inc(byR,r.best.delta.filter(a=>a.some(Boolean)).length);inc(byField,r.best.delta.flat().filter(Boolean).length);
  if(r.requiresUserReview)flagged.push({id,grade:r.status,setIndex:r.best.setIndex,orderIndex:r.best.orderIndex,
    analyst:r.best.analyst?.flaggedCells?.filter(x=>x.severity==='major'),independent:r.best.independent?.flaggedCells?.filter(x=>x.severity==='major')});
 }
}
if(fullMode){assert.equal(files.length,73);assert.equal(accepted.size,1752);}
let hits=0,overlap=0;
const priorPolicy=make(),afterPolicy=make();
if(tracePath&&tracePath!=='--full'){
 for(const t of parse(gunzipSync(await readFile(tracePath)))){
  if(t.optionPolicy!=='baseline'||t.reference?.length)continue;
  for(const a of t.attempts)for(const r of a.rows){
   if(r.category!=='G')continue;hits++;
   const p=accepted.get(r.storyId);if(!p)continue;
   const j='ABCD'.indexOf(r.optionId);assert.equal(r.resultId,'R'+(j+1));
   assert.deepEqual(p.original[j],stateOrder.map(k=>r.raw[k]));
   overlap++;add(priorPolicy,p.original[j]);add(afterPolicy,p.best.matrix[j]);
  }
 }
}
const result={scoreVersion:SCORE_VERSION,batchArchives:files.length,dualReviewed:accepted.size,remaining:1752-accepted.size,gradeCounts:byGrade,original:finalize(prior),alternative:finalize(candidates),
 allMentalNegativeBefore:allNegativeBefore,allMentalNegativeAfter:allNegativeAfter,changedR:byR,changedFields:byField,matrices:byIndex,
 fixedPolicySample:{hits,overlap,prior:finalize(priorPolicy),alternative:finalize(afterPolicy)},flagged};
await writeFile(out,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({dualReviewed:accepted.size,remaining:result.remaining,gradeCounts:byGrade}));
