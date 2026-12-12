import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {appendFile,readFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldSequenceWithStories,prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
import {rescueCardInventory} from '../src/runtime/rescue-card-state.js';
import {retrySemester} from '../src/runtime/retry-checkpoint.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {careerResult} from '../src/runtime/career.js';
import {PHASE20_RATING_KEY} from '../src/runtime/phase20-rating-data.js';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf} from '../src/runtime/model.js';
import {sourceFor} from './phase21d-source.mjs';
import {ENGINE_BASE,RUNNER_VERSION,manifest,manifestSha,DIFFICULTIES,MAX_RETRY_PER_SEMESTER,
 choiceIndex,stableWord,chooseCard,STATES} from './phase21d-contract.mjs';

const policy={enablePCareer:true,enableTGCareer:true,enableP6:true};
const numeric=w=>w.numeric.evolution.world;
const digest=x=>createHash('sha256').update(JSON.stringify(x??null)).digest('hex');
function auditWorld(w,opening){
 const n=numeric(w),r=runtimeOf(w);
 return {position:digest(w.position),history:digest(r.history),random:digest(w.random),
  numeric:digest(w.numeric),people:digest({people:n.people,reputations:n.reputations,relationships:n.relationships,formal:n.formalStoryValues}),
  registry:digest(n.registry),academics:digest(r.history.filter(h=>h.type==='academic'||h.type==='academic-opening')),
  rating:digest(w.extensions[PHASE20_RATING_KEY]),cards:digest(rescueCardInventory(w)),
  opening:digest({pos:opening.position,rng:opening.random,numeric:opening.numeric,cards:rescueCardInventory(opening)})};
}
export const retrySeedInputs=(opening,seed,term,attempt)=>({
 settlement:stableWord(seed,term,attempt,'settlement'),
 streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,stableWord(seed,term,attempt,k)])),
});
const cardSummary=w=>({count:rescueCardInventory(w).count,supplyAttempts:rescueCardInventory(w).supply.attempts});
const q=(c,operations,kind='routine')=>({id:createId('operation',[c.identity.attemptId,'21d',String(c.revision)]),
 actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,calendarContext:{kind},preconditions:[],operations});
const fallback=(c,s,choose)=>{
 const action=s.canResume?'resume':s.canNext?'next':s.confirmation?'confirm':s.choices.length?'select':s.canFinish?'finish':null;
 assert.ok(action,'Legacy story controls offer no legal continuation');
 return q(c,[{type:'story',eventId:s.eventId,action,optionId:action==='select'?s.choices[choose(s.eventId,s.choices.length)].id:null}],'formal-event');
};
const createTerm=(w,attempt)=>({id:retrySemester(w),attempt,result:'in-progress',initialStates:structuredClone(numeric(w).teacherStates),
 initialAbilities:structuredClone(numeric(w).player.abilities),minimumStates:structuredClone(numeric(w).teacherStates),
 cards:{initial:cardSummary(w).count,used:0,supplyDraws:0,awarded:0,fiveTargets:0,fiveCompleted:0,fullSkip:0},
 events:{tgDraws:0,tgFinished:0,T:0,G:0,P:0,targetCounts:[0,0,0,0,0,0],shortDays:0},metrics:{abilityCeiling:0,cappedPositive:0,negativeRaw:0,positiveRaw:0,negativeScaled:0,positiveScaled:0}});
