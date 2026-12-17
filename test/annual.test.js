import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { annualOpening,runAnnual } from './support/annual-scenario.js';
import { annualEvidence,ANNUAL_KEY } from '../src/runtime/annual.js';
import { readPlayerView } from '../src/runtime/views.js';
import { visiblePanelChanges } from '../src/player/panel-display.js';
import { prepareWorldOperation,prepareWorldSequence,forkWorldAttempt } from '../src/runtime/transactions.js';
import { runtimeOf,restoreWorldState,ATTEMPT_LINEAGE_KEY } from '../src/runtime/model.js';
import { createSave,restoreSave } from '../src/storage/format.js';
import { id,request,runtimeScenario } from './support/runtime.js';
import { nextProgression } from '../src/runtime/progression.js';
import { tgCurrentCareerReservation } from '../src/runtime/tg-career-state.js';
import { loadTgCareerResultSource } from '../src/runtime/tg-career-result.js';
import { openProcedure,addEvidence,resolveCase,sourceFact } from './support/procedure-scenario.js';
import { assessAcademicRound,applySchool } from './support/academic-scenario.js';
import { semester } from '../src/calendar/calendar.js';
import { yearData } from '../src/calendar/calendar.js';
import { eventWorld } from './support/event-fixtures.js';
import { REVIEW_KEY } from '../src/runtime/reviews.js';
const apply=(w,tag,operations)=>prepareWorldOperation(w,{...request(w,tag,operations),calendarContext:{kind:'routine'}});

test('annual: final examination day still runs every slot before the annual barrier',()=>{
 // Explicit boundary fixture, not an executed semester or annual pass.
 const initial=annualOpening({events:false});let w=eventWorld(74,yearData(2027).springFinal,'early');
 w.extensions[ANNUAL_KEY]=structuredClone(initial.extensions[ANNUAL_KEY]);w.extensions[REVIEW_KEY]=structuredClone(initial.extensions[REVIEW_KEY]);
 w=apply(w,'open-final-day',[{type:'academic',action:'open',termId:'2027:spring'}]).world;
 const next=apply(w,'finish-final-early',[{type:'school-action',activity:'class-talk'}]).world;
 assert.equal(next.position.date,w.position.date);assert.equal(next.position.slotId,'p1');
 assert.throws(()=>apply(next,'not-end-of-day',[{type:'settle-school-year'}]),/June final/);
});

test('annual: real summer opening, ten baseline values, strict versions and early settlement rejection',()=>{
 let opening;const w=annualOpening({events:false,onOpening:x=>opening=x});
 assert.equal(w.position.date,'2026-07-20');assert.equal(Object.keys(w.extensions[ANNUAL_KEY].start.abilities).length,6);assert.equal(Object.keys(w.extensions[ANNUAL_KEY].start.states).length,4);
 assert.deepEqual(restoreSave(JSON.stringify(createSave(w,opening))).world,w);
 assert.throws(()=>apply(w,'too-early',[{type:'settle-school-year'}]),/June final/);
 const bad=structuredClone(w);bad.extensions[ANNUAL_KEY].version=2;assert.throws(()=>restoreWorldState(bad),/unsupported annual/);
 assert.equal(annualEvidence(w).rating.status,'insufficient');assert.equal(annualEvidence(w).rating.score,null);
 assert.equal(annualEvidence(w).records.some(row=>row.kind==='completion'),false);
 const altered=structuredClone(w);altered.extensions[ANNUAL_KEY].start.states.掌控--;assert.throws(()=>createSave(altered,opening),/Retry baseline differs from annual history/);
});

test('annual: atomic ordered commands reproduce normal single-command execution and reject invalid tails',()=>{
 const w=annualOpening({events:false}),before=JSON.stringify(w);
 const qs=[request(w,'batch-one',[{type:'sample',stream:'events',id:'one',weights:[1,2]}])];
 const single=prepareWorldOperation(w,qs[0]).world;qs.push(request(single,'batch-two',[{type:'sample',stream:'events',id:'two',weights:[2,1]}]));
 let i=0;const batch=prepareWorldSequence(w,()=>qs[i++]??null).world;
 assert.deepEqual(batch,prepareWorldOperation(single,qs[1]).world);assert.equal(JSON.stringify(w),before);
 i=0;assert.throws(()=>prepareWorldSequence(w,()=>i++===0?qs[0]:{...qs[1],operations:[{type:'invalid'}]}));assert.equal(JSON.stringify(w),before);
});

