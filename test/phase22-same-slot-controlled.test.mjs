import {EIGHT_CAMPUS_POLICY} from '../src/academics/campus-competition.js';
import {ORDINARY_FINAL_POLICY} from '../src/academics/ordinary-campus-entry.js';
/**
 * Controlled storage-boundary test, never a formal career fixture/export.
 * Run alone: node --experimental-test-module-mocks --test test/phase22-same-slot-controlled.test.mjs
 *
 * Substitute ONLY three institutional proof readers for a controlled June
 * anchor and summer applicant. The real game world is kept on day one, and
 * the real session, v3 save validator, summer reducer, authority, scoring,
 * allocation and operation IDs run below. All bytes stay in memory.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as career from '../src/runtime/career.js';
import * as terminal from '../src/runtime/post-graduation.js';
import {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY} from '../src/academics/campus-preferences.js';
import {CAMPUS_ADMISSION_POLICY,campusSeats,campusProgrammes,competitionProgramme} from '../src/academics/campus-admissions.js';
import {secondStageSubjectMerit} from '../src/academics/subject-admission-rules.js';
import * as office from '../src/runtime/official-summer.js';
import {summerAdmissionsPolicy,verifiedSummerSeasonComplete} from '../src/runtime/summer-admissions.js';
import {DISTRIBUTION_PROGRAMMES} from '../src/academics/distribution-programmes.generated.js';
import {fictionalProgrammeBindings} from '../src/academics/fictional-programmes.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {runtimeOf,WorldError} from '../src/runtime/model.js';
import {nextProgression} from '../src/runtime/progression.js';

test('controlled single-slot lifecycle: restore certified results and seal exactly once, without a three-year run',async t=>{
 const seed=224,difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'controlled-v3-boundary-only',
  taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const {world}=prepareWorldOperation(opening,nextProgression(opening).request);
 assert.equal(world.position.date,'2026-07-20');
 assert.equal(opening.position.date,'2026-07-20');
 assert.equal(career.careerResult(world),null,'No real teacher completion is ever generated');
 const revision=runtimeOf(world).revision,anchor={careerId:world.identity.careerId,completionId:'controlled-receipt',
  at:'2029-06-29',teacherStates:{精神:71},teacherAbilities:{說明:68},rating:{status:'rated',grade:'S',score:86.18084915268318}};
 const marked=w=>w?.identity?.careerId===anchor.careerId&&runtimeOf(w).revision===revision;
 const candidate={personId:'controlled-student',credential:'high-school-diploma',credentialReceiptId:'controlled-cohort',
  graduationFlow:'education',confirmed:false,group:1,preparation:100,registration:{receiptId:'controlled-June',
   date:'2029-06-19',subjects:['歷史','地理','公民與社會']},
  gsat:{published:true,subjects:Object.fromEntries(['國文','英文'].map(n=>[n,{status:'present',grade15:15,grade60:60,raw:100,rawMax:100}]))},
  listening:{published:true,level:'A'},schoolCatalogue:fictionalProgrammeBindings('controlled-v3-catalogue'),
  academic:{subjects:Object.fromEntries(['歷史','地理','公民'].map(n=>[n,{mastery:100,state:100,participation:100,attendance:100}]))}};
 const inventory=Object.fromEntries(Object.keys(DISTRIBUTION_PROGRAMMES)
  .filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution').map(id=>[id,id==='group1-tier0'?1:0]));
 let candidates=[candidate],authority=office.officialSummerAuthority(anchor,candidates,inventory);
 let unresolved=[];
 let policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates},authority,
  seasonComplete:s=>unresolved.length===0&&s.confirmation.length===1&&s.confirmation[0].status==='confirmed'});
 t.mock.module(new URL('../src/runtime/career.js',import.meta.url),{exports:{...career,
  careerResult:w=>marked(w)?{id:anchor.completionId}:career.careerResult(w)},cache:true});
 t.mock.module(new URL('../src/runtime/post-graduation.js',import.meta.url),{exports:{...terminal,
  frozenTeacherArchiveOfValidatedWorld:w=>marked(w)?structuredClone(anchor):terminal.frozenTeacherArchiveOfValidatedWorld(w)},cache:true});
 t.mock.module(new URL('../src/runtime/official-summer.js',import.meta.url),{exports:{...office,
  officialSummerOfValidatedWorld:(w,a)=>{
   assert.ok(marked(w));assert.deepEqual(a,anchor);
   return {policy,authority,candidates,unresolved,excluded:[]};
  }},cache:true});
 const {createStoredSession}=await import('../src/storage/session.js');
 const {assessSaveWrite}=await import('../web/save-write-reconcile.js');
 const {createSave,restoreSave,encodeSave,saveToken,sameToken}=await import('../src/storage/format.js');
 const {packStoredText,unpackStoredText}=await import('../src/storage/indexeddb.js');
 // Same fencing contract as the slot adapter; genuine v3 JSON is parsed
 // under the controlled proof readers before every storage write and read.
 const slots=new Map(),writes=new Map();
 const db={
  async read(slot){const row=slots.get(slot);return row?{token:structuredClone(row.token),payload:restoreSave(row.text)}:{token:null,payload:null};},
  async write(slot,payload,expected){
   if(!sameToken(slots.get(slot)?.token??null,expected))throw new WorldError('STALE','slot changed');
   const text=encodeSave(payload),generation=(writes.get(slot)??0)+1,token=saveToken({payload,generation});
   slots.set(slot,{text,token});writes.set(slot,generation);return db.read(slot);
  }
 };
 const session=await createStoredSession(db,1),frozen=createSave(world,opening);
 assert.equal(frozen.postGraduation.stage,'teacher-frozen');
 await session.import(encodeSave(frozen),{expectedToken:null});
 const command=(s,id,token=s.snapshot().token)=>s.advanceSummer({nodeId:id,expectedToken:token});
 await assert.rejects(command(session,'seal'),/not available/);
 const beforeJuly=session.snapshot().token;
 await command(session,'ast-sitting-1',beforeJuly);
 assert.equal(session.summerState().publication,null);
 const peer=await createStoredSession(db,1),beforeSecond=peer.snapshot().token;
 assert.equal((await command(peer,'ast-sitting-1',beforeJuly)).duplicate,true);
 await command(peer,'ast-sitting-2',beforeSecond);
 await assert.rejects(command(session,'ast-score-release',beforeSecond),{code:'STALE'});
 await session.recover();
 const publicationCheck={kind:'summer',expectedToken:session.snapshot().token,completionId:anchor.completionId,nodeId:'ast-score-release'};
 const beforePublicationWrites=writes.get(1);
 assert.equal(assessSaveWrite(await db.read(1),publicationCheck),'not-committed');
 await command(session,'ast-score-release'); // Deliberately discard the UI acknowledgement.
 assert.equal(assessSaveWrite(await db.read(1),publicationCheck),'committed');
 assert.equal(writes.get(1),beforePublicationWrites+1);
 const mid=await session.export(),packed=await packStoredText(mid);
 assert.equal(await unpackStoredText(packed.metadata,packed.pages),mid);
 const tampered=JSON.parse(mid),receipt=tampered.postGraduation.admissions.receipts[0];
 receipt.request.id='alternate-operation';
 const alternate=terminal.applyPostGraduationSection(terminal.createPostGraduationSection(anchor,policy),anchor,receipt.request,policy);
 tampered.postGraduation.admissions=alternate.section;
 assert.throws(()=>restoreSave(tampered),/invalid summer operation identity/);
 const anchorEdit=JSON.parse(mid);anchorEdit.postGraduation.anchor.rating.score=99;
 assert.throws(()=>restoreSave(anchorEdit),/invalid summer save envelope/);
 const backup=await createStoredSession(db,2);
 await backup.import(mid,{expectedToken:null});
 assert.equal(await backup.export(),mid);
 await command(backup,'distribution-preferences-close');
 await command(backup,'distribution-result-release');
 assert.equal(backup.summerState().confirmation,null);
 await assert.rejects(command(backup,'seal'),/not available/);
 await command(backup,'distribution-confirmation');
 assert.equal(backup.summerState().confirmation[0].status,'confirmed');
 assert.deepEqual(backup.summerState().confirmation[0].programmeBinding,candidate.schoolCatalogue['group1-tier0']);
 assert.deepEqual(backup.snapshot().payload.world,world);
 assert.deepEqual(backup.snapshot().payload.opening,opening);
 unresolved=[{personId:'not-yet-processed',reason:'fixture-pending'}];
 assert.equal(backup.summerState().next,null);
 await assert.rejects(command(backup,'seal'),/not available/);
 unresolved=[];
 assert.equal(backup.summerState().next.id,'seal');
 const beforeSeal=backup.snapshot().token,writesBefore=writes.get(2);
 await command(backup,'seal',beforeSeal);
 const reloaded=await createStoredSession(db,2);
 const duplicate=await command(reloaded,'seal',beforeSeal);
 assert.equal(duplicate.duplicate,true);
 assert.equal(writes.get(2),writesBefore+1);
 assert.equal(reloaded.summerState().stage,'sealed');
 await assert.rejects(command(reloaded,'new-summer-event'),/not available/);
 await assert.rejects(reloaded.captureOpening(),{code:'CAREER_COMPLETE'});
 await assert.rejects(reloaded.retry({}),{code:'CAREER_COMPLETE'});
 const final=await reloaded.export(),third=await createStoredSession(db,3);
 await third.import(final,{expectedToken:null});
 assert.equal(await third.export(),final);
 assert.deepEqual(third.snapshot().payload.world,world);
 assert.deepEqual(third.snapshot().payload.postGraduation.anchor,anchor);
 assert.equal(third.snapshot().payload.postGraduation.admissions.receipts.filter(r=>r.request.kind==='seal').length,1);
 assert.equal(await session.export(),mid,'Restoring an exported backup does not alter original slot');
 // The last controlled case changes only the June cohort proof and an
 // existing offer's disposition, not the world or transaction code.
 candidates=[candidate,{...candidate,personId:'controlled-student-two',registration:{...candidate.registration,receiptId:'controlled-June-two'}}];
 const vacancyOffice=office.officialSummerAuthority(anchor,candidates,inventory);
 authority=(id,s)=>{
  const proof=vacancyOffice(id,s);
  if(id==='distribution-confirmation')proof.rows[0].status='declined';
  return proof;
 };
 policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates},authority,vacancyRound:true,finalRound:{unresolved:[]},
  seasonComplete:s=>verifiedSummerSeasonComplete(s,candidates,[])});
 slots.delete(1);slots.delete(2);
 const fourth=await createStoredSession(db,1);
 await fourth.import(encodeSave(frozen),{expectedToken:null});
 for(const id of ['ast-sitting-1','ast-sitting-2','ast-score-release','distribution-preferences-close','distribution-result-release',
  'distribution-confirmation','vacancy-preferences-close','vacancy-result-release'])await command(fourth,id);
 assert.equal(fourth.summerState().vacancy.outcomes.filter(o=>o.status==='offered').length,1);
 const vacancySave=await fourth.export();
 const fifth=await createStoredSession(db,2);
 await fifth.import(vacancySave,{expectedToken:null});
 assert.equal(await fifth.export(),vacancySave);
 assert.equal(fifth.summerState().next.id,'vacancy-confirmation');
 const beforeConfirm=fifth.snapshot().token,writesBeforeConfirm=writes.get(2);
 await command(fifth,'vacancy-confirmation',beforeConfirm);
 assert.equal((await command(fifth,'vacancy-confirmation',beforeConfirm)).duplicate,true);
 assert.equal(writes.get(2),writesBeforeConfirm+1);
 assert.equal(fifth.summerState().vacancy.confirmation[0].status,'confirmed');
 assert.equal(fifth.summerState().vacancy.closed,true);
 assert.equal(fifth.summerState().next.id,'final-score-release');
 await assert.rejects(command(fifth,'final-score-confirmation'),/not available/);
 await command(fifth,'final-score-release');
 const offered=fifth.summerState().finalScore.outcomes[0];
 assert.equal(offered.programmeId,'group1-tier1');
 assert.deepEqual(offered.programmeBinding,candidate.schoolCatalogue['group1-tier1']);
 const scoreExport=await fifth.export();
 const altered=JSON.parse(scoreExport);
 altered.postGraduation.admissions.receipts.at(-1).result.inventory.byModel['group1-tier1']=2;
 assert.throws(()=>restoreSave(altered),/differs from legal replay/);
 slots.delete(3);
 const resumed=await createStoredSession(db,3);
 await resumed.import(scoreExport,{expectedToken:null});
 assert.equal(await resumed.export(),scoreExport);
 const token=resumed.snapshot().token,writeCount=writes.get(3);
 await command(resumed,'final-score-confirmation',token);
 assert.equal((await command(resumed,'final-score-confirmation',token)).duplicate,true);
 assert.equal(writes.get(3),writeCount+1);
 assert.equal(resumed.summerState().finalScore.dispositions[0].status,'confirmed');
 assert.equal(resumed.summerState().next.id,'seal');
 const sealCheck={kind:'summer',expectedToken:resumed.snapshot().token,completionId:anchor.completionId,nodeId:'seal'};
 const beforeSealWrites=writes.get(3);
 assert.equal(assessSaveWrite(await db.read(3),sealCheck),'not-committed');
 await command(resumed,'seal'); // Lost acknowledgement: the application only rereads.
 assert.equal(assessSaveWrite(await db.read(3),sealCheck),'committed');
 assert.equal(writes.get(3),beforeSealWrites+1);
 assert.equal(resumed.summerState().stage,'sealed');
 assert.deepEqual(resumed.snapshot().payload.world,world);
 assert.deepEqual(resumed.snapshot().payload.postGraduation.anchor,anchor);
 assert.equal(restoreSave(await resumed.export()).postGraduation.stage,'sealed');
 await assert.rejects(command(fifth,'seal'),/not available/);
 assert.deepEqual(fifth.snapshot().payload.world,world);
 assert.deepEqual(fifth.snapshot().payload.postGraduation.anchor,anchor);

 // Controlled five-student final round: all existing places are preserved;
 // the single qualified shortage may use an independent, recorded extra seat.
 candidates=Array.from({length:5},(_,i)=>({...candidate,personId:'ordinary-'+i,
  registration:{...candidate.registration,receiptId:'ordinary-june-'+i},schoolCatalogue:fictionalProgrammeBindings('test')}));
 const emptyInventory=Object.fromEntries(Object.keys(inventory).map(id=>[id,0]));
 authority=office.officialSummerAuthority(anchor,candidates,emptyInventory);
 policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates},authority,vacancyRound:true,
  finalRound:{unresolved:[],oneSeat:true},seasonComplete:s=>verifiedSummerSeasonComplete(s,candidates,[])});
 slots.delete(1);slots.delete(2);
 const capped=await createStoredSession(db,1);
 await capped.import(encodeSave(frozen),{expectedToken:null});
 while(capped.summerState().next?.id!=='final-score-one-seat-release'){
  const next=capped.summerState().next;
  assert.ok(next&&next.id!=='seal');
  await command(capped,next.id);
 }
 const original=capped.summerState().finalScore.dispositions;
 assert.equal(original.filter(r=>r.status==='confirmed').length,4);
 const shortage=original.find(r=>r.reason==='no-seat');
 assert.ok(shortage);
 await assert.rejects(command(capped,'final-score-one-seat-confirmation'),/not available/);
 await command(capped,'final-score-one-seat-release');
 assert.equal(capped.summerState().oneSeat.personId,shortage.personId);
 assert.equal(capped.summerState().oneSeat.programmeId,'group1-tier2');
 const complement=await capped.export();
 const alteredSeat=JSON.parse(complement);
 alteredSeat.postGraduation.admissions.receipts.at(-1).result.seat.seats=2;
 assert.throws(()=>restoreSave(alteredSeat),/differs from legal replay/);
 const single=await createStoredSession(db,2);
 await single.import(complement,{expectedToken:null});
 assert.equal(await single.export(),complement);
 const complementToken=single.snapshot().token,count=writes.get(2);
 await command(single,'final-score-one-seat-confirmation',complementToken);
 assert.equal((await command(single,'final-score-one-seat-confirmation',complementToken)).duplicate,true);
 assert.equal(writes.get(2),count+1);
 assert.deepEqual(single.summerState().finalScore.dispositions,original);
 assert.equal(single.summerState().oneSeat.confirmation.status,'confirmed');
 assert.equal(single.summerState().next.id,'seal');
 await command(single,'seal');
 assert.equal(restoreSave(await single.export()).postGraduation.stage,'sealed');
 assert.deepEqual(single.snapshot().payload.postGraduation.anchor,anchor);
 assert.deepEqual(single.snapshot().payload.world,world);

 // Named v3 is a distinct policy. A prior positive signed general application
 // may be confirmed through the final pool even without a lawful AST match.
 candidates=[];
 const personId='named-campus-learner';
 const weakId='weak-ordinary-learner';
 unresolved=[{personId,reason:'no-eligible-subject-route',receiptId:'closed-registration'},
  {personId:weakId,reason:'no-eligible-subject-route',receiptId:'weak-closed-registration'}];
 const programme=competitionProgramme(campusProgrammes().find(p=>p.id.startsWith('U43/')&&p.group===2&&p.capacityByRoute.final>0),EIGHT_CAMPUS_POLICY);
 const choice={programmeId:programme.id,review:73,interview:70};
 const gsat={published:true,subjects:{英文:5,數學A:6,自然:5}};
 const merit=secondStageSubjectMerit(programme,gsat,choice).merit;
 const finalApplicants=[{personId,intent:'university',group:8,secondaryGroup:2,gsat,preferences:[programme.id],applications:[choice],
  credential:'high-school-diploma',credentialReceiptId:'frozen-roster',
  offers:[{id:'published-applied-option',programmeId:programme.id,status:'regular',route:'application',publishedAt:'2029-06-01',merit}]},
  {personId:weakId,intent:'university',group:8,secondaryGroup:8,credential:'high-school-diploma',credentialReceiptId:'frozen-roster',
   gsat:{published:true,subjects:{英文:0,數學A:0,自然:0}},preferences:[],applications:[],offers:[],
   gsatEvidence:{registrationOrder:31,publicationOrder:92,registeredOn:'2028-11-01',examOn:'2029-01-22',publishedOn:'2029-02-26'}}];
 const campusPolicy=CAMPUS_ADMISSION_POLICY,campusPreferenceSeed='controlled-individual-preferences',ordinaryFinalPolicy=ORDINARY_FINAL_POLICY,campusTierFitPolicy=CAMPUS_TIER_FIT_POLICY,campusCompetitionPolicy=EIGHT_CAMPUS_POLICY;
 authority=office.officialSummerAuthority(anchor,candidates,campusSeats('distribution'),{unresolved,campusPolicy,finalApplicants,seed,campusPreferenceSeed,ordinaryFinalPolicy,campusTierFitPolicy,campusCompetitionPolicy});
 policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates},authority,vacancyRound:true,
  finalRound:{unresolved,campusPolicy,applicants:finalApplicants,campusPreferenceSeed,ordinaryFinalPolicy,campusTierFitPolicy,campusCompetitionPolicy},seasonComplete:s=>verifiedSummerSeasonComplete(s,candidates,unresolved)});
 slots.delete(1);slots.delete(2);
 const named=await createStoredSession(db,1);
 await named.import(encodeSave(frozen),{expectedToken:null});
 while(named.summerState().next?.id!=='final-score-confirmation'){
  const n=named.summerState().next;assert.ok(n&&n.id!=='seal');await command(named,n.id);
 }
 const namedExport=await named.export();
 const namedReload=await createStoredSession(db,2);
 await namedReload.import(namedExport,{expectedToken:null});
 assert.equal(await namedReload.export(),namedExport);
 const lastToken=namedReload.snapshot().token;
 await command(namedReload,'final-score-confirmation',lastToken);
 assert.equal((await command(namedReload,'final-score-confirmation',lastToken)).duplicate,true);
 assert.equal(namedReload.summerState().finalScore.dispositions[0].programmeId,programme.id);
 const oldDisposition=structuredClone(namedReload.summerState().finalScore.dispositions);
 assert.equal(namedReload.summerState().next.id,'ordinary-final-preferences');
 await assert.rejects(command(namedReload,'seal'),/not available/);
 await command(namedReload,'ordinary-final-preferences');
 await command(namedReload,'ordinary-final-release');
 assert.deepEqual(namedReload.summerState().ordinary.offers.map(x=>x.personId),[weakId]);
 const ordinaryExport=await namedReload.export();
 slots.delete(1);
 const ordinary=await createStoredSession(db,1);
 await ordinary.import(ordinaryExport,{expectedToken:null});
 assert.equal(await ordinary.export(),ordinaryExport);
 const beforeOrdinary=ordinary.snapshot().token;
 await command(ordinary,'ordinary-final-confirmation',beforeOrdinary);
 assert.equal((await command(ordinary,'ordinary-final-confirmation',beforeOrdinary)).duplicate,true);
 assert.deepEqual(ordinary.summerState().finalScore.dispositions,oldDisposition);
 assert.equal(ordinary.summerState().ordinary.confirmation[0].status,'confirmed');
 await command(ordinary,'seal');
 const enrolled=restoreSave(await ordinary.export());
 assert.equal(enrolled.postGraduation.stage,'sealed');
 assert.ok(enrolled.postGraduation.admissions.policy.endsWith(CAMPUS_ADMISSION_POLICY+':'+CAMPUS_PREFERENCE_POLICY+':'+ORDINARY_FINAL_POLICY+':'+EIGHT_CAMPUS_POLICY));
 assert.deepEqual(enrolled.postGraduation.anchor,anchor);
 assert.deepEqual(enrolled.world,world);
 const sealedToken=ordinary.snapshot().token,freshSeed=225;
 const fresh=createIntegratedDirectOpening({seed:freshSeed,difficulty,subject:'數學',
  careerKey:'controlled-v3-new-opening-only',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(freshSeed,difficulty)});
 const openingCheck={kind:'opening',expectedToken:sealedToken,careerId:fresh.identity.careerId,attemptId:fresh.identity.attemptId};
 const beforeRestart=writes.get(1);
 assert.equal(assessSaveWrite(await db.read(1),openingCheck),'not-committed');
 await assert.rejects(ordinary.restart(fresh,{expectedToken:sealedToken}),{code:'CONFIRM'});
 await ordinary.restart(fresh,{expectedToken:sealedToken,confirmed:true}); // Drop acknowledgement.
 assert.equal(assessSaveWrite(await db.read(1),openingCheck),'committed');
 assert.equal(writes.get(1),beforeRestart+1);
 assert.deepEqual(ordinary.snapshot().payload.world,ordinary.snapshot().payload.opening);
 assert.equal(ordinary.snapshot().payload.postGraduation,undefined);

});
