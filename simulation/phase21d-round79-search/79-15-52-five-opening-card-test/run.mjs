// Run from any cwd using: node simulation/phase21d-round79-search/run.mjs [checkpoint-dir]
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {baseline,levels,seedFor,build,sha,retryCap} from '../engine.mjs';
import {journal} from '../journal.mjs';
import {summarize,rank,fourStatesTogether,origin,originSha,originRef,anchor,mayExpand} from '../search-policy.mjs';

const batch=Number(process.env.SUMMER_REPLICATION);
assert.ok([1,2,3,4,5].includes(batch));
const trialLabel='79-15-52-FIVE-OPENING-R'+batch;
const replicationSeed=i=>seedFor(i+100*batch);
assert.equal(new Set(Array.from({length:600},(_,i)=>seedFor(i+1))).size,600);
const root=fileURLToPath(new URL('../../../',import.meta.url));
const dir=resolve(process.argv[2]??join(root,'simulation','phase21d-79-15-52-five-opening-card-r'+batch));
mkdirSync(dir,{recursive:true});
if(!process.argv.includes('--locked')){
 const r=spawnSync('flock',['-n',join(dir,'controller.lock'),process.execPath,'--max-old-space-size=640',fileURLToPath(import.meta.url),dir,'--locked',...process.argv.slice(3).filter(x=>x!=='--locked')],{cwd:root,stdio:'inherit'});
 if(r.error)throw r.error;
 process.exit(r.status??1);
}
const mode=process.argv[4]??'production';
assert.equal(mode,'production');
import {experimentModel} from './variant.mjs';
import {grant,term} from './policy.mjs';
const model=experimentModel(build(root,dir));
const {saturdaySchedule}=await import(new URL('file://'+model.path));
assert.equal(saturdaySchedule.anchor,'2028-07-24');
assert.equal(saturdaySchedule.planned.length,5);
assert.deepEqual(saturdaySchedule.planned.filter(x=>!x.active).map(x=>x.date),[]);
const testDates=new Map(saturdaySchedule.planned.filter(x=>x.active).map(x=>[x.date,x.term]));
const inv={count:19,rolls:8},issued=new Set(),date=saturdaySchedule.anchor;
const checkpoint={cards:structuredClone(inv),issued:[...issued]};
assert.equal(grant(inv,issued,date,term,testDates),1);
assert.equal(grant(inv,issued,date,term,testDates),null);
assert.equal(grant(inv,new Set(),date,term,testDates),0);
assert.equal(grant(inv,issued,'2028-08-26',term,testDates),null);
assert.equal(grant(inv,new Set(),date,'2029:spring',testDates),null);
assert.deepEqual(inv,{count:20,rolls:8});
Object.assign(inv,checkpoint.cards);issued.clear();for(const day of checkpoint.issued)issued.add(day);
assert.equal(inv.count,19);assert.equal(grant(inv,issued,date,term,testDates),1);
assert.equal(saturdaySchedule.cardsPerVisit,1);
const sophomore=saturdaySchedule.planned[1];
const two={count:18,rolls:8}, replay=new Set();
assert.equal(grant(two,replay,sophomore.date,term,testDates),null);
assert.equal(grant(two,replay,sophomore.date,sophomore.term,testDates),1);
assert.equal(grant(two,replay,sophomore.date,sophomore.term,testDates),null);
assert.equal(grant(two,replay,date,term,testDates),1);
assert.deepEqual(two,{count:20,rolls:8});
const five={count:10,rolls:8}, allIssued=new Set();
for(const p of saturdaySchedule.planned){
 assert.equal(grant(five,allIssued,p.date,p.term,testDates),1);
 assert.equal(grant(five,allIssued,p.date,p.term,testDates),null);
}
assert.deepEqual(five,{count:15,rolls:8});
console.log('PREFLIGHT '+JSON.stringify(saturdaySchedule));
const old=JSON.parse(gunzipSync(readFileSync(join(root,'simulation/phase21d/paired-100-results.json.gz'))));
assert.equal(old.careers.length,300);
for(const r of old.careers)assert.equal(r.seed,seedFor(r.index));
assert.equal(sha(readFileSync(join(root,'simulation/phase21d/paired-100-results.json.gz'))),'5305f9684360a42200bb4c091512b384f9fd2e19fd7e45715d06fc2df534fa27');
let workers=[], shuttingDown=false;
async function terminate(){const current=workers;workers=[];await Promise.allSettled(current.map(w=>w.terminate()));}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{shuttingDown=true;void terminate();});
async function start(){
 const group=levels.map(()=>new Worker(new URL('./worker.mjs',import.meta.url),{workerData:{model:model.path},resourceLimits:{maxOldGenerationSizeMb:384}}));
 workers=group;
 return Promise.all(group.map(w=>new Promise((good,bad)=>{
  const timeout=setTimeout(()=>end(Error('Worker startup exceeded 90 seconds')),90000);
  const onExit=code=>end(Error('Worker startup exit '+code));
  const onMessage=x=>x.ready?end(null,x.coverage):end(Error('Missing startup handshake'));
  function end(error,value){clearTimeout(timeout);w.off('error',end);w.off('exit',onExit);w.off('message',onMessage);error?bad(error):good(value);}
  w.on('error',end);w.on('exit',onExit);w.on('message',onMessage);
 })));
}
async function runPair(index,parameters){
 if(!workers.length){
  try{await start();}catch(e){await terminate();return {technical:true,error:String(e)};}
 }
 const seed=replicationSeed(index),gate=new SharedArrayBuffer(4),rows=[],callbacks=[];
 return new Promise(resolve=>{
  let settled=false;
  const timeout=setTimeout(()=>end({technical:true,error:'Pair watchdog expired'}),300000);
  function end(result){
   if(settled)return;settled=true;clearTimeout(timeout);
   for(const stop of callbacks)stop();
   resolve(result);
  }
  for(const [i,w] of workers.entries()){
   const d=levels[i],error=e=>end({technical:true,error:String(e),difficulty:d});
   const exit=code=>error('Worker exit '+code);
   const message=x=>{
    if(settled)return;
    if(x.technical)return error(x.error);
    if(x.index!==index||x.seed!==seed||x.difficulty!==d||rows.some(r=>r.difficulty===d))return error('Invalid or duplicate worker response');
    rows.push(x);
    if(x.status==='FAILED_RETRY_LIMIT_'+retryCap){
     const known=Object.fromEntries(rows.map(r=>[r.difficulty,r]));
     return end({index,seed,rows:levels.map(difficulty=>known[difficulty]??{index,seed,difficulty,status:'CANCELLED_AFTER_PEER_CAP'}),capped:true});
    }
    if(rows.length===3){
     if(!(Math.max(...rows.map(r=>r.start))<Math.min(...rows.map(r=>r.end))))return error('Three workers did not overlap');
     end({index,seed,rows:levels.map(k=>rows.find(r=>r.difficulty===k)),capped:false});
    }
   };
   w.on('error',error);w.on('exit',exit);w.on('message',message);
   callbacks.push(()=>{w.off('error',error);w.off('exit',exit);w.off('message',message);});
  }
  for(const [i,w] of workers.entries()){
   try{w.postMessage({gate,seed,index,difficulty:levels[i],params:parameters[levels[i]]});}catch(e){end({technical:true,error:String(e)});}
  }
 });
}
const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
const control=load(batch===1?'../79-15-52-result.json':'../79-15-52-r'+batch+'-result.json');
const previous=control.result;
const seedDigest=sha(JSON.stringify(Array.from({length:100},(_,i)=>replicationSeed(i+1))));
assert.equal(control.controls.seedDigest,seedDigest);
assert.deepEqual([previous.summary.E,previous.summary.M,previous.summary.H],({1:[86,160,567],2:[56,160,655],3:[37,193,552],4:[93,221,363],5:[26,103,426]})[batch]);
assert.deepEqual(levels.map(k=>previous.summary.out[k].semesters[4]),({1:[75,149,540],2:[51,156,640],3:[32,188,535],4:[81,212,340],5:[21,100,421]})[batch]);
assert.equal(previous.label,batch===1?'79-15-52':'79-15-52-R'+batch);
assert.equal(previous.activeModelSha,model.activeModelSha);
const base=previous.parameters;
const source={label:previous.label,id:previous.id,summary:previous.summary};
assert.deepEqual(levels.map(k=>base[k].opening[0]),[98,93,91]);
assert.deepEqual(levels.map(k=>base[k].floor[0]),[44,50,57]);
const parameters=structuredClone(base);

