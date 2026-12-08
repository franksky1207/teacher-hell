/** 19-F bounded, resumable formal-transaction verification.
 * Coverage counts only cases that execute the existing legal transactions.
 * Seed scouting is read-only; the passing seed is recreated and redrawn.
 * A date-isolated legal fixture is not a claimed continuous career. */
import assert from 'node:assert/strict';
import {readFile,appendFile,readdir,writeFile,rename} from 'node:fs/promises';
import {appendFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createId} from '../src/contracts/foundation.js';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {runtimeOf} from '../src/runtime/model.js';
import {prepareWorldOperation,prepareWorldSequence,forkWorldAttempt} from '../src/runtime/transactions.js';
import {calendarDay,careerRange,yearData} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {pCandidates,pDay,pActiveStudents} from '../src/runtime/p-career.js';
import {pDrawRecord,currentPCareerStory} from '../src/runtime/p-career-state.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {nextProgression,planProgression,progressionContext} from '../src/runtime/progression.js';
import {tgCurrentCareerReservation,tgCareerStatus,tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {drawTgCareerResult,loadTgCareerResultSource,planTgCareerResult} from '../src/runtime/tg-career-result.js';
import {targetRecord} from '../src/changes/targets.js';
import {loadTGCareerAvg,projectTGCareerAvg,tgCareerInteractionHandoff,tgCareerPresentationKey} from '../web/tg-career-view.js';
import {tgFormalExposureCounts,tgCastingContext} from '../src/runtime/tg-career-casting.js';
import {createRandom} from '../src/numeric/random.js';
import {planTgDraw} from '../src/runtime/tg-draw.js';
import {TG_ACTIVE_QUALIFICATIONS,buildTgCareerEligibility} from '../src/runtime/tg-eligibility.js';
import {academicAt} from '../test/support/senior-academic.js';
import {seniorQualificationWorld,qualificationDates} from './verify-19f-senior-context.mjs';
import {transferQualificationWorld,TRANSFER_FROM,FORMER_FROM} from './verify-19f-transfer-context.mjs';
import {rankingQualificationWorld} from './verify-19f-exam-context.mjs';
import {eventWorld} from '../test/support/event-fixtures.js';
import {loadPCareerStory,projectPCareerStory,makePCareerStoryRequest} from '../web/p-career-view.js';
import {renderStoryView} from '../web/story-view.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {initializeSemesterReviews,pendingSemesterReview} from '../src/runtime/reviews.js';

const base=new URL('../',import.meta.url),{start,end}=careerRange(2026);
const args=process.argv.slice(2),option=name=>args[args.indexOf(name)+1];
let baselineFixture;
// All consumers pass this immutable fixture to an API that copies it.
const root=()=>baselineFixture??=eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'});
const opening=(careerKey,seed=75)=>createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey});
const fetcher=async url=>{url=new URL(url);url.search='';return new Response(await readFile(url));};
const command=(w,op,calendarContext='formal-event')=>({id:createId('operation',[w.identity.attemptId,'19F',String(runtimeOf(w).revision),op.type]),
 attemptId:w.identity.attemptId,actorId:w.identity.playerId,expectedRevision:runtimeOf(w).revision,preconditions:[],
 calendarContext:{kind:calendarContext},operations:[op]});
const apply=(w,op,kind)=>prepareWorldOperation(w,command(w,op,kind)).world;

export function inventory(){
 const out={T:0,G:0,P1:0,P2:0,P3:0,P4:0,P5:0},reach=new Map(),ids=new Set(),missingQualification=[];
 for(const row of TG_CAREER_CATALOG){
  assert.ok(!ids.has(row.id));ids.add(row.id);out[row.type]++;
  assert.match(row.sha256,/^[0-9a-f]{64}$/);
  if(TG_ACTIVE_QUALIFICATIONS[row.id]?.sha256!==row.sha256)missingQualification.push(row.id);
 }
 for(const row of P_CAREER_STORIES){assert.ok(!ids.has(row.id));ids.add(row.id);out[row.category]++;assert.match(row.sha256,/^[0-9a-f]{64}$/);}
 assert.equal(ids.size,3006);
 const roster=pActiveStudents(root());
 for(let date=start;date<=end;date=addDays(date,1)){
  const day=pDay(date);
  if(!day.category.startsWith('P')||day.category==='P2'&&date!==day.window.first)continue;
  for(const c of pCandidates(day,P_CAREER_STORIES,[],roster)){
   if(!reach.has(c.story.id))reach.set(c.story.id,[]);
   reach.get(c.story.id).push({date,slots:c.slots});
  }
 }
 return {out,reach,missingQualification};
}

// The real first-autumn retry checkpoint cannot back a date-isolated spring case.
const early=(date)=>date<=yearData(2027).winterFinal;
function seedCase(date,number){
 const key='19F-P:'+number;
 return early(date)?createId('attempt',[key,'1']):createId('attempt',['19F-P',String(number)]);
}

function findPSeed(wanted,proof,scoutCache,limit){
 for(const {date} of proof){
  let cache=scoutCache.get(date);
  if(!cache){
   const startWorld=academicAt(early(date)?opening('19F-P-scout'):root(),date,pDay(date).firstSlot);
   cache={scout:apply(startWorld,{type:'p-adopt'}),next:0,byStory:new Map()};
   scoutCache.set(date,cache);
  }
  if(cache.byStory.has(wanted.id))return {date,number:cache.byStory.get(wanted.id)};
  for(;cache.next<limit;){
   const number=cache.next++,attemptId=seedCase(date,number);
   // This read-only proposal is never written to history. The case below
   // recreates the seed in a real opening and executes the real P draw.
   const view={...cache.scout,identity:{...cache.scout.identity,attemptId}};
   const result=pDrawRecord(view).plan;
   if(result.storyId&&!cache.byStory.has(result.storyId))cache.byStory.set(result.storyId,number);
   if(result.storyId===wanted.id)return {date,number};
  }
 }
 return null;
}
async function playPCareer(meta,{date,number}){
 const first=pDay(date).firstSlot,c=early(date)?opening('19F-P:'+number):null;
 const home=c??forkWorldAttempt(root(),{attemptId:seedCase(date,number),
  seeds:{settlement:75,streams:Object.fromEntries(Object.keys(root().random).map(k=>[k,75]))}});
 let w=academicAt(home,date,first);
 w=apply(w,{type:'p-adopt'});
 w=apply(w,{type:'p-draw'});
 const draw=runtimeOf(w).history.findLast(h=>h.type==='p-career-draw').data.plan;
 assert.equal(draw.storyId,meta.id,'effective official draw did not replay the seed');
 assert.equal(draw.storySha256,meta.sha256);
 assert.equal(w.identity.attemptId,seedCase(date,number));
 w=academicAt(w,date,draw.interlude?.beforeSlot??draw.startSlot);
 const story=await loadPCareerStory(base,meta,{fetcher});
 const visits=new Set(),states=w.numeric.receipts.length;
 const officialSlot=w.position.slotId;
 for(let i=0;i<meta.pageCount;i++){
  const record=currentPCareerStory(w);
  assert.equal(record.page,i);
  assert.equal(record.storyId,meta.id);
  assert.equal(w.position.date,date);
  assert.equal(w.position.slotId,officialSlot);
  assert.equal(w.numeric.receipts.length,states);
  const {view}=projectPCareerStory(w,story,record);
  assert.match(renderStoryView(view),/story-reader/);
  visits.add(i);
  const request=makePCareerStoryRequest(w,record,i===meta.pageCount-1?'finish':'next');
  const result=prepareWorldOperation(w,request);
  if(i===meta.pageCount-1)assert.ok(prepareWorldOperation(result.world,request).duplicate);
  w=result.world;
 }
 assert.equal(w.position.date,date);
 assert.ok(currentPCareerStory(w).completed);
 assert.equal(currentPCareerStory(w).page,meta.pageCount-1);
 assert.throws(()=>makePCareerStoryRequest(w,currentPCareerStory(w),'finish'),/沒有可操作/);
 const settles=['P3','P4','P5'].includes(meta.category);
 assert.equal(w.numeric.receipts.length-states,Number(settles));
 if(settles){
  const receipt=w.numeric.receipts.at(-1);
  const raw=JSON.parse(receipt.request).operation.raw;
  assert.deepEqual(raw,meta.teacherDelta);
  for(const [name,delta] of Object.entries(raw))assert.equal(receipt.pTeacherState.after[name],Math.min(100,Math.max(0,receipt.pTeacherState.before[name]+delta)));
 }else assert.equal(pendingPanelSettlement(w),null);
 const restored=restoreSave(encodeSave(createSave(w,c))).world;
 assert.deepEqual(restored.numeric,w.numeric);
 assert.deepEqual(restored.random,w.random);
 assert.deepEqual(currentPCareerStory(restored),currentPCareerStory(w));
 return {id:meta.id,category:meta.category,sha:meta.sha256,date,slot:officialSlot,number,pages:visits.size,receipt:settles,
  validDraw:true,saved:true,replayRejected:true,status:'pass'};
}

