import test from 'node:test';
import assert from 'node:assert/strict';
import {CAMPUS_ADMISSION_POLICY,campusProgrammes,campusSeats,namedCampusProgramme,distributionTemplateFor,programmeById} from '../src/academics/campus-admissions.js';
import {FICTIONAL_PROGRAMME_POLICY,fictionalProgrammeLabel} from '../src/academics/fictional-programmes.js';
import {GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY,applyEntrance} from '../src/academics/admissions.js';
import {GSAT_JOURNAL_POLICY} from '../src/academics/gsat-journal.js';
import {GENERAL_HIGH_SCHOOL_PATHS,emptyAcademics,createLearner} from '../src/academics/learning.js';
import {createRandom} from '../src/numeric/random.js';
import {subjectAdmissionRules,secondStageSubjectMerit} from '../src/academics/subject-admission-rules.js';
import {selectAugustDistribution} from '../src/academics/distribution-allocation.js';
import {namedFinalProjection} from '../src/runtime/campus-final-round.js';
import {officialSummerAuthority} from '../src/runtime/official-summer.js';
import {summerAdmissionsPolicy,verifiedSummerSeasonComplete,publicSummerAdmissionView} from '../src/runtime/summer-admissions.js';
import {createPostGraduationSection,applyPostGraduationSection,replayPostGraduationSection} from '../src/runtime/post-graduation.js';
import {readStudentSummerDestination} from '../web/summer-admissions-view.js';

const subjects=['國文','英文','數學A','數學B','社會','自然'];
const gsat=grade=>({published:true,subjects:Object.fromEntries(subjects.map(k=>[k,grade]))});
const publishedMarks=grade=>Object.fromEntries(subjects.map(k=>[k,{grade15:grade,grade60:Math.min(60,grade*4),raw:grade*6,rawMax:100,status:'present'}]));
const grade60=grade=>({published:true,subjects:publishedMarks(grade)});
const low=campusProgrammes().find(p=>p.tier===0&&p.group===1&&p.capacityByRoute.final>0);
const otherLow=campusProgrammes().find(p=>p.id!==low.id&&p.tier===0&&p.group===1&&p.capacityByRoute.final>0);
const lowTech=campusProgrammes().find(p=>p.kind==='technical'&&p.tier===0);
const high=campusProgrammes().find(p=>p.tier===2&&p.group===1);
const anchor={careerId:'controlled-campus',completionId:'june',at:'2029-06-29',teacherAbilities:{},teacherStates:{},rating:{status:'rated',score:87.95}};
const seed=101;

function application(personId,c,{grade=8,intent='university'}={}){
 const scores=gsat(grade),assess={programmeId:c.id,review:79,...(c.kind==='technical'?{}:{interview:76})};
 const merit=secondStageSubjectMerit(c,scores,assess).merit;
 return {personId,intent,group:1,secondaryGroup:1,credential:'high-school-diploma',credentialReceiptId:'frozen-roster',
  gsat:scores,offers:[{id:'source:'+c.id,programmeId:c.id,route:c.kind==='technical'?'technical':'application',publishedAt:'2029-06-01',status:'regular',merit}],
  preferences:[c.id],applications:[assess],confirmed:false};
}

test('named offerings separate independent pools without changing any template grade or limits',()=>{
 assert.ok(campusProgrammes().length>900);
 assert.equal(new Set(campusProgrammes().map(c=>c.id)).size,campusProgrammes().length);
 assert.equal(new Set(campusProgrammes().map(c=>c.university)).size,60);
 assert.equal(low.templateId,otherLow.templateId);
 assert.notEqual(low.id,otherLow.id);
 assert.equal(fictionalProgrammeLabel(low.binding),low.label);
 const {capacity,...rule}=subjectAdmissionRules(low);
 const {capacity:old,...baseline}=subjectAdmissionRules(programmeById(low.templateId));
 assert.deepEqual(rule,baseline);
 assert.ok(capacity>old&&campusSeats('distribution')[low.id]>old);
 assert.ok(campusSeats('technical')[lowTech.id]>old);
 assert.equal(high.capacityByRoute.final,0);
 assert.ok(campusProgrammes().every(c=>c.group!==8||c.capacityByRoute.final===0));
 assert.ok(campusProgrammes().every(c=>!/(・醫學系|・牙醫學系)$/.test(c.label)));
});

