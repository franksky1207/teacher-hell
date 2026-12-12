/** 25-C/E Tier 1: block-local official receipts, never a full career fixture.
 * Run: node --experimental-test-module-mocks --test test/phase25-terminal-receipts.test.mjs
 *
 * The June read-side input is an explicit projection of prior institutional
 * gates, based on a real opening roster, and is NOT a restorable world.
 * Summer supplies bounded, controlled academic proofs only. The office, scoring,
 * named campus rules, policy transition, runtime receipt replay and v3 summer
 * section validator are the production functions. Do not import this as a save.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createId} from '../src/contracts/foundation.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {compileThreeYearCareerCompletion,readCareerCompletion,careerResult} from '../src/runtime/career.js';
import {capturePhase20RatingTerminal,PHASE20_RATING_KEY} from '../src/runtime/phase20-rating-data.js';
import {frozenTeacherArchiveOfValidatedWorld,readFrozenTeacherArchive,frozenTeacherSaveSection} from '../src/runtime/post-graduation.js';
import {FROZEN_TEACHER_END as END} from '../src/calendar/post-graduation.js';
import {positionFor,calendarDay} from '../src/calendar/calendar.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {campusSeats,CAMPUS_ADMISSION_POLICY} from '../src/academics/campus-admissions.js';
import {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY} from '../src/academics/campus-preferences.js';
import {EIGHT_CAMPUS_POLICY} from '../src/academics/campus-competition.js';
import {ORDINARY_FINAL_POLICY} from '../src/academics/ordinary-campus-entry.js';
import {COMPLETE_RECORDS} from '../src/academics/complete-records.js';
import {GSAT_JOURNAL_POLICY,completeGsatResults} from '../src/academics/gsat-journal.js';
import {GSAT_SUBJECTS,gsatSubjectResult} from '../src/academics/gsat-score.js';
import {STUDENT_FLOW_POLICY} from '../src/academics/admissions.js';
import {chooseJuneSubjects} from '../src/academics/summer-student-choice.js';
import {AST_SUBJECTS} from '../src/academics/ast-score.js';
import * as intake from '../src/runtime/summer-intake.js';
import * as academic from '../src/runtime/academics.js';

const KEY='teacher-hell/world';
const pristine=()=>createIntegratedDirectOpening({seed:224,difficulty:'normal',subject:'數學',
 careerKey:'phase25-test-tier1-isolated-source',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(224,'normal')});
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const from=(termDate,slot,opening)=>positionFor(termDate,slot,2026,'three-year',opening.extensions[KEY].plan.calendarVersion);

function juneReadSide(opening){
 const n=opening.numeric.evolution.world,rt=opening.extensions[KEY],slot=calendarDay(END,3,rt.plan.calendarVersion).slots.at(-1).id;
 // A *read projection* at the official capture signature, not a proposed
 // transition, narrative replay, reconstructed world or saved v3.
 const position=from(END,slot,opening);
 const inputs={...opening,position};
 const terminal=capturePhase20RatingTerminal(inputs);
 const at={date:END,slotId:slot};
 const archive={id:'tier1:controlled-prior-class',type:'cohort-completion',at,
  data:{classId:n.registry.homeClassId,outcomes:n.classroom.studentIds.map(personId=>({personId,
   qualification:{version:2,eligible:true,certificateEligible:false}}))}};
 const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
 const predecessors=[
  ...[1,2,3].map(year=>({type:'annual-success',id:'tier1:controlled-year-'+year,data:{year,evidence:null}})),
  ...terms.flatMap(term=>[{type:'semester-review',id:'tier1:controlled-review-'+term},
   {type:'semester-review-read',data:{reviewId:'tier1:controlled-review-'+term}}]),
  ...[1,2,3,4].flatMap(week=>[{type:'aftercare-week-summary',id:'tier1:controlled-aftercare-'+week},
   {type:'p-career-complete',data:{storyId:'P6-00'+week}}]),
  archive,
 ];
 const boundary={...inputs,numeric:{...opening.numeric,evolution:{...opening.numeric.evolution,world:{
  ...n,classroom:{...n.classroom,studentIds:[]}}}},
  extensions:{...opening.extensions,[KEY]:{...rt,history:predecessors},
   [PHASE20_RATING_KEY]:{...opening.extensions[PHASE20_RATING_KEY],terminal}}};
 const completion={id:'tier1:controlled-envelope-for-production-compiled-result',type:'career-completion',at,
  data:compileThreeYearCareerCompletion(boundary)};
 const completionView={...boundary,extensions:{...boundary.extensions,
  [KEY]:{...boundary.extensions[KEY],history:[...predecessors,completion]}}};
 return {inputs,boundary,completionView,terminal,completion,terms};
}

test('Tier 1 June: production terminal compiler and June freeze projection, excluding a full year-settlement proof',()=>{
 const opening=pristine(),before=digest(opening);
 assert.equal(opening.position.date,'2026-07-20');
 assert.equal(careerResult(opening),null);
 assert.throws(()=>readFrozenTeacherArchive(opening),/legal rated June 29/);
 const command={id:createId('operation',['phase25-tier1-critical-negative']),attemptId:opening.identity.attemptId,
  actorId:opening.identity.playerId,expectedRevision:opening.extensions[KEY].revision,preconditions:[],
  operations:[{type:'settle-school-year'}]};
 assert.throws(()=>prepareWorldOperation(opening,command),/annual|ANNUAL/i);
 assert.throws(()=>capturePhase20RatingTerminal(opening),/legal final date only/);
 const {boundary,completionView,terminal,completion,terms}=juneReadSide(opening);
 const checked=readCareerCompletion(completionView);
 const anchor=frozenTeacherArchiveOfValidatedWorld(completionView),frozen=frozenTeacherSaveSection(anchor);
 assert.equal(checked.id,completion.id);
 assert.deepEqual(checked.reviewIds,terms.map(id=>'tier1:controlled-review-'+id));
 assert.equal(checked.annualIds.length,3);assert.equal(checked.rating.status,'rated');
 assert.deepEqual(Object.fromEntries(Object.entries(checked.abilities).map(([name,x])=>[name,x.end])),terminal.abilities);
 assert.deepEqual(checked.states,terminal.states);
 assert.deepEqual(anchor.teacherAbilities,checked.abilities);assert.deepEqual(anchor.teacherStates,terminal.states);
 assert.deepEqual(anchor.rating,checked.rating);
 assert.equal(anchor.at,END);assert.equal(frozen.stage,'teacher-frozen');assert.equal(frozen.admissions,null);
 assert.equal(Object.keys(terminal.abilities).length,6);assert.equal(Object.keys(terminal.states).length,4);
 assert.equal(Object.keys(terminal.classStudents).length,40);
 assert.equal(checked.ratingBreakdown.score,checked.rating.score);
 assert.deepEqual(Object.keys(checked.ratingBreakdown.components).sort(),['s1','s2','s3','s4']);
 const missing={...boundary,extensions:{...boundary.extensions,[KEY]:{...boundary.extensions[KEY],
  history:boundary.extensions[KEY].history.filter(h=>h.data?.reviewId!=='tier1:controlled-review-2029:spring')}}};
 assert.throws(()=>compileThreeYearCareerCompletion(missing),/requires all six reviewed terms/);
 // Historical validators still cannot accept the controlled input as a world.
 assert.throws(()=>readFrozenTeacherArchive(completionView));
 assert.equal(digest(opening),before);
 if(process.env.PHASE25_RECEIPTS==='1')console.log('C25_JUNE_READSIDE '+JSON.stringify({
  qualification:'controlled predecessor projection, not validated world/transacted freeze',
  date:anchor.at,abilities:anchor.teacherAbilities,states:anchor.teacherStates,rating:anchor.rating,
  components:checked.ratingBreakdown.components,reviewTerms:terms}));
});

// Engineering input ability/entropy, but every mark and raw scale comes
// from the formal scorer (including the 144/128 social/nature scales).
const GSAT=Object.freeze(Object.fromEntries(GSAT_SUBJECTS.map(name=>[name,gsatSubjectResult(name,100,5)])));
function summerProofs(world,anchor){
 const [examinee,ordinary,earlier]=world.numeric.evolution.world.classroom.studentIds;
 const calendar=admissionCalendar(2026,world.extensions[KEY].plan.calendarVersion);
 const dateOf=id=>calendar.find(n=>n.id===id).date;
 assert.ok(completeGsatResults(GSAT));
 const students=Object.fromEntries([examinee,ordinary,earlier].map((personId,i)=>[personId,{
  personId,intent:'university',group:1,secondaryGroup:2,preparation:95,
  graduationFlow:'education',listening:{published:true,level:'A'},confirmed:i===2?{programmeId:'controlled-earlier'}:null,
  gsat:{registered:true,published:true,results:GSAT,registration:{date:dateOf('gsat-register'),sourceOrder:1},
   examDate:dateOf('gsat-exam'),publishedAt:dateOf('gsat-release'),publicationOrder:2},offers:[],applications:[],
 }]));
 const entrance={gsatPolicy:GSAT_JOURNAL_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,
  campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,campusPreferencePolicy:CAMPUS_PREFERENCE_POLICY,
  campusTierFitPolicy:CAMPUS_TIER_FIT_POLICY,campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,ordinaryFinalPolicy:ORDINARY_FINAL_POLICY,
  fictionalProgrammePolicy:true,completeRecords:COMPLETE_RECORDS,flowSeed:'phase25-tier1-controlled-campus',
  completed:[{kind:'subject-register',date:dateOf('subject-register')}],students};
 const june=chooseJuneSubjects(students[examinee],true,entrance.flowSeed,EIGHT_CAMPUS_POLICY);
 assert.ok(june.subjects.length>=2&&june.programmeIds.length>0);
 students[examinee].subject={registered:true,registration:{receiptId:'controlled-june-registration',date:dateOf('subject-register'),
  subjects:june.subjects}};
 // A witness for the approved ordinary-campus path can lack a successful AST
 // registration but still hold valid GSAT, credential and preferences.
 students[ordinary].subject={registered:false,registration:{receiptId:'controlled-june-no-valid-registration',
  date:dateOf('subject-register'),subjects:[]}};
 const subjectSkills=Object.fromEntries(Object.values(AST_SUBJECTS).map(name=>
  [name,{mastery:95,state:95,participation:95,attendance:100}]));
 const snapshot={entrance,students:{[examinee]:{subjects:subjectSkills},[ordinary]:{subjects:subjectSkills}}};
 const completion={id:anchor.completionId,at:{date:END},data:{careerId:anchor.careerId,postCareerEligibility:
  [examinee,ordinary,earlier].map(personId=>({personId,educationEligibility:'high-school-diploma',
   admission:{routeEligibility:personId===earlier?'confirmed':'open'}}))}};
 return {snapshot,verified:intake.projectSummerIntake({anchor,completion,academic:snapshot,
  eligibilityReceiptId:'controlled-tier1-cohort-evidence'}),june,examinee,ordinary,earlier};
}

test('Tier 1 official summer transaction, 8-tier campus flow, separate vacancy processing, seal and replay',async t=>{
 const world=pristine(),before=digest(world);
 const anchor=frozenTeacherArchiveOfValidatedWorld(juneReadSide(world).completionView),anchorHash=digest(anchor);
 const p=summerProofs(world,anchor);
 assert.equal(p.verified.candidates.length,1);
 assert.equal(p.verified.finalApplicants.length,2);
 assert.deepEqual(p.verified.excluded,[{personId:p.earlier,reason:'earlier-confirmation'}]);
 assert.deepEqual(p.verified.unresolved.map(r=>[r.personId,r.reason]),[[p.ordinary,'no-valid-registration']]);
 // Scope test-only predecessor reads to this exact unchanged genuine world.
 // The published office, scoring, state machine and receipt engine are real.
 const witness=w=>w===world;
 t.mock.module(new URL('../src/runtime/summer-intake.js',import.meta.url),{
  exports:{...intake,summerIntakeOfValidatedWorld:(w,a)=>{
   assert.ok(witness(w));assert.deepEqual(a,anchor);return structuredClone(p.verified);
  }},cache:true});
 t.mock.module(new URL('../src/runtime/academics.js',import.meta.url),{
  exports:{...academic,academicState:(w,...args)=>witness(w)?structuredClone(p.snapshot):academic.academicState(w,...args)},
  cache:true});
 const {summerState,advanceSummer,validateSummerSection}=await import('../src/storage/summer.js');
 let payload={world,postGraduation:frozenTeacherSaveSection(anchor)}; // Not exported/accepted as whole-v3 save.
 assert.equal(summerState(payload).stage,'teacher-frozen');
 assert.throws(()=>advanceSummer(payload,'seal'),/milestone is not available/);
 assert.throws(()=>advanceSummer(payload,'distribution-result-release'),/milestone is not available/);
 const ordered=[
  ['ast-sitting-1','2029-07-14'],['ast-sitting-2','2029-07-15'],['ast-score-release','2029-07-30'],
  ['distribution-preferences-close','2029-08-05'],['distribution-result-release','2029-08-13'],
  ['distribution-confirmation','2029-08-13'],['vacancy-preferences-close','2029-08-18'],
  ['vacancy-result-release','2029-08-20'],['vacancy-confirmation','2029-08-22'],
  ['final-score-release','2029-08-22'],['final-score-confirmation','2029-08-22'],
  ['ordinary-final-preferences','2029-08-22'],['ordinary-final-release','2029-08-22'],
  ['ordinary-final-confirmation','2029-08-22'],['seal','2029-08-22']];
 const seen=[],publicStages=new Map(),unknown='not-an-official-node';
 assert.equal(summerState(payload).publication,null);
 for(const [nodeId,date] of ordered){
  assert.deepEqual([summerState(payload).next?.id,summerState(payload).next?.date],[nodeId,date],nodeId);
  const next=advanceSummer(payload,nodeId), prior=payload.postGraduation.admissions?.receipts?.at(-1)?.id??anchor.completionId;
  assert.equal(next.duplicate,false);assert.deepEqual(next.settled,{nodeId,date});
  payload=next.payload;
  assert.equal(payload.world,world);assert.equal(digest(payload.world),before);assert.equal(digest(payload.postGraduation.anchor),anchorHash);
  const r=payload.postGraduation.admissions.receipts.at(-1);
  assert.equal(r.sequence,seen.length+1);assert.equal(r.previousId,prior);
  assert.equal(r.request.id,createId('operation',[anchor.careerId,anchor.completionId,'summer',nodeId]));
  assert.equal(advanceSummer(payload,nodeId).duplicate,true);
  seen.push({sequence:r.sequence,nodeId,date,idHash:digest(r.id),previousIdHash:digest(prior)});
  publicStages.set(nodeId,summerState(payload));
 }
 const sealed=publicStages.get('seal');
 assert.equal(sealed.stage,'sealed');assert.equal(sealed.next,null);
 for(const id of ['ast-sitting-1','ast-sitting-2'])assert.equal(publicStages.get(id).publication,null);
 const record=publicStages.get('ast-score-release').publication[p.examinee];
 assert.equal(record.published,true);assert.deepEqual(Object.keys(record.subjects).sort(),[...p.june.subjects].sort());
 assert.ok(Object.values(record.subjects).every(r=>r.status==='present'&&Number.isFinite(r.raw)&&Number.isInteger(r.grade)));
 assert.equal(publicStages.get('distribution-result-release').confirmation,null);
 const confirmed=sealed.confirmation.find(r=>r.personId===p.examinee);
 assert.ok(confirmed?.programmeBinding&&confirmed?.evidenceId&&confirmed.status==='confirmed');
 assert.ok(campusSeats('distribution')[confirmed.programmeId]>=1);
 // A lawful no-vacancy disposition is distinct from an invented allocation.
 assert.deepEqual(sealed.vacancy.outcomes,[]);assert.deepEqual(sealed.vacancy.confirmation,[]);
 const offer=sealed.ordinary.confirmation.find(r=>r.personId===p.ordinary);
 assert.ok(offer?.programmeBinding&&offer?.evidenceId&&offer.status==='confirmed');
 assert.ok(![...sealed.confirmation,...sealed.ordinary.confirmation].some(r=>r.personId===p.earlier));
 assert.throws(()=>advanceSummer(payload,unknown),/milestone is not available/);
 const serialized=JSON.stringify(payload.postGraduation),reloaded={...payload,postGraduation:JSON.parse(serialized)};
 assert.deepEqual(validateSummerSection(reloaded,anchor),payload.postGraduation);
 assert.deepEqual(summerState(reloaded),sealed);
 assert.equal(advanceSummer(reloaded,'seal').duplicate,true);
 const tampered={...reloaded,postGraduation:JSON.parse(serialized)};
 tampered.postGraduation.admissions.receipts.find(r=>r.request.nodeId==='distribution-confirmation').result.confirmation[0].programmeId='forged';
 assert.throws(()=>validateSummerSection(tampered,anchor),/receipt differs/);
 assert.equal(digest(world),before);
 if(process.env.PHASE25_RECEIPTS==='1')console.log('C25_SUMMER_RECEIPTS '+JSON.stringify({
  qualification:'official stage receipts with controlled registration and credential predecessors',
  policy:payload.postGraduation.admissions.policy,anchorHash,worldHash:before,
  resultHash:digest(payload.postGraduation),publishedSubjects:Object.keys(record.subjects),
  distributionConfirmed:confirmed.programmeId,vacancyOffers:sealed.vacancy.outcomes.length,
  ordinaryConfirmed:offer.programmeId,receipts:seen}));
});
