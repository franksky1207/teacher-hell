import {EIGHT_CAMPUS_POLICY,campusCompetition,competitionIndex,COMPETITION_LEVELS,eightTarget} from '../../src/academics/campus-competition.js';
import {PROGRAMMES} from '../../src/academics/programme-templates.js';
/** One controlled admissions season, not a world or a three-year runner.
 * Replay: node simulation/phase22-admissions-one-class/run.mjs [--markdown] */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {admissionCalendar} from '../../src/calendar/admissions.js';
import {SENIOR_CALENDAR_VERSION} from '../../src/calendar/calendar.js';
import {gsatExamDays} from '../../src/calendar/gsat.js';
import {createRandom} from '../../src/numeric/random.js';
import {createLearner,academicMark,emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL,MASTERY_PAPER} from '../../src/academics/learning.js';
import {GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY,applyEntrance} from '../../src/academics/admissions.js';
import {FICTIONAL_PROGRAMME_POLICY,FICTIONAL_UNIVERSITIES} from '../../src/academics/fictional-programmes.js';
import {CAMPUS_ADMISSION_POLICY,campusSeats,namedCampusProgramme,campusProgrammes,competitionProgramme} from '../../src/academics/campus-admissions.js';
import {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY} from '../../src/academics/campus-preferences.js';
import {ORDINARY_FINAL_POLICY} from '../../src/academics/ordinary-campus-entry.js';
import {SUMMER_STUDENT_CHOICE} from '../../src/academics/summer-student-choice.js';
import {GSAT_JOURNAL_POLICY} from '../../src/academics/gsat-journal.js';
import {projectSummerIntake} from '../../src/runtime/summer-intake.js';
import {officialSummerAuthority} from '../../src/runtime/official-summer.js';
import {summerAdmissionsPolicy,verifiedSummerSeasonComplete,publicSummerAdmissionView} from '../../src/runtime/summer-admissions.js';
import {createPostGraduationSection,applyPostGraduationSection,replayPostGraduationSection} from '../../src/runtime/post-graduation.js';
import {subjectAdmissionGrades,subjectAdmissionRules} from '../../src/academics/subject-admission-rules.js';
import {distributionCandidateScore} from '../../src/academics/distribution-score.js';
import {readStudentSummerDestination} from '../../web/summer-admissions-view.js';

const SEED=2400189059,COHORT_YEAR=2026,policy=GENERAL_ENTRANCE_POLICY;
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const academicSubjects=['國文','英文','數學','歷史','地理','公民','物理','化學','生物'];
const schools=new Map(FICTIONAL_UNIVERSITIES.map(s=>[s.id,s]));
const routeLabel={special:'特殊選才',stars:'繁星推薦',stars8:'繁星第八學群',application:'一般申請',technical:'四技申請',
 distribution:'分科分發',vacancy:'缺額補錄','final-score':'最後成績分發','ordinary-final':'普通校系末段管道'};
