/** Opt-in, bounded pilot ledger built from successful formal world commits. */
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runtimeOf} from '../src/runtime/model.js';
import {runtimeCalendarDay} from '../src/runtime/aftercare-calendar.js';
import {generalRecoveryDay} from '../src/runtime/teacher-state-policy.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {manifest,DIFFICULTIES} from './phase21d-contract.mjs';
import {simulate} from './phase21d-runner.mjs';

const states=w=>w.numeric.evolution.world.teacherStates;
const abilities=w=>w.numeric.evolution.world.player.abilities;
const mapStates=fn=>Object.fromEntries(STATE_NAMES.map(k=>[k,fn(k)]));
const near=(a,b)=>Math.abs(a-b)<=1e-9;
const eq=(a,b,label)=>{for(const k of STATE_NAMES)assert.ok(near(a[k],b[k]),label+': '+k+' '+a[k]+' != '+b[k]);};
const zero=()=>mapStates(()=>0);
const stateOf=r=>r.tgTeacherState??r.pTeacherState??r.teacherStatePolicy??r.rescueCardState;
const legalHoliday=(w,h)=>{
 if(h.type!=='slot-complete')return false;
 const day=runtimeCalendarDay(w,h.at.date,h.cursor,h.order);
 return generalRecoveryDay(day)&&day.slots.at(-1)?.id===h.at.slotId;
};
const grouped=()=>{
 const attempts=[],issues=[],byAttempt=new Map();
 return {attempts,issues,onBatch({before,after,receipts,attempt,semester}){
  const attemptId=before.identity.attemptId,id=JSON.stringify([attemptId,semester]);
  let t=byAttempt.get(id);
  if(!t){t={attemptId,attempt,semester,startsAt:before.position,initialStates:states(before),
   initialAbilities:abilities(before),rows:[],holidays:[],failures:[],draws:[]};
   byAttempt.set(id,t);attempts.push(t);}
  let current=states(before),currentAbilities=abilities(before);
  const journal=runtimeOf(after).history.slice(runtimeOf(before).history.length);
  const facts=new Map(journal.map(h=>[h.id,h]));
  const numeric=new Map(after.numeric.receipts.slice(before.numeric.receipts.length).map(r=>[r.id,r]));
  const used=new Set();
  for(const commit of receipts){
   const rows=commit.historyIds.map(h=>facts.get(h));
   assert.ok(rows.every(Boolean),'每一正式收據必須有擁有的歷史');
   const tg=rows.find(h=>h.type==='tg-career-confirm');
   const p=rows.find(h=>h.type==='p-career-complete');
   const failure=rows.find(h=>h.type==='annual-failure');
   const selected=rows.find(h=>h.type==='tg-career-draw');
   if(selected)t.draws.push({id:selected.id,at:selected.at,target:selected.data.target,selected:selected.data.selected.map(s=>s.storyId)});
   let hasStoryState=false;
   for(const receiptId of commit.numericReceiptIds){
    assert.ok(!used.has(receiptId),'重複結算收據 '+receiptId);
    used.add(receiptId);
    const r=numeric.get(receiptId);assert.ok(r,'找不到數值收據 '+receiptId);
    const transition=stateOf(r);
    if(r.tgTeacherAbilities){
     assert.deepEqual(r.tgTeacherAbilities.before,currentAbilities,'六能力鏈不連續');
     currentAbilities=r.tgTeacherAbilities.after;
    }
    if(!transition)continue;
    const request=JSON.parse(r.request).operation;
    const category=r.tgTeacherState?request.storyType:r.pTeacherState?request.category:
     r.teacherStatePolicy?request.kind:'rescue-card';
    const isStory=!!(r.tgTeacherState||r.pTeacherState),meta=r.tgTeacherState?tg:r.pTeacherState?p:null;
    if(isStory){assert.ok(meta,'故事狀態沒有正式交易所有者');hasStoryState=true;}
    const owner=rows.find(h=>[h.data?.numericReceiptId,h.data?.receiptId].includes(receiptId));
    assert.ok(owner,'正式歷史未連結數值收據 '+receiptId);
    const slot=meta?.at??owner.at;
    const raw=isStory?request.raw:mapStates(k=>category==='holiday'?1:category==='semester'?Math.max(0,40-transition.before[k]):
     category==='rescue-card'&&k===request.state?5:0);
    const average=ABILITY_NAMES.reduce((a,k)=>a+currentAbilities[k],0)/6;
    const negative=1+(60-average)/200,positive=1+(average-60)/400;
    const scaled=isStory?mapStates(k=>raw[k]*(raw[k]<0?negative:positive)):raw;
    eq(transition.before,current,'正式四狀態收據斷鏈');
    if(isStory){
     assert.ok(transition.version===3&&near(average,transition.abilityAverage)&&near(negative,transition.negative)&&near(positive,transition.positive),'倍率不使用結算前六能力');
     eq(transition.scaled,scaled,'倍率後變動不一致');
    }
    eq(transition.after,mapStates(k=>Math.min(100,Math.max(0,current[k]+scaled[k]))),'上下限結算不一致');
    const applied=mapStates(k=>transition.after[k]-transition.before[k]);
    const upper=mapStates(k=>Math.max(0,transition.before[k]+scaled[k]-100));
    const lower=mapStates(k=>Math.max(0,-(transition.before[k]+scaled[k])));
    t.rows.push({date:r.date,slotId:slot.slotId,category,storyId:meta?.data.storyId??null,
     optionId:tg?.data.optionId??null,resultId:tg?.data.resultId??null,weights:tg?.data.weights??null,
     storyHistoryId:meta?.id??null,ownerHistoryId:owner.id,ownerHistoryType:owner.type,commitId:commit.id,receiptId,request,
     beforeAbilities:currentAbilities,abilityAverage:average,negative:isStory?negative:1,positive:isStory?positive:1,
     raw,scaled,before:transition.before,after:transition.after,applied,upper,lower,
     failure:null});
    current=transition.after;
   }
   assert.ok(!tg||hasStoryState,'已確認 T/G 沒有四狀態收據');
   assert.ok(!p?.data.receiptId||hasStoryState,'P 有結算識別但缺少狀態收據');
   if(p&&!hasStoryState){const avg=ABILITY_NAMES.reduce((a,k)=>a+currentAbilities[k],0)/6;
    t.rows.push({date:p.at.date,slotId:p.at.slotId,category:p.data.storyId.split('-')[0],storyId:p.data.storyId,
     optionId:null,resultId:null,weights:null,storyHistoryId:p.id,ownerHistoryId:p.id,ownerHistoryType:p.type,commitId:commit.id,
     receiptId:null,request:null,beforeAbilities:currentAbilities,abilityAverage:avg,negative:1,positive:1,
     raw:zero(),scaled:zero(),before:current,after:current,applied:zero(),upper:zero(),lower:zero(),failure:null});
   }
   for(const h of rows.filter(h=>legalHoliday(after,h))){
    const policy=rows.find(o=>o.type==='teacher-state-policy'&&o.data.kind==='holiday'&&o.at.date===h.at.date);
    t.holidays.push({date:h.at.date,slotId:h.at.slotId,slotHistoryId:h.id,policyHistoryId:policy?.id??null,
     receiptId:policy?.data.receiptId??null,suppressedByZero:!policy&&STATE_NAMES.some(k=>current[k]===0)});
    if(!policy&&!STATE_NAMES.some(k=>current[k]===0))issues.push({code:'MISSING_HOLIDAY',at:h.at,historyId:h.id});
   }
   if(failure)t.failures.push({at:failure.at,historyId:failure.id,commitId:commit.id,zero:STATE_NAMES.filter(k=>current[k]===0),
    kinds:failure.data.kinds,states:current});
  }
  for(const r of numeric.values())if(stateOf(r))assert.ok(used.has(r.id),'狀態數值收據沒有世界交易 '+r.id);
  eq(current,states(after),'批末正式四狀態與收據不一致');
  assert.deepEqual(currentAbilities,abilities(after),'批末正式六能力與收據不一致');
  t.finalStates=current;t.finalAbilities=currentAbilities;t.endsAt=after.position;
 }};
};
// Formal T/G state is applied at confirmation; failure is committed at finish.
 // Link the later validated failure to the specific receipt that first hit zero.
