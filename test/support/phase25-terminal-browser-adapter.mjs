/** Test-only June/intake/presentation prerequisites. No calendar advancement,
 * no production save acceptance, no substitute worker or settlement. */
import {makeControlledReviewProjection,makeControlledTerminalInputs} from './phase25-terminal-fixture.mjs';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {prepareWorldOperation} from '../../src/runtime/transactions.js';
import {nextProgression} from '../../src/runtime/progression.js';
import {runtimeOf} from '../../src/runtime/model.js';
import {careerResult as actualCareer,readCareerCompletion as actualCompletion} from '../../src/runtime/career.js';
import {frozenTeacherArchiveOfValidatedWorld as actualFreeze} from '../../src/runtime/post-graduation.js';
import {summerIntakeOfValidatedWorld as actualIntake} from '../../src/runtime/summer-intake.js';
import {readSemesterReviews as actualReviews} from '../../src/runtime/reviews.js';
import {readHomeCompletionArchive as actualHomeArchive} from '../../web/notebook-roster.js';
import {readFormalEndingSequence as actualEnding,endingStudents} from '../../web/phase22-ending-sequence.js';
import {endingSequenceForStudents} from '../../web/phase22-ending-pages.js';
import {academicState} from '../../src/runtime/academics.js';
import {seatNumbers} from '../../src/runtime/seats.js';

export const label='受控驗收環境，非自然通關';
let memo;
export function controlledBrowserOpening(){
 if(memo)return memo;
 const seed=224,difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase25-tier3-local-only',
  taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const {world}=prepareWorldOperation(opening,nextProgression(opening).request);
 if(opening.position.date!=='2026-07-20'||world.position.date!==opening.position.date||
    runtimeOf(world).revision<=runtimeOf(opening).revision||actualCareer(world)!==null)throw Error('Not a legal day-one-only prerequisite');
 return memo={opening,world,inputs:makeControlledTerminalInputs(world)};
}
export function isControlledBrowserWorld(w){
 if(w?.position?.date!=='2026-07-20')return false;
 const {world}=controlledBrowserOpening();
 return w.identity.careerId===world.identity.careerId && w.identity.attemptId===world.identity.attemptId &&
  runtimeOf(w).revision===runtimeOf(world).revision;
}
function inputs(w){return isControlledBrowserWorld(w)?controlledBrowserOpening().inputs:null;}
function displayCompletion(w,test){
 const {anchor,candidates}=test;
 const {status,score,grade}=anchor.rating;
 return {id:anchor.completionId,at:{date:anchor.at},years:3,rating:{status,score,grade},
  ratingBreakdown:structuredClone(anchor.rating),ending:{text:label},
  abilities:structuredClone(anchor.teacherAbilities),states:structuredClone(anchor.teacherStates),
  postCareerEligibility:candidates.map(({personId})=>({personId,graduationFlow:'education'})),cohorts:[]};
}
export function browserCareerResult(w){
 const test=inputs(w);
 return test?{id:test.anchor.completionId,at:{date:test.anchor.at},data:{years:3}}:actualCareer(w);
}
export function browserCareerCompletion(w){const test=inputs(w);return test?displayCompletion(w,test):actualCompletion(w);}
export function browserFreeze(w){const test=inputs(w);return test?structuredClone(test.anchor):actualFreeze(w);}
export function browserIntake(w,anchor){
 const test=inputs(w);
 if(!test)return actualIntake(w,anchor);
 if(JSON.stringify(anchor)!==JSON.stringify(test.anchor))throw Error('Conflicting controlled June anchor');
 return structuredClone(test.intake);
}

export function browserOfficialAcademicState(w){
 const actual=academicState(w),test=inputs(w);
 return test?{...actual,entrance:{students:Object.fromEntries(test.candidates.map(p=>[p.personId,p]))}}:actual;
}

export function browserSemesterReviews(w){
 const test=inputs(w);
 if(!test)return actualReviews(w);
 // Render the six dated review shapes, without pretending such receipts
 // exist in the unchanged day-one journal. This boundary is presentation only.
 return makeControlledReviewProjection(test).map((row,i)=>({
  id:row.id,periodId:row.periodId,at:{date:row.date},status:'read',summary:label+'・第 '+(i+1)+' 學期投影',
  abilities:row.abilities,events:row.events.map(summary=>({summary}))
 }));
}
export function browserHomeArchive(w){
 const test=inputs(w);
 if(!test)return actualHomeArchive(w);
 const classId=w.numeric.evolution.world.registry.homeClassId;
 return {id:'tier3-projected-class',at:{date:test.anchor.at},data:{classId,
  outcomes:test.people.map(({personId})=>({personId,qualification:{eligible:true}}))}};
}
export function browserEnding(w){
 const test=inputs(w);
 if(!test)return actualEnding(w);
 const registry=w.numeric.evolution.world.registry,archive=browserHomeArchive(w);
 const seats=seatNumbers(registry,archive.data.classId);
 // This selection and the full narration layout are the same formal pure
 // functions. Only eligibility to present them in the isolated test is supplied.
 const students=endingStudents(registry,archive.data.classId,test.anchor.at).map(row=>({...row,seat:seats.get(row.id)??null}));
 return {completionId:test.anchor.completionId,archiveId:archive.id,teacherEnd:test.anchor.at,students,
  graduatingIds:archive.data.outcomes.map(o=>o.personId),pages:endingSequenceForStudents(students)};
}
