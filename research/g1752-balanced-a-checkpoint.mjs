#!/usr/bin/env node
/** Research-only checkpoint and audit. No manuscript, formal evidence or balance writes. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync,gzipSync} from 'node:zlib';
const sha=b=>createHash('sha256').update(b).digest('hex');
const jsonl=(s)=>s.trim().split('\n').filter(Boolean).map(x=>JSON.parse(x));
const numbers=[0,1,2,3],options='ABCD';
const I=x=>Array.isArray(x)&&x.length===4&&x.every(y=>Array.isArray(y)&&y.length===4);
const parsedOriginal=raw=>{
 const resultSections=[...raw.matchAll(/^### R([1-4])(?:｜|\s).*?$(.*?)(?=^### R[1-4](?:｜|\s)|(?![\s\S]))/gms)];
 // Locate the four actual result headings; AVG JSON uses a different structure.
 assert.deepEqual(resultSections.map(x=>x[1]),['1','2','3','4']);
 return resultSections.map(m=>{
  const row=/^\s*-\s*\*\*玩家四狀態\*\*[^：:\n]*[：:]([^\n]+)/m.exec(m[0]);
  assert.ok(row,'Missing authoritative per-R values');
  const data=[...row[1].matchAll(/[+\-−]?\d+/g)].map(x=>Number(x[0].replace('−','-')));
  assert.ok(data.length===4&&data.every(n=>Number.isInteger(n)&&n>=-2&&n<=2));
  return data;
 });
};
const dupe=(m,r)=>{
 assert.ok(!m.has(r.id),'Duplicate entry '+r.id);
 m.set(r.id,r);
};
const matches=(s,r)=>!r||r.sourceSha256===s.sourceSha256;
const oktext=x=>typeof x==='string'&&x.trim().length>0;
const key=x=>x.setIndex+':'+x.orderIndex;
const sorted=(list)=>[...list].sort();
const bucket=()=>({count:0,sum:[0,0,0,0],sign:Array.from({length:4},()=>[0,0,0]),allMentalNegative:0});
const addRows=(b,rows)=>{
 for(const row of rows){b.count++;numbers.forEach(j=>{b.sum[j]+=row[j];b.sign[j][Math.sign(row[j])+1]++})}
 if(rows.length===4&&rows.every(r=>r[0]<0))b.allMentalNegative++;
};
const finalize=b=>({...b,mean:b.count?b.sum.map(x=>x/b.count):null,signRatio:b.count?b.sign.map(row=>row.map(x=>x/b.count)):null});

if(process.argv[2]==='--unpack'){
 const [fromArg,toArg]=process.argv.slice(3);assert.ok(fromArg&&toArg,'Usage: --unpack CHECKPOINT_DIRECTORY EMPTY_STAGE');
 const from=resolve(fromArg),to=resolve(toArg);await mkdir(to,{recursive:true});
 const processFile=(name,content)=>writeFile(resolve(to,name),content,{flag:'wx'});
 const sources=gunzipSync(await readFile(resolve(from,'sources-and-status.jsonl.gz'))).toString();
 await processFile('sources.jsonl',jsonl(sources).map(({status,tags,...r})=>JSON.stringify(r)+'\n').join(''));
 for(const name of (await readdir(from)).filter(n=>/^B[0-9]{2}\.jsonl$/.test(n))){
  const rows=jsonl(await readFile(resolve(from,name),'utf8')),suffix=name.slice(1,3)+'z.jsonl';
  for(const [outKind,member] of Object.entries({targets:'stage1',first:'first',blind:'blind',review:'review',math:'math',independent:'independentMath'})){
   const kept=rows.filter(r=>r[member]).map(r=>outKind==='math'?{id:r.id,sourceSha256:r.sourceSha256,original:r.original,math:r.math}:r[member]);
   if(kept.length)await processFile(outKind+'-'+suffix,kept.map(x=>JSON.stringify(x)+'\n').join(''));
  }
 }
 process.exit(0);
}
const [repoArg,stageArg,head,outArg,traceArg]=process.argv.slice(2);
assert.ok(repoArg&&stageArg&&head&&outArg,'Usage: node checkpoint.mjs REPO STAGE PINNED_HEAD OUTPUT [OLD_TRACES_GZ]');
const repo=resolve(repoArg),stage=resolve(stageArg),out=resolve(outArg);
const {loadG1752BalanceA,checkG1752BalanceA,matrixAt}=await import(pathToFileURL(resolve(repo,'scripts/g1752-balanced-a-cache.mjs')));
const cache=await loadG1752BalanceA();assert.ok(checkG1752BalanceA(cache).pass);
const sources=jsonl(await readFile(resolve(stage,'sources.jsonl'),'utf8'));
assert.equal(sources.length,1752);
const maps={};
for(const kind of ['targets','math','first','blind','review','independent']){
 const map=maps[kind]=new Map();
 const names=(await readdir(stage)).filter(n=>new RegExp('^'+kind+'-[0-9]{2}[a-z]\\.jsonl$').test(n));
 for(const name of names)for(const r of jsonl(await readFile(resolve(stage,name),'utf8'))){
  if(kind==='independent'&&r.blind?.sourceSha256){
   assert.equal(r.blind.id,r.id);
   if(r.sourceSha256)assert.equal(r.sourceSha256,r.blind.sourceSha256);
   if(r.union)assert.equal(r.union.sourceSha256,r.blind.sourceSha256);
   r.sourceSha256=r.blind.sourceSha256;
  }
  dupe(map,r);
 }
}
const batches={},pending=[],matrixUse={},changedFields={},changedResults={},themes={},flagged=[];
const categories=['unreviewed','math_found','first_pass','second_pass','disputed','no_fit','source_failure','first_assessed'];
const summary=Object.fromEntries(categories.map(c=>[c,0]));
const stages={analystTargets:0,mathRun:0,mathFound:0,firstSemantic:0,blindIndependent:0,secondFinished:0};
const allOriginal=bucket(),oldSame=bucket(),proposed=bucket(),paired=new Map();
for(const [i,s] of sources.entries()){
 const expectedId='G'+String(i+1).padStart(4,'0'),expectedBatch=1+Math.floor(i/24);
 assert.equal(s.id,expectedId);assert.equal(s.batch,expectedBatch);
 const raw=await readFile(resolve(repo,s.sourcePath)),evidence=await readFile(resolve(repo,s.evidencePath));
 const stage1=maps.targets.get(s.id),math=maps.math.get(s.id),first=maps.first.get(s.id),blind=maps.blind.get(s.id),review=maps.review.get(s.id),independent=maps.independent.get(s.id);
 assert.ok([stage1,math,first,blind,review,independent].every(r=>matches(s,r)),'Stale review artifact '+s.id);
 if(blind?.evidenceSha256)assert.equal(blind.evidenceSha256,s.evidenceSha256,'Evidence mismatch '+s.id);
 stages.analystTargets+=Number(!!stage1);stages.mathRun+=Number(!!math);stages.mathFound+=Number(math?.math.passingMatrices>0);
 stages.firstSemantic+=Number(first?.status==='first_pass');stages.blindIndependent+=Number(!!blind);stages.secondFinished+=Number(!!review);
 const original=parsedOriginal(raw.toString('utf8'));addRows(allOriginal,original);
 const tags=raw.toString('utf8').split('\n').find(x=>x.includes('`tags`'))?.match(/G(?:0[1-9]|1[01])/g)??[];
 let status='unreviewed'; let candidates=[];
 if(sha(raw)!==s.sourceSha256||sha(evidence)!==s.evidenceSha256||first?.status==='source_failure'||review?.status==='source_failure'){
  status='source_failure';
 }else{
  if(stage1){assert.deepEqual(stage1.original,original);status='first_assessed';}
  if(math?.math.passingMatrices>0)status='math_found';
  if(first){
   assert.ok(stage1&&math,'First review requires assessment and formal math '+s.id);
   assert.ok(['first_pass','no_fit','disputed'].includes(first.status));
   const taken=new Set();
   for(const c of first.candidates??[]){
    assert.ok(!taken.has(key(c)),'Duplicate candidate '+s.id);taken.add(key(c));
    assert.deepEqual(c.matrix,matrixAt(cache,c.setIndex,c.orderIndex).map(x=>x.values));
    assert.ok(I(c.matrix)&&c.reasons?.length===4&&c.reasons.every(oktext)&&!c.contradiction&&oktext(c.strength)&&oktext(c.weakness));
    const delta=c.matrix.map((row,x)=>row.map((n,y)=>n-original[x][y]));
    assert.deepEqual(delta,c.delta);
    assert.ok(c.matrix.every((row,x)=>row.every((v,y)=>stage1.r[x].cells[y].allow.includes(v))),'Candidate violates first analyst hard constraints');
    assert.ok((stage1.relations??[]).every(r=>c.matrix[r.higher][r.state]-c.matrix[r.lower][r.state]>=r.minGap));
   }
   assert.ok(taken.size<=3);
   assert.equal(first.status==='first_pass',taken.size>0);
   if(first.status==='first_pass')status='first_pass';
   if(review){
    assert.ok(blind,'Missing independent first-look record '+s.id);
    assert.ok(['second_pass','no_fit','disputed'].includes(review.status));
    const accepted=new Set(review.accepted?.map(a=>key(a))??[]);
    assert.ok([...accepted].every(k=>taken.has(k)));
    candidates=(first.candidates??[]).filter(c=>accepted.has(key(c)));
    if(first.status==='first_pass'&&review.status==='second_pass'&&candidates.length)status='second_pass';
    else if(first.status==='no_fit'&&review.status==='no_fit'&&!math.math.passingMatrices)status='no_fit';
    else{status='disputed';candidates=[];}
   }
  }else assert.ok(!review,'Second review without first assessment');
 }
 const manifest={...s,status,tags};
 pending.push(manifest);
 summary[status]++;
 for(const t of new Set(tags)){const by=themes[t]??={total:0,status:{}};by.total++;by.status[status]=(by.status[status]??0)+1;}
 if(stage1||blind||status==='source_failure'){
  const b=batches[s.batch]??=[];
  const columnBounds=stage1?numbers.map(j=>{
   const min=stage1.r.reduce((v,r)=>v+Math.min(...r.cells[j].allow),0),max=stage1.r.reduce((v,r)=>v+Math.max(...r.cells[j].allow),0);
   return {min,max,excludesRequiredTotal:min> -2||max< -2};
  }):null;
  const half=(i%24<12?'a':'b'),batch=String(s.batch).padStart(2,'0');
  b.push({...manifest,reviewTracks:{analyst:'A-'+batch+half,independent:'B-'+batch+half},original,columnBounds,math:math?.math??null,stage1:stage1??null,first:first??null,blind:blind??null,review:review??null,independentMath:independent??null,candidates});
 }
 if(status==='disputed'||status==='no_fit'||status==='source_failure')flagged.push({id:s.id,batch:s.batch,status,first:first?.reason,second:review?.reason});
 if(status==='second_pass'){
  const c=candidates[0];paired.set(s.id,{original,matrix:c.matrix,tags});
  addRows(oldSame,original);addRows(proposed,c.matrix);
  matrixUse[key(c)]=(matrixUse[key(c)]??0)+1;
  const fields=c.delta.flat().filter(n=>n!==0).length,results=c.delta.filter(r=>r.some(n=>n!==0)).length;
  changedFields[fields]=(changedFields[fields]??0)+1;changedResults[results]=(changedResults[results]??0)+1;
 }
}
for(const [k,map] of Object.entries(maps))assert.ok([...map.keys()].every(i=>sources.some(s=>s.id===i)),'Unknown id in '+k);
const weighting={sample:'7 archived baseline pilots, realized G story and fixed-policy option; frozen exposure, not a rerun',baselineHits:0,coveredHits:0,coveredIDs:[],old:null,candidate:null};
const wOld=bucket(),wNew=bucket(),wAll=bucket(),ids=new Set();
if(traceArg){
 for(const t of jsonl(gunzipSync(await readFile(traceArg)).toString())){
  if(t.optionPolicy!=='baseline'||t.reference?.length)continue;
  for(const a of t.attempts)for(const r of a.rows){
   if(r.category!=='G')continue;
   weighting.baselineHits++;
   const observed=['精神','熱忱','情緒','掌控'].map(k=>r.raw[k]);addRows(wAll,[observed]);
   const p=paired.get(r.storyId);if(!p)continue;
   const oi=options.indexOf(r.optionId);assert.ok(oi>=0&&r.resultId==='R'+(oi+1));
   assert.deepEqual(p.original[oi],numbers.map(j=>r.raw[['精神','熱忱','情緒','掌控'][j]]));
   ids.add(r.storyId);weighting.coveredHits++;
   addRows(wOld,[p.original[oi]]);addRows(wNew,[p.matrix[oi]]);
  }
 }
}
weighting.allArchivedOriginal=finalize(wAll);weighting.coveredIDs=sorted(ids);weighting.old=finalize(wOld);weighting.candidate=finalize(wNew);
await mkdir(out,{recursive:true});
const output=(f,x)=>writeFile(resolve(out,f),JSON.stringify(x,null,2)+'\n');
await writeFile(resolve(out,'sources-and-status.jsonl.gz'),gzipSync(pending.map(x=>JSON.stringify(x)+'\n').join(''),{level:9}));
for(const [n,rows] of Object.entries(batches))
 await writeFile(resolve(out,'B'+String(n).padStart(2,'0')+'.jsonl'),rows.map(x=>JSON.stringify(x)+'\n').join(''));
await output('stats.json',{pinnedHead:head,sourceCount:sources.length,summary,stages,flagged,
 batches:Object.fromEntries(Object.entries(batches).map(([b,x])=>[b,Object.fromEntries(categories.map(c=>[c,x.filter(r=>r.status===c).length]))])),
 allOriginal:finalize(allOriginal),pairedOriginal:finalize(oldSame),pairedCandidate:finalize(proposed),
 pairedMeanDifference:proposed.count?proposed.sum.map((s,i)=>(s-oldSame.sum[i])/proposed.count):null,
 changedFields,changedResults,matrixUse,themes,weighting});
console.log(JSON.stringify(summary));