test('40 students compete across named departments under the same template without sharing its old seats',()=>{
 const count=40,ast={published:true,subjects:Object.fromEntries(['歷史','地理','公民與社會'].map(s=>[s,{raw:80,grade:53,status:'present'}]))};
 const records=Array.from({length:count},(_,i)=>({personId:'stu-'+i,preferenceReceiptId:'source-'+i,
  preferences:i<20?[low.id,otherLow.id]:[otherLow.id,low.id],eligible:true,registered:true,confirmed:false,graduationFlow:'education',gsat:grade60(11),ast}));
 assert.equal(distributionTemplateFor(low.id),distributionTemplateFor(otherLow.id));
 const result=selectAugustDistribution({seed,availableSeats:{[low.id]:18,[otherLow.id]:18},submissions:records});
 assert.equal(result.length,36);
 assert.equal(new Set(result.map(r=>r.personId)).size,36);
 assert.ok(result.every(r=>namedCampusProgramme(r.programmeId)));
 assert.throws(()=>selectAugustDistribution({seed,availableSeats:{[low.id]:19},submissions:records}),/inventory/);
});

test('actual school entrance uses named submissions and can confirm multiple school departments',()=>{
 const s=emptyAcademics(2),people=['high','regular','technician'];
 s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,id] of people.entries())s.students[id]=createLearner(createRandom(725+i),2,s.paths);
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,
  people,continuousIds:people,seed:'named-campus-test'});
 for(const [i,id] of people.entries())Object.assign(s.entrance.students[id],{intent:i===2?'technical':'university',group:1,secondaryGroup:1,
  schoolAverage:i===0?92:64,preparation:94,gsat:{registered:true,published:true,results:publishedMarks(i===0?15:8)}});
 const run=(node,date)=>applyEntrance(s,{node,date,nodeId:node,sourceOrder:50,people,continuousIds:people});
 run('application-register','2029-03-23');
 for(const id of people){
  const choices=s.entrance.students[id].applications;
  assert.equal(choices.length,6);
  assert.ok(choices.every(a=>namedCampusProgramme(a.programmeId)&&a.programmeBinding));
  assert.ok(new Set(choices.map(a=>a.programmeBinding.universityId)).size>=3);
 }
 run('application-screen','2029-03-30');run('application-review','2029-05-28');
 run('application-result','2029-05-31');run('application-allocation','2029-06-13');run('application-confirm','2029-06-14');
 for(const id of people)assert.ok(s.entrance.students[id].confirmed?.programmeBinding);
 assert.equal(s.entrance.students.technician.confirmed.route,'technical');
 assert.ok(namedCampusProgramme(s.entrance.students.high.confirmed.programmeId).tier>namedCampusProgramme(s.entrance.students.regular.confirmed.programmeId).tier);
});

test('named final reserve covers forty valid submitted ordinary choices without using 17+1, but never invents consent',()=>{
 const original=Array.from({length:40},(_,i)=>application('f'+i,i%2===0?low:lowTech,{intent:i%2===0?'university':'technical'}));
 const unresolved=original.map(p=>({personId:p.personId,reason:'no-eligible-subject-route',receiptId:'qualified-june:'+p.personId}));
 const state={confirmation:[],vacancy:{confirmation:[]},preferences:[],publication:{}};
 const projection=namedFinalProjection(seed,[],unresolved,original,state,'capacity-ref');
 assert.equal(projection.inventory.total,40);
 assert.deepEqual(Object.values(projection.inventory.byModel),[20,20]);
 assert.ok(projection.rows.every(r=>r.status==='suggested'&&fictionalProgrammeLabel(r.programmeBinding)));
 const withhold=[{...original[0],preferences:[]},...original.slice(1)];
 assert.equal(namedFinalProjection(seed,[],unresolved,withhold,state,'capacity-ref').rows[0].status,'no-verified-compatible-route');
 assert.equal(namedFinalProjection(seed,[],unresolved,[{...original[0],offers:[]},...original.slice(1)],state,'capacity-ref').inventory.total,39);
 const capacity=projection.inventory.physicalModelCeilings;
 assert.equal(capacity[high.id],undefined);
});