const source='../phase21e/subject60-study-snapshot.json';
const decimal=n=>Math.round(10*n)/10;
function run(tierFit=false,eight=false){
 const frozen=JSON.parse(readFileSync(new URL(source,import.meta.url),'utf8')).cohorts.find(c=>c.seed===SEED).students;
 assert.equal(frozen.length,40);
 const students=frozen.map((r,i)=>({...r,seat:i+1,personId:'isolation-student-'+String(i+1).padStart(2,'0')}));
 const state=emptyAcademics(2),rng=createRandom(SEED);state.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const people=students.map(p=>p.personId);
 const continuousIds=students.filter(p=>p.eligibility.secondarySchool.transcriptTermIds.length>=5).map(p=>p.personId);
 const make=()=>createLearner(rng,2,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL);
 for(const p of students){
  const learner=make();learner.aspiration=p.intent;
  // Reuse the observed snapshot values where available. For unobserved
  // subjects use the original generator, not a target exam score.
  for(const [name,slot] of Object.entries(learner.subjects)){
   const saved=p.academicSubjects[name];
   if(saved)slot.mastery=saved.mastery;
   if(Number.isFinite(p.subjectStudyH)){
    slot.state=p.subjectStudyH;slot.participation=p.subjectStudyH;slot.attendance=p.subjectStudyH;
   }
  }
  state.students[p.personId]=learner;
 }
 // Five frozen rank inputs, generated directly from one input snapshot and
 // formal academicMark. They are proxy class records, not five played terms.
 const school=[...people.map(id=>[id,state.students[id]]),...Array.from({length:360},(_,i)=>['anonymous-'+i,make()])];
 for(const [i,termId] of ['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn'].entries()){
  const results=school.map(([id,l])=>({id,average:mean(academicSubjects.map(s=>academicMark(l,s,0,rng,false,MASTERY_PAPER)))}));
  state.terms[termId]={termId,year:Number(termId.slice(0,4)),grade:1+Math.floor(i/2),closed:true,results};
 }
 const campusPolicy=CAMPUS_ADMISSION_POLICY,campusPreferencePolicy=CAMPUS_PREFERENCE_POLICY,ordinaryFinalPolicy=ORDINARY_FINAL_POLICY;
 const campusPreferenceSeed=String(SEED),fit=tierFit?{campusTierFitPolicy:CAMPUS_TIER_FIT_POLICY,...(eight?{campusCompetitionPolicy:EIGHT_CAMPUS_POLICY}:{})}:{};
 applyEntrance(state,{node:'init',date:'2028-07-24',cohort:2026,people,continuousIds,policy,seed:campusPreferenceSeed,
  gsatPolicy:GSAT_JOURNAL_POLICY,fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,
  campusAdmissionPolicy:campusPolicy,campusPreferencePolicy,ordinaryFinalPolicy,...fit});
 for(const s of students){
  const p=state.entrance.students[s.personId];
  Object.assign(p,{group:s.group,secondaryGroup:s.secondaryGroup,intent:s.intent,preparation:s.preparation});
 }
 let step=20;const earlier=[];
 for(const n of admissionCalendar(COHORT_YEAR,SENIOR_CALENDAR_VERSION)){
  const args={node:n.kind,nodeId:n.id,date:n.date,people,continuousIds,sourceOrder:++step};
  if(n.kind==='gsat-exam'){
   const days=gsatExamDays(n).map(d=>({...d,sourceOrder:++step}));
   const attendance=Object.fromEntries(people.map(id=>[id,days.flatMap(d=>d.subjects.map(subject=>({
    subject,date:d.date,sourceOrder:d.sourceOrder,status:'present'
   })))]));
   args.gsat={days,attendance};args.sourceOrder=step;
  }
  if(n.kind==='subject-register')args.studentChoicePolicy=SUMMER_STUDENT_CHOICE;
  const result=applyEntrance(state,args);
  earlier.push({node:n.id,date:n.date,changed:result.changed?.length??0});
 }
 const e=state.entrance;
 const anchor={careerId:'isolated-admissions:'+SEED,completionId:'controlled-academic-input-only',at:'2029-06-29',
  teacherStates:{},teacherAbilities:{},rating:{status:'rated',score:0}};
 // This anchor only supplies the institutional reducer identity. No complete
 // world, licensed v3 career file, or formal career receipt is generated.
 const qualifications=students.map(s=>{
  const official=e.students[s.personId],source=s.eligibility.educationEligibility;
  const confirmed=official.confirmed&&(
   source==='high-school-diploma'||source==='equivalent-full-study-transcript'&&['application','technical'].includes(official.confirmed.route));
  return {personId:s.personId,educationEligibility:source,admission:{routeEligibility:confirmed?'confirmed':official.confirmed?'not-established':'no-confirmation'}};
 });
 const {candidates,unresolved,excluded,finalApplicants}=projectSummerIntake({
  anchor,completion:{id:anchor.completionId,at:{date:anchor.at},data:{careerId:anchor.careerId,postCareerEligibility:qualifications}},
  academic:state,eligibilityReceiptId:'isolated-input-graduation-qualifications',
 });
 const frozenAcademic={...anchor,seed:SEED,candidates};
 const authority=officialSummerAuthority(anchor,candidates,campusSeats('distribution'),
  {unresolved,campusPolicy,finalApplicants,seed:SEED,campusPreferenceSeed,ordinaryFinalPolicy,...fit});
 const summerPolicy=summerAdmissionsPolicy({frozenAcademic,authority,vacancyRound:true,
  finalRound:{unresolved,campusPolicy,applicants:finalApplicants,campusPreferenceSeed,ordinaryFinalPolicy,...fit},
  seasonComplete:s=>verifiedSummerSeasonComplete(s,candidates,unresolved)});
 let legal=replayPostGraduationSection(createPostGraduationSection(anchor,summerPolicy),anchor,summerPolicy);
 let next;
 while((next=summerPolicy.next(legal.state))&&next.id!=='seal'){
  const proof=authority(next.id,legal.state);
  const command={id:'isolated:'+next.id,nodeId:next.id,kind:next.kind,date:next.date,data:{evidenceId:proof.id}};
  legal=applyPostGraduationSection(legal.section,anchor,command,summerPolicy);
 }
 const projected=publicSummerAdmissionView(legal.state);
 const rows=students.map(s=>{
  const person=e.students[s.personId],q=qualifications.find(q=>q.personId===s.personId),id=s.personId;
  const validEarlier=q.admission.routeEligibility==='confirmed'?person.confirmed:null;
  const later=readStudentSummerDestination({...projected,excluded},id);
  const admission=validEarlier??(later?.status==='confirmed'?{...later,route:later.route??'distribution'}:null);
  const programme=admission?competitionProgramme(namedCampusProgramme(admission.programmeId),fit.campusCompetitionPolicy):null;
  const school=schools.get(programme?.binding.universityId);
  const course=school?.departments.find(d=>d.id===programme.binding.departmentId);
  const gsat=person.gsat?.results??{};
   const rawLevel=mean(Object.values(gsat).map(x=>x.grade15));
  const level=decimal(rawLevel),studentBand=rawLevel>=11?'前段':rawLevel>=8?'中段':'後段';
  const schoolBand=programme?(eight?campusCompetition(programme.id).school.level:['一般','中段','頂尖'][programme.tier]):null;
  const ast=legal.state.publication?.[id]??null;
  const reason=admission?null:(later?.status==='employment'?'自主就業':
   unresolved.find(x=>x.personId===id)?.reason??projected.finalScore?.dispositions?.find(row=>row.personId===id)?.reason??'缺已確認錄取');
  const schoolRank=e.ranking?.find(row=>row.personId===id);
  const displayRoute=admission?.route??null;
  const astCourse=programme&&['distribution','vacancy'].includes(displayRoute)?distributionCandidateScore(programme.id,{gsat:{published:true,subjects:gsat},ast,listening:person.listening}):null;
  const earlyChannel=displayRoute==='stars'||displayRoute==='stars8'?'stars':displayRoute==='technical'?'technical':'application';
  const early=programme&&['stars','stars8','application','technical'].includes(displayRoute)?
   subjectAdmissionGrades(programme,{published:true,subjects:Object.fromEntries(Object.entries(gsat).map(([k,m])=>[k,m.grade15]))},earlyChannel):null;
  const criteria=programme?(astCourse?{kind:'weighted-ast',score:decimal(100*astCourse.score/astCourse.vector.reduce((n,x)=>n+x.weight*60,0)),vector:astCourse.vector}:early?
   {kind:earlyChannel,score:decimal(early.score100),subjects:subjectAdmissionRules(programme).subjects.slice(0,earlyChannel==='stars'?2:3),
    primary:early.primary,passed:early.passed,schoolPercentile:earlyChannel==='stars'?schoolRank?.percentile??null:null}:
   displayRoute==='special'&&eight?{kind:'special',merit:person.offers.find(o=>o.id===validEarlier?.offerId)?.merit??null,
    application:person.special,minimum:programme.interviewThreshold+8}:null):null;
  const profileTemplate=person.intent==='technical'?([2,7,8].includes(person.group)?'technical-0':'technical-1'):'group'+person.group+'-tier0';
  const profile=subjectAdmissionGrades(PROGRAMMES.find(p=>p.id===profileTemplate),
   {published:true,subjects:Object.fromEntries(Object.entries(gsat).map(([k,m])=>[k,m.grade15]))},
   person.intent==='technical'?'technical':'application');
  const profileLevel=profile?COMPETITION_LEVELS[eightTarget(profile.score100)]:null;
  const c=eight&&programme?campusCompetition(programme.id):null;
  return {seat:s.seat,personId:id,group:person.group,secondaryGroup:person.secondaryGroup,intent:person.intent,
   credential:s.eligibility.educationEligibility,gsat:level,gsatBySubject:gsat,school:school?.name??null,department:course?.name??null,
   programmeId:programme?.id??null,route:displayRoute,reason,...(tierFit?{studentBand,schoolBand,schoolType:school?.tier??null,criteria,...(eight?{profileLevel,profileScore:profile?decimal(profile.score100):null,programmeLevel:c?.level??null}:{} )}:{}),
   astParticipated:!!ast&&Object.values(ast.subjects).some(x=>x.status==='present'),ast,
   initialApplicationIDs:person.applications.map(x=>x.programmeId)};
 });
 if(tierFit){
  const baseline=JSON.parse(readFileSync(new URL('./results.json',import.meta.url),'utf8'));
  assert.deepEqual(rows.map(r=>[r.seat,r.group,r.secondaryGroup,r.intent,r.credential,r.gsatBySubject]),
   baseline.rows.map(r=>[r.seat,r.group,r.secondaryGroup,r.intent,r.credential,r.gsatBySubject]),'original GSAT marks or frozen conditions changed');
  if(!eight)assert.deepEqual(rows.map(r=>r.ast?.subjects??null),baseline.rows.map(r=>r.ast?.subjects??null),'same cohort AST marks or participation changed');
  if(eight)for(const row of rows){
   const prior=baseline.rows[row.seat-1],newSubjects=row.ast?.subjects??{},oldSubjects=prior.ast?.subjects??{};
   for(const subject of Object.keys(newSubjects).filter(s=>Object.hasOwn(oldSubjects,s)))assert.deepEqual(newSubjects[subject],oldSubjects[subject],'original published AST mark changed: '+row.seat+' '+subject);
  }
 }
 const bySchool=new Set(),byProgramme=new Map(),counts={};
 for(const r of rows){
  if(!r.route)continue;counts[r.route]=(counts[r.route]??0)+1;
  bySchool.add(r.school);byProgramme.set(r.programmeId,[...(byProgramme.get(r.programmeId)??[]),r.seat]);
 }
 const repeated=rows.filter(r=>r.route&&byProgramme.get(r.programmeId).length>1).filter((r,i,a)=>i===a.findIndex(x=>x.programmeId===r.programmeId))
  .map(r=>({school:r.school,department:r.department,seats:byProgramme.get(r.programmeId)}));
 assert.equal(rows.length,40);assert(rows.every(r=>r.route?!!r.school&&!!r.department:!!r.reason));
 assert.deepEqual(replayPostGraduationSection(JSON.parse(JSON.stringify(legal.section)),anchor,summerPolicy).state,legal.state);
 return {kind:'isolated-admissions-only',seed:SEED,
  policies:{campusPolicy,campusPreferencePolicy,ordinaryFinalPolicy,gsatPolicy:GSAT_JOURNAL_POLICY,summerJournal:summerPolicy.id,...fit},
  source:'simulation/phase21e/subject60-study-snapshot.json; frozen skills/readiness, preferences and credentials only',
  ...(eight?{crossTable:Object.fromEntries([...COMPETITION_LEVELS].reverse().map(b=>[b,Object.fromEntries([...COMPETITION_LEVELS,'無'].reverse().map(k=>[k,rows.filter(r=>r.profileLevel===b&&(r.programmeLevel??'無')===k).length]))])),
   topConsidered:topEligibility(e.students[people[39]],e.ranking,fit),
  }:tierFit?{crossTable:Object.fromEntries(['前段','中段','後段'].map(b=>[b,Object.fromEntries(['頂尖','中段','一般','無'].map(k=>[k,rows.filter(r=>r.studentBand===b&&(r.schoolBand??'無')===k).length]))]))}:{}),
  catalogue:{universities:FICTIONAL_UNIVERSITIES.length,fixedPairs:FICTIONAL_UNIVERSITIES.reduce((n,s)=>n+s.departments.length,0),selectable:campusProgrammes().length},
  summary:{enrolled:rows.filter(r=>r.route).length,counts,astParticipants:rows.filter(r=>r.astParticipated).length,
   universities:bySchool.size,programmes:byProgramme.size,repeated,unplaced:rows.filter(r=>!r.route).map(r=>({seat:r.seat,reason:r.reason})),
   readyForControlledSeal:next?.id==='seal'},
  earlier,summer:legal.section.receipts.map(r=>({node:r.request.nodeId,date:r.request.date,result:r.result})),rows};
}
function topEligibility(p,ranks,fit){
 const scores={published:true,subjects:Object.fromEntries(Object.entries(p.gsat.results).map(([k,m])=>[k,m.grade15]))};
 const rank=ranks?.find(q=>q.personId===p.personId);
 const targets=campusProgrammes().flatMap(c=>{
  if(![p.group,p.secondaryGroup].includes(c.group)||![1,2,3].includes(c.group)||!c.capacityByRoute.stars)return [];
  const q=competitionProgramme(c,fit.campusCompetitionPolicy);
  if(q.competitionIndex<5||!subjectAdmissionGrades(q,scores,'stars')?.passed)return [];
  return [{programmeId:q.id,name:q.label,level:q.competitionLevel}];
 });
 return {personId:p.personId,percentile:rank?.percentile??null,
  nominee:p.stars??null,counts:Object.fromEntries(['S+','S','A+'].map(l=>[l,targets.filter(t=>t.level===l).length])),targets};
}
const groups=['','人文社會','理工','商管','傳播','美術設計','音樂','體育／相關','醫學／生命'];
const saved=process.argv.find(a=>a.startsWith('--from='));
const output=saved?JSON.parse(readFileSync(saved.slice('--from='.length),'utf8')):run(process.argv.includes('--tier-fit')||process.argv.includes('--eight'),process.argv.includes('--eight'));
if(process.argv.includes('--markdown')){
 if(output.policies.campusCompetitionPolicy){
  console.log('| 座號 | 主／次學群 | 學測均級分 | 學力定位 | 錄取大學 | 大學等級 | 科系 | 校系等級 | 管道 |\n|---:|---|---:|---|---|---|---|---|---|');
  for(const r of output.rows)console.log(`| ${r.seat} | ${r.group}${r.secondaryGroup===r.group?'':'／'+r.secondaryGroup} | ${r.gsat.toFixed(1)} | ${r.profileLevel??'無'} | ${r.school??'無'} | ${r.schoolBand??'無'} | ${r.department??'無'} | ${r.programmeLevel??'無'} | ${routeLabel[r.route]??r.reason} |`);
 }else if(output.crossTable){
  console.log('| 座號 | 主／次學群 | 學生程度 | 學測均級分 | 錄取大學 | 大學層級 | 科系 | 管道 |\n|---:|---|---|---:|---|---|---|---|');
  for(const r of output.rows)console.log(`| ${r.seat} | ${r.group}${r.secondaryGroup===r.group?'':'／'+r.secondaryGroup} | ${r.studentBand} | ${r.gsat.toFixed(1)} | ${r.school??'無'} | ${r.schoolBand??'無'} | ${r.department??'無'} | ${routeLabel[r.route]??r.reason} |`);
 }else{
 console.log('| 座號 | 學群 | 學測均級分 | 錄取大學 | 錄取科系 | 錄取管道 |\n|---:|---|---:|---|---|---|');
 for(const r of output.rows)console.log(`| ${r.seat} | ${r.group} ${groups[r.group]}${r.secondaryGroup===r.group?'':'／'+r.secondaryGroup+' '+groups[r.secondaryGroup]} | ${r.gsat.toFixed(1)} | ${r.school??'無'} | ${r.department??'無'} | ${routeLabel[r.route]??r.reason} |`);
 }
}else console.log(JSON.stringify(output,null,2));
