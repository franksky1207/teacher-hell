#!/usr/bin/env node
// Read-only scoring experiment. Output goes to caller's explicit path.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [cache,rankScript,archive,rubricFile,out]=process.argv.slice(2);
assert.ok(out,'Usage: compare.mjs CACHE RANK B01_JSONL_GZ RUBRIC_JSON OUTPUT_JSON');
const rb=await readFile(rubricFile),rubric=JSON.parse(rb);
const hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(await readFile(cache)),'9d087fbee7aaf2098d5408b2c675d9a74fc663ab9fa2b3eeddd331b509de0408');
const {loadMatrices,rankConsensus,scoreMatrix,stateOrder}=await import(pathToFileURL(resolve(rankScript)));
const originalRecord=gunzipSync(await readFile(archive)).toString().trim().split('\n').map(JSON.parse).find(r=>r.id==='G0001');
assert.ok(originalRecord);
const ms=await loadMatrices(cache),a=originalRecord.analyst,b=originalRecord.independent;
assert.equal(ms.length,35184);assert.equal(new Set(ms.map(x=>x.matrix.flat().join(','))).size,35184);
const cmp=(p,q)=>{for(let i=0;i<p.length;i++)if(p[i]!==q[i])return p[i]-q[i];return 0;};
const key=m=>m.setIndex+'/'+m.orderIndex;
const meta=m=>({setIndex:m.setIndex,orderIndex:m.orderIndex,matrix:m.matrix});
for(const m of ms){
 assert.equal(new Set(m.matrix.map(x=>x.join(','))).size,4);
 for(const r of m.matrix)assert.ok(r.length===4&&r.every(x=>Number.isInteger(x)&&x>=-2&&x<=2)&&r.reduce((a,b)=>a+b,0)===-2&&r.some(x=>x<0)&&r.some(x=>x>0)&&r.filter(x=>x===0).length<=1);
 for(let i=0;i<4;i++)assert.equal(m.matrix.reduce((s,r)=>s+r[i],0),-2);
}
function old(m){
 const x=scoreMatrix(a,m),y=scoreMatrix(b,m),s=x.score,t=y.score;
 const score=[Math.max(s[0],t[0]),s[0]+t[0],Math.max(s[1],t[1]),s[1]+t[1],Math.max(s[2],t[2]),s[2]+t[2],s[3]+t[3],s[4],m.setIndex,m.orderIndex];
 return {score,inspect:{majorCount:[x,y].map(z=>z.flaggedCells.filter(f=>f.severity==='major').length),strainCount:[x,y].map(z=>z.flaggedCells.filter(f=>f.severity==='strained').length),A:x,B:y}};
}
const V=[-2,-1,0,1,2];
const tiers=x=>x===0?0:x<=2?1:x<=5?2:3;
const freshTarget={id:'G0001',sourceSha256:originalRecord.sourceSha256,evidenceSha256:originalRecord.evidenceSha256,original:originalRecord.original,
 r:rubric.r.map(r=>({evidence:r.evidence,cells:r.cells.map(x=>({ideal:V.filter((_,i)=>tiers(x.loss[i])===0),allow:V.filter((_,i)=>tiers(x.loss[i])===1),soft:V.filter((_,i)=>tiers(x.loss[i])===2),weight:1}))})),
 relations:rubric.relations.map(({state,higher,lower,gap})=>({state,higher,lower,minGap:gap}))};