async function runtimeFingerprint(){
 const hash=createHash('sha256');
 const tree=await Promise.all(['src','web'].map(async dir=>{
  const files=await readdir(new URL(dir+'/',base),{recursive:true});
  return files.filter(f=>/\.(?:js|css|html)$/.test(f)&&!f.startsWith('assets/')).map(f=>dir+'/'+f);
 }));
 for(const path of tree.flat().sort()){hash.update(path+'\0');hash.update(await readFile(new URL(path,base)));hash.update('\0');}
 return hash.digest('hex');
}
const fingerprint=await runtimeFingerprint();
const {out,reach,missingQualification}=inventory();
console.log(JSON.stringify({fingerprint,catalog:out,expectedResults:{T:out.T*8,G:out.G*4},pEligibleOnCalendar:reach.size,
 missingTgQualification:missingQualification,meaning:'Inventory and candidacy only; not a completed transaction'}));
if(args.includes('--p')){
 const filter=option('--p');
 const limit=args.includes('--seed-limit')?Number(option('--seed-limit')):10000;
 assert.ok(Number.isInteger(limit)&&limit>0&&limit<=100000);
 const save=args.includes('--out')?option('--out'):null;
 const seeds=new Map(),selection=P_CAREER_STORIES.filter(row=>filter==='all'||filter.includes(',')&&filter.split(',').includes(row.id)||row.id===filter||row.category===filter);
 assert.ok(selection.length,'Unknown P scope');
 const done=new Set();
 if(save){try{for(const line of (await readFile(save,'utf8')).split('\n').filter(Boolean)){const row=JSON.parse(line);if(row.status==='pass'&&row.fingerprint===fingerprint&&selection.some(x=>x.id===row.id&&x.sha256===row.sha))done.add(row.id);}}catch(error){if(error.code!=='ENOENT')throw error;}}
 let fail=0,pass=0,pending=0;
 for(const row of selection){
  if(done.has(row.id)){pass++;continue;}
  let evidence;
  try{
   const found=findPSeed(row,reach.get(row.id)??[],seeds,limit);
   evidence=found?await playPCareer(row,found):{id:row.id,sha:row.sha256,status:'unexecuted',reason:'no legal seed witness in bounded run'};
  }catch(e){evidence={id:row.id,sha:row.sha256,status:'fail',reason:String(e.message),stack:e.stack?.split('\n').slice(0,4)};}
  if(evidence.status==='pass')pass++;else if(evidence.status==='fail')fail++;else pending++;
  const line=JSON.stringify({fingerprint,...evidence});if(save)await appendFile(save,line+'\n');console.log(line);
 }
 console.log(JSON.stringify({selection:filter,pass,fail,unexecuted:pending}));
 if(fail||pending)process.exitCode=1;
}