export function linkFailures(t){
 for(const failure of t.failures){
  const triggers=new Map();
  for(const k of failure.zero){
   const row=t.rows.findLast(r=>r.receiptId&&r.before[k]>0&&r.after[k]===0);
   assert.ok(row,'找不到令四狀態歸零的正式收據 '+k);
   const list=triggers.get(row)??[];list.push(k);triggers.set(row,list);
  }
  failure.zeroingReceiptIds=[...triggers].map(([row])=>row.receiptId);
  for(const [row,zero] of triggers)row.failure={id:failure.historyId,at:failure.at,zero,kinds:failure.kinds,
   recordedByCommitId:failure.commitId,recordedAtSettlement:failure.commitId===row.commitId};
 }
}
export function budget(t){
 const groups={};
 const make=()=>({rows:0,raw:zero(),positive:zero(),negative:zero(),applied:zero(),upper:zero(),lower:zero(),positiveCount:zero(),clippedPositiveCount:zero()});
 for(const r of t.rows){
  const row=groups[r.category]??=make();row.rows++;
  for(const k of STATE_NAMES){
   row.raw[k]+=r.raw[k];row.positive[k]+=Math.max(0,r.scaled[k]);row.negative[k]+=Math.max(0,-r.scaled[k]);
   row.applied[k]+=r.applied[k];row.upper[k]+=r.upper[k];row.lower[k]+=r.lower[k];
   if(r.scaled[k]>0){row.positiveCount[k]++;if(r.upper[k]>1e-9)row.clippedPositiveCount[k]++;}
  }
 }
 const predicted=mapStates(k=>t.initialStates[k]+Object.values(groups).reduce((s,g)=>s+g.positive[k]-g.negative[k]-g.upper[k]+g.lower[k],0));
 eq(predicted,t.finalStates,'學期收支不能閉合');
 return {groups,predicted};
}
async function main(){
 const [difficulty,indexRaw,optionPolicy,out,maxRaw='200000',stopDate]=process.argv.slice(2);
 const index=Number(indexRaw),maxMs=Number(maxRaw);
 assert.ok(DIFFICULTIES.includes(difficulty)&&['baseline','rotation-v1'].includes(optionPolicy)&&out&&Number.isSafeInteger(index)&&index>=1&&index<=3&&Number.isSafeInteger(maxMs)&&maxMs>=1000&&maxMs<=300000,
  'Usage: node simulation/phase21d-mental-trace.mjs easy|normal|hard 1|2|3 baseline|rotation-v1 OUTPUT [MAX_MS] [STOP_DATE]');
 const d=grouped(),compareReference=process.env.PHASE21D_TRACE_REFERENCE==='1',reference=[];
 const result=await simulate(manifest.seeds[index-1],difficulty,{maxMs,stopDate,trace:console.error,
  diagnostic:{optionPolicy,onBatch:d.onBatch,compareReference,onReference:e=>reference.push(e)}});
 for(const t of d.attempts){linkFailures(t);t.budget=budget(t);}
 const file=resolve(out);await mkdir(dirname(file),{recursive:true});
 await writeFile(file,JSON.stringify({optionPolicy,result,reference,issues:d.issues,attempts:d.attempts})+'\n',{flag:'wx'});
 console.log(JSON.stringify({optionPolicy,difficulty,index,outcome:result.outcome,error:result.error,attempts:d.attempts.map(t=>({rows:t.rows.length,holidays:t.holidays.length,failures:t.failures.length})),issues:d.issues}));
 if(result.outcome==='technical-failure'||d.issues.length)process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