function freshLex(m){const s=scoreMatrix(freshTarget,m);return s.score;}
function next(m,f=1,details=false){
 const c=m.matrix.map((r,i)=>r.map((v,j)=>rubric.r[i].cells[j].loss[v+2]));
 const flat=c.flat(),cellLoss=flat.reduce((s,v)=>s+v,0);
 const rel=rubric.relations.map(x=>{const gap=m.matrix[x.higher][x.state]-m.matrix[x.lower][x.state];return {...x,actualGap:gap,penalty:x.weight*Math.max(0,x.gap-gap)}});
 const relLoss=rel.reduce((s,x)=>s+x.penalty,0);
 const pileup=c.reduce((s,r)=>s+Math.max(0,r.filter(v=>v>=3).length-1),0);
 const d=m.matrix.reduce((s,r,i)=>s+r.reduce((z,v,j)=>z+Math.abs(v-originalRecord.original[i][j]),0),0);
 const fact=flat.filter(x=>x===12).length, unsupported=flat.filter(x=>x===8).length, minor=flat.filter(x=>x>=2&&x<=5).length, weightedLoss=cellLoss+f*relLoss+pileup;
 const score=[fact,weightedLoss,d,m.setIndex,m.orderIndex];
 return details?{score,cellLossMatrix:c,cellLoss,relLoss,pileup,relations:rel,directFactCount:fact,unsupported,minor,historicalL1:d}:score;
}
const ordered=(rows,fn)=>rows.map(m=>({m,s:fn(m)})).sort((x,y)=>cmp(x.s,y.s));
const aList=ordered(ms,m=>old(m).score);
const bList=ordered(ms,m=>next(m));
const no=ms.filter(m=>m.matrix.every(r=>r[0]<=0));
const noB=ordered(no,m=>next(m)),noA=ordered(no,m=>old(m).score), sameRubric=ordered(ms,freshLex);
assert.equal(key(aList[0].m),'1417/8');
assert.deepEqual(aList.slice(0,3).map(x=>x.m.matrix),originalRecord.candidates.map(c=>c.matrix));
assert.deepEqual(rankConsensus(a,b,ms).map(c=>c.matrix),originalRecord.candidates.map(c=>c.matrix));
const top=rows=>rows.slice(0,10).map(x=>{
 const o=old(x.m),n=next(x.m,1,true);
 return {...meta(x.m),score:x.s,historicalMajorCounts:o.inspect.majorCount,historicalStrainCounts:o.inspect.strainCount,
  freshDirect:n.directFactCount,freshUnsupported:n.unsupported,freshMinor:n.minor,relativePenalty:n.relLoss,
  historicalL1:n.historicalL1,freshCellLoss:n.cellLossMatrix};
});
const orderIndexes=rows=>new Map(rows.map((x,i)=>[key(x.m),i+1]));
const am=orderIndexes(aList),bm=orderIndexes(bList),nm=orderIndexes(noB),sam=orderIndexes(sameRubric),nam=orderIndexes(noA);
const unique=new Map([...aList.slice(0,3),...bList.slice(0,3),...noB.slice(0,3)].map(x=>[key(x.m),x.m]));
// Candidate labels deterministically shuffled with a hash; do not reveal hash rule or order provenance to reviewer.
const labelled=[...unique.values()].sort((x,y)=>hash('G0001:blind:20261210:'+key(x)).localeCompare(hash('G0001:blind:20261210:'+key(y))));
const candidates=labelled.map((m,i)=>({label:String.fromCharCode(65+i),...meta(m),ranks:{A:am.get(key(m)),B:bm.get(key(m)),BNoPositiveMental:nm.get(key(m))??null,ANoPositiveMental:nam.get(key(m))??null,freshRubricLex:sam.get(key(m))},old:old(m),fresh:next(m,1,true)}));
const output={rubricSha256:hash(rb),manifest:{sourceSha256:originalRecord.sourceSha256,evidenceSha256:originalRecord.evidenceSha256,original:originalRecord.original},
 results:{searched:ms.length,noPositiveMentalCount:no.length,historicalTop10:top(aList),holisticTop10:top(bList),holisticNoPositiveMentalTop10:top(noB),historicalNoPositiveMentalTop10:top(noA),freshRubricLexTop10:top(sameRubric),
 sameRubricCounterfactual:{freshLexWinnerB:bm.get(key(sameRubric[0].m)),BWinnerFreshLex:sam.get(key(bList[0].m))},
 descriptiveOnly:{
  noPositiveMentalKeepingR2R4ControlAtLeastOne:no.filter(m=>m.matrix[1][3]>=1&&m.matrix[3][3]>=1).length,
  noPositiveMentalAvoidAllControlLoss:no.filter(m=>m.matrix.every(r=>r[3]>=0)).length,
  nonsevereR2R4ControlAtLeastOneAndR1R3ControlAtLeastMinusOne:ms.filter(m=>m.matrix[1][3]>=1&&m.matrix[3][3]>=1&&m.matrix[0][3]>=-1&&m.matrix[2][3]>=-1).length
 },
 incumbent:candidates.find(c=>key(c)==='1417/8'),sameBScoreCount:bList.filter(x=>x.s[0]===bList[0].s[0]&&x.s[1]===bList[0].s[1]).length,
 sensitivity:rubric.formula.sensitivityRelationMultipliers.map(f=>({relationMultiplier:f,first:top(ordered(ms,m=>next(m,f))).slice(0,3)}))},candidates};
await writeFile(out,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({searched:ms.length,no:no.length,candidates:candidates.map(c=>[c.label,key(c),c.ranks,c.matrix,c.fresh.score.slice(0,3)])}));