async function tgFixture(id,seed){
 const kind=id.startsWith('T')?'T':'G',c=opening(kind==='T'?'19B-fixed-4':'19B-fixed-2',seed);
 if(kind==='T'){
  let w=c;
  for(let i=0;i<5&&!tgCurrentCareerReservation(w);i++)w=prepareWorldOperation(w,nextProgression(w,{enableTGCareer:true}).request).world;
  const r=tgCurrentCareerReservation(w);
  return r?.storyId===id?{c,w,r}:null;
 }
 const initialized=prepareWorldOperation(c,nextProgression(c).request).world;
 for(const date of ['2026-11-09','2026-11-16','2026-11-23']){
  const startWorld=academicAt(initialized,date,'early');
  const found=tgDrawRecord(startWorld).selected.find(x=>x.storyId===id);
  if(found){
   const w=academicAt(apply(startWorld,{type:'tg-career-draw'}),date,found.slotId);
   const r=tgCurrentCareerReservation(w);assert.equal(r.storyId,id);
   return {c,w,r};
  }
 }
 return null;
}
async function playTgCareer({c,w,r,returnWorld=false},handle,optionId,expectedBranch){
 const compiled=await loadTGCareerAvg(base,r,{fetcher});
 const seen=(world,confirmed,group)=>group.flatMap((_,page)=>{
  const view=projectTGCareerAvg(world,compiled,r,{page},confirmed);
  assert.match(renderStoryView(view.view),/story-reader/);
  return view.evidence?[view.evidence]:[];
 });
 const transact=(world,op)=>prepareWorldOperation(world,command(world,{...op,storyId:r.storyId}),{tgSource:handle});
 w=transact(w,{type:'tg-career-start'}).world;
 const idsBefore=Object.keys(w.numeric.evolution.world.people).sort();
 const verifiedLock=runtimeOf(w).history.findLast(h=>h.type==='tg-career-draw'&&h.at.date===r.date);
 assert.ok(verifiedLock?.data.selected.some(row=>row.storyId===r.storyId&&row.slotId===r.slotId));
 const attemptId=w.identity.attemptId;
 const retry=runtimeOf(w).history.findLast(h=>h.type==='retry'&&h.attemptId===attemptId);
 const retryInput=retry&&runtimeOf(w).commits.find(c=>c.id===retry.operationId);
 const attemptSeed=retryInput?JSON.parse(retryInput.request).seeds?.streams?.events:null;
 const beforeRandom=w.random.events,proof=tgCareerInteractionHandoff(w,compiled,r,seen(w,null,compiled.pages));
 const expected=planTgCareerResult(w,r,handle,optionId,beforeRandom);
 assert.equal(expected.status,'ready',JSON.stringify(expected.unresolved));
 assert.equal(expected.result.resultId,expectedBranch);
 const confirm=command(w,{type:'tg-career-confirm',storyId:r.storyId,optionId,pages:proof.pages});
 let checked=prepareWorldOperation(w,confirm,{tgSource:handle});
 const previousExposure=tgFormalExposureCounts(w);w=null;
 assert.ok(prepareWorldOperation(checked.world,confirm).duplicate);
 assert.equal(pendingPanelSettlement(checked.world),null,'did not defer notice to the end');
 let committed=restoreSave(encodeSave(createSave(checked.world,c))).world;
 const receiptIds=checked.receipt.numericReceiptIds,phase=tgCareerStatus(committed,r);checked=null;
 assert.equal(phase.confirmed.resultId,expectedBranch);
 assert.equal(phase.confirmed.optionId,optionId);
 assert.deepEqual(Object.keys(committed.numeric.evolution.world.people).sort(),idsBefore);
 const stateReceipt=committed.numeric.receipts.find(q=>receiptIds.includes(q.id)&&q.tgTeacherState);
 assert.deepEqual(JSON.parse(stateReceipt.request).operation.raw,expected.states);
 for(const [name,delta] of Object.entries(expected.states))
  assert.equal(stateReceipt.tgTeacherState.after[name],Math.min(100,Math.max(0,stateReceipt.tgTeacherState.before[name]+delta)));
 const effect=runtimeOf(committed).history.find(h=>h.operationId===confirm.id&&h.type==='effect'&&h.data.changes.length);
 assert.deepEqual(effect?.data.changes??[],expected.changes);
 for(const obs of effect?.data.observed??[]){
  const delta=expected.changes.find(x=>x.code===obs.code&&x.target.kind===obs.target.kind&&x.target.id===obs.target.id).delta;
  assert.equal(obs.after,Math.min(100,Math.max(0,obs.before+delta)));
  assert.equal(targetRecord(committed.numeric.evolution.world,obs.target)[obs.code],obs.after);
 }
 const fact=runtimeOf(committed).facts.find(f=>f.eventId===phase.eventId&&f.data.type==='tg-formal-outcome');
 assert.equal(fact.description,expected.result.authored.consequence);
 assert.equal(fact.data.resultId,expectedBranch);
 assert.deepEqual(committed.random.events,expected.result.randomAfter);
 if(r.type==='G')assert.deepEqual(committed.random.events,beforeRandom);
 const init=compiled.resultPages[Number(expectedBranch.slice(1))-1],presented={...phase.confirmed,reservationKey:tgCareerPresentationKey(committed,r)};
 const resultProof=tgCareerInteractionHandoff(committed,compiled,r,seen(committed,presented,init),{confirmed:presented});
 const finish=command(committed,{type:'tg-career-finish',storyId:r.storyId,pages:resultProof.pages});
 const after=prepareWorldOperation(committed,finish,{tgSource:handle}).world;
 assert.ok(prepareWorldOperation(after,finish).duplicate);
 assert.equal(tgCurrentCareerReservation(after),null);
 assert.deepEqual(after.numeric,committed.numeric);
 assert.deepEqual(after.position,committed.position);
 committed=null;
 const afterExposure=tgFormalExposureCounts(after);
 for(const id of new Set([...proof.pages,...resultProof.pages].map(p=>p.id)))assert.equal(afterExposure.get(id),(previousExposure.get(id)??0)+1);
 const pending=pendingPanelSettlement(after);
 const final=pending?apply(after,{type:'panel-settlement-read',receiptId:pending.receiptId},'routine'):after;
 const restored=restoreSave(encodeSave(createSave(final,c))).world;
 assert.equal(tgCurrentCareerReservation(restored),null);
 assert.equal(pendingPanelSettlement(restored),null);
 assert.deepEqual(restored.numeric,after.numeric);
 assert.deepEqual(restored.position,after.position);
 assert.deepEqual(restored.random,after.random);
 return {id:r.storyId,type:r.type,sha:r.sourceSha256,status:'pass',date:r.date,slot:r.slotId,optionId,result:expectedBranch,
  openingPages:compiled.pages.length,resultPages:init.length,pinnedRoleCount:Object.keys(r.bindings).length,
  randomBefore:beforeRandom,randomAfter:expected.result.randomAfter,receipt:true,saved:true,completed:true,pinnedBindings:r.bindings,
  attemptId,attemptSeed,drawLockOperationId:verifiedLock.operationId,drawLockInputSlot:verifiedLock.at.slotId,...(returnWorld?{world:restored}:{})};
}
if(args.includes('--tg-replay-held')){
 const file=option('--tg-replay-held'),bytes=await readFile(file),fixtureSha=createHash('sha256').update(bytes).digest('hex');
 const restored=restoreSave(bytes.toString('utf8')),w=restored.world;
 const r=tgCurrentCareerReservation(w);
 assert.ok(r,'A source-verified native reservation is required');
 const lock=runtimeOf(w).history.findLast(row=>row.type==='tg-career-draw'&&row.at.date===r.date);
 assert.equal(lock?.at.slotId,pDay(r.date).firstSlot,'Do not count a post-entry synthetic day lock');
 assert.ok(lock.data.selected.some(row=>row.storyId===r.storyId&&row.slotId===r.slotId),'No committed formal selection');
 const source=await loadTgCareerResultSource({storyId:r.storyId,type:r.type,sourceSha256:r.sourceSha256},path=>readFile(new URL(path,base)));
 const out=option('--out'),done=new Set();
 assert.ok(out,'A proof output path is required');
 try{for(const line of (await readFile(out,'utf8')).split('\n').filter(Boolean)){
  const row=JSON.parse(line);
  if(row.fingerprint===fingerprint&&row.id===r.storyId&&row.sha===r.sourceSha256&&row.status==='pass')done.add(row.result);
 }}catch(error){if(error.code!=='ENOENT')throw error;}
 for(const optionId of 'ABCD'){
  const result=drawTgCareerResult(source,optionId,w.random.events).resultId;
  if(done.has(result))continue;
  const evidence=await playTgCareer({c:restored.opening??null,w,r},source,optionId,result);
  const row={fingerprint,...evidence,fixture:'persisted-native-held-reservation',fixtureSha};
  await appendFile(out,JSON.stringify(row)+'\n');done.add(result);
  console.log(JSON.stringify(row));
 }
 console.log(JSON.stringify({id:r.storyId,completedNativeBranches:[...done].sort()}));
}
/** Preparation only: ordinary, source-verified story commands so exposure
 * and RNG come from genuine results. Unlike playTgCareer, these earlier
 * scenes are not counted as target evidence and need no redundant replay
 * assertions between every preparatory transaction. */