const inc=(obj,k,n=1)=>obj[k]=(obj[k]??0)+n;
function ingest(term,w,historyFrom,receiptsFrom){
 for(const h of runtimeOf(w).history.slice(historyFrom)){
  if(h.type==='tg-career-draw'){
   term.events.tgDraws++;term.events.targetCounts[h.data.target]++;
   if(h.data.target===5)term.cards.fiveTargets++;
   if(h.data.selected.length<h.data.target)term.events.shortDays++;
  }
  if(h.type==='tg-career-finish'){term.events.tgFinished++;inc(term.events,h.data.storyId[0]);}
  if(h.type==='p-career-complete'){term.events.P++;if(h.data.storyId)inc(term.events,h.data.storyId.split('-')[0]);}
  if(h.type==='rescue-card-use')term.cards.used++;
  if(h.type==='rescue-supply-draw'){term.cards.supplyDraws++;term.cards.awarded+=Number(h.data.success);}
 }
 for(const r of w.numeric.receipts.slice(receiptsFrom)){
  const ability=r.tgTeacherAbilities;
  if(ability)for(const k of Object.keys(ability.after)){
   if(ability.before[k]<100&&ability.after[k]===100)term.metrics.abilityCeiling++;
   if(ability.requested[k]>0&&ability.before[k]+ability.requested[k]>100)term.metrics.cappedPositive+=ability.before[k]+ability.requested[k]-100;
  }
  const state=r.tgTeacherState??r.pTeacherState;
  if(state?.scaled)for(const k of STATES){
   const raw=state.raw?.[k]??JSON.parse(r.request).operation.raw[k];
   inc(term.metrics,raw<0?'negativeRaw':'positiveRaw',raw);inc(term.metrics,raw<0?'negativeScaled':'positiveScaled',state.scaled[k]);
  }
 }
}
function summarizeTerm(t,w,result,error=null){return {...t,result,finalStates:numeric(w).teacherStates,finalAbilities:numeric(w).player.abilities,
 cards:{...t.cards,final:cardSummary(w).count},failure:error};}