test('annual: genuine committee results distinguish exoneration, substantiation and lack of evidence',()=>{
 for(const [finding,quality] of [['unsubstantiated',100],['substantiated',0],['insufficient-evidence',50]]){
  let w=annualOpening({events:false});const opened=openProcedure(w,'teacher-conduct','annual-'+finding);w=addEvidence(opened.world,opened.caseId,opened.originFactId);w=resolveCase(w,opened.caseId,finding);
  const evidence=annualEvidence(w),row=evidence.records.find(row=>row.kind==='handling');
  assert.equal(row.quality,quality);assert.equal(evidence.sources.find(s=>s.id===row.id).finding,finding);
  assert.equal(evidence.rating.status,'insufficient'); // No semester transcripts or relationship observations yet.
  // An authoritative finding is not a defined career-ending sanction, even
  // when substantiated and notified through the real institutional operations.
  const beforeRetry=JSON.stringify(w);
  assert.throws(()=>forkWorldAttempt(w,{attemptId:id('attempt','finding-retry'),seeds:{settlement:33,streams:{events:44}}},w),{code:'RETRY_UNAUTHORIZED'});
  assert.equal(JSON.stringify(w),beforeRetry);
  const q=request(w,'replay-'+finding,[{type:'sample',stream:'events',id:'same',weights:[1]}]);const changed=prepareWorldOperation(w,q).world;
  assert.deepEqual(annualEvidence(changed),evidence);assert.equal(prepareWorldOperation(changed,q).duplicate,true);
 }
});

test('annual: allegation or subjective complaint without competent result is never handling failure',()=>{
 const initial=annualOpening({events:false}),opened=openProcedure(initial,'teacher-conduct','pending-annual');
 const rumor=sourceFact(opened.world,{type:'rumor',statement:'家長認為教師失職'},[initial.identity.playerId]);
 const student=initial.numeric.evolution.world.classroom.studentIds[0],claimId=id('claim','subjective-annual');
 const subjective=prepareWorldOperation(rumor.world,{...request(rumor.world,'subjective-annual',[
  {type:'claim',id:claimId,versionId:'v1',factId:opened.originFactId,statement:'學生相信教師已經失職。',sourceId:student},
  {type:'learn',actorId:student,claimId,versionId:'v1',source:{kind:'observation',actorId:student,basisFactId:opened.originFactId},belief:'believed',confidence:1}
 ]),calendarContext:{kind:'procedure'}}).world;
 assert.ok(runtimeOf(subjective).knowledge.some(k=>k.claimId===claimId&&k.belief==='believed'));
 assert.equal(annualEvidence(subjective).records.some(row=>row.kind==='handling'),false);
 assert.equal(annualEvidence(subjective).rating.status,'insufficient');
});

test('annual: sparse-event academic development uses actual marks, credits and attendance without forcing success',()=>{
 let w=annualOpening({events:false});const meta=semester('2026:autumn');
 for(const round of [1,2,3,0])w=assessAcademicRound(w,round,meta.id);
 w=applySchool(w,[{type:'academic',action:'close',termId:meta.id}]);const evidence=annualEvidence(w);
 assert.equal(evidence.records.filter(row=>row.kind==='student').length,40);assert.equal(evidence.rating.status,'insufficient');
 assert.ok(evidence.records.filter(row=>row.kind==='student').every(row=>Number.isFinite(row.quality)&&row.accountability===100));
});

test('annual: genuine relationship observation uses own directed state; no rumor-derived relationship score',()=>{
 const w=annualOpening({events:false});assert.equal(annualEvidence(w).records.some(row=>row.kind==='relationship'),false);
 const changed=apply(w,'class-talk',[{type:'campus',activity:'class-talk'}]).world,e=annualEvidence(changed);
 assert.equal(e.records.filter(row=>row.kind==='relationship').length,1);assert.ok(e.sources.some(s=>s.nature==='recorded-directed-perception'&&s.historyIds.length>0));
 const before=JSON.stringify(changed);annualEvidence(changed);assert.equal(JSON.stringify(changed),before);
});