async function playPreludeCareer(w,r,optionId){
 const source=await loadTgCareerResultSource({storyId:r.storyId,type:r.type,sourceSha256:r.sourceSha256},path=>readFile(new URL(path,base)));
 const compiled=await loadTGCareerAvg(base,r,{fetcher});
 const transact=(world,op)=>prepareWorldOperation(world,command(world,{...op,storyId:r.storyId}),{tgSource:source}).world;
 const evidence=(world,confirmed,group)=>group.flatMap((_,page)=>{
  const p=projectTGCareerAvg(world,compiled,r,{page},confirmed);
  return p.evidence?[p.evidence]:[];
 });
 w=transact(w,{type:'tg-career-start'});
 const openingProof=tgCareerInteractionHandoff(w,compiled,r,evidence(w,null,compiled.pages));
 w=transact(w,{type:'tg-career-confirm',optionId,pages:openingProof.pages});
 const phase=tgCareerStatus(w,r),confirmed={...phase.confirmed,reservationKey:tgCareerPresentationKey(w,r)};
 const resultPageGroup=compiled.resultPages[Number(confirmed.resultId.slice(1))-1];
 const resultProof=tgCareerInteractionHandoff(w,compiled,r,evidence(w,confirmed,resultPageGroup),{confirmed});
 w=transact(w,{type:'tg-career-finish',pages:resultProof.pages});
 const notice=pendingPanelSettlement(w);
 return notice?apply(w,{type:'panel-settlement-read',receiptId:notice.receiptId},'routine'):w;
}
if(args.includes('--tg-build-exposure-prefix')){
 const wanted=option('--tg-build-exposure-prefix');
 const resume=args.includes('--resume-exposure')?restoreSave(await readFile(option('--resume-exposure'),'utf8')).world:null;
 let w=resume??(args.includes('--with-real-reviews')?initializeSemesterReviews(structuredClone(root())):root()),plays=0,days=0;
 const from=resume?addDays(resume.position.date,1):'2027-09-01',stop='2028-07-17';
 for(let date=from;date<stop;date=addDays(date,1)){
  if(pDay(date).category!=='TG')continue;
  w=academicAt(w,date,pDay(date).firstSlot);
  w=apply(w,{type:'tg-career-draw'});
  const lock=runtimeOf(w).history.findLast(h=>h.type==='tg-career-draw').data;
  for(const picked of lock.selected){
   w=academicAt(w,date,picked.slotId);
   const r=tgCurrentCareerReservation(w);
   if(!r)continue;
   w=await playPreludeCareer(w,r,'A');plays++;
  }
  days++;
  const counts=tgFormalExposureCounts(w);
  const unseen=w.numeric.evolution.world.classroom.studentIds.filter(id=>!counts.get(id));
  console.log(JSON.stringify({date,days,plays,unseen:unseen.length}));
  if(args.includes('--exposure-progress')&&(days%2===0||unseen.length===0)){
   const file=option('--exposure-progress');
   await writeFile(file+'.tmp',encodeSave(createSave(w,null)));await rename(file+'.tmp',file);
  }
  if(unseen.length===0){await writeFile(wanted,encodeSave(createSave(w,null)));break;}
 }
}
function tgAttempt(date,k){return createId('attempt',['19F-TG',date,String(k)]);}
function tgForecastRandom(attemptId){
 // Only predict seed addresses in the harness, never inject a day lock.
 // The actual official operation below must reproduce both draw and seed.
 let seed=0x811c9dc5;
 for(const c of 'TG-career-v1:'+attemptId)seed=Math.imul(seed^c.codePointAt(0),0x01000193);
 return createRandom(seed>>>0);
}
let warmRetryAnchor=null,warmPrefixDigest=null;
if(args.includes('--native-retry-anchor')){
 const bytes=await readFile(option('--native-retry-anchor'));
 warmPrefixDigest=createHash('sha256').update(bytes).digest('hex');
 warmRetryAnchor=restoreSave(bytes.toString('utf8')).world;
}
if(args.includes('--warm-retry-prefix')){
 const bytes=await readFile(option('--warm-retry-prefix'));
 warmPrefixDigest=createHash('sha256').update(bytes).digest('hex');
 const supplied=restoreSave(bytes.toString('utf8')).world;
 const camp=yearData(runtimeOf(supplied).plan.startYear+2).summerCamp,prior=addDays(camp,-1);
 let cp=academicAt(supplied,prior);
 for(let i=0;i<8&&cp.position.date===prior;i++){
  const ctx=progressionContext(cp,{enableTGCareer:true}),next=planProgression(ctx);
  assert.equal(next.status,'action');
  // Date-isolated fixtures deliberately have no full-year extension.
  // All standard semester-checkpoint, journal and actual time-entry
  // requirements still apply; never use this path in a real career.
  if(next.request.operations[0].type==='transition-school-year'){
   assert.ok(ctx.slotComplete&&!cp.extensions['teacher-hell/annual-observations']);
   next.request.operations=[{type:'advance-time',planId:ctx.plan.id,steps:1}];
  }
  cp=prepareWorldOperation(cp,next.request).world;
 }
 assert.equal(cp.position.date,camp);
 warmRetryAnchor=academicAt(cp,camp);
}
if(args.includes('--save-native-anchor')){
 assert.ok(warmRetryAnchor,'Need a real validated date-isolated retry anchor');
 await writeFile(option('--save-native-anchor'),encodeSave(createSave(warmRetryAnchor,null)));
}
const usedTgIds=w=>runtimeOf(w).history.filter(h=>h.type==='tg-career-draw').flatMap(h=>h.data.selected.map(s=>s.storyId));
function tgFork(date,k,eventSeed,academicSeed=75,warm=false){
 const o=warm?warmRetryAnchor:root(),attemptId=tgAttempt(date,k);
 assert.ok(o,'Warm forecast requires the exact registered retry fixture');
 return forkWorldAttempt(o,{attemptId,seeds:{settlement:75,streams:Object.fromEntries(Object.keys(o.random).map(key=>[key,key==='events'?eventSeed:key==='academics'?academicSeed:75]))}});
}

