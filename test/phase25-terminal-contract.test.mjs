/** Tier B only: controlled institutional prerequisites, real v3 storage/session and official summer policy.
 * Run in an isolated test process: node --experimental-test-module-mocks --test test/phase25-terminal-contract.test.mjs
 * No generated/replayed career. No dates, world history or term receipts are injected into the real first-day world.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {runtimeOf,WorldError} from '../src/runtime/model.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import * as realCareer from '../src/runtime/career.js';
import * as realTerminal from '../src/runtime/post-graduation.js';
import * as realIntake from '../src/runtime/summer-intake.js';
import * as realAcademics from '../src/runtime/academics.js';
import {makeControlledTerminalInputs,makeControlledReviewProjection,CONTROLLED_LABEL} from './support/phase25-terminal-fixture.mjs';

const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const mutate=(text,fn)=>{const value=JSON.parse(text);fn(value);return JSON.stringify(value);};

test('25-E B-tier: formal summer/freeze/readonly/reopen contract with explicit institutional proof substitutions',async t=>{
 const seed=25068,difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase25-terminal-tier-b-controlled-only',
  taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const {world}=prepareWorldOperation(opening,nextProgression(opening).request);
 assert.equal(world.position.date,'2026-07-20');
 assert.equal(realCareer.careerResult(world),null);
 const fixture=makeControlledTerminalInputs(world),{anchor,intake}=fixture;
 assert.equal(fixture.label,CONTROLLED_LABEL);
 assert.equal(anchor.at,'2029-06-29');
 assert.equal(Object.keys(anchor.teacherStates).length,4);
 assert.equal(Object.keys(anchor.teacherAbilities).length,6);
 assert.deepEqual(Object.keys(anchor.rating.components),['s1','s2','s3','s4']);
 assert.equal(fixture.people.length,new Set(fixture.people.map(p=>p.personId)).size);
 assert.equal(fixture.people.length,40);
 assert.equal(fixture.expectedTermIds.length,6); // Expected calendar terms, not fabricated earned reports.
 const worldHash=digest(world),openingHash=digest(opening),anchorHash=digest(anchor);
 const marked=w=>w?.identity?.careerId===anchor.careerId&&runtimeOf(w).revision===runtimeOf(world).revision&&digest(w)===worldHash;
 const mock=(name,real,overrides)=>t.mock.module(new URL(`../src/runtime/${name}.js`,import.meta.url),{exports:{...real,...overrides},cache:true});
 mock('career',realCareer,{careerResult:w=>marked(w)?{id:anchor.completionId}:realCareer.careerResult(w)});
 mock('post-graduation',realTerminal,{frozenTeacherArchiveOfValidatedWorld:w=>marked(w)?structuredClone(anchor):realTerminal.frozenTeacherArchiveOfValidatedWorld(w)});
 mock('summer-intake',realIntake,{summerIntakeOfValidatedWorld:(w,a)=>{
  assert.ok(marked(w));assert.deepEqual(a,anchor);return structuredClone(intake);
 }});
 // Day-one world does not yet own an entrance sub-ledger. Supply only its
 // explicit June reader result to the authentic authority, not to the world.
 mock('academics',realAcademics,{academicState:w=>marked(w)?{
  ...realAcademics.academicState(w),entrance:{students:Object.fromEntries(intake.candidates.map(p=>[p.personId,p]))}
 }:realAcademics.academicState(w)});
 const {createStoredSession,importRecoveryBackup,reviewRecoveryImport}=await import('../src/storage/session.js');
 const {createSave,restoreSave,restoreOwnedText,encodeSave,sameToken,saveToken}=await import('../src/storage/format.js');
 const {packStoredText,unpackStoredText}=await import('../src/storage/indexeddb.js');
 const {assessSaveWrite}=await import('../web/save-write-reconcile.js');
 // Storage substitute is an in-process CAS store; the platform page codec and the product validators are real.
 // Actual IndexedDB and Worker I/O are independently exercised by tier C, not claimed here.
 const records=new Map(),counters=new Map();
 const disk={
  async inspect(slot){return {token:structuredClone(records.get(slot)?.token??null)};},
  async read(slot){
   const row=records.get(slot);
   if(!row)return {payload:null,token:null};
   const payload=restoreSave(await unpackStoredText(row.packed.metadata,row.packed.pages));
   const token=saveToken({payload,generation:row.token.generation});
   if(!sameToken(token,row.token))throw new WorldError('CORRUPT','invalid snapshot metadata');
   return {payload,token};
  },
  async write(slot,payload,expected){
   if(!sameToken(records.get(slot)?.token??null,expected))throw new WorldError('STALE','expired write token');
   const generation=(counters.get(slot)??0)+1;
   const incoming=payload===null?null:restoreSave(payload);
   const packed=incoming?await packStoredText(encodeSave(incoming)):null;
   // Repeat CAS after the asynchronous codec, like the native TX compares the current token.
   if(!sameToken(records.get(slot)?.token??null,expected))throw new WorldError('STALE','expired write token');
   counters.set(slot,generation);
   if(!incoming){records.delete(slot);return {payload:null,token:null};}
   const token=saveToken({payload:incoming,generation});records.set(slot,{packed,token});
   return disk.read(slot);
  },
 };
 const assertFrozen=(payload,stage)=>{
  assert.equal(payload.version,3);
  assert.equal(payload.postGraduation.stage,stage);
  assert.equal(digest(payload.world),worldHash);
  assert.equal(digest(payload.opening),openingHash);
  assert.equal(digest(payload.postGraduation.anchor),anchorHash);
 };
 const teacherFrozen=createSave(world,opening);
 assertFrozen(teacherFrozen,'teacher-frozen');
 const session=await createStoredSession(disk,1);
 await session.import(encodeSave(teacherFrozen),{expectedToken:null});
 const command=(s,id,token=s.snapshot().token)=>s.advanceSummer({nodeId:id,expectedToken:token});
 await assert.rejects(command(session,'seal'),/not available/);
 await assert.rejects(command(session,'ast-score-release'),/not available/);
 assert.equal(counters.get(1),1);
 const beforeSummer=session.snapshot().token;
 const stale=await createStoredSession(disk,1);
 await command(session,'ast-sitting-1');
 assert.equal(session.summerState().publication,null);
 assertFrozen(session.snapshot().payload,'admissions-pending');
 await assert.rejects(command(stale,'ast-sitting-2',beforeSummer),{code:'STALE'});
 await stale.recover();
 const firstCount=counters.get(1);
 assert.equal((await command(stale,'ast-sitting-1',beforeSummer)).duplicate,true);
 assert.equal(counters.get(1),firstCount);
 await command(stale,'ast-sitting-2');
 await command(stale,'ast-score-release');
 const midSlot=await stale.export();
 // A durable read may reuse the validated summer replay solely to build a
 // projection. The ordinary independent projection remains an oracle.
 const {summerState}=await import('../src/storage/summer.js');
 let projectSummer;
 const owned=await restoreOwnedText(()=>midSlot,{onVerifiedSummer:project=>{projectSummer=project;}});
 assert.equal(typeof projectSummer,'function');
 assert.deepEqual(projectSummer(),summerState(owned));
 assert.equal(encodeSave(owned),midSlot);

 const published=stale.summerState().publication[fixture.candidates[0].personId];
 assert.ok(published);
 assertFrozen(stale.snapshot().payload,'admissions-pending');

 const second=await createStoredSession(disk,2);
 const review=await second.reviewImport(midSlot);
 assert.equal(review.incoming.identity.careerId,anchor.careerId);
 assert.equal(review.replacing,null);
 await second.import(midSlot,{expectedToken:review.token});
 assert.equal(await second.export(),midSlot);
 const visited=[];
 for(let count=0;count<20;count++){
  const next=second.summerState().next;
  if(next?.id==='seal')break;
  assert.ok(next?.id,'official policy must provide each next milestone');
  visited.push(next.id);
  await command(second,next.id);
  assertFrozen(second.snapshot().payload,'admissions-pending');
 }
 assert.ok(visited.includes('distribution-preferences-close')&&visited.includes('distribution-result-release')&&visited.includes('distribution-confirmation'));
 assert.equal(second.summerState().next.id,'seal');
 const publicProjection=second.summerState();
 assert.equal(publicProjection.confirmation[0].personId,fixture.candidates[0].personId);
 assert.equal(publicProjection.confirmation[0].status,'confirmed');
 assert.ok(publicProjection.confirmation[0].programmeBinding?.id??publicProjection.confirmation[0].programmeId);
 const sealToken=second.snapshot().token,nBeforeSeal=counters.get(2);
 const sealProbe={kind:'summer',expectedToken:sealToken,completionId:anchor.completionId,nodeId:'seal'};
 assert.equal(assessSaveWrite(await disk.read(2),sealProbe),'not-committed');
 await command(second,'seal',sealToken); // Ignore acknowledgement and read independently.
 assert.equal(assessSaveWrite(await disk.read(2),sealProbe),'committed');
 const reopened=await createStoredSession(disk,2);
 assert.equal((await command(reopened,'seal',sealToken)).duplicate,true);
 assert.equal(counters.get(2),nBeforeSeal+1);
 assertFrozen(reopened.snapshot().payload,'sealed');
 assert.equal(reopened.summerState().next,null);
 assert.deepEqual(reopened.summerState().publication,publicProjection.publication);
 assert.deepEqual(reopened.summerState().confirmation,publicProjection.confirmation);
 assert.equal(reopened.snapshot().payload.postGraduation.admissions.receipts.filter(r=>r.request.nodeId==='seal').length,1);
 await assert.rejects(command(reopened,'another-node'),/not available/);
 await assert.rejects(reopened.captureOpening(),{code:'CAREER_COMPLETE'});
 await assert.rejects(reopened.retry({}),{code:'CAREER_COMPLETE'});
 const sealed=await reopened.export(),twin=await createStoredSession(disk,3);
 await twin.import(sealed,{expectedToken:null});
 const imported=await createStoredSession(disk,3);
 assert.equal(await imported.export(),sealed);
 assertFrozen(imported.snapshot().payload,'sealed');
 assert.equal(await stale.export(),midSlot,'backup and sealing never mutate the original slot');
 const beforeInvalid=imported.snapshot().token;
 const corruptions=[
  mutate(sealed,d=>d.version=2),
  mutate(sealed,d=>d.postGraduation.anchor.rating.score+=0.125),
  mutate(sealed,d=>d.postGraduation.anchor.teacherStates[Object.keys(anchor.teacherStates)[0]]--),
  mutate(sealed,d=>d.postGraduation.admissions.receipts[0].request.id='invalid-operation-id'),
  mutate(sealed,d=>d.postGraduation.admissions.receipts[1].previousId='broken-chain'),
  mutate(sealed,d=>d.postGraduation.admissions.receipts.at(-1).result.status='forged'),
  mutate(sealed,d=>d.postGraduation.admissions.receipts.push(structuredClone(d.postGraduation.admissions.receipts.at(-1)))),
  mutate(sealed,d=>delete d.postGraduation),
 ];
 for(const tampered of corruptions){
  assert.throws(()=>restoreSave(tampered));
  await assert.rejects(imported.import(tampered,{expectedToken:beforeInvalid,confirmed:true}));
  assert.deepEqual(imported.snapshot().token,beforeInvalid);
 }
 await assert.rejects(imported.import(sealed,{expectedToken:beforeInvalid}),{code:'CONFIRM'});
 await assert.rejects(imported.import(sealed,{expectedToken:{...beforeInvalid,generation:beforeInvalid.generation+1},confirmed:true}),{code:'STALE'});
 assert.equal(await imported.export(),sealed);
 // Physical checksum rejection and compare-and-swap recovery, not a successful load from damaged pages.
 const saved=records.get(3);
 const damaged={...saved,packed:{...saved.packed,pages:structuredClone(saved.packed.pages)}};
 assert.ok(damaged.packed.pages[0] instanceof Uint8Array);
 damaged.packed.pages[0][0]^=1;records.set(3,damaged);
 await assert.rejects(createStoredSession(disk,3),{code:'CORRUPT'});
 const recovery=await reviewRecoveryImport(disk,3,sealed);
 assert.deepEqual(recovery.token,beforeInvalid);
 await assert.rejects(importRecoveryBackup(disk,3,sealed,{expectedToken:beforeInvalid}),{code:'CONFIRM'});
 await assert.rejects(importRecoveryBackup(disk,3,sealed,{expectedToken:{...beforeInvalid,generation:0},confirmed:true}),{code:'STALE'});
 assert.strictEqual(records.get(3),damaged);
 await importRecoveryBackup(disk,3,sealed,{expectedToken:beforeInvalid,confirmed:true});
 const recovered=await createStoredSession(disk,3);
 assert.equal(await recovered.export(),sealed);
 assert.equal(recovered.snapshot().token.generation,beforeInvalid.generation+1);
 // Independent view boundary: controlled term presentation is never part
 // of the v3 payload. Actual album and summer views independently join the
 // genuine day-one roster IDs with the official replay's confirmed output.
 const {renderNotebookReviews}=await import('../web/notebook-reviews.js');
 const {renderPhase20Career,projectCompletionAlbum,projectCompletionRating}=await import('../web/phase20-career-view.js');
 const {careerDestinationLabel,readStudentCareerDestination,readPublishedSubjectResult}=await import('../web/summer-admissions-view.js');
 const stages=makeControlledReviewProjection(fixture);
 const periodViews={semesters:stages.map(s=>({...s,status:'read',events:s.events.map(summary=>({summary}))})),years:[],pendingId:null};
 assert.equal(new Set(stages.map(s=>s.periodId)).size,6);
 const summer=recovered.summerState(),confirmedId=fixture.candidates[0].personId;
 const registry=world.numeric.evolution.world.registry;
 const viewArchive={data:{classId:registry.homeClassId,outcomes:fixture.people.map(p=>({personId:p.personId,qualification:{eligible:true}}))}};
 const album=projectCompletionAlbum(viewArchive,registry,null,null,summer,'2029-08-30');
 assert.deepEqual(new Set(album.map(p=>p.id)),new Set(fixture.people.map(p=>p.personId)));
 assert.equal(album.filter(p=>p.admissions).length,1);
 const recognized=readStudentCareerDestination(null,summer,confirmedId);
 assert.equal(recognized.status,'confirmed');
 assert.equal(album.find(p=>p.id===confirmedId).admissions,careerDestinationLabel(recognized));
 assert.ok(readPublishedSubjectResult(summer,confirmedId)?.subjects);
 const rating=recovered.snapshot().payload.postGraduation.anchor.rating;
 const terminal=projectCompletionRating({at:{date:anchor.at},rating,ratingBreakdown:rating});
 assert.deepEqual(terminal.breakdown.map(x=>x.weight),[35,10,30,25]);
 assert.equal(terminal.grade,rating.grade);
 const view={stages,markers:[],season:'summer',album,terminal};
 for(const [index,period] of stages.entries()){
  const summary=renderNotebookReviews(periodViews,period.id);
  const career=renderPhase20Career(view,{stageIndex:index});
  assert.ok(summary.includes(period.summary)&&career.includes(period.summary)&&career.includes(period.events[0]));
  assert.equal((career.match(/data-action="notebook-career-stage:/g)||[]).length,6);
  assert.ok(career.includes(period.classGrades===null?'尚無已公布結果':period.classGrades+' 位學生'));
  assert.doesNotMatch(summary,/data-action="review-ack:/);
 }
 assert.ok(renderPhase20Career(view,{mode:'album',albumId:confirmedId}).includes(album.find(p=>p.id===confirmedId).name));
 assert.ok(renderPhase20Career(view,{mode:'rating'}).includes('三年總評'));
 assert.equal(await recovered.export(),sealed);
 t.diagnostic(JSON.stringify({label:fixture.label,people:album.length,isolatedReviewPeriods:stages.map(s=>s.periodId),
  milestones:recovered.snapshot().payload.postGraduation.admissions.receipts.map(r=>r.request.nodeId),officialRating:{grade:rating.grade,score:rating.score},
  logicalCorruptionsRejected:corruptions.length,physicalDamageRejected:true}));

 assertFrozen(recovered.snapshot().payload,'sealed');
 // An entirely unmocked process must reject these bytes in the normal player
 // validator even though they exercised the complete controlled save/session boundary.
 const realGate=spawnSync(process.execPath,['--input-type=module','-e',`
  import {readFileSync} from 'node:fs';
  import {restoreSave} from './src/storage/format.js';
  try {restoreSave(readFileSync(0,'utf8'));process.exitCode=9;}
  catch(error){process.stdout.write(String(error.code??error.message));}
 `],{cwd:fileURLToPath(new URL('../',import.meta.url)),input:sealed,encoding:'utf8',timeout:30000});
 assert.equal(realGate.status,0,realGate.stderr);
 assert.equal(realGate.stdout,'POST_GRADUATION');
 assert.equal(realCareer.careerResult(recovered.snapshot().payload.world),null,
  'Unsubstituted runtime does not recognize a legally completed career in this test');
});