test('named journal preserves actual offer evidence, new policy identity and ready-to-seal after confirmation',()=>{
 const finalApplicants=[application('student',low)];
 const unresolved=[{personId:'student',reason:'no-eligible-subject-route',receiptId:'no-ast-evidence'}];
 const seats=campusSeats('distribution'),campusPolicy=CAMPUS_ADMISSION_POLICY;
 const authority=officialSummerAuthority(anchor,[],seats,{unresolved,campusPolicy,finalApplicants,seed});
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates:[]},authority,vacancyRound:true,
  finalRound:{unresolved,campusPolicy,applicants:finalApplicants},seasonComplete:s=>verifiedSummerSeasonComplete(s,[],unresolved)});
 let row=replayPostGraduationSection(createPostGraduationSection(anchor,policy),anchor,policy);
 const go=()=>{
  const n=policy.next(row.state);
  const req={id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:n.kind==='seal'?null:{evidenceId:authority(n.id,row.state).id}};
  row=applyPostGraduationSection(row.section,anchor,req,policy);
 };
 while(policy.next(row.state).id!=='final-score-confirmation')go();
 assert.ok(row.section.policy.endsWith(CAMPUS_ADMISSION_POLICY));
 assert.equal(row.state.finalScore.outcomes[0].basis,'published-application-offer');
 assert.equal(row.state.finalScore.outcomes[0].programmeId,low.id);
 assert.equal(readStudentSummerDestination(publicSummerAdmissionView(row.state),'student').status,'published');
 go();
 const exact=JSON.parse(JSON.stringify(row.section));
 assert.deepEqual(replayPostGraduationSection(exact,anchor,policy).state,row.state);
 assert.equal(readStudentSummerDestination(publicSummerAdmissionView(row.state),'student').status,'confirmed');
 assert.equal(policy.next(row.state).id,'seal');
 go();assert.equal(row.status,'sealed');assert.deepEqual(row.section.anchor,anchor);
});

test('named Stars keeps five-term eligibility and the 400-person ranking apart from campus quota',()=>{
 const s=emptyAcademics(2),people=['nominee','not-continuous','not-in-range'];
 s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,id] of people.entries())s.students[id]=createLearner(createRandom(i+6),2,s.paths);
 const ranked=[
  ...Array.from({length:397},(_,i)=>({id:'anonymous-'+i,average:78})),
  {id:'nominee',average:98},{id:'not-continuous',average:95},{id:'not-in-range',average:60},
 ];
 for(const [i,key] of ['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn'].entries())
  s.terms[key]={termId:key,closed:true,year:Number(key.slice(0,4)),grade:1+Math.floor(i/2),results:ranked};
 const continuousIds=['nominee','not-in-range'];
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,
  people,continuousIds,seed:'campus-stars-short'});
 for(const p of Object.values(s.entrance.students))Object.assign(p,{intent:'university',group:1,secondaryGroup:1,gsat:{registered:true,published:true,results:publishedMarks(12)}});
 const nominate=applyEntrance(s,{node:'stars-nominate',date:'2029-03-01',nodeId:'star-nominate',people,continuousIds,sourceOrder:33});
 assert.equal(nominate.schoolCompetition.ranking.length,400);
 assert.equal(Object.keys(s.entrance.students).length,3);
 assert.ok(s.entrance.students.nominee.stars?.programmeBinding);
 assert.equal(s.entrance.students['not-continuous'].stars,undefined);
 assert.equal(s.entrance.students['not-in-range'].stars,undefined);
 const c=namedCampusProgramme(s.entrance.students.nominee.stars.programmeId);
 assert.ok(c.capacityByRoute.stars>0);
 applyEntrance(s,{node:'stars-screen',date:'2029-03-10',nodeId:'star-screen',people,continuousIds,sourceOrder:34});
 assert.equal(s.entrance.students.nominee.confirmed.programmeId,c.id);
 assert.equal(s.entrance.students.nominee.confirmed.route,'stars');
});

