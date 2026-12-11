import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {seedFor,levels,sha} from '../engine.mjs';
const read=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const files=['result-r1.json','result-r2.json','result-r3.json','result-r4.json','result-r5.json'];
const all=files.map(read);
assert.equal(new Set(Array.from({length:500},(_,i)=>seedFor(i+101))).size,500);
for(const [i,r] of all.entries()){
 const idx=101+i*100;
 assert.deepEqual(r.controls.seedIndexRange,[idx,idx+99]);
 assert.equal(r.controls.seedDigest,sha(JSON.stringify(Array.from({length:100},(_,j)=>seedFor(idx+j)))));
 assert.deepEqual(r.parameters,all[0].parameters);
 assert.deepEqual(r.schedule,all[0].schedule);
 assert.equal(r.controls.baselineModel,all[0].controls.baselineModel);
 assert.equal(r.controls.variantModel,all[0].controls.variantModel);
}
const row=(r,k,mode)=>r.comparison[k][mode];
const complete=all.filter(r=>r.roundStatus==='COMPLETE_300');
const oneCardBase='../79-15-52-summer-first-day-card-test/';
const oneCard=files.map((f,i)=>read(oneCardBase+(i===0?'result.json':f)));
for(const [i,r] of oneCard.entries()){
 assert.equal(r.roundStatus,'COMPLETE_300');
 assert.equal(r.controls.seedDigest,all[i].controls.seedDigest);
 assert.deepEqual(r.parameters,all[i].parameters);
 assert.equal(r.schedule.anchor,all[i].schedule.anchor);
 assert.equal(r.controls.baselineModel,all[i].controls.baselineModel);
 for(const k of levels)assert.deepEqual(r.comparison[k].control,all[i].comparison[k].control);
}
const twoCardBase='../79-15-52-summer-first-day-two-card-test/';
const twoCard=files.map(f=>read(twoCardBase+f));
for(const [i,r] of twoCard.entries()){
 assert.equal(r.roundStatus,'COMPLETE_300');
 assert.equal(r.controls.seedDigest,all[i].controls.seedDigest);
 assert.deepEqual(r.parameters,all[i].parameters);
 assert.equal(r.schedule.anchor,all[i].schedule.anchor);
 assert.equal(r.schedule.cardsPerVisit,2);
 assert.equal(r.controls.baselineModel,all[i].controls.baselineModel);
 for(const k of levels)assert.deepEqual(r.comparison[k].control,all[i].comparison[k].control);
}
const splitBase='../79-15-52-summer-first-day-split-card-test/';
const splitCard=files.map(f=>read(splitBase+f));
for(const [i,r] of splitCard.entries()){
 assert.equal(r.roundStatus,'COMPLETE_300');
 assert.equal(r.controls.seedDigest,all[i].controls.seedDigest);
 assert.deepEqual(r.parameters,all[i].parameters);
 assert.equal(r.schedule.anchor,all[i].schedule.anchor);
 assert.equal(r.controls.baselineModel,all[i].controls.baselineModel);
 for(const k of levels)assert.deepEqual(r.comparison[k].control,all[i].comparison[k].control);
}
const sum=(v,f)=>v.reduce((x,y)=>x+f(y),0);
const aggregate=Object.fromEntries(levels.map(k=>{
 const one=mode=>{
  const rr=['oneCard','twoCard','splitCard'].includes(mode)?({oneCard,twoCard,splitCard})[mode].filter((r,i)=>all[i].roundStatus==='COMPLETE_300').map(r=>row(r,k,'experiment')):complete.map(r=>row(r,k,mode));
  const n=sum(rr,r=>r.completed), retries=sum(rr,r=>r.retries), zeroRetries=sum(rr,r=>r.zeroRetries);
  const semesters=Array.from({length:6},(_,i)=>sum(rr,r=>r.semesters[i]));
  assert.equal(sum(semesters,x=>x),retries);
  return {n,retries,average:n?retries/n:null,zeroRetries,zeroRate:n?zeroRetries/n:null,zeros:Array.from({length:4},(_,i)=>sum(rr,r=>r.zeros[i])),semesters,maxRetries:rr.length?Math.max(...rr.map(r=>r.maxRetries)):null};
 };
 const control=one('control'),experiment=one('experiment');
 return [k,{control,oneCard:one('oneCard'),twoCard:one('twoCard'),splitCard:one('splitCard'),experiment,deltaSeniorAutumn:experiment.semesters[4]-control.semesters[4],relativeSeniorAutumn:control.semesters[4]?experiment.semesters[4]/control.semesters[4]-1:null}];
}));
const opened=sum(all,r=>r.verification.pairsStarted);
const careersCompleted=sum(all,r=>sum(levels,k=>row(r,k,'experiment').completed));
const caps=sum(all,r=>sum(levels,k=>row(r,k,'experiment').limit));
const cancelled=sum(all,r=>sum(levels,k=>row(r,k,'experiment').cancelled));
assert.equal(opened*3,careersCompleted+caps+cancelled);
const diagnosis=Object.fromEntries(levels.map(k=>[k,{
 byTerm:Object.fromEntries(all[0].schedule.planned.map(({term})=>[term,Object.fromEntries(['reached','granted','blockedAtCap'].map(name=>[name,sum(all,r=>r.diagnosis[k].byTerm[term][name])]))])),
 grantedAcrossAttempts:sum(all,r=>r.diagnosis[k].grantedAcrossAttempts),
 blockedCardsAt20AcrossAttempts:sum(all,r=>r.diagnosis[k].blockedCardsAt20AcrossAttempts),
 rescueUsesAcrossAttempts:sum(all,r=>r.diagnosis[k].totalRescueUsesAcrossAttempts),
 seniorAutumnFailureInventoryHistogram0To20:Array.from({length:21},(_,i)=>sum(all,r=>r.diagnosis[k].seniorAutumnFailureInventoryHistogram0To20[i]))
}]));
const result={title:'四次暑寒輔及高三下開學首日各額外發1張：五批對照',matchedSplitCardSource:{commit:'0d0d3b715d19e51b4bf7b38dab84d61768502b00',directory:'simulation/phase21d-round79-search/79-15-52-summer-first-day-split-card-test/'},matchedTwoCardSource:{commit:'eb2c25d6d9554c06b340c714b1c9a056b27ca539',directory:'simulation/phase21d-round79-search/79-15-52-summer-first-day-two-card-test/'},matchedOneCardSource:{commit:'8e9a76d45c16070cb8ee9102c67c42a65b9d0977',directory:'simulation/phase21d-round79-search/79-15-52-summer-first-day-card-test/'},parameters:all[0].parameters,schedule:all[0].schedule,summaryPolicy:'Only complete 300-career paired batches enter the comparison pool; stopped batches retain separate diagnostic counts.',coverage:{batchesAttempted:all.length,batchesComplete:complete.length,plannedCareers:1500,careersCompleted,caps,cancelled,notStarted:1500-opened*3,confirmedThreeWorkerOverlapPairs:sum(all,r=>r.verification.threeWorkerOverlapVerified),technicalInterruptedAttempts:sum(all,r=>r.verification.technicalInterruptedAttempts)},batches:all.map((r,i)=>({file:files[i],label:r.label,seeds:r.controls.seedIndexRange,status:r.roundStatus,comparison:r.comparison,matchedOneCard:Object.fromEntries(levels.map(k=>[k,r.roundStatus==='COMPLETE_300'?oneCard[i].comparison[k].experiment:null])),matchedTwoCard:Object.fromEntries(levels.map(k=>[k,r.roundStatus==='COMPLETE_300'?twoCard[i].comparison[k].experiment:null])),matchedSplitCard:Object.fromEntries(levels.map(k=>[k,r.roundStatus==='COMPLETE_300'?splitCard[i].comparison[k].experiment:null])),capEvidence:r.capEvidence})),aggregate,diagnosis};
writeFileSync(new URL('./five-batch-comparison.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({coverage:result.coverage,batches:result.batches.map(b=>({seeds:b.seeds,status:b.status,control:levels.map(k=>b.comparison[k].control.semesters[4]),experiment:levels.map(k=>b.comparison[k].experiment.semesters[4]),overall:levels.map(k=>b.comparison[k].experiment.retries),cap:b.capEvidence})),aggregate,diagnosis}));
