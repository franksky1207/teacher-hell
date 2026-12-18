/** Point-level formal retry exercise using the existing validated low-state
 * balance fixture. This deliberately is not a natural career: the existing
 * test setup isolates low teacher-state inputs and a legal daily cursor. The
 * P29 transactions, T/G failure and checkpoint rollback below use the actual
 * authoritative transaction/validation functions. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createId} from '../src/contracts/foundation.js';
import {prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {runtimeOf} from '../src/runtime/model.js';
import {nextProgression} from '../src/runtime/progression.js';
import {studentAppearanceOpportunity,studentAppearanceRequest,studentAppearanceState} from '../src/runtime/student-appearance.js';
import {studentAppearanceRoster} from '../src/runtime/student-appearance-journal.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {tgDrawRecord,tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {loadTgCareerResultSource,drawTgCareerResult} from '../src/runtime/tg-career-result.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {validateRetryCheckpoint,validateRetryPair} from '../src/runtime/retry-checkpoint.js';
import {daily,n,options,use,readUse,op,apply} from './support/rescue-cards.js';
import {academicAt} from './support/senior-academic.js';

test('P29 completed receipt on an isolated legal low-state fixture is removed by an actual authorized formal retry',async()=>{
 const {opening,closed}=daily(4,.1,false),healed='精神';
 let w=readUse(prepareWorldOperation(closed,use(closed,healed)).world);
 // Explicitly defer any still-eligible reminders before claiming P29 fallback.
 w=apply(w,[{type:'rescue-reminder-defer'}]);
 assert.doesNotThrow(()=>validateRetryCheckpoint(opening));
 assert.ok(studentAppearanceOpportunity(w),'Need actual authorized daily fallback');
 const reserve=prepareWorldOperation(w,studentAppearanceRequest(w,'p29-reserve')).world;
 const current=studentAppearanceState(reserve).current;
 assert.ok(studentAppearanceRoster(reserve).includes(current.actorId));
 // Even a normal advance or a supplied movement request cannot coexist with
 // an exclusive persisted P29 display. This is the actual transaction guard.
 assert.throws(()=>prepareWorldOperation(reserve,nextProgression(reserve,options).request),{code:'STUDENT_APPEARANCE_PENDING'});
 const rosterBefore=JSON.stringify(reserve.numeric.evolution.world.registry);
 const move=op(reserve,[{type:'school',basisFactId:null,change:{type:'school-leave',personId:current.actorId,status:'transferred',reason:'isolated-pending-test'}}],'procedure');
 assert.throws(()=>prepareWorldOperation(reserve,move),{code:'STUDENT_APPEARANCE_PENDING'});
 assert.equal(JSON.stringify(reserve.numeric.evolution.world.registry),rosterBefore);
 const displayed=prepareWorldOperation(reserve,studentAppearanceRequest(reserve,'p29-displayed')).world;
 assert.throws(()=>prepareWorldOperation(displayed,op(displayed,move.operations,'procedure')),{code:'STUDENT_APPEARANCE_PENDING'});
 w=prepareWorldOperation(displayed,studentAppearanceRequest(displayed,'p29-complete')).world;
 assert.equal(studentAppearanceState(w).counts[current.actorId],1);
 assert.doesNotThrow(()=>validateRetryPair(opening,w));
 const beforeDeparture=w;
 w=prepareWorldOperation(w,nextProgression(w,options).request).world;
 // Existing 21-D test-owned point fixture supplies the exact low-state branch;
 // story selection, pinned source and RNG outcomes below are formal.
 const lock=tgDrawRecord(w),row=lock.selected[0];assert.ok(row);
 w=apply(w,[{type:'tg-career-draw'}],'formal-event');
 w=academicAt(w,w.position.date,row.slotId);
 const source=await loadTgCareerResultSource(tgCurrentCareerReservation(w),p=>readFile(new URL(p,new URL('../',import.meta.url))));
 const tx=operation=>prepareWorldOperation(w,op(w,[operation],'formal-event'),{tgSource:source}).world;
 w=tx({type:'tg-career-start',storyId:row.storyId});
 const choice=['A','B','C','D'].find(label=>{
  const raw=drawTgCareerResult(source,label,w.random.events).input.states;
  return STATE_NAMES.some(k=>k!==healed&&n(w).teacherStates[k]<1&&raw[k]<0);
 });
 assert.ok(choice);
 w=tx({type:'tg-career-confirm',storyId:row.storyId,optionId:choice,pages:[]});
 w=tx({type:'tg-career-finish',storyId:row.storyId,pages:[]});
 assert.ok(failureResult(w)?.data.kinds.includes('state-zero'));
 while(pendingPhase20Avg(w)){
  const a=pendingPhase20Avg(w);
  w=apply(w,[a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'}]);
 }
 assert.equal(studentAppearanceState(w).counts[current.actorId],1);
 const reset=forkWorldAttempt(opening,{attemptId:createId('attempt',['p29-point-rollback']),failureId:failureResult(w).id,
  failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,expectedRevision:runtimeOf(w).revision,
  seeds:{settlement:1,streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,2]))}},w);
 assert.deepEqual(reset.position,opening.position);
 assert.ok(!Object.hasOwn(runtimeOf(reset),'studentAppearance'));
 assert.equal(studentAppearanceState(reset).current,null);
 assert.equal(Object.keys(studentAppearanceState(reset).counts).length,0);
 assert.ok(runtimeOf(reset).history.every(h=>h.type!=='student-appearance-v1'));
 assert.deepEqual(runtimeOf(reset).history.slice(0,-1),runtimeOf(opening).history);
 assert.deepEqual(reset.numeric.evolution,opening.numeric.evolution);
 assert.deepEqual(reset.random,opening.random);
 assert.deepEqual(restoreSave(encodeSave(createSave(reset,opening))).world,reset);
 assert.equal(studentAppearanceState(beforeDeparture).counts[current.actorId],1,'Abandoned source stays unchanged');
 console.log(JSON.stringify({fixture:'21-D isolated validated low-state point sample',p29Date:current.date,p29ActorId:current.actorId,
  failure:{date:w.position.date,storyId:row.storyId,choice,kind:failureResult(w).data.kinds},checkpoint:opening.position,
  rollback:{attemptId:reset.identity.attemptId,discardedAppearanceCount:1,remainingAppearanceCount:0,historyPrefix:true,coldV3:true},pendingTransferOperationsRejected:true}));
});

// Bounded numerical roster contract only; the existing complete 21-C formal
// transfer-out/in regression owns the AVG and transaction lifecycle.
test('P29 production roster and picker honor actual registry enrollment and departure reducers',async()=>{
 const {createIntegratedDirectOpening}=await import('../src/runtime/opening.js');
 const {createDirectAbilityDraft}=await import('../src/player/direct-ability-draft.js');
 const {applySchoolOperation}=await import('../src/world/registry.js');
 const {studentAppearanceArt,selectStudentAppearance}=await import('../src/runtime/student-appearance-journal.js');
 const {studentArtForActor}=await import('../web/story-scene.js');
 const seed=75,difficulty='normal',opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',
  abilityDraft:createDirectAbilityDraft(seed,difficulty),careerKey:'p29-roster-reducer-point',taipeiDate:'2026-12-18'});
 const w=structuredClone(opening),numeric=w.numeric.evolution.world,registry=numeric.registry;
 const original=studentAppearanceRoster(w);assert.equal(original.length,40);
 const leaving=original[0],gender=registry.profiles[leaving].gender;
 applySchoolOperation(numeric,{type:'school-leave',personId:leaving,status:'transferred-out',reason:'test-only-formal-departure'},'2027-01-22');
 // This is an isolated registry projection, not a V3 world transaction.
 w.position.date='2027-01-22';
 assert.equal(studentAppearanceRoster(w).length,39);assert.ok(!studentAppearanceRoster(w).includes(leaving));
 applySchoolOperation(numeric,{type:'school-enroll',personId:null,classId:registry.homeClassId,action:'transfer-in',
  source:'test-only-formal-arrival',gender},'2027-01-25');
 w.position.date='2027-01-25';
 const roster=studentAppearanceRoster(w),joined=roster.find(id=>!original.includes(id));assert.equal(roster.length,40);
 assert.ok(joined);assert.ok(!roster.includes(leaving));assert.equal(registry.profiles[joined].gender,gender);
 const continuing=roster.filter(id=>id!==joined),usage={counts:Object.fromEntries(continuing.map(id=>[id,1])),
  used:Object.fromEntries(continuing.map(id=>[id,['uniform-summer:calm']]))};
 const pick=selectStudentAppearance(w,usage,roster,w.identity.attemptId,'isolated-registry-policy');
 assert.equal(pick.actorId,joined);assert.equal(pick.seatNo,41);assert.match(pick.artId,/^student-04[1-4]$/);
 assert.equal(pick.artId,studentAppearanceArt(registry,joined));assert.equal(pick.artId,studentArtForActor(registry,joined));
 assert.equal(studentAppearanceRoster(opening).length,40);
 console.log(JSON.stringify({level:'official numerical reducer point; no full V3 movement transaction claimed',leaving,joined,
  afterDeparture:39,afterArrival:40,artId:pick.artId,seat:pick.seatNo,zeroCountCatchup:pick.actorId===joined}));
});