if(args.includes('--tg-warm-scout')){
 const seedFresh=args.includes('--native-retry-seed');
 const nativeSeed=seedFresh?Number(option('--native-retry-seed')):null;
 const nativeAddress=args.includes('--native-draw-address')?Number(option('--native-draw-address')):0;
 let w=seedFresh?tgFork(warmRetryAnchor.position.date,nativeAddress,nativeSeed,75,true):restoreSave(await readFile(option('--tg-warm-scout'),'utf8')).world;
 const until=option('--until'),target=new Set(option('--scout-ids').split(','));
 const out=args.includes('--out')?option('--out'):null,done=new Set();
 const rolling=args.includes('--rolling');
 const rollStart=args.includes('--roll-start')?option('--roll-start'):'2029-02-26';
 const sampleChoice=args.includes('--sample-choice')?option('--sample-choice'):'A';
 const firstWitness=args.includes('--witness-first');
 assert.ok('ABCD'.includes(sampleChoice)&&sampleChoice.length===1);
 const completedAnchor=w.position.date;
 let date=rollStart>completedAnchor?rollStart:addDays(completedAnchor,1),anchor=w;
 const isDone=id=>firstWitness?[...done].some(key=>key.startsWith(id+'|')):Array.from({length:id.startsWith('T')?8:4},(_,i)=>done.has(id+'|R'+(i+1))).every(Boolean);
 const allDone=()=>[...target].every(isDone);
 const preludeLimit=args.includes('--no-event-prelude-limit')?Number(option('--no-event-prelude-limit')):0;
 assert.ok(Number.isInteger(preludeLimit)&&preludeLimit>=0&&preludeLimit<=16);
 function* nativePreludes(prior,targetDate){
  yield {prior,dates:[]};
  if(!preludeLimit)return;
  const dates=[];
  for(let d=addDays(prior.position.date,1);d<targetDate&&dates.length<preludeLimit;d=addDays(d,1)){
   const day=pDay(d);
   if(day.category!=='TG')continue;
   const slot=calendarDay(d,3,runtimeOf(prior).plan.calendarVersion).slots.find(slot=>slot.id===day.firstSlot);
   if(!slot||slot.protected)continue;
   const at=academicAt(prior,d,slot.id),forecast=tgDrawRecord(at);
   // Complete no hidden story here. This real empty day lock is a legal
   // dated branch variant, not an invented attempt seed or result.
   if(forecast.selected.length)continue;
   prior=apply(at,{type:'tg-career-draw'});
   assert.deepEqual(runtimeOf(prior).history.findLast(x=>x.type==='tg-career-draw').data,forecast);
   dates.push(d);yield {prior,dates:dates.slice()};
  }
 }
 if(out){try{for(const line of (await readFile(out,'utf8')).split('\n').filter(Boolean)){
  const row=JSON.parse(line);if(row.fingerprint===fingerprint&&row.status==='pass'&&target.has(row.id)&&TG_ACTIVE_QUALIFICATIONS[row.id]?.sha256===row.sha)
   done.add(row.id+'|'+row.result);
 }}catch(error){if(error.code!=='ENOENT')throw error;}}
 async function scan(last,prior){
  for(;date<=last&&date<=until;date=addDays(date,1)){
   if(out&&allDone())break;
   const day=pDay(date);
   if(day.category!=='TG')continue;
   const at=academicAt(prior,date,day.firstSlot);
   const {candidates}=buildTgCareerEligibility(at,TG_CAREER_CATALOG.filter(row=>target.has(row.id)),{usedStoryIds:usedTgIds(at)});
   const visible=candidates.filter(r=>target.has(r.storyId)).map(r=>r.storyId);
   const exposure=rolling&&args.includes('--roll-until-exposed')?tgFormalExposureCounts(at):null;
   const warming=exposure&&at.numeric.evolution.world.classroom.studentIds.some(id=>!exposure.has(id));
   if(visible.length||(rolling&&date<'2029-02-26'&&!args.includes('--roll-until-exposed'))||warming){
    const draw=tgDrawRecord(at);
    const targets=draw.selected.filter(r=>target.has(r.storyId));
    console.log(JSON.stringify({date,visible,drawn:targets.map(r=>r.storyId),...(exposure?{unexposed:at.numeric.evolution.world.classroom.studentIds.filter(id=>!exposure.has(id)).length}:{}),meaning:'Forecast only'}));
    if(out&&visible.length){
     // Every actual lock, including the target, uses the real first
     // draw position for the date. Prior branch locks count as a prelude
     // only when their actual day-entry plan has no selected events.
     for(const prelude of nativePreludes(prior,date)){
      const inputSlot=day.firstSlot;
      const drawAt=prelude.dates.length?academicAt(prelude.prior,date,inputSlot):at;
      const proposal=prelude.dates.length?tgDrawRecord(drawAt):draw;
      const matches=proposal.selected.filter(r=>target.has(r.storyId)&&!isDone(r.storyId));
      if(!matches.length)continue;
      const locked=apply(drawAt,{type:'tg-career-draw'});
      const stored=restoreSave(encodeSave(createSave(locked,null))).world;
      assert.deepEqual(runtimeOf(stored).history.findLast(x=>x.type==='tg-career-draw').data,proposal);
      for(const x of matches){
       const current=academicAt(stored,date,x.slotId),r=tgCurrentCareerReservation(current);
       assert.equal(r?.storyId,x.storyId);
       if(args.includes('--warm-reservation-dir')){
        const file=option('--warm-reservation-dir')+'/'+r.storyId+'-'+date+'-'+inputSlot+'-'+prelude.dates.length+'.save';
        await writeFile(file+'.tmp',encodeSave(createSave(current,null)));await rename(file+'.tmp',file);
       }
       const h=await loadTgCareerResultSource({storyId:r.storyId,type:r.type,sourceSha256:r.sourceSha256},path=>readFile(new URL(path,base)));
       for(const opt of 'ABCD'){
        const expected=drawTgCareerResult(h,opt,current.random.events),key=r.storyId+'|'+expected.resultId;
        if(done.has(key))continue;
        const evidence=await playTgCareer({c:null,w:current,r},h,opt,expected.resultId);
        await appendFile(out,JSON.stringify({fingerprint,...evidence,fixture:'formal-exposure-prefix',scoutSlot:inputSlot,...(prelude.dates.length?{noEventPreludeDates:prelude.dates}:{}),...(seedFresh?{nativeSeed,nativeAddress,warmPrefixDigest}:{})})+'\n');
        done.add(key);console.log(JSON.stringify({verified:key,date,inputSlot,status:'pass'}));
        if(firstWitness)break;
       }
      }
     }
    }
    if(rolling){
     let played=apply(at,{type:'tg-career-draw'});
     for(const x of draw.selected){
      const current=academicAt(played,date,x.slotId),r=tgCurrentCareerReservation(current);
      if(!r)continue;
      played=await playPreludeCareer(current,r,sampleChoice);
     }
     prior=played;
    }
   }
  }
  return prior;
 }
 for(const [d,whole] of qualificationDates(w,until)){
  if(d<=completedAnchor)continue;
  if(out&&allDone())break;
  if(rolling){w=await scan(addDays(d,-1),w);if(date===d)date=addDays(d,1);}
  const civ=calendarDay(d,3,runtimeOf(w).plan.calendarVersion),last=civ.slots.at(-1).id,tg=pDay(d).category==='TG';
  const wholeFixture=whole||tg;
  w=academicAt(w,d,wholeFixture?civ.slots[0].id:last);
  if(!tg)w=prepareWorldSequence(w,ctx=>{
   if(ctx.position.date!==d||ctx.position.slotId===last&&ctx.slotComplete)return null;
   const p=planProgression(ctx);assert.equal(p.status,'action',JSON.stringify({d,status:p.status,slot:ctx.position.slotId}));
   return p.request;
  },{limit:2*civ.slots.length+7}).world;
  else for(let i=0;i<60&&w.position.date===d;i++){
   const ctx=progressionContext(w,{enableTGCareer:true});
   if(w.position.slotId===last&&ctx.slotComplete)break;
   const r=tgCurrentCareerReservation(w);
   if(r){w=await playPreludeCareer(w,r,'A');continue;}
   const lock=runtimeOf(w).history.findLast(h=>h.type==='tg-career-draw'&&h.at.date===d);
   if(!lock||ctx.tg?.consumed&&!ctx.slotComplete){
    const p=planProgression(ctx);assert.equal(p.status,'action',JSON.stringify({d,status:p.status,slot:w.position.slotId}));
    w=prepareWorldOperation(w,p.request).world;continue;
   }
   const pending=new Set(lock.data.selected.filter(row=>civ.slots.findIndex(s=>s.id===row.slotId)>civ.slots.findIndex(s=>s.id===w.position.slotId)).map(row=>row.slotId));
   // Finish only actual legal gameplay actions, stopping before every
   // authoritative locked story. Internal guards still reject any attempt
   // to move through an unresolved story or unacknowledged report.
   w=prepareWorldSequence(w,c=>{
    if(c.position.date!==d||c.position.slotId===last&&c.slotComplete||pending.has(c.position.slotId))return null;
    const p=planProgression(c);assert.equal(p.status,'action',JSON.stringify({d,status:p.status,slot:c.position.slotId}));
    return p.request;
   },{limit:2*civ.slots.length+7}).world;
  }
  assert.ok(runtimeOf(w).history.some(h=>h.type==='slot-complete'&&h.at.date===d&&h.at.slotId===last));
  const report=pendingSemesterReview(w);
  if(report)w=apply(w,{type:'read-semester-review',reviewId:report.id},'routine');
  if(!rolling)await scan(d,anchor);anchor=w;
  if(args.includes('--anchor-dir')){
   const file=option('--anchor-dir')+'/'+d+'.save';
   await writeFile(file+'.tmp',encodeSave(createSave(w,null)));
   await rename(file+'.tmp',file);
  }
  console.log(JSON.stringify({lastSchoolDay:d}));
 }
 await scan(until,w);
}
if(args.includes('--tg-pilot')){
 let pass=0,fail=0,unexecuted=0;
 for(const id of ['T1-023','G0858']){
  const meta=TG_CAREER_CATALOG.find(x=>x.id===id);
  const handle=await loadTgCareerResultSource({storyId:id,type:meta.type,sourceSha256:meta.sha256},path=>readFile(new URL(path,base)));
  const plan=new Map(),wanted=meta.type==='T'?8:4;
  for(let seed=75;seed<125&&plan.size<wanted;seed++){
   const scenario=await tgFixture(id,seed);
   if(!scenario)continue;
   for(const optionId of 'ABCD'){
    const outcome=drawTgCareerResult(handle,optionId,scenario.w.random.events);
    if(!plan.has(outcome.resultId))plan.set(outcome.resultId,{scenario,optionId,seed});
   }
  }
  for(let i=1;i<=wanted;i++){
   const result='R'+i,p=plan.get(result);
   if(!p){unexecuted++;console.log(JSON.stringify({id,result,status:'unexecuted'}));continue;}
   try{
    const evidence=await playTgCareer(p.scenario,handle,p.optionId,result);
    pass++;console.log(JSON.stringify({fingerprint,...evidence,seed:p.seed}));
   }catch(e){fail++;console.log(JSON.stringify({id,result,seed:p.seed,status:'fail',reason:e.message,stack:e.stack?.split('\n').slice(0,5)}));}
  }
 }
 console.log(JSON.stringify({selection:'TG pilot',pass,fail,unexecuted}));
 if(fail||unexecuted)process.exitCode=1;
}