test('annual: import cannot erase retired attempts by stripping both derived lineage fields',()=>{
 const w=runtimeScenario(),options=tag=>({attemptId:id('attempt',tag),seeds:{settlement:33,streams:{events:44}}});
 const first=forkWorldAttempt(w,options('annual-first')),second=forkWorldAttempt(w,options('annual-second'),first);
 const bad=structuredClone(second);delete bad.extensions[ATTEMPT_LINEAGE_KEY];delete runtimeOf(bad).history.at(-1).data.attemptIds;
 assert.throws(()=>restoreSave({kind:'teacher-hell-save',version:3,world:bad,opening:w}),/lineage is missing/);
});

test('annual: real choices in the same admitted story create different official snapshot evidence',async()=>{
 const date='2026-07-20',slotId='p7',storyId='G1307';
 const sha='164f67fbc975373cf18891b4270db92f4c2c604104818d088e0ca5ca81ec5eaa';
 const raw=path=>readFile(new URL('../'+path,import.meta.url));
 let opening,base=annualOpening({seed:74,events:false,difficulty:'normal',onOpening:w=>opening=w});
 let started,source,expectedLock;
 const draws=w=>runtimeOf(w).history.filter(h=>h.type==='tg-career-draw');
 const operation=(w,tag,op,tgSource)=>prepareWorldOperation(w,{
  ...request(w,tag,[op]),calendarContext:{kind:'formal-event'}
 },{tgSource});
 const start=(w,reservation,handle)=>operation(w,'tg-start-'+reservation.storyId,{type:'tg-career-start',storyId:reservation.storyId},handle).world;
 const conclude=(w,reservation,handle,optionId)=>{
  const id=reservation.storyId;
  const confirmed=operation(w,'tg-confirm-'+id+'-'+optionId,{type:'tg-career-confirm',storyId:id,optionId,pages:[]},handle).world;
  const finish={type:'tg-career-finish',storyId:id,pages:[]},tag='tg-finish-'+id+'-'+optionId;
  return operation(confirmed,tag,finish,handle).world;
 };
 // Use only the planner's real first-day lock and legal lifecycle. The bound
 // guards a broken test driver; it is not the precondition for an event draw.
 for(let steps=0;base.position.date===date&&steps<64;steps++){
  if(!expectedLock&&draws(base).length){
   expectedLock=structuredClone(draws(base)[0]);
   assert.equal(expectedLock.at.date,date);
   assert.deepEqual(expectedLock.data.selected.map(({storyId,slotId})=>[storyId,slotId]).sort(),
    [['G1307','p7'],['T1-014','p3'],['T1-022','p2']]);
  }
  const p=nextProgression(base,{enableTGCareer:true});
  if(p.request){base=prepareWorldOperation(base,p.request).world;continue;}
  const reservation=tgCurrentCareerReservation(base);
  assert.ok(reservation,'legal planner must yield a request or a current reservation at '+base.position.slotId);
  const handle=await loadTgCareerResultSource(reservation,raw);
  const active=start(base,reservation,handle);
  if(reservation.storyId===storyId){
   assert.deepEqual([reservation.date,reservation.slotId,reservation.sourceSha256],[date,slotId,sha]);
   started=active;source=handle;break;
  }
  base=conclude(active,reservation,handle,'A');
 }
 assert.ok(started&&source&&expectedLock,'seed-74 legal first-day G1307 snapshot prerequisite not reached');
 const unchanged=structuredClone(started),outputs={},publicChanges={};
 const publicBefore=readPlayerView(started).panel;
 for(const [optionId,resultId,expectedStates] of [['A','R1',[97,98]],['B','R2',[98,97]]]){
  const world=conclude(started,{storyId},source,optionId);
  assert.deepEqual(draws(world),[expectedLock]);
  const history=runtimeOf(world).history,branchRows=history.slice(runtimeOf(started).history.length);
  const confirms=branchRows.filter(h=>h.type==='tg-career-confirm'),finishes=branchRows.filter(h=>h.type==='tg-career-finish');
  assert.equal(confirms.length,1);assert.equal(finishes.length,1);
  const [confirmed]=confirms,[finished]=finishes;
  assert.deepEqual([confirmed.data.storyId,confirmed.data.optionId,confirmed.data.resultId,confirmed.data.sourceSha256],[storyId,optionId,resultId,sha]);
  assert.deepEqual([finished.eventId,finished.data.storyId,finished.data.resultId,finished.data.sourceSha256],[confirmed.eventId,storyId,resultId,sha]);
  assert.ok(finished.data.receiptId);
  const committed=runtimeOf(world).commits.at(-1);
  assert.equal(committed.id,finished.operationId);
  assert.equal(prepareWorldOperation(world,JSON.parse(committed.request),{tgSource:source}).duplicate,true);
  const evidence=annualEvidence(world),snapshot=evidence.records.find(row=>row.kind==='snapshot'&&row.id.endsWith(':end'));
  assert.ok(snapshot);assert.equal(evidence.rating.status,'insufficient');
  assert.deepEqual([snapshot.states.熱忱,snapshot.states.掌控],expectedStates);
  const cold=restoreSave(JSON.stringify(createSave(world,opening))).world;
  assert.deepEqual(cold,world);assert.deepEqual(annualEvidence(cold),evidence);
  const publicAfter=readPlayerView(cold).panel;
  for(const name of Object.keys(snapshot.states)){
   assert.equal(publicAfter[name],snapshot.states[name]);
   assert.equal(finished.data.after[name],publicAfter[name]);
   assert.equal(finished.data.before[name],publicBefore[name]);
  }
  publicChanges[optionId]=visiblePanelChanges(finished.data.before,finished.data.after);
  assert.deepEqual(publicChanges[optionId],visiblePanelChanges(publicBefore,publicAfter));
  assert.ok(publicChanges[optionId].length);
  outputs[optionId]=snapshot;
 }
 assert.deepEqual(started,unchanged);
 assert.notDeepEqual(outputs.A,outputs.B);
 assert.notDeepEqual(publicChanges.A,publicChanges.B);
});

