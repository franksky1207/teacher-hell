#!/usr/bin/env node
// Research only. Never writes to formal story/Evidence paths.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {loadMatrices,rank,rankConsensus,stateOrder,SCORE_VERSION} from './rank.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const parse=s=>s.split('\n').filter(l=>l.trim()).map(l=>JSON.parse(l));
const storyNumber=id=>Number(id.slice(1)), idFor=n=>'G'+String(n).padStart(4,'0');
const gradeKeys=['high_fit','reasonable_fit','compromise_fit','minimum_conflict'];
const indexes=c=>[c.setIndex,c.orderIndex].join('/');
const flatten=m=>m.flat();
const chunk=(arr,n)=>Array.from({length:arr.length/n},(_,i)=>arr.slice(i*n,i*n+n));
function original(md){
 const parts=[...md.matchAll(/^### R([1-4])(?:｜|\s).*?$(.*?)(?=^### R[1-4](?:｜|\s)|(?![\s\S]))/gms)];
 assert.deepEqual(parts.map(x=>x[1]),['1','2','3','4']);
 return parts.map(r=>{
  const m=/^\s*-\s*\*\*玩家四狀態\*\*[^：:\n]*[：:]([^\n]+)/m.exec(r[0]);
  assert.ok(m);
  const row=[...m[1].matchAll(/[+\-−]?\d+/g)].map(x=>Number(x[0].replace('−','-')));
  assert.equal(row.length,4);
  return row;
 });
}
function validateCandidate(c,matrixFor){
 assert.ok(gradeKeys.includes(c.grade));
 const m=c.matrix;
 assert.deepEqual(m,matrixFor.get(indexes(c)).matrix);
 assert.equal(m.length,4);
 assert.equal(new Set(m.map(r=>r.join(','))).size,4);
 for(const r of m)assert.ok(r.length===4&&r.every(x=>Number.isInteger(x)&&Math.abs(x)<=2)&&r.reduce((s,x)=>s+x,0)===-2&&r.some(x=>x>0)&&r.some(x=>x<0)&&r.filter(x=>x===0).length<=1);
 for(let j=0;j<4;j++)assert.equal(m.reduce((s,row)=>s+row[j],0),-2);
}
if(process.argv[2]==='--unpack'){
 const [archive,dst]=process.argv.slice(3);
 assert.ok(archive&&dst,'Usage: --unpack Bxx.jsonl.gz EMPTY_DIR');
 const rows=parse(gunzipSync(await readFile(archive)).toString('utf8'));
 assert.equal(rows.length,24);
 await mkdir(dst,{recursive:true});
 const n=String(rows[0].batch).padStart(2,'0');
 for(const [role,field] of Object.entries({a:'analyst',b:'independent','a-pick':'analystReview','b-pick':'independentReview'})){
  const list=rows.map(row=>row[field]).filter(Boolean);
  if(list.length)await writeFile(resolve(dst,role+'-'+n+'z.jsonl'),list.map(x=>JSON.stringify(x)+'\n').join(''),{flag:'wx'});
 }
 process.exit(0);
}
const [cache,sourcesArg,repo,staging,out,batchStr,oldTraceArg]=process.argv.slice(2);
assert.ok(cache&&sourcesArg&&repo&&staging&&out&&batchStr,'Usage: node checkpoint.mjs CACHE PINNED_SOURCES_JSONL REPO STAGE OUT BATCH [HISTORICAL_PILOT_GZ]');
const batch=Number(batchStr);assert.ok(Number.isInteger(batch)&&batch>=1&&batch<=73);
assert.equal(sha(await readFile(cache)),'9d087fbee7aaf2098d5408b2c675d9a74fc663ab9fa2b3eeddd331b509de0408','original cache changed');
let src=await readFile(sourcesArg);if(sourcesArg.endsWith('.gz'))src=gunzipSync(src);
const sources=parse(src.toString('utf8'));
const maps=new Map();
for(const role of ['a','b','a-pick','b-pick']){
 const map=new Map();
 const folder=await readdir(staging);
 for(const file of folder.filter(f=>new RegExp('^'+role+'-'+String(batch).padStart(2,'0')+'[a-z]\\.jsonl$').test(f))){
  for(const row of parse(await readFile(resolve(staging,file),'utf8'))){
   assert.ok(!map.has(row.id),'Duplicate '+role+' '+row.id);
   assert.equal(Math.ceil(storyNumber(row.id)/24),batch,'ID outside batch');
   map.set(row.id,row);
  }
 }
 maps.set(role,map);
}
const matrices=await loadMatrices(cache);
const matrixFor=new Map(matrices.map(x=>[indexes(x),x]));
const rows=[],gradeCounts=Object.fromEntries(gradeKeys.map(x=>[x,0]));
const shaErrors=[];
for(let i=(batch-1)*24;i<batch*24;i++){
 const pin=sources[i],id=idFor(i+1);
 assert.equal(pin.id,id);
 const a=maps.get('a').get(id),b=maps.get('b').get(id),ap=maps.get('a-pick').get(id),bp=maps.get('b-pick').get(id);
 const basic={id,batch,sourcePath:pin.sourcePath,sourceSha256:pin.sourceSha256,evidencePath:pin.evidencePath,evidenceSha256:pin.evidenceSha256};
 let orig;
 try{
  const src=await readFile(resolve(repo,pin.sourcePath)),ev=await readFile(resolve(repo,pin.evidencePath));
  assert.equal(sha(src),pin.sourceSha256,'official manuscript SHA mismatch');
  assert.equal(sha(ev),pin.evidenceSha256,'official Evidence SHA mismatch');
  orig=original(src.toString('utf8'));
 }catch(e){rows.push({...basic,status:'source_error',issue:String(e.message)});shaErrors.push(id);continue;}
 for(const v of [a,b].filter(Boolean)){
  assert.equal(v.sourceSha256,pin.sourceSha256);
  assert.equal(v.evidenceSha256,pin.evidenceSha256);
  assert.deepEqual(v.original,orig);
 }
 for(const p of [ap,bp].filter(Boolean)){
  assert.equal(p.sourceSha256,pin.sourceSha256);
  assert.ok(typeof p.caution==='string'&&p.notes?.length===4&&p.notes.every(x=>typeof x==='string'&&x.trim()));
  assert.ok(matrixFor.has(indexes(p.preferred)),'Unknown independent preference index');
 }
 const aa=a?rank(a,matrices):null,bb=b?rank(b,matrices):null;
 const candidates=a&&b?rankConsensus(a,b,matrices):(aa??bb)?.candidates??[];
 for(const c of candidates){
  validateCandidate(c,matrixFor);
  assert.deepEqual(c.delta,c.matrix.map((r,i)=>r.map((v,j)=>v-orig[i][j])));
  c.reasons=(a??b).r.map((r,i)=>({analyst:r.evidence,independent:a&&b?b.r[i].evidence:null,
   shortlistAnalyst:ap&&indexes(ap.preferred)===indexes(c)?ap.notes[i]:null,shortlistIndependent:bp&&indexes(bp.preferred)===indexes(c)?bp.notes[i]:null}));
 }
 const best=candidates[0]??null;
 const dual=!!(a&&b&&ap&&bp);
 const decisiveDifference=!!(dual&&(indexes(ap.preferred)!==indexes(bp.preferred)||
   indexes(best)!==indexes(ap.preferred)||indexes(best)!==indexes(bp.preferred)));
 const status=dual?best.grade:'pending_review';
 if(dual)gradeCounts[best.grade]++;
 rows.push({...basic,status,phase:{
  analyst:!!a,independentBlind:!!b,analystShortlist:!!ap,independentShortlist:!!bp
 },scoreVersion:SCORE_VERSION,scannedMatrices:candidates.length?matrices.length:0,original:orig,best,candidates,
 analyst:a??null,independent:b??null,analystReview:ap??null,independentReview:bp??null,
 requiresUserReview:!!(decisiveDifference||best?.grade==='minimum_conflict'),
 adjudication:dual?'Joint lexicographic ranking over all 35,184 matrices; differences retained, selected best provisional when reviewers disagree.':null});
}
const completed=rows.filter(r=>gradeKeys.includes(r.status));
const stateStats=(ms)=>{const out={count:0,mean:null,negative:[0,0,0,0],zero:[0,0,0,0],positive:[0,0,0,0],sum:[0,0,0,0]};
 for(const m of ms)for(const row of m){out.count++;row.forEach((x,i)=>{out.sum[i]+=x;out[x<0?'negative':x>0?'positive':'zero'][i]++;});}
 out.mean=out.count?out.sum.map(x=>x/out.count):null;
 return out;
};
const hits=new Map(completed.map(r=>[r.id,r]));
const observed={all:0,covered:0,prior:[],candidate:[]};
if(oldTraceArg)for(const t of parse(gunzipSync(await readFile(oldTraceArg)).toString('utf8'))){
 if(t.optionPolicy!=='baseline'||t.reference?.length)continue;
 for(const a of t.attempts)for(const r of a.rows)if(r.category==='G'){
  observed.all++;const h=hits.get(r.storyId);if(!h)continue;
  const j='ABCD'.indexOf(r.optionId);assert.equal(r.resultId,'R'+(j+1));assert.deepEqual(h.original[j],stateOrder.map(k=>r.raw[k]));
  observed.covered++;observed.prior.push([h.original[j]]);observed.candidate.push([h.best.matrix[j]]);
 }
}
const summary={batch,scoreVersion:SCORE_VERSION,range:[rows[0].id,rows.at(-1).id],completed:completed.length,pending:rows.filter(r=>r.status==='pending_review').length,sourceErrors:shaErrors,gradeCounts,
 confirmedOriginal:stateStats(completed.map(r=>r.original)),confirmedCandidate:stateStats(completed.map(r=>r.best.matrix)),
 priorAllMentalNegative:completed.filter(x=>x.original.every(r=>r[0]<0)).length,newAllMentalNegative:completed.filter(x=>x.best.matrix.every(r=>r[0]<0)).length,
 reviewFlags:completed.filter(x=>x.requiresUserReview).map(x=>x.id),bestUse:{},changedR:{},changedFields:{},
 fixedPolicySample:{all:observed.all,covered:observed.covered,prior:stateStats(observed.prior),candidate:stateStats(observed.candidate)}};
const inc=(o,k)=>o[k]=(o[k]??0)+1;
for(const r of completed){inc(summary.bestUse,indexes(r.best));inc(summary.changedR,r.best.delta.filter(x=>x.some(Boolean)).length);inc(summary.changedFields,r.best.delta.flat().filter(Boolean).length);}
await mkdir(out,{recursive:true});
const stem='B'+String(batch).padStart(2,'0');
await writeFile(resolve(out,stem+'.jsonl'),rows.map(x=>JSON.stringify(x)+'\n').join(''));
await writeFile(resolve(out,stem+'-summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary));
