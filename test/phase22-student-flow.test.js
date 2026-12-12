import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEntrance,graduationFlow,GENERAL_ENTRANCE_POLICY,postCareerPlacements,STUDENT_FLOW_POLICY,PROGRAMMES} from '../src/academics/admissions.js';
import {DISTRIBUTION_PROGRAMMES} from '../src/academics/distribution-programmes.generated.js';
import {distributionCapacityAudit} from '../src/academics/distribution-diagnostics.js';
import {createLearner,emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS} from '../src/academics/learning.js';
import {GSAT_JOURNAL_POLICY} from '../src/academics/gsat-journal.js';
import {SUMMER_STUDENT_CHOICE} from '../src/academics/summer-student-choice.js';
import {createRandom} from '../src/numeric/random.js';
import {entranceInput} from '../src/runtime/entrance.js';
import {academicState} from '../src/runtime/academics.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {projectSummerIntake} from '../src/runtime/summer-intake.js';
import {academicApply} from './support/senior-academic.js';

const seed='no-forced-employment';
const op={type:'academic',action:'entrance',node:'init'};
const anchor={careerId:'career',completionId:'finish',at:'2029-06-29'};
function state(people,modern){
 const s=emptyAcademics(2);s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const rng=createRandom(763);
 for(const id of people)s.students[id]=createLearner(rng,2,s.paths);
 applyEntrance(s,{...op,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  ...(modern?{studentFlowPolicy:STUDENT_FLOW_POLICY}:{}),date:'2028-07-24',cohort:2026,people,continuousIds:people,seed});
 return s;
}
test('22-D formal senior entrance uses the pinned no-quota policy and historical input still replays',()=>{
 const w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(511,'normal'),seed:511,difficulty:'normal',
  subject:'數學',taipeiDate:'2026-12-12',careerKey:'phase22-flow-opening'});
 const open=academicApply(w,[{type:'academic',action:'open'}],'flow-academic-opening'),senior=structuredClone(open);
 // The formal entrance bridge is exercised, not a three-year fixture.
 senior.position.date='2028-07-24';senior.numeric.evolution.world.registry.academicYear=2028;
 assert.equal(entranceInput(senior,op,academicState(open)).studentFlowPolicy,STUDENT_FLOW_POLICY);
 assert(!Object.hasOwn(entranceInput(senior,op,academicState(open),{historicalInit:true}),'studentFlowPolicy'));
 const people=Array.from({length:400},(_,i)=>'student-'+i),legacy=state(people,false),fresh=state(people,true);
 assert(people.some(id=>graduationFlow(seed,id)==='employment'));
 assert(people.every(id=>legacy.entrance.students[id].graduationFlow===graduationFlow(seed,id)));
 assert(people.every(id=>fresh.entrance.students[id].graduationFlow==='education'));
 const register={node:'gsat-register',nodeId:'formal-gsat',date:'2028-11-15',sourceOrder:8,people,continuousIds:people};
 assert.equal(applyEntrance(fresh,register).participation.gsat.length,400);
 assert.equal(academicState(open).entrance,undefined);
});

test('22-D certified student chooses work explicitly; missing credentials/seat and unconfirmed enrollment do not',()=>{
 const people=['worker','pending','confirmed','nonqualified'],s=state(people,true);
 const publishedMark={raw:90,rawMax:100,grade15:14,grade60:58,status:'present'};
 for(const p of Object.values(s.entrance.students))Object.assign(p,{gsat:{registered:true,published:true,results:{英文:publishedMark,國文:publishedMark}},group:1,secondaryGroup:1});
 // The proper admission workflows have already published results in this frozen fixture.
 s.entrance.completed.push({kind:'gsat-release',date:'2029-02-22'});
 const admitted=s.entrance.students.confirmed;
 admitted.confirmed={offerId:'offer',route:'application',programmeId:'group1-tier1',date:'2029-06-18'};
 admitted.offers=[{id:'offer',programmeId:'group1-tier1',route:'application',status:'confirmed',confirmedAt:'2029-06-18'}];
 const decision={node:'decision',personId:'worker',date:'2029-06-20',basisFactId:'verified-office-decision',sourceOrder:13,decision:{kind:'employment-choice'}};
 assert.throws(()=>applyEntrance(s,decision),/after June/);
 applyEntrance(s,{node:'subject-register',nodeId:'subject-register',date:'2029-06-19',sourceOrder:12,people,continuousIds:people,studentChoicePolicy:SUMMER_STUDENT_CHOICE});
 assert.throws(()=>applyEntrance(s,{...decision,basisFactId:undefined}),/verified record/);
 assert.throws(()=>applyEntrance(s,{...decision,personId:'confirmed'}),/confirmed offer/);
 applyEntrance(s,decision);
 assert.throws(()=>applyEntrance(s,decision),/source required once/);
 const completion={id:anchor.completionId,at:{date:anchor.at},data:{careerId:anchor.careerId,postCareerEligibility:people.map(personId=>({
  personId,educationEligibility:personId==='nonqualified'?'not-established':'high-school-diploma',
  admission:{routeEligibility:personId==='confirmed'?'confirmed':'no-confirmation'},
 }))}};
 assert.deepEqual(postCareerPlacements(s.entrance,people).map(x=>x.personId),['confirmed']);
 const intake=projectSummerIntake({anchor,completion,academic:s,eligibilityReceiptId:'cohort'});
 assert.deepEqual(intake.excluded,[{personId:'worker',reason:'employment',basis:'voluntary',receiptId:'verified-office-decision'},{personId:'confirmed',reason:'earlier-confirmation'}]);
 assert.deepEqual(intake.unresolved,[{personId:'nonqualified',reason:'credential-not-established'}]);
 assert.deepEqual(intake.candidates.map(p=>p.personId),['pending']);
});

test('22-D model inventory is shared and reports qualification, unused choice and capacity without changing outcomes',()=>{
 const counts=Object.entries(DISTRIBUTION_PROGRAMMES).filter(([,p])=>p.route==='general-distribution');
 const capacity=id=>PROGRAMMES.find(p=>p.id===id).capacity;
 assert.equal(PROGRAMMES.reduce((n,p)=>n+p.capacity,0),60);
 assert.equal(counts.reduce((n,[id])=>n+capacity(id),0),35);
 const astMark={raw:90,grade:54,status:'present'},schoolMark={raw:90,rawMax:100,grade15:14,grade60:58,status:'present'};
 const p={personId:'p',gsat:{published:true,subjects:{國文:schoolMark,英文:schoolMark}}};
 const publication={p:{published:true,subjects:Object.fromEntries(['歷史','地理','公民與社會'].map(subject=>[subject,astMark]))}};
 const outcomes=[{personId:'p',status:'not-placed'}],preferences=[{personId:'p',preferences:['group1-tier0']}];
 const values=seats=>distributionCapacityAudit({candidates:[p],publication,preferences,outcomes,seats});
 assert.equal(values({'group1-tier0':0,'group1-tier1':1}).unlistedVacancies,1);
 assert.equal(values({'group1-tier0':0,'group1-tier1':0}).occupiedChoices,1);
 assert.equal(values({'group2-tier0':1}).noEligibleProgramme,1);
 assert.deepEqual(outcomes,[{personId:'p',status:'not-placed'}]);
});
