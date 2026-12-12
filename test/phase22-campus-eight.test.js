import test from 'node:test';
import assert from 'node:assert/strict';
import {FICTIONAL_UNIVERSITIES} from '../src/academics/fictional-programmes.js';
import {EIGHT_CAMPUS_POLICY,COMPETITION_LEVELS,eightCampuses,campusCompetition,eightCompetitionRules,eightTarget,competitionLabel} from '../src/academics/campus-competition.js';
import {campusProgrammes,competitionProgramme,namedCampusProgramme} from '../src/academics/campus-admissions.js';
import {subjectAdmissionRules,subjectAdmissionGrades} from '../src/academics/subject-admission-rules.js';
import {ordinaryChoiceRows} from '../src/academics/ordinary-campus-entry.js';
import {distributionCandidateScore} from '../src/academics/distribution-score.js';
import {renderSummerAdmissions,readStudentSummerDestination} from '../web/summer-admissions-view.js';

test('eight ranks cover all 60 schools and all 1,024 unchanged pairs, including the 51 not open',()=>{
 const schools=eightCampuses();
 assert.equal(schools.length,60);assert.equal(new Set(schools.map(s=>s.level)).size,8);
 const grades=new Set(),seen=new Set();
 let blocked=0;
 for(const s of FICTIONAL_UNIVERSITIES)for(const d of s.departments){
  const id=s.id+'/'+d.id,c=campusCompetition(id);
  assert.equal(c.school.name,s.name);assert.equal(c.department,d.name);
  assert.ok(!seen.has(id));seen.add(id);grades.add(c.level);
  assert.ok(Math.abs(COMPETITION_LEVELS.indexOf(c.school.level)-c.index)<=2);
  if(c.school.ownership==='私立')assert.ok(c.index<=4);
  if(!namedCampusProgramme(id))blocked++;
 }
 assert.equal(seen.size,1024);assert.equal(blocked,51);assert.equal(grades.size,8);
 assert.equal(schools.find(s=>s.id==='U01').level,'S+');
 assert.equal(schools.find(s=>s.id==='U27').level,'B+');
 assert.equal(schools.find(s=>s.id==='U46').level,'S');
 assert.equal(new Set(COMPETITION_LEVELS.map(g=>eightCompetitionRules(g).screenFloor)).size,8);
 assert.equal(new Set(COMPETITION_LEVELS.map(g=>eightCompetitionRules(g).meritFloor)).size,8);
 assert.equal(new Set(COMPETITION_LEVELS.map(g=>eightCompetitionRules(g).distributionFloor)).size,8);
 assert.equal(new Set(COMPETITION_LEVELS.map(g=>eightCompetitionRules(g).starsSecondFloor)).size,8);
});

test('named programmes sharing a template can pass different competitive cutoffs while keeping the same subjects, weights and seats',()=>{
 const courses=campusProgrammes().filter(p=>p.group===1&&p.templateId==='group1-tier1')
  .map(p=>competitionProgramme(p,EIGHT_CAMPUS_POLICY)).sort((a,b)=>a.competitionIndex-b.competitionIndex);
 const a=courses[0],b=courses.at(-1);
 assert.ok(b.competitionIndex>a.competitionIndex);
 const ar=subjectAdmissionRules(a),br=subjectAdmissionRules(b);
 assert.deepEqual(ar.subjects,br.subjects);assert.deepEqual(ar.weights,br.weights);
 assert.deepEqual(a.capacityByRoute,b.capacityByRoute);
 const p={published:true,subjects:Object.fromEntries(ar.subjects.map(s=>[s,ar.screenFloor+ar.primaryMeanBonus]))};
 assert.equal(subjectAdmissionGrades(a,p).passed,true);
 assert.equal(subjectAdmissionGrades(b,p).passed,false);
 assert.equal(competitionProgramme(namedCampusProgramme(a.id),null).competitionLevel,undefined);
 for(const old of campusProgrammes().filter(p=>p.group>=4)){
  const before=subjectAdmissionRules(old),after=subjectAdmissionRules(competitionProgramme(old,EIGHT_CAMPUS_POLICY));
  assert.ok(after.screenFloor>=before.screenFloor&&after.meritFloor>=before.meritFloor);
  assert.deepEqual(after.subjects,before.subjects);
  assert.deepEqual(after.weights,before.weights);
 }
 assert.equal(eightTarget(100,{percentile:1}),7);
 assert.ok(eightTarget(100,{percentile:36})<7);
});

test('regulated AST competitiveness and ordinary guarantee are separate, and labels display the right hierarchy',()=>{
 const options=campusProgrammes().filter(p=>p.group===1&&p.capacityByRoute.distribution>0);
 const low=options.find(p=>campusCompetition(p.id).level==='D'),high=options.find(p=>campusCompetition(p.id).level==='S+');
 const source={gsat:{published:true,subjects:Object.fromEntries(['國文','英文'].map(s=>[s,{status:'present',grade15:8,grade60:32,raw:42,rawMax:100}]))},
  ast:{published:true,subjects:Object.fromEntries(['歷史','地理','公民與社會'].map(s=>[s,{status:'present',grade:34,raw:51}]))}};
 assert.ok(distributionCandidateScore(high.id,source)); // legacy journal path
 assert.ok(distributionCandidateScore(low.id,{...source,campusCompetitionPolicy:EIGHT_CAMPUS_POLICY}));
 assert.equal(distributionCandidateScore(high.id,{...source,campusCompetitionPolicy:EIGHT_CAMPUS_POLICY}),null);
 const p={personId:'needs-ordinary',intent:'university',group:1,secondaryGroup:1,credential:'high-school-diploma',credentialReceiptId:'cred',preferences:[],
  gsat:{published:true,subjects:{國文:0,英文:0,社會:0,數學B:0}},gsatEvidence:{registrationOrder:10,publicationOrder:20,
   registeredOn:'2028-11-09',examOn:'2029-01-22',publishedOn:'2029-02-26'}};
 const allowed=ordinaryChoiceRows(p,'test',new Set(),null,EIGHT_CAMPUS_POLICY);
 assert.ok(allowed.length>0&&allowed.every(r=>campusCompetition(r.programmeId).index<=3&&r.score===0));
 const outcome={personId:'demo',programmeId:low.id,programmeBinding:low.binding,status:'offered'};
 const state={campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,outcomes:[outcome]};
 assert.match(renderSummerAdmissions(state),/校 [A-Z+]+／系 D/);
 assert.equal(readStudentSummerDestination(state,'demo').programmeDisplayLabel,competitionLabel(low.binding));
});