export async function simulate(seedRow,difficulty,{maxMs=110000,stopDate=null,trace=()=>{},strategy='never',diagnostic=null}={}){
 assert.ok(diagnostic===null||['baseline','rotation-v1'].includes(diagnostic.optionPolicy),'Unsupported diagnostic policy');
 assert.ok(!diagnostic?.compareReference||typeof stopDate==='string'&&stopDate<='2026-07-23','Reference replay is restricted to the first short prefix');
 assert.ok(DIFFICULTIES.includes(difficulty));assert.equal(strategy,'never','Only R1 is authorized');
 const begin=performance.now(),cpu=process.cpuUsage(),{seed,seedIndex}=seedRow;
 const careerKey='phase21d-v1-'+seedIndex;
 let w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject:'數學',taipeiDate:'2026-12-10',careerKey});
 let opening=w,attempt=0,retries=0,term=createTerm(w,attempt),lastContext=null,steps=0,lastDate=null;
 const checkpoints=[],semesters=[],seenDay=new Set(),dailyUsed=new Map(),totalSpends={};
 let outcome='technical-failure',error=null,terminal=null;

 try{
  for(let batch=0;batch<100;batch++){
   const h=runtimeOf(w).history.length,n=w.numeric.receipts.length;
   const next=async c=>{
    lastContext=c;
    if(stopDate&&c.position.date>=stopDate)return null;
    if(c.completed||c.failed&&!c.specialAvg)return null;
    if(performance.now()-begin>maxMs)return null;
    if(steps++>90000)throw Error('Exceeded bounded career commands');
    if(c.position.date!==lastDate){lastDate=c.position.date;if(lastDate.endsWith('-01'))trace({date:lastDate,steps});}
    if(c.states)for(const k of STATES)term.minimumStates[k]=Math.min(term.minimumStates[k],c.states[k]);
    const choose=(story,count)=>(choiceIndex(seed,attempt,c.position.date,story,count)+
     (diagnostic?.optionPolicy==='rotation-v1'?1:0))%count;
    if(c.specialAvg){
     const v=c.specialAvg;
     return {request:q(c,[v.page===9?{type:'phase20-avg-finish',sourceId:v.id}:{type:'phase20-avg-page',sourceId:v.id,direction:'next'}])};
    }
    if(c.panelReceiptId)return {request:q(c,[{type:'panel-settlement-read',receiptId:c.panelReceiptId}])};
    if(c.pendingReview)return {request:q(c,[{type:'read-semester-review',reviewId:c.pendingReview}])};
    const p=c.pStory,s=c.stories.find(s=>!s.waiting||s.canResume);
    if(p&&!p.completed&&!(p.category==='P6'&&c.pendingSchool)){
     return {request:q(c,[p.page<p.pageCount-1?{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}:
      {type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event')};
    }
    if(s)return {request:fallback(c,s,choose)};
    if(c.tg?.blocked){
     const r=c.reservation;
     if(!r)throw Object.assign(Error('Locked T/G reservation is no longer legally exposable'),{code:'TG_LOCKED_UNAVAILABLE'});
     const {source,claims}=await sourceFor(r);
     const storyId=r.storyId,status=c.tgStatus;
     const o=!status.started?{type:'tg-career-start',storyId}:
      !status.confirmed?{type:'tg-career-confirm',storyId,optionId:'ABCD'[choose(storyId,4)],pages:claims('opening',r)}:
       {type:'tg-career-finish',storyId,pages:claims(status.confirmed.resultId,r)};
     return {request:q(c,[o],'formal-event'),source};
    }
    const inv=c.rescue;
    if(inv?.pendingUse)return {request:q(c,[{type:'rescue-card-ack',resultId:inv.pendingUse.resultId}])};
    if(inv?.supply.pending)return {request:q(c,[{type:'rescue-supply-ack',resultId:inv.supply.pending.resultId}])};
    if(c.supplyDue)return {request:q(c,[{type:'rescue-supply-draw'}])};
    const state=chooseCard(strategy,c,dailyUsed.get(c.position.date)??0,totalSpends);
    if(state){inc(totalSpends,state);dailyUsed.set(c.position.date,(dailyUsed.get(c.position.date)??0)+1);return {request:q(c,[{type:'rescue-card-use',state}])};}
    const pnext=planProgression(c);
    if(!pnext.request)throw Object.assign(Error('Formal controller stopped: '+pnext.status),{code:'FORMAL_NO_PROGRESS'});
    if(c.qualifiedFive&&!seenDay.has(c.position.date)){
      seenDay.add(c.position.date);term.cards.fiveCompleted++;if(inv.count===20)term.cards.fullSkip++;
    }
    return {request:pnext.request};
   };
   const commands=diagnostic?.compareReference?[]:null;
   const nextCommand=commands?async c=>{const step=await next(c);if(step)commands.push(step);return step;}:next;
   const sub=await prepareWorldSequenceWithStories(w,nextCommand,{limit:769,progressionOptions:policy,headless:true,retryOpening:opening,returnAt:768});
   if(commands){
    let reference=w;const receipts=[];
    for(const step of commands){
     const transaction=prepareWorldOperation(reference,step.request,{tgSource:step.source??null});
     reference=transaction.world;receipts.push(transaction.receipt);
    }
    assert.deepEqual(receipts,sub.receipts,'Ordinary vs. headless formal receipts differ');
    assert.deepEqual(reference,sub.world,'Ordinary vs. headless final world differs');
    diagnostic.onReference?.({commands:commands.length,through:sub.world.position});
   }
   if(diagnostic)diagnostic.onBatch({before:w,after:sub.world,receipts:sub.receipts,attempt,semester:term.id});
   w=sub.world;ingest(term,w,h,n);
   if(stopDate&&w.position.date>=stopDate){outcome='diagnostic-prefix';break;}
   const done=careerResult(w),failed=failureResult(w);
   if(done){
    assert.equal(w.position.date,'2029-06-29');terminal=w.extensions[PHASE20_RATING_KEY]?.terminal;
    assert.ok(terminal);semesters.push(summarizeTerm(term,w,'complete'));outcome='complete';break;
   }
   // The ordered chunk can end exactly on a failure receipt or between the
   // mandatory system pages. Wait for the formal finish receipt before retrying
   // (or counting a terminal game loss); let the normal commands resume it.
   if(failed&&pendingPhase20Avg(w)){
    if(performance.now()-begin>maxMs)throw Object.assign(Error('Preflight time budget exceeded'),{code:'TIME_BUDGET'});
    if(!sub.receipts.length)throw Error('Mandatory failure presentation made no progress');
    continue;
   }
   if(failed){
    checkpoints.push({kind:'failure',id:term.id,attempt,date:w.position.date,audit:auditWorld(w,opening)});
    semesters.push(summarizeTerm(term,w,'failed',failed.data.kinds??[failed.data.summary]));
    if(attempt>=MAX_RETRY_PER_SEMESTER){outcome='game-failure';break;}
    attempt++;seenDay.clear();dailyUsed.clear();
    const attemptId=createId('attempt',[w.identity.careerId,'21d',term.id,String(attempt)]);
    const seeds=retrySeedInputs(opening,seed,term.id,attempt);
    w=forkWorldAttempt(opening,{attemptId,seeds,failureId:failed.id,failedAttemptId:w.identity.attemptId,
     schoolYearId:w.position.schoolYearId,expectedRevision:runtimeOf(w).revision},w);
    retries++;checkpoints.push({kind:'retry',id:term.id,attempt,date:w.position.date,audit:auditWorld(w,opening)});
    term=createTerm(w,attempt);continue;
   }
   if(sub.checkpoint){
    semesters.push(summarizeTerm(term,w,'complete'));opening=w;attempt=0;term=createTerm(w,attempt);seenDay.clear();
    checkpoints.push({kind:'opening',id:term.id,attempt,date:w.position.date,audit:auditWorld(w,opening)});
   }
   if(performance.now()-begin>maxMs)throw Object.assign(Error('Preflight time budget exceeded'),{code:'TIME_BUDGET'});
   if(!sub.receipts.length)throw Error('Formal progression made no progress');
  }
  if(outcome==='technical-failure')throw Error('Career bound exhausted');
 }catch(e){if(process.env.PHASE21D_TRACE_ERROR==='1')console.error(e.stack,e.cause?.stack??'');
  error={code:e.code??'UNEXPECTED',message:e.message,date:lastContext?.position.date??w.position.date,
  slotId:lastContext?.position.slotId??w.position.slotId,revision:lastContext?.revision??runtimeOf(w).revision};}
 if(outcome==='technical-failure'||outcome==='diagnostic-prefix')semesters.push(summarizeTerm(term,w,outcome));
 const cost=process.cpuUsage(cpu);
 return {seed,seedIndex,difficulty,round:1,strategy,outcome,error,terminal,semesters,stopDate,finalPosition:w.position,
  cpuMs:Math.round((cost.user+cost.system)/1000),audit:auditWorld(w,opening),checkpoints,finalStates:numeric(w).teacherStates,
  finalAbilities:numeric(w).player.abilities,cards:{initial:20,final:cardSummary(w).count},metrics:{steps},
  runnerVersion:RUNNER_VERSION,engineBase:ENGINE_BASE,manifestSha,
  fingerprint:digest({history:runtimeOf(w).history,random:w.random,states:numeric(w).teacherStates,terminal}),
  retries,elapsedMs:Math.round(performance.now()-begin),peakRssBytes:process.resourceUsage().maxRSS*1024};
}

async function main(){
 const [, ,difficulty,mode,out='simulation/phase21d/pilot-'+difficulty+'.jsonl',number='1',stopDate]=process.argv;
 assert.ok(DIFFICULTIES.includes(difficulty));
 assert.ok(['pilot','formal-R1'].includes(mode));
 if(mode==='formal-R1'){
  const grant=JSON.parse(await readFile(new URL('./phase21d/r1-preflight-pass.json',import.meta.url),'utf8').catch(error=>{
   if(error.code==='ENOENT')throw Object.assign(Error('Formal R1 is blocked: no successful preflight for this runner and seed manifest'),{code:'PREFLIGHT_REQUIRED'});
   throw error;
  }));
  assert.deepEqual({qualified:grant.qualified,runnerVersion:grant.runnerVersion,manifestSha:grant.manifestSha},
   {qualified:true,runnerVersion:RUNNER_VERSION,manifestSha},'Missing a successful preflight for this engine and seed manifest');
  assert.ok(!stopDate&&Number(number)===300);
 }
 const seedRows=mode==='formal-R1'?manifest.seeds:[manifest.seeds[Number(number)-1]];
 const file=resolve(out);await mkdir(dirname(file),{recursive:true});
 const previous=(await readFile(file,'utf8').catch(e=>e.code==='ENOENT'?'':Promise.reject(e))).trim().split('\n').filter(Boolean).map(JSON.parse);
 const done=new Set(previous.map(row=>row.seedIndex));
 assert.equal(done.size,previous.length,'Duplicate seed in output; refuse resumption');
 assert.ok(previous.every(row=>row.manifestSha===manifestSha&&row.difficulty===difficulty&&row.runnerVersion===RUNNER_VERSION));
 for(const s of seedRows){
  if(done.has(s.seedIndex))continue;
  const maxMs=mode==='pilot'?Number(process.env.PHASE21D_PILOT_MS??110000):110000;
  assert.ok(Number.isSafeInteger(maxMs)&&maxMs>=1000&&maxMs<=300000,'Bounded pilot duration required');
  const result=await simulate(s,difficulty,{stopDate,maxMs,trace:console.log});
  await appendFile(file,JSON.stringify(result)+'\n');
  console.log(JSON.stringify({difficulty,seedIndex:s.seedIndex,...result.error,outcome:result.outcome,elapsedMs:result.elapsedMs,peakRssBytes:result.peakRssBytes}));
  if(result.outcome==='technical-failure')process.exitCode=2;
 }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await main();
