/** Actual authoritative P29 headless natural-flow harness. Isolated output; not a synthetic calendar simulation. */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile,rename,appendFile,readFile} from 'node:fs/promises';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {preferUnusedOpeningNames} from '../src/runtime/opening-name-memory.js';
import {prepareWorldSequenceWithStories,prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
import {rescueCardInventory} from '../src/runtime/rescue-card-state.js';
import {retrySemester} from '../src/runtime/retry-checkpoint.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {careerResult} from '../src/runtime/career.js';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf} from '../src/runtime/model.js';
import {boundaryKind,finishBeforeBoundary} from '../web/calendar-boundary-view.js';
import {calendarDay,gradeAt} from '../src/calendar/calendar.js';
import {studentAppearanceState} from '../src/runtime/student-appearance.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {academicState} from '../src/runtime/academics.js';
import {sourceFor} from '../simulation/phase21d-source.mjs';
import {retrySeedInputs} from '../simulation/phase21d-runner.mjs';
import {choiceIndex,chooseCard,MAX_RETRY_PER_SEMESTER} from '../simulation/phase21d-contract.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const [mode,out,d='normal',seedText='25025',previous]=process.argv.slice(2);
assert.ok(['prefix','day','baseline-day','fixture-day','fixture-point','full','baseline','resume'].includes(mode)&&out,'Usage: node scripts/verify-p29-career.mjs prefix|day|baseline-day|fixture-day|fixture-point|full|baseline|resume output-dir difficulty seed [prior-dir]');
const dir=resolve(out);
await mkdir(dir,{recursive:true,mode:0o700});
const source=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const git=(args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const pinned=source;
const candidateDiffSha256=createHash('sha256').update(git(['diff','--','src','web'])).digest('hex');
const seed=Number(seedText),difficulty=d,strategy='lowest';
const begun=performance.now(),ms=()=>Math.round(performance.now()-begun),cap=Number(process.env.P29_RUN_MS??(mode==='prefix'?180000:3600000));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const hash=value=>sha(JSON.stringify(value));
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,enableP29:!mode.startsWith('baseline')};
const write=async(name,data)=>{const p=resolve(dir,name);await writeFile(p+'.part',data,{mode:0o600});await rename(p+'.part',p);};
const trace=async(event,fields={})=>{const row={event,elapsedMs:ms(),peakRssKiB:process.resourceUsage().maxRSS,...fields};
 await appendFile(resolve(dir,'receipts.jsonl'),JSON.stringify(row)+'\n',{mode:0o600});console.log(JSON.stringify(row));};
const save=async(name,payload)=>{
 const bytes=encodeSave(payload);const reread=restoreSave(bytes);assert.deepEqual(reread,payload);
 await write(name,bytes);
 return {name,bytes:Buffer.byteLength(bytes),sha256:sha(bytes),verifiedBy:'unmodified restoreSave'};
};
const summerDays=new Set(['2027-07-19','2028-07-24']);
let aborted=false;
process.once('SIGTERM',()=>{aborted=true;});
const testOnly=(mode==='prefix'),dayOnly=['day','baseline-day','fixture-day'].includes(mode),pointOnly=mode==='fixture-point',prefixSteps=Number(process.env.P29_PREFIX_STEPS??120);
if(mode==='full'||mode==='baseline'){
 await writeFile(resolve(dir,'once.lock'),JSON.stringify({source,seed,difficulty,started:new Date().toISOString()}),{flag:'wx',mode:0o600});
}
let w0=null,resume=null,resumeRows=[],externalFixture=null;
if(mode==='resume'){
 const prior=previous?resolve(previous):resolve(dir,'../once');
 assert.notEqual(dir,prior,'Preserve immutable evidence from the prior segment');
 const run=JSON.parse(await readFile(resolve(prior,'once.lock'),'utf8').catch(error=>{
  if(error.code!=='ENOENT')throw error;
  return readFile(resolve(prior,'resume.lock'),'utf8');
 }));
 assert.deepEqual([run.seed,run.difficulty],[seed,difficulty]);
 assert.ok(run.source===source,
  'Checkpoint source commit differs; verify source lineage before resume');
 const raw=await readFile(resolve(prior,'last-verified.v3.json'));
 resumeRows=(await readFile(resolve(prior,'receipts.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
 const fingerprint=sha(raw);
 const attested=[...resumeRows].reverse().find(r=>r.sha256===fingerprint&&r.verifiedBy==='unmodified restoreSave');
 assert.ok(attested,'A genuinely validated prior v3 checkpoint is required');
 assert.ok(!resumeRows.some(r=>r.event==='sealed'||r.event==='finished'&&!['technical-stop','external-stop','bounded-stop'].includes(r.status)),
   'Cannot resume any finished or legally failed career');
 const payload=restoreSave(raw.toString());
 assert.equal(payload.world.identity.careerId,payload.opening.identity.careerId);
 if(attested.position)assert.deepEqual(payload.world.position,attested.position);
 if(attested.revision!==undefined)assert.equal(runtimeOf(payload.world).revision,attested.revision);
 assert.equal(payload.world.identity.attemptId,attested.attemptId??payload.world.identity.attemptId);
 await writeFile(resolve(dir,'resume.lock'),JSON.stringify({source,seed,difficulty,started:new Date().toISOString(),
  priorStarted:run.priorStarted??run.started,sha256:attested.sha256,revision:runtimeOf(payload.world).revision,
  steps:attested.steps??run.steps??0,retries:run.retries??0}),{flag:'wx',mode:0o600});
 resume={payload,attested,run,sourceBackup:resolve(prior,'last-verified.v3.json')};
}else if(mode==='fixture-day'||mode==='fixture-point'){
 const bytes=await readFile(resolve(previous));externalFixture={payload:restoreSave(bytes.toString()),sha256:sha(bytes),path:previous};
 w0=externalFixture.payload.world;
}else{
 w0=createIntegratedDirectOpening({seed,difficulty,subject:'數學',taipeiDate:'2026-12-13',
 careerKey:'p29-formal-'+seed+'-'+difficulty,teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 preferUnusedOpeningNames(w0,[]);
 assert.equal(w0.position.date,'2026-07-20');
}
let world=resume?.payload.world??w0,opening=resume?.payload.opening??externalFixture?.payload.opening??w0;
const activeTerm=retrySemester(world);
let attempt=[1].find(i=>world.identity.attemptId===createId('attempt',[world.identity.careerId,'29-natural',activeTerm,String(i)]))??0;
let steps=resume?.attested.steps??resume?.run.steps??0,retries=(resume?.run.retries??0)+resumeRows.filter(r=>r.event==='formal-retry').length;
let checkpoint=null,savedMonth=externalFixture?world.position.date.slice(0,7):null,current=null,completedPoint=null,status='technical-stop',failedAt=null;
const seenDay=new Set(),dailyUsed=new Map(),totalSpends={};
const inc=(target,key)=>target[key]=(target[key]??0)+1;
const types={};
const q=(c,operations,kind='routine')=>({id:createId('operation',[c.identity.attemptId,'21d',String(c.revision)]),
 actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,calendarContext:{kind},preconditions:[],operations});
const fallback=(c,s,choose)=>{
 const action=s.canResume?'resume':s.canNext?'next':s.confirmation?'confirm':s.choices.length?'select':s.canFinish?'finish':null;
 assert.ok(action,'Legacy story controls offer no legal continuation');
 return q(c,[{type:'story',eventId:s.eventId,action,optionId:action==='select'?s.choices[choose(s.eventId,s.choices.length)].id:null}],'formal-event');
};

function getBoundary(w){
 const r=runtimeOf(w),n=w.numeric.evolution.world;
 return {position:w.position,revision:r.revision,history:r.history.length,attemptId:w.identity.attemptId,
  numeric:w.numeric.receipts.length,randomHash:hash(w.random),cards:rescueCardInventory(w).count,
  rules:w.versions,abilities:n.player.abilities,states:n.teacherStates};
}
const checkTime=()=>{if(aborted||ms()>cap)throw Object.assign(Error('Bounded run stopped'),{code:'TIME_BUDGET'});};
let validationStage='opening';
try{
 if(resume){
  await trace('resume',{source,pinned,seed,difficulty,mode,priorValidatedCheckpoint:resume.attested.sha256,previousSource:resume.run.source,runtimeTree:git(['rev-parse',source+':src']),versionChange:resume.run.source!==source,...getBoundary(world)});
  const verified=await readFile(resume.sourceBackup);
  assert.equal(sha(verified),resume.attested.sha256);
  await write('last-verified.v3.json',verified);
  checkpoint={name:'last-verified.v3.json',bytes:verified.length,sha256:resume.attested.sha256,verifiedBy:'unmodified restoreSave'};
  await trace('checkpoint',{reason:'same-career-resume',steps,...getBoundary(world),...checkpoint});
  savedMonth=world.position.date.slice(0,7);
  if(!careerResult(world))resume.payload=null;
 }else{
  const roster=w0.numeric.evolution.world.classroom.studentIds;
  if(!externalFixture)assert.equal(roster.length,40);
  await trace('opening',{source,pinned,seed,difficulty,mode,fixture:externalFixture?{path:externalFixture.path,sha256:externalFixture.sha256}:null,strategy:'21-D lowest lawful eligible state; choice-v1; one retry per semester',openingRosterIds:roster,contract:3,...getBoundary(world)});
  if(externalFixture)checkpoint={name:externalFixture.path,sha256:externalFixture.sha256,verifiedBy:'unmodified restoreSave'};
  else checkpoint=await save('last-verified.v3.json',createSave(world,opening));
 }
 while(!careerResult(world)){
   checkTime();const b=world.position.date,term=retrySemester(world);
   let readReview=false,cutAfterExam=false;
   let narration=pendingPhase21dNarration(world),narrationPage=narration?.page??0;
   const commands=testOnly?[]:null;
   const next=async c=>{
    current={position:c.position,revision:c.revision};
    if(aborted||ms()>cap||c.completed||c.failed&&!c.specialAvg&&!c.panelReceiptId)return null;
    // Exit/reload the official readonly projection immediately after a review
    // or annual opening. All mandatory text pages are then separate commands.
    if(dayOnly&&c.position.date!==w0.position.date)return null;
    if(pointOnly&&completedPoint&&(c.position.date!==completedPoint.date||c.position.slotId!==completedPoint.slotId))return null;
    if(pointOnly&&c.position.date!==w0.position.date&&!completedPoint)return null;
    if(readReview||cutAfterExam||c.position.date!==b&&summerDays.has(c.position.date))return null;
    if(narration&&steps>90000)throw Error('Command budget exceeded');
    if(testOnly&&steps>=prefixSteps)return null;
    const choose=(id,n)=>choiceIndex(seed,attempt,c.position.date,id,n);
    if(c.specialAvg){
     const v=c.specialAvg;
     return {request:q(c,[v.page===9?{type:'phase20-avg-finish',sourceId:v.id}:{type:'phase20-avg-page',sourceId:v.id,direction:'next'}])};
    }
    if(c.panelReceiptId)return {request:q(c,[{type:'panel-settlement-read',receiptId:c.panelReceiptId}])};
    if(c.pendingReview){readReview=true;return {request:q(c,[{type:'read-semester-review',reviewId:c.pendingReview}])};}
    const inv=c.rescue;
    if(inv?.pendingUse)return {request:q(c,[{type:'rescue-card-ack',resultId:inv.pendingUse.resultId}])};
    if(inv?.supply.pending)return {request:q(c,[{type:'rescue-supply-ack',resultId:inv.supply.pending.resultId}])};
    if(narration){if(narrationPage>=narration.pages.length)return null;return {request:q(c,[{type:'phase21d-narration-page',sourceId:narration.sourceId,page:++narrationPage}])};}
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
    if(c.supplyDue)return {request:q(c,[{type:'rescue-supply-draw'}])};
    const state=chooseCard(strategy,c,dailyUsed.get(c.position.date)??0,totalSpends);
    if(state){inc(totalSpends,state);dailyUsed.set(c.position.date,(dailyUsed.get(c.position.date)??0)+1);return {request:q(c,[{type:'rescue-card-use',state}])};}
    if(c.appearance?.request)return {request:c.appearance.request};
    const pnext=planProgression(c);
    if(!pnext.request)throw Object.assign(Error('Formal controller stopped: '+pnext.status),{code:'FORMAL_NO_PROGRESS'});
    const day=calendarDay(c.position.date,gradeAt(c.position.date,c.plan.startYear),c.plan.calendarVersion);
    return {request:boundaryKind(c.position,c.plan,day,pnext.request)?finishBeforeBoundary(pnext.request,day.slots.at(-1)):pnext.request};
   };

   const limited=!!narration;
   const result=await prepareWorldSequenceWithStories(world,async c=>{
     const step=await next(c);if(step){
       if(c.position.date==='2029-01-22'&&c.position.slotId==='private'&&!c.slotComplete&&
          step.request.operations.some(o=>['school-action','finish-slot'].includes(o.type)))cutAfterExam=true;
       if(++steps>90000)throw Error('Command budget exceeded');
       for(const op of step.request.operations){inc(types,op.type);if(pointOnly&&op.type==='p29-complete')completedPoint={...c.position};}commands?.push(step);}
     return step;
   },{headless:true,progressionOptions:policy,retryOpening:opening,limit:513,returnAt:limited?narration.pages.length-narration.page:512});
   if(testOnly){
     let reference=world;
     for(const [i,step] of commands.entries()){
       const tx=prepareWorldOperation(reference,step.request,{tgSource:step.source??null});reference=tx.world;
       assert.deepEqual(tx.receipt,result.receipts[i]);
     }
     assert.deepEqual(reference,result.world,'Indexed and ordinary formal worlds differ');
   }
   const rows=runtimeOf(result.world).history.slice(runtimeOf(world).history.length);
   world=result.world;if(result.checkpoint){opening=world;attempt=0;seenDay.clear();}
   for(const row of rows)if(['semester-review','semester-review-read','annual-success','annual-failure','retry','rescue-card-use',
    'rescue-annual-award','transition-school-year','graduation','cohort-completion','career-completion'].includes(row.type))
     await trace('formal-receipt',{type:row.type,id:row.id,operationId:row.operationId,at:row.at,digest:hash(row),term});
   if(pointOnly&&completedPoint&&(world.position.date!==completedPoint.date||world.position.slotId!==completedPoint.slotId)){
     checkpoint=await save('last-verified.v3.json',createSave(world,opening));status='point-pass';break;
   }
   if(pointOnly&&world.position.date!==w0.position.date)throw Error('No P29 in targeted date');
   if(dayOnly&&world.position.date!==w0.position.date){
     if(!externalFixture)assert.equal(types['p29-complete']??0,policy.enableP29?1:0);
     else assert.ok((types['p29-complete']??0)<=1);
     checkpoint=await save('last-verified.v3.json',createSave(world,opening));status='day-pass';break;
   }
   if(testOnly&&steps===prefixSteps){
     assert.ok(types['p29-complete'],'Prefix did not complete an authoritative P29 appearance');
     checkpoint=await save('last-verified.v3.json',createSave(world,opening));status='prefix-pass';break;
   }
   const gsatExam=rows.find(h=>h.type==='academic'&&h.data.input.node==='gsat-exam');
   if(gsatExam){
     const a=academicState(world).entrance;
     await trace('formal-gsat',{id:gsatExam.id,operationId:gsatExam.operationId,policy:gsatExam.data.input.gsatRosterPolicy,
      at:gsatExam.at,registeredSitting:a.gsatSittingIds?.length,receiptSha256:hash(gsatExam),...getBoundary(world)});
   }
   if(gsatExam||result.checkpoint||world.position.date.slice(0,7)!==savedMonth||careerResult(world)||aborted||ms()>cap){
     const report=await save('last-verified.v3.json',createSave(world,opening));checkpoint=report;savedMonth=world.position.date.slice(0,7);
     await trace('checkpoint',{reason:result.checkpoint?'semester-opening':'month-or-June',steps,...getBoundary(world),...report});
   }
   checkTime();
   const failure=failureResult(world);
   if(failure&&!pendingPhase20Avg(world)){
      checkpoint=await save('last-verified.v3.json',createSave(world,opening));
      if(testOnly||attempt>=MAX_RETRY_PER_SEMESTER){status='game-failure';failedAt={id:failure.id,at:failure.at,kinds:failure.data.kinds};break;}
      ++attempt;++retries;seenDay.clear();dailyUsed.clear();
      const attemptId=createId('attempt',[world.identity.careerId,'29-natural',term,String(attempt)]);
      world=forkWorldAttempt(opening,{attemptId,seeds:retrySeedInputs(opening,seed,term,attempt),failureId:failure.id,
        failedAttemptId:world.identity.attemptId,schoolYearId:world.position.schoolYearId,expectedRevision:runtimeOf(world).revision},world);
      checkpoint=await save('last-verified.v3.json',createSave(world,opening));
      await trace('formal-retry',{term,attempt,receipt:runtimeOf(world).commits.at(-1).id,...getBoundary(world),...checkpoint});continue;
   }
   assert.ok(result.receipts.length,'No accepted formal command in chunk');
 }

 if(careerResult(world)){
   assert.equal(world.position.date,'2029-06-29');
   checkpoint=await save('graduation.v3.json',createSave(world,opening));
   status='graduation-pass';
 }
}catch(error){
 failedAt={name:error.name,code:error.code??null,message:error.message,stage:validationStage,attempted:current,
  lastValidatedChunk:getBoundary(world),stack:error.stack?.split('\n').slice(0,7)};
 console.error(error);
 if(error.code==='TIME_BUDGET')status='bounded-stop';
}
const journal=studentAppearanceState(world);
const appearanceRows=runtimeOf(world).history.filter(row=>row.type==='student-appearance-v1'&&row.data.phase==='completed').map(row=>({date:row.at.date,slot:row.at.slotId,...row.data}));
const result={status,mode,source,candidateDiffSha256,seed,difficulty,strategy,steps,retries,types,failedAt,checkpoint,elapsedMs:ms(),
 peakRssKiB:process.resourceUsage().maxRSS,...getBoundary(world),journal,appearanceRows};
await write('result.json',JSON.stringify(result,null,2)+'\n');
await trace('finished',{...result,journal:undefined,appearanceRows:undefined});
if(!['graduation-pass','prefix-pass','day-pass','point-pass'].includes(status))process.exitCode=2;