if(args.includes('--tg-discover')){
 const limit=args.includes('--seed-limit')?Number(option('--seed-limit')):32;
 const senior=args.includes('--tg-senior'),transfer=args.includes('--tg-transfer'),former=args.includes('--tg-former'),rank=args.includes('--tg-rank');
 const context=senior?'senior':transfer?'transfer':former?'former':rank?'rank':warmRetryAnchor?'warm':null;
 const academicSeed=args.includes('--academic-seed')?Number(option('--academic-seed')):75;
 // Fresh fixtures do not yet have the academic stream. The first official
 // academic action uses this event seed and creates the separate stream.
 const scoutingEventSeed=args.includes('--event-seed')?Number(option('--event-seed')):rank?academicSeed:75;
 assert.ok([senior,transfer,former,rank].filter(Boolean).length<=1);
 const ranked=rank?rankingQualificationWorld(tgFork(start,0,scoutingEventSeed,academicSeed)):null;
 const from=args.includes('--from')?option('--from'):senior?'2028-07-24':transfer?TRANSFER_FROM:former?FORMER_FROM:rank?ranked.date:start;
 const until=args.includes('--until')?option('--until'):senior?'2029-05-29':transfer?addDays(TRANSFER_FROM,35):former?addDays(FORMER_FROM,35):rank?addDays(ranked.date,35):end;
 const targets=args.includes('--scout-ids')?new Set(option('--scout-ids').split(',')):null;
 const found=new Set(),legal=new Set();
 const save=args.includes('--out')?option('--out'):null;
 if(save){try{for(const line of (await readFile(save,'utf8')).split('\n').filter(Boolean)){
  const row=JSON.parse(line);if(row.fingerprint===fingerprint&&row.id)found.add(row.id);
 }}catch(error){if(error.code!=='ENOENT')throw error;}}
 const initial=context?tgFork(from,0,scoutingEventSeed,academicSeed,context==='warm'):root(),baseline=transfer||former?transferQualificationWorld(initial,context):rank?ranked.w:initial;
 let days=0;
 function scan(date,anchor){
  if(pDay(date).category!=='TG')return;
  const world=academicAt(anchor,date,pDay(date).firstSlot);
  const {day,hasTWindow,candidates}=buildTgCareerEligibility(world,TG_CAREER_CATALOG,{usedStoryIds:usedTgIds(world)});
  for(const row of candidates)if(!targets||targets.has(row.storyId))legal.add(row.storyId);
  if(!candidates.some(x=>(!targets||targets.has(x.storyId))&&!found.has(x.storyId)))return;
  const casting=tgCastingContext(world);
  for(let k=0;k<limit;k++){
   const rng=tgForecastRandom(tgAttempt(date,k)),randomBefore=rng.snapshot();
   const draw=planTgDraw(rng,{hasTWindow,candidates,slots:day.slots,casting});
   for(const picked of draw.selected){
    if((targets&&!targets.has(picked.storyId))||found.has(picked.storyId))continue;
    found.add(picked.storyId);
    const record=JSON.stringify({fingerprint,id:picked.storyId,date,slot:picked.slotId,k,randomBefore,...(context?{context}:{}),...(rank?{academicSeed}:{}) ,...(scoutingEventSeed!==75||context==='warm'?{scoutingEventSeed}:{}),...(context==='warm'?{warmPrefixDigest}:{})});
    if(save)appendFileSync(save,record+'\n');
    console.log(record);
   }
  }
  if(++days%10===0)console.log(JSON.stringify({processed:days,date,legalCandidates:legal.size,witnesses:found.size,meaning:'Forecast only; formal re-execution still required.'}));
 }
 let date=from,anchor=baseline;
 if(senior)seniorQualificationWorld(baseline,until,{onDay:(w,completed)=>{
  // Scan before the day's closing transaction, not with tomorrow's records.
  for(;date<=completed&&date<=until;date=addDays(date,1))scan(date,anchor);
  anchor=w;
 }});
 for(;date<=until;date=addDays(date,1))scan(date,anchor);
 console.log(JSON.stringify({dateScope:[from,until],processed:days,legalCandidates:legal.size,...(targets?{eligibleTargets:[...legal],foundTargets:[...found].filter(id=>targets.has(id))}:{}),witnesses:found.size,meaning:'Forecast only; formal re-execution still required.'}));
}