test('more seats cannot turn a recorded failing exam into a qualified programme',()=>{
 const enrolled=application('valid',low),weak={...application('weak',low),gsat:gsat(0)};
 const frozen={confirmation:[],vacancy:{confirmation:[]},preferences:[],publication:{}};
 const unresolved=[{personId:'valid',reason:'no-eligible-subject-route'},{personId:'weak',reason:'no-eligible-subject-route'}];
 const result=namedFinalProjection(seed,[],unresolved,[enrolled,weak],frozen,'evidence-test');
 assert.equal(result.inventory.total,1);
 assert.equal(result.rows.find(r=>r.personId==='weak').status,'no-verified-compatible-route');
});

test('same-grade homeroom uses individual choices without an anti-duplicate quota',async()=>{
 const {CAMPUS_PREFERENCE_POLICY}=await import('../src/academics/campus-preferences.js');
 const {chooseAugustPreferences,chooseJuneSubjects}=await import('../src/academics/summer-student-choice.js');
 const flowSeed='same-grade-40-controlled';
 const body=Array.from({length:40},(_,i)=>({personId:'student-'+String(i).padStart(2,'0'),group:1,secondaryGroup:1,
  graduationFlow:'education',gsat:{...grade60(14),registered:true,results:publishedMarks(14)},listening:{published:true,level:'B'}}));
 const ast={published:true,subjects:Object.fromEntries(['歷史','地理','公民與社會'].map(s=>[s,{raw:85,grade:56,status:'present'}]))};
 const old=body.map(p=>chooseAugustPreferences(p,ast,true));
 const seen=body.map(p=>chooseAugustPreferences(p,ast,true,flowSeed));
 assert.equal(new Set(old.map(p=>p[0])).size,1);
 assert.ok(new Set(seen.map(p=>p[0])).size>1);
 for(const [i,p] of body.entries()){
  assert.deepEqual([...seen[i]].sort(),[...old[i]].sort(),'qualification unchanged');
  const june=chooseJuneSubjects(p,true,flowSeed);
  assert.deepEqual([...june.subjects].sort(),[...chooseJuneSubjects(p,true).subjects].sort());
  assert.ok(seen[i].every(id=>june.programmeIds.includes(id)));
 }
 assert.deepEqual(body.map(p=>chooseAugustPreferences(p,ast,true,flowSeed)),seen);
 const slots=campusSeats('distribution');
 const submit=(p,i,preferences)=>({...p,confirmed:false,eligible:true,registered:true,ast,preferenceReceiptId:'preference-'+i,preferences});
 const assign=preferences=>selectAugustDistribution({seed,availableSeats:slots,submissions:body.map((p,i)=>submit(p,i,preferences[i]))});
 const dispersed=assign(seen),oldAssignments=assign(old),spread=new Set(dispersed.map(x=>x.programmeId)).size;
 assert.equal(dispersed.length,40);
 assert.ok(spread>new Set(oldAssignments.map(x=>x.programmeId)).size);
 const shared=selectAugustDistribution({seed,availableSeats:{[low.id]:18},submissions:body.slice(0,6).map((p,i)=>submit(p,i,[low.id]))});
 assert.equal(shared.length,6,'shared first choice is still allowed');
 assert.ok(shared.every(row=>row.programmeId===low.id));
 console.log('controlled August distinct campus programmes:',new Set(oldAssignments.map(x=>x.programmeId)).size,'→',spread);

 const people=body.map(p=>p.personId),school=emptyAcademics(2);school.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,id] of people.entries())school.students[id]=createLearner(createRandom(i+11),2,school.paths);
 applyEntrance(school,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,
  campusPreferencePolicy:CAMPUS_PREFERENCE_POLICY,people,continuousIds:people,seed:flowSeed});
 for(const p of Object.values(school.entrance.students))Object.assign(p,{intent:'university',group:1,secondaryGroup:1,schoolAverage:78,
  gsat:{registered:true,published:true,results:publishedMarks(11)}});
 applyEntrance(school,{node:'application-register',nodeId:'register',date:'2029-03-23',people,continuousIds:people,sourceOrder:5});
 const submitted=Object.values(school.entrance.students).map(p=>p.applications);
 assert.ok(submitted.every(a=>a.length===6&&a.every(x=>namedCampusProgramme(x.programmeId)?.group===1)));
 assert.ok(new Set(submitted.map(a=>a[0].programmeId)).size>1);
 assert.equal(school.entrance.campusPreferencePolicy,CAMPUS_PREFERENCE_POLICY);
});