test('annual: batched real school day equals individual commands including NPC, academic, N4 and N6',()=>{
 const initial=annualOpening(),requests=[];
 const batch=runAnnual(initial,{stopDate:initial.position.date,onRequest:q=>requests.push(q)}).world;
 let individual=initial;for(const q of requests)individual=prepareWorldOperation(individual,q).world;
 assert.deepEqual(batch,individual);
});

test('annual: future years and cohorts cannot be injected before a completed legal year',()=>{
 const w=annualOpening({continuity:true,events:false}),before=JSON.stringify(w);
 assert.throws(()=>apply(w,'early-year-transition',[{type:'transition-school-year'}]),/verified annual success/);
 for(const change of [{type:'school-year',academicYear:2027},{type:'school-cohort'},{type:'school-graduate',personIds:w.numeric.evolution.world.classroom.studentIds,reason:'test'}]){
  assert.throws(()=>prepareWorldOperation(w,{...request(w,'inject-'+change.type,[{type:'school',basisFactId:null,change}]),calendarContext:{kind:'procedure'}}),/annual transition/);
 }
 assert.equal(JSON.stringify(w),before);
});

test('annual: placement is a ready school decision with genuine objection choices and no first-cohort redraw',async()=>{
 const {homeroomCatalogue,PLACEMENT_STORY}=await import('../src/runtime/story-content.js');
 const {buildEventCandidates}=await import('../src/runtime/event-candidates.js');
 const {readArchivedClass}=await import('../src/runtime/views.js');
 const w=annualOpening({continuity:true,events:false}),definition=homeroomCatalogue().definitions.find(d=>d.id===PLACEMENT_STORY.definitionId);
 assert.equal(PLACEMENT_STORY.status,'ready');assert.deepEqual(PLACEMENT_STORY.stages[0].choices.map(o=>o.id),['accept','negotiate','refuse','record']);
 assert.ok(PLACEMENT_STORY.stages[0].choices.some(o=>o.emotional));assert.ok(PLACEMENT_STORY.stages[0].choices.every(o=>!o.outcome.duty));
 assert.equal(buildEventCandidates(w,[definition]).candidates.length,0);
 assert.equal(readArchivedClass(w,w.numeric.evolution.world.classroom.id),null);
});