function tgWorldForWitness(witness,eventSeed){
 if(witness.context==='warm')assert.equal(warmPrefixDigest,witness.warmPrefixDigest);
 const fork=tgFork(witness.date,witness.k,eventSeed,witness.academicSeed,witness.context==='warm');
 const prepared=witness.context==='senior'?seniorQualificationWorld(fork,witness.date):
  ['transfer','former'].includes(witness.context)?transferQualificationWorld(fork,witness.context):
  witness.context==='rank'?rankingQualificationWorld(fork).w:fork;
 return academicAt(prepared,witness.date,pDay(witness.date).firstSlot);
}
function tgFixtureFromWitness(witness,eventSeed,prepared=null){
 let actual=witness,at=prepared?.world??tgWorldForWitness(actual,eventSeed);
 let proposed=prepared?.proposal??tgDrawRecord(at),fallback=false;
 assert.deepEqual(proposed.randomBefore,actual.randomBefore,'authoritative seed differs from read-only forecast');
 if(!proposed.selected.some(s=>s.storyId===actual.id)){
  // A fresh fixture may initialize its academic stream from its event seed.
  // Re-scout against those actual rehearsed records. This loop is read-only:
  // the selected address must still be independently rebuilt and committed.
  const {day,hasTWindow,candidates}=buildTgCareerEligibility(at,TG_CAREER_CATALOG,{usedStoryIds:usedTgIds(at)});
  assert.ok(candidates.some(row=>row.storyId===actual.id),'case absent from qualified pool for this rehearsal seed');
  const casting=tgCastingContext(at);
  let retry=null;
  for(let k=0;k<768&&!retry;k++){
   if(k===actual.k)continue;
   const rng=tgForecastRandom(tgAttempt(actual.date,k)),randomBefore=rng.snapshot();
   const found=planTgDraw(rng,{hasTWindow,candidates,slots:day.slots,casting}).selected.find(s=>s.storyId===actual.id);
   if(found)retry={...actual,k,randomBefore,slot:found.slotId};
  }
  assert.ok(retry,'no alternate lawful draw within 768 addresses for this rehearsal seed');
  actual=retry;at=tgWorldForWitness(actual,eventSeed);proposed=tgDrawRecord(at);fallback=true;
  assert.deepEqual(proposed.randomBefore,actual.randomBefore,'rebuilt alternate seed differs from probe');
 }
 const predicted=proposed.selected.find(s=>s.storyId===actual.id);
 assert.ok(predicted,'rebuilt official draw did not reproduce the legal candidate');
 if(fallback)assert.equal(predicted.slotId,actual.slot,'rebuilt alternate draw changed its reserved slot');
 const drawn=apply(at,{type:'tg-career-draw'});
 const lock=runtimeOf(drawn).history.findLast(h=>h.type==='tg-career-draw').data;
 assert.deepEqual(lock.randomBefore,actual.randomBefore,'committed seed differs from verified probe');
 const picked=lock.selected.find(s=>s.storyId===actual.id);
 assert.deepEqual(picked,predicted,'committed draw differs from verified probe');
 const savedDraw=restoreSave(encodeSave(createSave(drawn,null))).world;
 assert.deepEqual(runtimeOf(savedDraw).history.findLast(h=>h.type==='tg-career-draw').data,lock);
 const w=academicAt(savedDraw,actual.date,picked.slotId),r=tgCurrentCareerReservation(w);
 assert.equal(r?.storyId,actual.id,'cannot reopen the persisted legal reservation');
 return {c:null,w,r,drawSeed:actual.k};
}

if(args.includes('--tg-from-witness')){
 const input=option('--tg-from-witness'),kind=args.includes('--kind')?option('--kind'):null;
 const max=args.includes('--limit')?Number(option('--limit')):Infinity;
 const startId=args.includes('--id')?option('--id'):null;
 const onlyResults=args.includes('--only-results')?new Set(option('--only-results').split(',')):null;
 if(onlyResults)assert.ok([...onlyResults].every(id=>/^R[1-8]$/.test(id)),'Only comma-separated R1–R8 are supported');
 const save=args.includes('--out')?option('--out'):null;
 const meta=new Map(TG_CAREER_CATALOG.map(row=>[row.id,row]));
 const rows=(await readFile(input,'utf8')).split('\n').filter(Boolean).map(line=>JSON.parse(line))
  .filter(row=>(row.fingerprint===fingerprint||args.includes('--revalidate-witness'))&&meta.has(row.id)&&(!kind||kind===meta.get(row.id).type)&&(!startId||row.id===startId));
 const allRows=new Map(rows.map(row=>[row.id,row])),done=new Set();
 const shards=args.includes('--shard')?option('--shard').split('/').map(Number):[0,1];
 assert.ok(shards.length===2&&Number.isInteger(shards[0])&&Number.isInteger(shards[1])&&shards[0]>=0&&shards[1]>shards[0]);
 const [part,parts]=shards;
 const byId=new Map([...allRows].filter(([id])=>[...id].reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,0)%parts===part));
 if(save){try{
  for(const row of (await readFile(save,'utf8')).split('\n').filter(Boolean).map(line=>JSON.parse(line)))
   if(row.fingerprint===fingerprint&&row.status==='pass'&&row.sha===meta.get(row.id)?.sha256)done.add(row.id+'|'+row.result);
 }catch(error){if(error.code!=='ENOENT')throw error;}}
 let checked=0,failed=0,unexecuted=0,stories=0,reservationExported=false;
 for(const witness of byId.values()){
  if(stories++>=max)break;
  const row=meta.get(witness.id),count=row.type==='T'?8:4;
  const preloaded=await loadTgCareerResultSource({storyId:row.id,type:row.type,sourceSha256:row.sha256},path=>readFile(new URL(path,base)));
  const expectedKeys=new Set(Array.from({length:count},(_,i)=>'R'+(i+1)).filter(id=>!onlyResults||onlyResults.has(id)));
  const pendingKeys=new Set([...expectedKeys].filter(result=>!done.has(row.id+'|'+result))); checked+=expectedKeys.size-pendingKeys.size;
  const seedFirst=witness.scoutingEventSeed??75;
  const seedList=witness.scoutingEventSeed?[...new Set([seedFirst,83,91,103,113,...Array.from({length:40},(_,i)=>seedFirst+i)])]:Array.from({length:65},(_,i)=>seedFirst+i);
  const misses=[];
  async function record(evidence){
   if(evidence.status==='pass')checked++;else if(evidence.status==='fail')failed++;else unexecuted++;
   const line=JSON.stringify({fingerprint,...evidence});
   if(save)await appendFile(save,line+'\n');console.log(line);
  }
  for(const seed of seedList){
   if(!pendingKeys.size)break;
   const choices=[...'ABCD'].map(optionId=>[optionId,drawTgCareerResult(preloaded,optionId,createRandom(seed).snapshot()).resultId])
    .filter(([,result])=>pendingKeys.has(result));
   if(!choices.length)continue;
   let fixture;
   try{fixture=tgFixtureFromWitness(witness,seed);}
   catch(error){
    if(/^case absent from qualified pool|^no alternate lawful draw/.test(error.message)){
     misses.push([seed,error.message]);continue;
    }
    throw error;
   }
   if(args.includes('--reservation-out')&&!reservationExported){
    await writeFile(option('--reservation-out'),encodeSave(createSave(fixture.w,fixture.c)));
    reservationExported=true;
   }
   for(const [optionId,result] of choices){
    if(!pendingKeys.has(result))continue;
    let evidence;
    try{evidence={...await playTgCareer(fixture,preloaded,optionId,result),seed,drawSeed:fixture.drawSeed,...(witness.context==='warm'?{warmPrefixDigest}:{})};}
    catch(error){evidence={id:row.id,sha:row.sha256,result,status:'fail',reason:error.message,stack:error.stack?.split('\n').slice(0,5)};}
    pendingKeys.delete(result);
    await record(evidence);
   }
  }
  for(const result of pendingKeys)await record({id:row.id,sha:row.sha256,result,status:'unexecuted',reason:'No qualified rehearsal seed for this result in the bounded search',rehearsalMisses:misses});

 }
 console.log(JSON.stringify({selection:kind??'TG',checked,failed,unexecuted,discovered:byId.size}));
 if(failed||unexecuted)process.exitCode=1;
}