const fixed={id:sha(JSON.stringify({parameters,retryCap,batch,awardPolicy:saturdaySchedule,experimentSha:model.experimentSha})).slice(0,20),label:trialLabel,parameters,retryCap,route:'saturday-card',routeName:'四次暑寒輔與高三下開學各補一張',factorNames:['saturdayCard'],phase:'manual',reason:'保留79-15-52 同批種子與全部參數，只在指定四次暑寒輔及高三下開學首日早上各補一張卡。',proposalFrom:[previous.label]};
const choose=h=>h.length?null:structuredClone(fixed);
const enough=h=>h.length===1;
assert.equal(origin.id,'0a01a155cf06d8646e24');assert.equal(origin.retryCap,retryCap);
assert.equal(origin.activeModelSha,model.activeModelSha);
assert.deepEqual([origin.summary.E,origin.summary.M,origin.summary.H],[109,227,232]);
let j;
try{
 {
  j=journal(join(dir,'events'));
  const study={baseline,sourceLabel:source.label,sourceId:source.id,modelSha:model.activeModelSha,experimentSha:model.experimentSha,saturdaySchedule,originSha,originRef,originId:origin.id,baselineMetrics:source.summary,
   holidayPolicySha:model.holidayPolicySha,seedDigest:sha(JSON.stringify(Array.from({length:100},(_,i)=>replicationSeed(i+1)))),seedIndexRange:[100*batch+1,100*batch+100],recoveryVersion:1};
  if(!j.events.length)j.add({type:'baseline',study});
  assert.deepEqual(j.events[0].study,study,'Baseline model or seeds changed; do not resume');
  const history=[],ids=new Set();let current=null,results=[],technical=0;
  function consume(e){
   switch(e.type){
    case 'baseline':break;
    case 'candidate':
     assert.ok(!current&&!ids.has(e.candidate.id));current=e.candidate;ids.add(current.id);results=[];technical=0;break;
    case 'pair':
     assert.equal(current?.id,e.id);assert.equal(e.pair.index,results.length+1);
     assert.ok(results.length<100&&!results.at(-1)?.capped);assert.equal(e.pair.seed,replicationSeed(e.pair.index));results.push(e.pair);technical=0;break;
    case 'round':
     assert.equal(current?.id,e.report.id);assert.ok(results.length===100||results.at(-1)?.capped||e.report.roundStatus==="SUPERSEDED_FOUR_STATES"&&!fourStatesTogether(current)||e.report.roundStatus==="SUPERSEDED_RETRY_CAP"&&current.retryCap!==retryCap||e.report.roundStatus==="SUPERSEDED_PROCEDURE"&&current.phase==="expanded"&&!mayExpand(history));
     assert.deepEqual(e.report.summary,summarize(results));history.push(e.report);current=null;results=[];technical=0;break;
    case 'technical':
     assert.equal(current?.id,e.id);assert.equal(e.index,results.length+1);technical++;break;
    case 'finished':assert.equal(current,null);assert.equal(e.goalMet,enough(history));break;
    default:throw Error('Unrecognized journal event '+e.type);
   }
  }
  j.events.forEach(consume);
  const add=e=>consume(j.add(e));
  function snapshot(){
   const best=rank(history).slice(0,5);
   const done=j.events.at(-1).type==='finished';
   const status={status:done?(enough(history)?'COMPLETE':'SEARCH_EXHAUSTED'):'RUNNING',testedRounds:history.length,current,pairedRows:results.length,best,
     nearCount:rank(history).filter(r=>r.summary.near).length,pendingPair:current?results.length+1:null,
     lastRound:history.at(-1)??null,asOf:j.events.at(-1).at,eventCount:j.events.length};
   writeFileSync(join(dir,'status.tmp'),JSON.stringify(status,null,2)+'\n');renameSync(join(dir,'status.tmp'),join(dir,'status.json'));
   return status;
  }
  snapshot();
  while(!shuttingDown&&j.events.at(-1).type!=='finished'){
   if(!current){
    const candidate=choose(history,ids);
    if(!candidate){add({type:'finished',goalMet:enough(history),reason:'SINGLE_REQUESTED_TRIAL_DONE'});snapshot();break;}
    candidate.activeModelSha=model.activeModelSha;candidate.label=trialLabel;add({type:'candidate',candidate});snapshot();
    console.log('CANDIDATE '+JSON.stringify(candidate));
   }
   if(results.length===100||results.at(-1)?.capped||!fourStatesTogether(current)||current.retryCap!==retryCap||current.phase==="expanded"&&!mayExpand(history)){
    const lastRound=history.at(-1);
    const prior=lastRound?.parameters??base;
    const changes=Object.fromEntries(levels.map(k=>[k,Object.fromEntries(Object.keys(base[k]).filter(x=>JSON.stringify(prior[k][x])!==JSON.stringify(current.parameters[k][x])).map(x=>[x,{before:prior[k][x],after:current.parameters[k][x]}]))]));
    const baselineChanges=Object.fromEntries(levels.map(k=>[k,Object.fromEntries(Object.keys(base[k]).filter(x=>JSON.stringify(base[k][x])!==JSON.stringify(current.parameters[k][x])).map(x=>[x,{before:base[k][x],after:current.parameters[k][x]}]))]));
    const report={...current,round:history.length+1,changes,baselineChanges,testedPairs:results.length,roundStatus:results.at(-1)?.capped?'REJECTED_RETRY_LIMIT':results.length===100?'COMPLETE_300':!fourStatesTogether(current)?'SUPERSEDED_FOUR_STATES':current.retryCap!==retryCap?'SUPERSEDED_RETRY_CAP':'SUPERSEDED_PROCEDURE',summary:summarize(results),capEvidence:results.at(-1)?.capped?results.at(-1).rows.filter(x=>x.status==='FAILED_RETRY_LIMIT_'+retryCap):[]};
    const next=choose([...history,report],ids);report.nextDirection=next?{route:next.routeName,pressure:next.pressure,reason:next.reason}:null;add({type:'round',report});snapshot();
    console.log('ROUND '+JSON.stringify(report));continue;
   }
   const index=results.length+1,pair=await runPair(index,current.parameters);
   if(shuttingDown)break;
   if(pair.technical){
    add({type:'technical',id:current.id,index,error:pair.error,difficulty:pair.difficulty??null});snapshot();
    console.error('TECHNICAL '+JSON.stringify(pair));await terminate();
    if(technical>3)throw Error('Repeated technical failures at same pair; preserve checkpoint for later recovery');
    continue;
   }
   add({type:'pair',id:current.id,pair});snapshot();
   if(pair.capped)await terminate(); // No new pair is started after the first received cap.
   if(index%10===0)console.log('PAIR '+JSON.stringify({id:current.id,index}));
  }
 }
}finally{await terminate();j?.close();rmSync(model.temp,{recursive:true,force:true});}