test('academic fit reads the actual programme courses, retains student choices and never changes the original floor',async()=>{
 const {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY,academicTargetTier}=await import('../src/academics/campus-preferences.js');
 const s=emptyAcademics(2),people=['humanities-strength','other-strength'];s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,id] of people.entries())s.students[id]=createLearner(createRandom(352+i),2,s.paths);
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
  gsatPolicy:GSAT_JOURNAL_POLICY,fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,
  campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,campusPreferencePolicy:CAMPUS_PREFERENCE_POLICY,campusTierFitPolicy:CAMPUS_TIER_FIT_POLICY,
  people,continuousIds:people,seed:'same-mean-course-fit'});
 for(const [i,id] of people.entries()){
  const marks=publishedMarks(7),core=new Set(['國文','英文','社會']);
  for(const subject of Object.keys(marks))marks[subject].grade15=core.has(subject)!==Boolean(i)?13:4;
  Object.assign(s.entrance.students[id],{intent:'university',group:1,secondaryGroup:1,schoolAverage:80,preparation:95,
   gsat:{registered:true,published:true,results:marks}});
 }
 const dateFor={register:'2029-03-23',screen:'2029-03-30',review:'2029-05-28',result:'2029-05-31',allocation:'2029-06-12',confirm:'2029-06-14'};
 const go=kind=>applyEntrance(s,{node:'application-'+kind,nodeId:kind,date:dateFor[kind],sourceOrder:50,people,continuousIds:people});
 go('register');
 const excellent=s.entrance.students[people[0]],different=s.entrance.students[people[1]];
 assert.deepEqual(Object.values(excellent.gsat.results).map(m=>m.grade15).sort(),Object.values(different.gsat.results).map(m=>m.grade15).sort());
 assert.equal(namedCampusProgramme(excellent.applications[0].programmeId).tier,2);
 assert.equal(namedCampusProgramme(different.applications[0].programmeId).tier,0);
 assert.equal(academicTargetTier(88,{percentile:28}),1,'Stars ranking is a soft fit cue');
 assert.equal(academicTargetTier(88,{percentile:22}),2);
 go('screen');go('review');go('result');
 const chosen=excellent.offers.find(o=>o.status==='regular'&&namedCampusProgramme(o.programmeId).tier===0);
 assert.ok(chosen);
 applyEntrance(s,{node:'decision',date:'2029-06-02',personId:excellent.personId,sourceOrder:56,
  decision:{kind:'preferences',programmeIds:[chosen.programmeId]},windows:[{kind:'application-result',date:dateFor.result},
   {kind:'application-allocation',date:dateFor.allocation}]});
 go('allocation');go('confirm');
 assert.equal(excellent.confirmed.programmeId,chosen.programmeId,'authored choice is not overwritten');
 assert.deepEqual(excellent.preferences,[chosen.programmeId]);
});

test('August fit uses the recorded weighted marks; the same legal set can rank different tiers',async()=>{
 const {CAMPUS_TIER_FIT_POLICY}=await import('../src/academics/campus-preferences.js');
 const {chooseAugustPreferences}=await import('../src/academics/summer-student-choice.js');
 const source=grade=>({published:true,subjects:Object.fromEntries(['歷史','地理','公民與社會'].map(s=>[s,{raw:grade,grade,status:'present'}]))});
 const person={personId:'distribution-fit',group:1,secondaryGroup:1,gsat:grade60(10)};
 const low=source(20),high=source(58);
 const original=chooseAugustPreferences(person,low,true,'fit-seed');
 const chosen=chooseAugustPreferences(person,low,true,'fit-seed',CAMPUS_TIER_FIT_POLICY);
 assert.deepEqual([...original].sort(),[...chosen].sort());
 assert.equal(namedCampusProgramme(original[0]).tier,2);
 assert.equal(namedCampusProgramme(chosen[0]).tier,0);
 assert.equal(namedCampusProgramme(chooseAugustPreferences(person,high,true,'fit-seed',CAMPUS_TIER_FIT_POLICY)[0]).tier,2);
});