if(args.includes('--coverage')){
 const expected=new Map();
 for(const row of TG_CAREER_CATALOG){
  const max=row.type==='T'?8:4,keys=Array.from({length:max},(_,i)=>'R'+(i+1));
  expected.set(row.id,{category:row.type,sha:row.sha256,keys,max});
 }
 for(const row of P_CAREER_STORIES)expected.set(row.id,{category:row.category,sha:row.sha256,keys:['linear'],max:1});
 const seen=new Map();
 for(const file of option('--coverage').split(',')){
  for(const line of (await readFile(file,'utf8')).split('\n').filter(Boolean)){
   const item=JSON.parse(line),want=expected.get(item.id);
   if(!want||item.fingerprint!==fingerprint)continue;
   const key=item.result??'linear';
   if(!want.keys.includes(key))continue;
   if(item.status==='pass'){
    assert.equal(item.sha,want.sha);
    assert.ok(item.saved&& (key==='linear'?item.validDraw&&item.replayRejected:item.completed&&item.receipt));
    assert.ok(typeof item.date==='string'&&typeof item.slot==='string');
   }
   if(!['pass','fail','unexecuted'].includes(item.status))continue;
   const previous=seen.get(item.id+'|'+key);
   // A failure cannot be turned into a pass by a forecast or an inventory row.
   if(previous?.status==='pass'&&item.status==='unexecuted')continue;
   seen.set(item.id+'|'+key,item);
  }
 }
 const categories={},details=[];
 for(const [id,meta] of expected){
  const category=categories[meta.category]??={stories:0,completeStories:0,expected:0,pass:0,fail:0,unexecuted:0};
  category.stories++;category.expected+=meta.max;
  const results={};
  for(const key of meta.keys){
   const row=seen.get(id+'|'+key);
   results[key]=row??{status:'unexecuted',reason:'No current-fingerprint formal transaction proof'};
   category[results[key].status]++;
  }
  if(Object.values(results).every(r=>r.status==='pass'))category.completeStories++;
  details.push({id,category:meta.category,sha:meta.sha,results});
 }
 const report={fingerprint,categories,details};
 if(args.includes('--summary-out')){
  const {writeFile}=await import('node:fs/promises');
  await writeFile(option('--summary-out'),JSON.stringify(report)+'\n');
 }
 console.log(JSON.stringify({fingerprint,categories}));
 if(args.includes('--strict')&&Object.values(categories).some(c=>c.fail||c.unexecuted))process.exitCode=1;
}

// Scoped evidence recovery from the committed old ledger. A success is
// always a new, complete formal transaction; no guessed fixture can be
// used as an assertion about the original archived world.
if(args.includes('--rebuild-evidence')){
 const input=JSON.parse(await readFile(option('--rebuild-evidence'),'utf8'));
 const output=option('--out'), ct=args.includes('--context')?option('--context'):'ordinary';
 const [part,parts]=(args.includes('--shard')?option('--shard'):'0/1').split('/').map(Number);
 const keys=(v)=>v.id+'|'+v.result;
 const done=new Set();
 try{for(const l of (await readFile(output,'utf8')).trim().split('\n').filter(Boolean)){const q=JSON.parse(l);if(q.status==='pass')done.add(keys(q));}}catch(e){if(e.code!=='ENOENT')throw e;}
 const catalog=new Map(TG_CAREER_CATALOG.map(x=>[x.id,x])), sources=new Map();
 const preferIds=new Set(args.includes('--focus-ids')?option('--focus-ids').split(','):[]);
 const lookup=v=>[v.date,String(v.seed).padStart(4,'0'),String(v.drawSeed).padStart(4,'0')].join('|');
 const rows=input.replayNeeded.filter(v=>Number.isInteger(v.seed)&&Number.isInteger(v.drawSeed)
   && (!preferIds.size||preferIds.has(v.id))
   && createHash('sha256').update(v.id).digest().readUInt32BE(0)%parts===part && !done.has(keys(v))).sort((a,b)=>lookup(a).localeCompare(lookup(b)));
 let success=0, tried=0, preparedKey=null, prepared=null;
 for(const v of rows){
  const date=v.date,k=v.drawSeed;
  try{
   const context=ct==='ordinary'?null:ct;
   const witness={id:v.id,date,k,slot:v.slot,context,
    ...(args.includes('--academic-seed')?{academicSeed:Number(option('--academic-seed'))}:{}),
    randomBefore:tgForecastRandom(tgAttempt(date,k)).snapshot()};
   const rank=lookup(v);
   if(preparedKey!==rank){const world=tgWorldForWitness(witness,v.seed);prepared={world,proposal:tgDrawRecord(world)};preparedKey=rank;}
   const proposed=prepared.proposal;
   const picked=proposed.selected.find(p=>p.storyId===v.id&&p.sourceSha256===v.sha);
   if(!picked&&!args.includes('--alternate-address'))continue;
   let source=sources.get(v.id);
   if(!source){source=await loadTgCareerResultSource({storyId:v.id,type:catalog.get(v.id).type,sourceSha256:v.sha},path=>readFile(new URL(path,base)));sources.set(v.id,source);if(sources.size>18)sources.delete(sources.keys().next().value);}
   const f=tgFixtureFromWitness(witness,v.seed,prepared);
   const e=await playTgCareer(f,source,v.optionId,v.result);
   await appendFile(output,JSON.stringify({fingerprint,...e,seed:v.seed,drawSeed:f.drawSeed,reconstructedContext:ct})+'\n');success++;
  }catch(error){await appendFile(output+'.errors',JSON.stringify({id:v.id,result:v.result,context:ct,reason:error.message})+'\n');}
  finally {if(++tried%10===0)console.log(JSON.stringify({context:ct,part,tried,success,total:rows.length}));}
 }
 console.log(JSON.stringify({context:ct,part,tried,success,total:rows.length,done:true}));
}
