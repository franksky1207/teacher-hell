import {SECOND_LISTENING_POLICY,bestPublishedListening,eligibleListening,listeningLevel,listeningScore,listeningForAdmissions} from "./listening.r-aeb9187944b9c4de.js";
import {COMPLETE_RECORDS} from "./complete-records.r-5dc4b494a07ab653.js";
import {EIGHT_CAMPUS_POLICY,eightTarget,eightFitDistance,eightCompetitionRules,competitionLabel} from "./campus-competition.r-5dc4b494a07ab653.js";
import {ORDINARY_FINAL_POLICY} from "./ordinary-campus-entry.r-3167398ef2bdbf6b.js";
import {CAMPUS_PREFERENCE_POLICY,campusPreferenceKey,CAMPUS_TIER_FIT_POLICY,academicTargetTier,tierFitDistance} from "./campus-preferences.r-5dc4b494a07ab653.js";
import {CAMPUS_ADMISSION_POLICY,campusProgrammes,campusNominationProgrammes,campusOffersForIntent,programmeById,competitionProgramme,programmeInCompetition} from "./campus-admissions.r-5dc4b494a07ab653.js";
import {PROGRAMMES,universityProgrammes} from "./programme-templates.r-5dc4b494a07ab653.js";
export {PROGRAMMES} from "./programme-templates.r-5dc4b494a07ab653.js";
import {FICTIONAL_PROGRAMME_POLICY,fictionalProgrammeBindings,fictionalProgrammeLabel,fictionalChoiceBindings} from "./fictional-programmes.r-5dc4b494a07ab653.js";
import {chooseJuneSubjects,SUMMER_STUDENT_CHOICE} from "./summer-student-choice.r-5dc4b494a07ab653.js";
import {AST_SUBJECTS} from "./ast-score.r-5dc4b494a07ab653.js";
import {subjectAdmissionGrades,firstStageSubjectOrder,secondStageSubjectMerit,subjectAdmissionRules,selectSubjectApplicationAllocations} from "./subject-admission-rules.r-5dc4b494a07ab653.js";
/** Admissions is a projection inside the academic journal. No marks/credits mutation.
 * Abstract programmes and thresholds are game policy, not real university cutoffs. */
import {ORIGINAL_SCHOOL_GSAT_POLICY,acceptOriginalSchoolGsat,GSAT_JOURNAL_POLICY,gsatRegistration,compileGsatRecord,publishGsatRecord,completeGsatResults,GSAT_ROSTER_POLICY,formalGsatRegistrationIds} from "./gsat-journal.r-3167398ef2bdbf6b.js";
import { createRandom,restoreRandom } from '../numeric/random.js';
import { assertShape } from '../player/panel.js';
import {GENERAL_HIGH_SCHOOL_PATHS} from "./learning.r-aeb9187944b9c4de.js";
import { need } from './rules.js';
export const GENERAL_ENTRANCE_POLICY='tw-senior-admissions-general-high-school-v2';
export const STUDENT_FLOW_POLICY='student-choice-no-employment-quota-v2';
// Retained only for replay of previously stored entrance init inputs and old research.
export const graduationFlow=(seed,id)=>createRandom(hash(JSON.stringify([GENERAL_ENTRANCE_POLICY,'graduate-flow',seed,id]))).chance(.01)?'employment':'education';
export const ENTRANCE_POLICY='tw-senior-admissions-h3-v1';
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
const hash=s=>[...s].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);
export function schoolRanking(s,cohort){
 const terms=Object.values(s.terms).filter(t=>t.year>=cohort&&t.year<=cohort+2&&t.closed&&!(t.grade===3&&t.termId.endsWith('spring'))).sort((a,b)=>a.termId.localeCompare(b.termId));
 if(terms.length!==5)return [];
 const ids=terms[0].results.map(r=>r.id),rows=ids.flatMap(id=>{
  const results=terms.map(t=>t.results.find(r=>r.id===id));if(results.some(r=>!r))return [];
  return [{personId:id,average:mean(results.map(r=>r.average??mean(r.courses?.map(c=>c.originalMark??c.mark)??[]))),termIds:terms.map(t=>t.termId)}];
 });rows.sort((a,b)=>b.average-a.average||a.personId.localeCompare(b.personId));
 return rows.map(r=>({...r,rank:1+rows.filter(o=>o.average>r.average).length,population:rows.length,percentile:Math.ceil((1+rows.filter(o=>o.average>r.average).length)*100/rows.length)}));
}
const ability=p=>mean(Object.values(p.subjects).map(v=>v.mastery));
const readiness=p=>mean(Object.values(p.subjects).map(v=>mean([v.state,v.participation,v.attendance])));
const active=p=>!p.confirmed;
const subjectEligible=p=>active(p)&&p.graduationFlow!=='employment'&&p.intent!=='work'&&p.intent!=='technical'&&p.intent!=='retake'&&p.gsat?.published&&p.gsat.registered;
const prerequisites=(p,c)=>p.gsat?.published&&(c.group!==8||['A','B'].includes(bestPublishedListening(p)?.level))&&(!(c.group>=4&&c.group<=7)||p.skills?.published&&p.skills.scores[c.group]>=c.skillThreshold);
const available=p=>active(p)&&p.graduationFlow!=='employment'&&!p.restrictions.application;
function scoreFor(p,learner,rng,exam=false){return clamp(ability(learner)*0.6+readiness(learner)*0.15+p.preparation*0.15+p.schoolAverage*0.1+rng.uniform(exam?-5:-3,exam?5:3));}
function programmeBindingFields(e,programme){
 if(programme.binding)return {programmeBinding:programme.binding,programmeLabel:programme.competitionLevel?competitionLabel(programme.binding):programme.label};
 if(e.fictionalProgrammePolicy!==FICTIONAL_PROGRAMME_POLICY)return {};
 const programmeBinding=fictionalProgrammeBindings(e.flowSeed)[programme.id];
 return {programmeBinding,programmeLabel:fictionalProgrammeLabel(programmeBinding)};
}
function existingBinding(record){return record?.programmeBinding?{programmeBinding:record.programmeBinding}:{};}
function offer(p,route,programme,merit,status,date){
 const chosen=route==='special'?p.special:route==='stars'||route==='stars8'?p.stars:p.applications.find(a=>a.programmeId===programme.id);
 return {id:`${route}:${programme.id}`,route,programmeId:programme.id,programmeLabel:chosen?.programmeLabel??programme.label,...existingBinding(chosen),university:programme.university,group:programme.group,field:programme.field,merit,publishedStatus:status,publishedAt:date,status,date};}
const ordered=p=>PROGRAMMES.filter(c=>p.intent==='technical'?c.kind==='technical':c.group===p.group||c.group===p.secondaryGroup).sort((a,b)=>Math.abs(a.threshold-(p.gsat?.score??p.schoolAverage))+0.01*a.threshold-(Math.abs(b.threshold-(p.gsat?.score??p.schoolAverage))+0.01*b.threshold));
const programmeOrder=(p,e,{route,rank}={})=>{
 if(e.campusAdmissionPolicy!==CAMPUS_ADMISSION_POLICY)return ordered(p);
 const source=campusOffersForIntent(p.intent,p.group,p.secondaryGroup).map(c=>competitionProgramme(c,e.campusCompetitionPolicy));
 const n=p.gsat?.score??p.schoolAverage;
 const individual=e.campusPreferencePolicy===CAMPUS_PREFERENCE_POLICY;
 const key=new Map(individual?source.map(c=>[c.id,campusPreferenceKey(e.flowSeed,p.personId,c)]):[]);
 const eight=e.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY;
 const fit=e.campusTierFitPolicy===CAMPUS_TIER_FIT_POLICY&&p.gsat?.published&&route;
 const cached=new Map(),scores=fit?recordedGrades(p):null;
 const signal=c=>{
  const key=eight?c.templateId+':'+c.competitionLevel:c.templateId;
  if(!cached.has(key)){
   const grades=subjectAdmissionGrades(c,scores,route==='stars'?'stars':c.kind==='technical'?'technical':'application');
   const target=eight?eightTarget(grades?.score100??n,{percentile:rank?.percentile}):
    academicTargetTier(grades?.score100,{percentile:rank?.percentile,technical:c.kind==='technical'});
   cached.set(key,{score:grades?.score100??-1,distance:eight?eightFitDistance(c.competitionIndex,target):tierFitDistance(c.tier,target),
    qualified:!!(grades?.passed&&prerequisites(p,c))});
  }
  return cached.get(key);
 };
 const order=(a,b)=>{
  const distance=x=>Math.abs(x.threshold-n)+.01*x.threshold;
  const aa=fit||eight?signal(a):null,bb=fit||eight?signal(b):null;
  const primary=Number(a.group!==p.group)-Number(b.group!==p.group);
  const academic=fit||eight?Number(bb.qualified)-Number(aa.qualified)||aa.distance-bb.distance||primary||bb.score-aa.score:distance(a)-distance(b)||primary;
  return academic||
   (individual?key.get(a.id)-key.get(b.id):hash(e.flowSeed+':'+p.personId+':'+a.id)-hash(e.flowSeed+':'+p.personId+':'+b.id))||a.id.localeCompare(b.id);
 };
 return source.sort(order);
};
function campusApplications(p,e){
 const choices=[...programmeOrder(p,e,{route:'application'}),...(p.intent==='university'&&p.technicalBackup?programmeOrder({...p,intent:'technical'},e,{route:'technical'}):[])];
 const selected=[];
 for(const kind of ['university','technical']){
  const allowed=choices.filter(c=>c.kind===kind&&prerequisites(p,c)&&!(c.group===8&&c.university===p.restrictions.sameMedicalUniversity));
  const picked=[],seen=new Set();
  for(const stage of [true,false])for(const c of allowed){
   if(picked.length>=6)break;
   const pool=c.competitionLevel?c.kind+':'+c.group+':'+c.field+':'+c.competitionLevel:c.templateId;
   if(picked.includes(c)||stage&&seen.has(pool)||kind==='technical'&&picked.filter(x=>x.university===c.university).length>=2)continue;
   picked.push(c);seen.add(pool);
  }
  selected.push(...picked);
 }
 return selected;
}
const applicationProgrammes=e=>e.campusAdmissionPolicy===CAMPUS_ADMISSION_POLICY?campusProgrammes().map(c=>competitionProgramme(c,e.campusCompetitionPolicy)):PROGRAMMES;
const starsCapacity=(e,c)=>e.campusAdmissionPolicy===CAMPUS_ADMISSION_POLICY?c.capacityByRoute.stars:c.capacity;
const participationFor=e=>({skills:Object.values(e.students).filter(p=>p.skills).map(p=>p.personId),gsat:Object.values(e.students).filter(p=>p.gsat?.registered).map(p=>p.personId),listening:Object.values(e.students).filter(p=>p.intent!=='work'&&active(p)).map(p=>p.personId),application:Object.values(e.students).filter(p=>p.applications.some(a=>a.status==='screened')).map(p=>p.personId),stars8:Object.values(e.students).filter(p=>p.stars?.status==='interview-eligible').map(p=>p.personId)});
function confirm(p,o,date){need(!p.confirmed,'conflicting confirmed offers');o.status='confirmed';o.confirmedAt=date;p.decisions.push({date,sourceOrder:null,decision:{kind:'confirm',offerId:o.id,basis:'simulated-student-preference',intent:p.intent}});p.confirmed={offerId:o.id,route:o.route,programmeId:o.programmeId,...existingBinding(o),date};p.route=o.route;for(const other of p.offers)if(other!==o&&['regular','waitlist','allocated'].includes(other.status))other.status='declined';p.pending=[];}
function profile(s,id,continuous,date,policy,seed,flowPolicy){const l=s.students[id];need(l,'existing learner required');const modern=policy===GENERAL_ENTRANCE_POLICY;const group=l.track==='science'?(hash(id)%4===0?8:2):l.track==='humanities'?1:1+hash(id)%8;return {personId:id,joinedAt:date,...(modern?{graduationFlow:flowPolicy===STUDENT_FLOW_POLICY?'education':graduationFlow(seed,id)}:{}),intent:l.aspiration==='retake'?'retake':!modern&&l.aspiration==='work'?'work':l.aspiration==='technical'||l.track==='vocational'?'technical':'university',group,secondaryGroup:1+hash(id+'interest')%8,preparation:clamp(readiness(l)),schoolAverage:ability(l),continuous,starsGroups:[1,2,3,8],specialInterest:hash(id+'special')%3===0,route:'exploring',mocks:[],offers:[],applications:[],decisions:[],restrictions:{},pending:[],guidance:[]};}
const recordedGrades=p=>p.gsat?.published&&p.gsat.results?{published:true,subjects:Object.fromEntries(
 Object.entries(p.gsat.results).map(([subject,mark])=>[subject,mark.grade15]))}:null;
const starsGrade=(p,c)=>subjectAdmissionGrades(c,recordedGrades(p),'stars');
function scoredScreen(students,e){
 const registeredIds=new Set(students.flatMap(p=>p.applications.map(a=>a.programmeId)));
 for(const c of applicationProgrammes(e).filter(p=>registeredIds.has(p.id))){
  const registered=students.flatMap(p=>p.applications.some(a=>a.programmeId===c.id&&a.status==='registered')&&prerequisites(p,c)?
   [{personId:p.personId,gsat:recordedGrades(p)}]:[]);
  const accepted=new Set(firstStageSubjectOrder(c,registered).map(x=>x.personId));
  for(const p of students)for(const a of p.applications)if(a.programmeId===c.id&&a.status==='registered')
   a.status=accepted.has(p.personId)?'screened':'rejected';
 }
}
function scoredAllocation(students,date,e){
 const eligible=students.filter(p=>active(p)&&!p.restrictions.application&&p.graduationFlow!=='employment');
 const placements=new Map(selectSubjectApplicationAllocations(applicationProgrammes(e),eligible.map(p=>({
  personId:p.personId,gsat:recordedGrades(p),
  // Explicit candidate preferences win. Otherwise keep their already-recorded
  // initial application ordering; no August preference is inferred here.
  preferences:p.preferences??p.applications.map(a=>a.programmeId),
  offers:p.offers,
 }))).map(row=>[row.personId,row.offerId]));
 for(const p of eligible){
  const match=p.offers.find(o=>o.id===placements.get(p.personId));
  if(!match){p.route=p.intent==='work'?'work':'subject-preparing';continue;}
  if(match.status==='waitlist')match.advancedAt=date;
  match.status='allocated';p.allocation=match.id;p.route='allocated';
 }
}
const proof=(e,ids)=>({results:ids.map(id=>structuredClone(e.students[id])),entranceRandomAfter:structuredClone(e.random)});
export function registerOriginalSchoolEntrant(s,input){
 const e=s.entrance,id=input.personId;
 need(e?.gsatPolicy===GSAT_JOURNAL_POLICY&&e.completeRecords===COMPLETE_RECORDS&&
  e.completed.some(n=>n.kind==='gsat-exam')&&!e.completed.some(n=>n.kind==='gsat-release')&&
  !e.students[id]&&input.originalSchool?.personId===id&&input.originalSchoolPolicy===ORIGINAL_SCHOOL_GSAT_POLICY,
 'original-school GSAT must enter once as a distinct student before publication');
 const p=profile(s,id,false,input.date,e.policy,e.flowSeed,e.studentFlowPolicy);
 p.gsat=acceptOriginalSchoolGsat(s.students[id],p.preparation,e.flowSeed,input.originalSchool);
 e.students[id]=p;
 return {personId:id,originalSchool:structuredClone(p.gsat.originalSchool)};
}
export function applyEntrance(s,i){
 const {node,date}=i;
 if(node==='init'){
  need(!s.entrance&&s.version===2&&i.policy===(s.paths===GENERAL_HIGH_SCHOOL_PATHS?GENERAL_ENTRANCE_POLICY:ENTRANCE_POLICY)&&!s.admissions.some(a=>a.year===i.cohort+2),'incompatible or already initialized entrance policy');
  need(i.completeRecords===undefined||i.completeRecords===COMPLETE_RECORDS&&i.gsatPolicy===GSAT_JOURNAL_POLICY,'incompatible complete exam policy');
  need(i.gsatPolicy===undefined||i.gsatPolicy===GSAT_JOURNAL_POLICY&&i.policy===GENERAL_ENTRANCE_POLICY,'incompatible GSAT journal policy');
  need(i.fictionalProgrammePolicy===undefined||i.fictionalProgrammePolicy===FICTIONAL_PROGRAMME_POLICY&&i.gsatPolicy===GSAT_JOURNAL_POLICY,'incompatible fictional programme policy');
  need(i.campusAdmissionPolicy===undefined||i.campusAdmissionPolicy===CAMPUS_ADMISSION_POLICY&&i.fictionalProgrammePolicy===FICTIONAL_PROGRAMME_POLICY,'incompatible named campus admission policy');
  need(i.campusPreferencePolicy===undefined||i.campusPreferencePolicy===CAMPUS_PREFERENCE_POLICY&&i.campusAdmissionPolicy===CAMPUS_ADMISSION_POLICY,'incompatible individual campus preference policy');
  need(i.ordinaryFinalPolicy===undefined||i.ordinaryFinalPolicy===ORDINARY_FINAL_POLICY&&i.campusPreferencePolicy===CAMPUS_PREFERENCE_POLICY,'incompatible ordinary final policy');
  need(i.campusTierFitPolicy===undefined||i.campusTierFitPolicy===CAMPUS_TIER_FIT_POLICY&&i.campusPreferencePolicy===CAMPUS_PREFERENCE_POLICY,'incompatible campus tier-fit policy');
  need(i.campusCompetitionPolicy===undefined||i.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY&&i.campusTierFitPolicy===CAMPUS_TIER_FIT_POLICY,'incompatible eight-tier campus version');
  need(i.studentFlowPolicy===undefined||i.studentFlowPolicy===STUDENT_FLOW_POLICY&&i.gsatPolicy===GSAT_JOURNAL_POLICY,'incompatible student flow policy');
  const ranking=schoolRanking(s,i.cohort),students={};
  for(const id of i.people){students[id]=profile(s,id,i.continuousIds.includes(id),date,i.policy,i.seed,i.studentFlowPolicy);const rank=ranking.find(r=>r.personId===id);if(rank)students[id].schoolAverage=rank.average;}
  s.entrance={policy:i.policy,...(i.completeRecords?{completeRecords:i.completeRecords}:{}),...(i.policy===GENERAL_ENTRANCE_POLICY?{flowSeed:i.seed}:{}),...(i.fictionalProgrammePolicy?{fictionalProgrammePolicy:i.fictionalProgrammePolicy}:{}),...(i.campusAdmissionPolicy?{campusAdmissionPolicy:i.campusAdmissionPolicy}:{}),...(i.campusPreferencePolicy?{campusPreferencePolicy:i.campusPreferencePolicy}:{}),...(i.ordinaryFinalPolicy?{ordinaryFinalPolicy:i.ordinaryFinalPolicy}:{}),...(i.campusTierFitPolicy?{campusTierFitPolicy:i.campusTierFitPolicy}:{}),...(i.campusCompetitionPolicy?{campusCompetitionPolicy:i.campusCompetitionPolicy}:{}),cohort:i.cohort,adoptedAt:date,...(i.gsatPolicy?{gsatPolicy:i.gsatPolicy}:{}),...(i.studentFlowPolicy?{studentFlowPolicy:i.studentFlowPolicy}:{}),random:createRandom(hash(i.seed)).snapshot(),completed:[],students};return {policy:i.policy,people:i.people.length,...proof(s.entrance,i.people)};
 }
 const e=s.entrance;need(e&&[ENTRANCE_POLICY,GENERAL_ENTRANCE_POLICY].includes(e.policy),'entrance policy required');const modern=e.policy===GENERAL_ENTRANCE_POLICY;
 if(node==='guidance'){
  const p=e.students[i.personId];need(p&&Number.isInteger(i.delta)&&Math.abs(i.delta)<=5,'invalid preparation guidance');need(!p.guidance.some(g=>g.sourceOrder===i.sourceOrder),'guidance source already consumed');p.preparation=clamp(p.preparation+i.delta);p.guidance.push({date,sourceOrder:i.sourceOrder,delta:i.delta});return {personId:p.personId,preparation:p.preparation,participation:participationFor(e),...proof(e,[p.personId])};
 }
 if(node==='eligibility'){const p=e.students[i.personId];need(p&&!(p.eligibilityReviews??[]).some(r=>r.sourceOrder===i.sourceOrder)&&Array.isArray(i.groups)&&new Set(i.groups).size===i.groups.length&&i.groups.every(g=>Number.isInteger(g)&&g>=1&&g<=8)&&!e.completed.some(n=>n.kind==='stars-nominate'),'reviewed school group eligibility before nomination required');p.starsGroups=[...i.groups];p.eligibilityReview={date,sourceOrder:i.sourceOrder};p.eligibilityReviews??=[];p.eligibilityReviews.push({...p.eligibilityReview});return {personId:p.personId,groups:[...i.groups],sourceOrder:i.sourceOrder,participation:participationFor(e),...proof(e,[p.personId])};}
 if(node==='decision'){
  const p=e.students[i.personId],d=i.decision;need(p&&d&&!p.decisions.some(old=>old.sourceOrder===i.sourceOrder),'student decision source required once');
  const windowDate=kind=>i.windows.find(w=>w.kind===kind)?.date;
  if(d.kind==='strategy'){assertShape(d,['kind','intent','group',...(Object.hasOwn(d,'technicalBackup')?['technicalBackup']:[])]);need(!Object.hasOwn(d,'technicalBackup')||typeof d.technicalBackup==='boolean','technical backup preference');need(active(p)&&['university','technical','work','retake'].includes(d.intent)&&Number.isInteger(d.group)&&d.group>=1&&d.group<=8&&date<=windowDate('application-register')&&!e.completed.some(n=>n.kind==='application-register'),'strategy window or intent');if(!modern||d.intent!=='work')p.intent=d.intent;if(Object.hasOwn(d,'technicalBackup'))p.technicalBackup=d.technicalBackup;p.group=d.group;p.secondaryGroup=d.group;p.route='reconsidering';}
  else if(d.kind==='preferences'){assertShape(d,['kind','programmeIds']);need(Array.isArray(d.programmeIds)&&d.programmeIds.length<=12&&new Set(d.programmeIds).size===d.programmeIds.length&&d.programmeIds.every(id=>p.applications.some(a=>a.programmeId===id))&&date>=windowDate('application-result')&&date<=windowDate('application-allocation')&&!e.completed.some(n=>n.kind==='application-allocation'),'preference window or choices');p.preferences=[...d.programmeIds];}
  else if(d.kind==='subject-choice'){
   assertShape(d,['kind','subjects']);
   const registrationDates=i.windows.find(w=>w.kind==='subject-register')?.window;
   need(e.gsatPolicy&&active(p)&&p.graduationFlow==='education'&&p.gsat?.registered&&p.gsat.published&&
    registrationDates?.length===2&&date>=registrationDates[0]&&date<=registrationDates[1]&&!e.completed.some(n=>n.kind==='subject-register')&&
    Number.isSafeInteger(i.sourceOrder)&&i.sourceOrder>0&&typeof i.basisFactId==='string'&&i.basisFactId&&
    Array.isArray(d.subjects)&&new Set(d.subjects).size===d.subjects.length&&d.subjects.every(s=>Object.hasOwn(AST_SUBJECTS,s)),
    'AST choices need an eligible student and reviewed within-window subject evidence');
   p.astChoice={date,sourceOrder:i.sourceOrder,receiptId:i.basisFactId,subjects:[...d.subjects]};
  }
  else if(d.kind==='employment-choice'){
   assertShape(d,['kind']);
   need(e.studentFlowPolicy===STUDENT_FLOW_POLICY&&active(p)&&p.graduationFlow==='education'&&!p.employmentChoice&&
    p.gsat?.registered&&p.gsat.published&&e.completed.some(n=>n.kind==='subject-register'&&n.date<=date)&&
    Number.isSafeInteger(i.sourceOrder)&&i.sourceOrder>0&&typeof i.basisFactId==='string'&&i.basisFactId,
   'voluntary employment requires the student and verified record after June registration; a confirmed offer cannot be displaced');
   p.employmentChoice={date,receiptId:i.basisFactId,sourceOrder:i.sourceOrder,submittedBy:p.personId};
  }
  else if(d.kind==='decline'){assertShape(d,['kind','offerId']);const o=p.offers.find(o=>o.id===d.offerId);need(o&&['regular','waitlist','allocated'].includes(o.status),'declinable published offer required');o.status='declined';o.declinedAt=date;}
  else need(false,'unknown student decision');
  p.decisions.push({date,sourceOrder:i.sourceOrder,decision:structuredClone(d)});return {personId:p.personId,decision:structuredClone(d),participation:participationFor(e),...proof(e,[p.personId])};
 }
 if(node==='withdraw'){
  const p=e.students[i.personId],o=p?.offers.find(o=>o.id===p.confirmed?.offerId);need(o&&date<=i.deadline&&!(p.withdrawals??[]).some(r=>r.sourceOrder===(i.sourceOrder??null)),'withdrawal outside lawful window or reused source');p.withdrawals??=[];p.withdrawals.push({date,offerId:o.id,sourceOrder:i.sourceOrder??null});o.status='withdrawn';o.withdrawnAt=date;p.confirmed=null;p.route='reconsidering';p.pending=['subject-registration'];return {personId:p.personId,offerId:o.id,status:o.status,participation:participationFor(e),...proof(e,[p.personId])};
 }
 need(!e.completed.some(n=>n.id===i.nodeId)&&date>=e.adoptedAt,'duplicate/predating entrance node');
 need(['mock-gsat','mock-subject','special-register','special-result','special-confirm','gsat-register','listening-exam','listening-exam-second','listening-release','listening-release-second','skills-exam','gsat-exam','gsat-release','stars-nominate','stars-screen','stars-second-round','application-register','application-screen','application-review','application-result','stars8-interview','stars8-result','application-allocation','application-confirm','subject-register'].includes(node),'unknown or future admissions phase');
 const secondExam=node==='listening-exam-second'&&i.listeningPolicy===SECOND_LISTENING_POLICY;
 const secondRelease=node==='listening-release-second';
 if(i.listeningPolicy!==undefined||secondRelease){
  need(i.listeningPolicy===SECOND_LISTENING_POLICY&&e.gsatPolicy===GSAT_JOURNAL_POLICY&&!!e.flowSeed&&
   (secondExam&&i.nodeId===node&&Number.isSafeInteger(i.sourceOrder)&&i.sourceOrder>0||
    secondRelease&&i.nodeId===node&&e.completed.some(n=>date>n.date&&i.sourceOrder>n.sourceOrder&&
     n.id==='listening-exam-second'&&n.listeningPolicy===SECOND_LISTENING_POLICY)),
   'invalid second English listening policy or milestone');
 }
 if(Object.hasOwn(i,'gsatRosterPolicy')){
  need(node==='gsat-exam'&&i.gsatRosterPolicy===GSAT_ROSTER_POLICY&&e.completeRecords===COMPLETE_RECORDS,
   'invalid formal GSAT roster policy');
  const roster=formalGsatRegistrationIds(e);
  need(JSON.stringify(i.people)===JSON.stringify(roster)&&Object.keys(i.gsat?.attendance??{}).sort().join('\n')===roster.join('\n'),
   'GSAT sitting roster must exactly match its formal registration receipt');
 }
 for(const id of i.people??[]){e.students[id]??=profile(s,id,i.continuousIds.includes(id),date,e.policy,e.flowSeed,e.studentFlowPolicy);e.students[id].continuous=i.continuousIds.includes(id);}
 const named=e.campusAdmissionPolicy===CAMPUS_ADMISSION_POLICY;
 const eight=e.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY;
 const course=id=>programmeInCompetition(id,e.campusCompetitionPolicy);
 const complete=e.completeRecords===COMPLETE_RECORDS;
 // Publish the full sitting roster, even if an original examinee has since left.
 const sitting=complete&&node==='gsat-release'?new Set(e.gsatSittingIds):null;
 if(sitting)for(const p of Object.values(e.students))if(p.gsat?.originalSchool?.policy===ORIGINAL_SCHOOL_GSAT_POLICY)
  sitting.add(p.personId);
 const listeningSitting=secondRelease?new Set(Object.values(e.students).filter(p=>p.listeningSecond).map(p=>p.personId)):null;
 const rng=restoreRandom(e.random),students=Object.values(e.students).filter(p=>!i.people||i.people.includes(p.personId)||sitting?.has(p.personId)||listeningSitting?.has(p.personId)),changes=[];
 if(complete&&['gsat-register','gsat-exam','gsat-release'].includes(node)){
  need(students.every(p=>s.students[p.personId]),'official GSAT roster lacks academic records');
  if(node==='gsat-exam')need(students.every(p=>p.gsat?.registered),'all scheduled GSAT students must be registered');
  if(node==='gsat-release')need(Array.isArray(e.gsatSittingIds)&&[...sitting].every(id=>completeGsatResults(e.students[id]?.gsat?.sealedResults)),
   'cannot publish a partial class GSAT result');
 }
 if(node==='stars-nominate'){
  const ranks=schoolRanking(s,e.cohort);e.ranking=structuredClone(ranks);const quotas={};
  e.recommendationReservations=[];
  for(const rank of ranks){const p=e.students[rank.personId];if(!p){if(rank.percentile<=50&&hash(rank.personId)%3!==0){const group=[1,2,3,8][hash(rank.personId)%4],c=(named?campusNominationProgrammes().map(c=>competitionProgramme(c,e.campusCompetitionPolicy)):universityProgrammes).filter(c=>c.group===group).sort((a,b)=>(eight?eightFitDistance(a.competitionIndex,eightTarget(rank.average,{percentile:rank.percentile}))-eightFitDistance(b.competitionIndex,eightTarget(rank.average,{percentile:rank.percentile})):Math.abs(a.threshold-rank.average)-Math.abs(b.threshold-rank.average))||(named?hash(rank.personId+':'+a.id)-hash(rank.personId+':'+b.id):0))[0],key=`${c.university}:${group}`;if((quotas[key]??0)<2){quotas[key]=(quotas[key]??0)+1;const priorityKey=`${c.university}:${group<=3?'1-3':group}priority`;quotas[priorityKey]=(quotas[priorityKey]??0)+1;e.recommendationReservations.push({rankingId:rank.personId,programmeId:c.id,priority:quotas[priorityKey]});}}continue;}if(!students.includes(p)||!active(p)||p.intent!=='university'||p.graduationFlow==='employment'||!p.continuous||rank.percentile>50||!p.gsat?.published)continue;
   const c=e.gsatPolicy?programmeOrder(p,e,{route:'stars',rank}).find(c=>p.starsGroups.includes(c.group)&&prerequisites(p,c)&&starsGrade(p,c)?.passed&&(!named||c.capacityByRoute.stars>0&&(quotas[c.university+':'+c.group]??0)<2)):
    ordered(p).find(c=>p.starsGroups.includes(c.group)&&prerequisites(p,c)&&p.gsat.score>=c.threshold);if(!c)continue;
   const key=`${c.university}:${c.group}`,priorityKey=`${c.university}:${c.group<=3?'1-3':c.group}`;
   if((quotas[key]??0)>=2)continue;quotas[key]=(quotas[key]??0)+1;quotas[priorityKey+'priority']=(quotas[priorityKey+'priority']??0)+1;
   p.stars={programmeId:c.id,...programmeBindingFields(e,c),university:c.university,group:c.group,rank:rank.rank,percentile:rank.percentile,termIds:rank.termIds,nomination:quotas[key],priority:quotas[priorityKey+'priority'],status:'nominated'};changes.push(p.personId);
  }
 }
 const starsPlaced=new Set();
 const initialApplications=e.gsatPolicy&&['application-screen','application-allocation'].includes(node)?new Map(students.map(p=>[p.personId,JSON.stringify(p)])):null;
 if(e.gsatPolicy&&node==='application-screen')scoredScreen(students,e);
 for(const p of students.sort((a,b)=>(a.stars?.priority??999)-(b.stars?.priority??999)||a.personId.localeCompare(b.personId))){const l=s.students[p.personId];if(!l)continue;const before=initialApplications?.get(p.personId)??JSON.stringify(p);const past=Object.values(s.terms).filter(t=>t.closed&&t.year>=e.cohort&&t.year<=e.cohort+2).flatMap(t=>t.results.filter(r=>r.id===p.personId).map(r=>r.average));if(past.length)p.schoolAverage=mean(past);
  if(node.startsWith('mock-')&&(node==='mock-gsat'||subjectEligible(p))){const mark=scoreFor(p,l,rng);p.mocks.push({nodeId:i.nodeId,family:node==='mock-gsat'?'gsat':'subject',score:mark,date,countsTowardSemester:false});p.preparation=clamp(p.preparation+(mark<60?2:1));}
  if(node==='special-register'&&p.specialInterest&&p.intent==='university'&&p.graduationFlow!=='employment'&&p.preparation>=70){const c=named?programmeOrder(p,e).find(c=>c.group<=3&&c.capacityByRoute.special>0):ordered(p)[0];if(c)p.special={programmeId:c.id,...(c.group<=3?programmeBindingFields(e,c):e.fictionalProgrammePolicy?{programmeLabel:'特殊選才（校系資格待核對）'}:{}),status:'registered'};}
  if(node==='special-result'&&p.special){const c=course(p.special.programmeId),merit=clamp(ability(l)*0.3+p.schoolAverage*0.25+p.preparation*0.3+readiness(l)*0.15+rng.uniform(-3,3));const o=offer(p,'special',c,merit,merit>=(eight?Math.max(c.interviewThreshold,eightCompetitionRules(c.competitionLevel).meritFloor)+8:c.interviewThreshold+8)&&(!named||students.filter(other=>other.special?.programmeId===c.id&&other.special.status==='regular').length<c.capacityByRoute.special)?'regular':'rejected',date);p.offers.push(o);p.special.status=o.status;}
  if(node==='special-confirm'){const o=p.offers.find(o=>o.route==='special'&&o.status==='regular');if(o)confirm(p,o,date);}
  if(node==='listening-exam'&&p.intent!=='work'&&active(p)){const english=l.subjects['英文'];p.listening={examDate:date,published:false,sealedScore:clamp(english.mastery*0.7+p.preparation*0.3+rng.uniform(-5,5))};}
  if(node==='listening-release'&&p.listening){p.listening.score=p.listening.sealedScore;p.listening.level=p.listening.score>=80?'A':p.listening.score>=65?'B':p.listening.score>=50?'C':'F';p.listening.published=true;p.listening.publishedAt=date;delete p.listening.sealedScore;}
  if(secondExam&&eligibleListening(p)){
   need(!p.listeningSecond&&Number.isFinite(l.subjects['英文']?.mastery),'valid second listening participant required');
   const examRng=createRandom(hash(JSON.stringify([SECOND_LISTENING_POLICY,e.flowSeed,date,p.personId])));
   p.listeningSecond={examDate:date,sourceOrder:i.sourceOrder,published:false,
    sealedScore:listeningScore(l.subjects['英文'].mastery,p.preparation,examRng)};
  }
  if(secondRelease&&p.listeningSecond){
   const record=p.listeningSecond;
   need(!record.published&&Number.isInteger(record.sealedScore)&&record.sealedScore>=0&&record.sealedScore<=100,
    'second listening sitting has no valid sealed result');
   record.level=listeningLevel(record.sealedScore);record.published=true;record.publishedAt=date;
   delete record.sealedScore;
  }
  if(node==='gsat-register'&&(modern||p.intent!=='work'&&active(p))){p.gsat=e.gsatPolicy?gsatRegistration(date,i.sourceOrder):{registered:true,published:false};const groups=[...new Set([p.group,p.secondaryGroup].filter(g=>g>=4&&g<=7))];if(p.intent==='university'&&p.graduationFlow!=='employment'&&groups.length)p.skills={registeredGroups:groups,published:false};}
  if(node==='skills-exam'&&p.skills){p.skills.sealedScores=Object.fromEntries(p.skills.registeredGroups.map(g=>[g,clamp(l.subjects[g===7?'體育':'藝術'].mastery*.65+p.preparation*.25+readiness(l)*.1+rng.uniform(-5,5))]));p.skills.examDate=date;}
  if(node==='gsat-release'&&p.skills?.examDate){p.skills.scores=p.skills.sealedScores;delete p.skills.sealedScores;p.skills.published=true;p.skills.publishedAt=date;}
  if(node==='gsat-exam'&&p.gsat?.registered){
   if(e.gsatPolicy){
    const record=compileGsatRecord(p.gsat,l,p.preparation,{days:i.gsat?.days,attendance:i.gsat?.attendance?.[p.personId],personId:p.personId,seed:e.flowSeed,date,complete});
    // Preserve the other admission phases' existing stream position; these
    // reserved draws are not shown, stored, or used as an obsolete GSAT index.
    for(let j=0;j<6;j++)rng.next();
    if(complete)need(completeGsatResults(record?.sealedResults),'incomplete official GSAT score');
    if(record)Object.assign(p.gsat,record);else p.gsat.examEvidenceIncomplete=true;
   }else{
    const oldPerformance=Object.fromEntries(['國文','英文','數學A','數學B','社會','自然'].map(subject=>{
     const mastery=subject==='社會'?mean(['歷史','地理','公民'].map(x=>l.subjects[x].mastery)):
      subject==='自然'?mean(['物理','化學','生物','地球科學'].map(x=>l.subjects[x].mastery)):l.subjects[subject].mastery;
     return [subject,clamp(mastery*.65+p.preparation*.2+readiness(l)*.15+rng.uniform(-5,5))];
    }));
    Object.assign(p.gsat,{sealedSubjects:oldPerformance,scale:'performance-100; subject-grade-points-15',
     sealedScore:clamp(mean(Object.values(oldPerformance))),examDate:date,examDates:i.examDates??[date]});
   }
  }
  if(node==='gsat-release'&&p.gsat?.examDate&&(!sitting||sitting.has(p.personId))){
   if(e.gsatPolicy)p.gsat=publishGsatRecord(p.gsat,date,i.sourceOrder);
   else{
    p.gsat.subjectPerformance=p.gsat.sealedSubjects;
    p.gsat.subjects=Object.fromEntries(Object.entries(p.gsat.sealedSubjects).map(([k,v])=>[k,Math.round(v*15/100)]));
    delete p.gsat.sealedSubjects;p.gsat.published=true;p.gsat.publishedAt=date;
    p.gsat.score=p.gsat.sealedScore;delete p.gsat.sealedScore;
   }
   delete p.gsat.sealedScore;
   if(active(p))p.route=p.intent==='technical'?'technical-application':'planning';
  }
  if(node==='stars-screen'&&p.stars){const c=course(p.stars.programmeId);let passed=p.gsat.score>=c.threshold&&prerequisites(p,c);if(e.gsatPolicy)passed=prerequisites(p,c)&&starsGrade(p,c)?.passed===true;const channel=`${c.university}:${c.group<=3?'1-3':c.group}`;const higherReservation=(e.recommendationReservations??[]).some(r=>{const reserved=course(r.programmeId);return r.priority<p.stars.priority&&`${reserved.university}:${reserved.group<=3?'1-3':reserved.group}`===channel;});const seatsLeft=!named||students.filter(other=>other.confirmed?.programmeId===c.id&&['stars','stars8'].includes(other.confirmed.route)).length<starsCapacity(e,c);const firstRound=passed&&seatsLeft&&(c.group===8||!starsPlaced.has(channel)&&!higherReservation);if(firstRound)starsPlaced.add(channel);
   p.stars.status=firstRound?(c.group===8?'interview-eligible':'admitted'):passed?'second-round-pending':'rejected';p.stars.round=1;if(firstRound&&c.group!==8){const o=offer(p,'stars',c,e.gsatPolicy?starsGrade(p,c).score100:p.gsat.score,'regular',date);p.offers.push(o);confirm(p,o,date);p.restrictions.application=true;}if(passed&&c.group===8)p.restrictions.sameMedicalUniversity=c.university;
  }
  if(node==='stars-second-round'&&p.stars?.status==='second-round-pending'){const c=course(p.stars.programmeId),placed=students.filter(other=>other.confirmed?.programmeId===c.id).length+(e.recommendationReservations??[]).filter(r=>r.programmeId===c.id).length;p.stars.round=2;p.stars.status=placed<starsCapacity(e,c)?'admitted':'rejected';if(p.stars.status==='admitted'){const o=offer(p,'stars',c,e.gsatPolicy?starsGrade(p,c).score100:p.gsat.score,'regular',date);p.offers.push(o);confirm(p,o,date);p.restrictions.application=true;}}
  if(node==='application-register'&&available(p)&&p.gsat?.published&&['university','technical'].includes(p.intent)){
   const choices=named?campusApplications(p,e):[...ordered(p),...(p.intent==='university'&&p.technicalBackup?ordered({...p,intent:'technical'}):[])];p.applications=choices.filter(c=>prerequisites(p,c)).filter(c=>!(c.group===8&&c.university===p.restrictions.sameMedicalUniversity)).map((c,preference)=>({programmeId:c.id,programmeLabel:c.label,...programmeBindingFields(e,c),preference:preference+1,route:c.kind==='technical'?'technical':'application',status:'registered'}));for(const route of ['application','technical'])need(p.applications.filter(a=>a.route===route).length<=6,'six choices per admissions channel');for(const school of new Set(p.applications.filter(a=>a.route==='technical').map(a=>course(a.programmeId).university)))need(p.applications.filter(a=>course(a.programmeId).university===school).length<=2,'technical school choice cap');
  }
  if(node==='application-screen')for(const a of p.applications){const c=course(a.programmeId);if(!e.gsatPolicy){need(a.status==='registered','application stage order');a.status=prerequisites(p,c)&&p.gsat.score>=c.threshold?'screened':'rejected';}else need(['screened','rejected'].includes(a.status),'application stage order');a.screenedAt=date;}
  if(node==='application-review')for(const a of p.applications.filter(a=>a.status==='screened')){a.portfolio=structuredClone(i.portfolio?.[p.personId]??{courseTermIds:[],activityOrders:[],personalHistoryOrders:[]});a.review=clamp(p.schoolAverage*0.35+p.preparation*0.4+readiness(l)*0.25+Math.min(3,(a.portfolio.activityOrders.length+a.portfolio.personalHistoryOrders.length)*.1)+rng.uniform(-4,4));if(e.gsatPolicy&&a.route==='technical')rng.next();else a.interview=scoreFor(p,l,rng);a.status='reviewed';a.reviewedAt=date;}
  if(node==='application-result')for(const a of p.applications.filter(a=>a.status==='reviewed')){
   const c=course(a.programmeId);
   let merit;
   if(e.gsatPolicy){
    merit=secondStageSubjectMerit(c,recordedGrades(p),a).merit;
    const floor=subjectAdmissionRules(c).meritFloor;
    a.status=merit>=floor?'regular':merit>=floor-5?'waitlist':'rejected';
   }else{
    merit=clamp(p.gsat.score*0.4+a.review*0.3+a.interview*0.3);a.status=merit>=c.interviewThreshold?'regular':merit>=c.interviewThreshold-5?'waitlist':'rejected';
   }
   p.offers.push(offer(p,a.route,c,merit,a.status,date));a.publishedAt=date;
  }
  if(node==='stars8-interview'&&p.stars?.group===8&&p.stars.status==='interview-eligible'){p.stars.interview=scoreFor(p,l,rng);p.stars.status='interviewed';}
  if(node==='stars8-result'&&p.stars?.status==='interviewed'){const c=course(p.stars.programmeId);p.stars.status=p.stars.interview>=(eight?Math.max(c.interviewThreshold,eightCompetitionRules(c.competitionLevel).meritFloor):c.interviewThreshold)&&(!named||students.filter(other=>other.confirmed?.programmeId===c.id&&['stars','stars8'].includes(other.confirmed.route)).length<starsCapacity(e,c))?'admitted':'rejected';if(p.stars.status==='admitted'){const o=offer(p,'stars8',c,p.stars.interview,'regular',date);p.offers.push(o);p.restrictions.application=true;p.restrictions.technical=true;if(active(p))confirm(p,o,date);}}
  if(node==='application-allocation'&&active(p)&&!p.restrictions.application&&!e.gsatPolicy){const candidates=p.offers.filter(o=>['application','technical'].includes(o.route)&&o.status==='regular');const preferences=(p.preferences??p.applications.map(a=>a.programmeId)).map(id=>p.applications.find(a=>a.programmeId===id));const o=preferences.map(a=>candidates.find(o=>o.programmeId===a.programmeId)).find(Boolean)??preferences.map(a=>p.offers.find(o=>o.programmeId===a.programmeId&&o.status==='waitlist'&&o.merit>=PROGRAMMES.find(c=>c.id===o.programmeId).interviewThreshold-2)).find(Boolean);if(o){if(o.status==='waitlist')o.advancedAt=date;o.status='allocated';p.allocation=o.id;p.route='allocated';}else p.route=p.intent==='work'?'work':'subject-preparing';}
  if(node==='application-confirm'&&p.allocation&&active(p)){const o=p.offers.find(o=>o.id===p.allocation&&o.status==='allocated');if(o)confirm(p,o,date);}
  if(node==='subject-register'&&e.gsatPolicy&&active(p)&&p.graduationFlow==='education'&&i.studentChoicePolicy===SUMMER_STUDENT_CHOICE){
   const receiptId=JSON.stringify([i.nodeId,i.sourceOrder,p.personId,SUMMER_STUDENT_CHOICE]);
   const authoredNoSubjects=named&&p.astChoice&&p.astChoice.subjects.length===0;
   if(!p.astChoice?.subjects.length&&!authoredNoSubjects&&(!named||p.intent==='university')){
    const chosen=chooseJuneSubjects(p.listeningSecond?{...p,listening:listeningForAdmissions(p)}:p,named,e.campusPreferencePolicy===CAMPUS_PREFERENCE_POLICY?e.flowSeed:null,e.campusCompetitionPolicy);
    if(chosen?.subjects.length)p.astChoice={date,sourceOrder:i.sourceOrder,receiptId,
     subjects:chosen.subjects,programmeIds:chosen.programmeIds,...fictionalChoiceBindings(e,chosen.programmeIds),submittedBy:p.personId,basis:SUMMER_STUDENT_CHOICE};
   }
   // Mandatory means a sourced attempt even if legitimate criteria exclude every
   // option. Never convert an invalid school/subject into an eligible submission.
   p.astSubmissionAttempt={date,receiptId,submittedBy:p.personId,
    status:p.astChoice?.subjects.length?'submitted':authoredNoSubjects?'student-declined-subject-exam':p.gsat?.published?'no-eligible-subject-route':'missing-official-gsat'};
  }
  if(node==='subject-register'&&e.gsatPolicy&&active(p)&&p.graduationFlow==='education'&&p.astChoice&&
   (p.astChoice.subjects.length||i.studentChoicePolicy!==SUMMER_STUDENT_CHOICE)){
   const choice=p.astChoice;
   p.subject={registration:structuredClone(choice),registered:choice.subjects.length>0,observedAt:date,officialScore:null,distribution:null};
   if(p.subject.registered){p.route='subject-preparing';p.pending=['july-subject-exam','august-distribution'];}
   else p.pending=[];
  }
  if(node==='subject-register'&&!e.gsatPolicy&&subjectEligible(p)){p.route='subject-preparing';p.subject={registered:true,preparation:clamp(ability(l)*0.6+p.preparation*0.4),observedAt:date,officialScore:null,distribution:null};p.pending=['july-subject-exam','august-distribution'];}
  if(node==='subject-register'&&e.gsatPolicy&&active(p)&&p.graduationFlow==='education'&&!p.subject){
   p.pending=[i.studentChoicePolicy===SUMMER_STUDENT_CHOICE?'no-eligible-subject-route':'verified-subject-choice'];
  }
  if(node==='subject-register'&&active(p)&&(!e.gsatPolicy&&!subjectEligible(p)||e.gsatPolicy&&p.graduationFlow==='employment')){p.route=p.graduationFlow==='employment'?'exploring':p.intent==='work'?'work':p.intent==='retake'?'retake-planning':p.intent==='technical'?'vocational-or-other':'other';p.pending=p.graduationFlow==='employment'?[]:p.intent==='work'?['employment-counselling']:p.intent==='retake'?['next-year-exam-planning']:['alternative-route-counselling'];}
  if(before!==JSON.stringify(p))changes.push(p.personId);
 }
 if(e.gsatPolicy&&node==='application-allocation'){scoredAllocation(students,date,e);for(const p of students)if(JSON.stringify(p)!==initialApplications.get(p.personId))changes.push(p.personId);}
 const participation={skills:students.filter(p=>p.skills).map(p=>p.personId),gsat:students.filter(p=>p.gsat?.registered).map(p=>p.personId),listening:students.filter(p=>p.intent!=='work'&&active(p)).map(p=>p.personId),application:students.filter(p=>p.applications.some(a=>a.status==='screened')).map(p=>p.personId),stars8:students.filter(p=>p.stars?.status==='interview-eligible').map(p=>p.personId)};
 e.random=rng.snapshot();if(complete&&node==='gsat-exam')e.gsatSittingIds=students.map(p=>p.personId).sort();
 e.completed.push({id:i.nodeId,kind:node,date,sourceOrder:i.sourceOrder,...(secondExam||secondRelease?{listeningPolicy:SECOND_LISTENING_POLICY}:{})});return {nodeId:i.nodeId,node,date,changed:[...new Set(changes)],participation,...proof(e,[...new Set(changes)]),...(node==='stars-nominate'?{schoolCompetition:{ranking:structuredClone(e.ranking),reservations:structuredClone(e.recommendationReservations)}}:{})};
}
export function publicEntrance(e){if(!e)return null;const copy=structuredClone(e);delete copy.random;delete copy.flowSeed;for(const p of Object.values(copy.students)){if(e.fictionalProgrammePolicy&&p.route==='exploring')p.planningProgrammes=programmeOrder(p,e).slice(0,e.campusAdmissionPolicy?6:30).flatMap(c=>{const fields=programmeBindingFields(e,c);return fields.programmeBinding?[{programmeId:c.id,...fields}]:[];});delete p.graduationFlow;if(p.gsat&&!p.gsat.published){delete p.gsat.sealedScore;delete p.gsat.sealedSubjects;delete p.gsat.sealedResults;}if(p.gsat&&e.gsatPolicy)delete p.gsat.score;if(p.listening&&!p.listening.published)delete p.listening.sealedScore;if(p.listeningSecond){delete p.listeningSecond.sealedScore;const best=bestPublishedListening(p);p.bestListeningLevel=best?.level??null;}if(p.skills&&!p.skills.published)delete p.skills.sealedScores;for(const a of p.applications)if(!a.publishedAt){delete a.review;delete a.interview;}if(p.stars?.status==='interviewed')delete p.stars.interview;}return copy;}

/** Read confirmed placements. The historical epilogue continuation below is
 * restricted to pre-journal historical policy; formal new careers never use it. */
export function postCareerPlacements(e,graduateIds){
 if(e?.policy!==GENERAL_ENTRANCE_POLICY)return null;
 need(e.completed.some(n=>n.kind==='gsat-release')&&e.completed.some(n=>n.kind==='subject-register'),'complete the scheduled admissions calendar before recording post-career placements');
 // 22-A leaves real unfinished outcomes open after the June teacher freeze.
 // Previously saved policy and research snapshots keep their historical code.
 if(e.gsatPolicy)return [...new Set(graduateIds)].sort().flatMap(personId=>{
  const p=e.students[personId];need(p,'post-career graduate lacks an entrance profile');
  if(e.studentFlowPolicy!==STUDENT_FLOW_POLICY&&p.graduationFlow==='employment'){
   need(!p.confirmed,'employment and continued study cannot both be confirmed');
   return [{personId,flow:'employment',placement:null}];
  }
  const result=p.confirmed,offer=result&&p.offers.find(o=>o.id===result.offerId&&o.route===result.route&&
   o.programmeId===result.programmeId&&o.status==='confirmed'&&o.confirmedAt===result.date);
  return offer?[{personId,flow:'education',placement:{route:result.route,programmeId:result.programmeId,...existingBinding(result),source:'confirmed-offer'}}]:[];
 });
 return [...new Set(graduateIds)].sort().map(personId=>{
  const p=e.students[personId];need(p,'post-career graduate lacks an entrance profile');
  if(p.graduationFlow==='employment'){need(!p.confirmed,'employment and continued study cannot both be confirmed');return {personId,flow:'employment',placement:null};}
  if(p.confirmed)return {personId,flow:'education',placement:{route:p.confirmed.route,programmeId:p.confirmed.programmeId,source:'confirmed-offer'}};
  const merit=p.gsat?.published?p.gsat.score:p.schoolAverage;
  const order=programmes=>[...programmes].sort((a,b)=>b.threshold-a.threshold||a.id.localeCompare(b.id));
  const legal=order(ordered(p).filter(c=>(c.kind==='technical'||c.group<=3)&&prerequisites(p,c)&&merit>=c.threshold));
  const broad=order(PROGRAMMES.filter(c=>c.group<=3&&c.kind==='university'&&prerequisites(p,c)&&merit>=c.threshold));
  const technical=order(PROGRAMMES.filter(c=>c.kind==='technical'&&merit>=c.threshold));
  // Open pathways cannot claim medicine, art/sports qualification, regular
  // channel acceptance, or a grade that did not occur. The prior offer stays
  // untouched; this only records the approved guaranteed graduate outcome.
  const open=p.intent==='technical'||merit<60?PROGRAMMES.find(c=>c.id==='technical-0'):
    PROGRAMMES.find(c=>c.kind==='university'&&c.group===Math.min(3,p.group)&&c.threshold===60);
  const c=legal[0]??(p.intent==='technical'?technical[0]:broad[0])??technical[0]??open;
  return {personId,flow:'education',placement:{route:'post-career-placement',programmeId:c.id,source:'guaranteed-continuation',meritSource:p.gsat?.published?'published-gsat':'recorded-academic-average'}};
 });
}

/** Finalized domestic senior-high track only. University Act Art. 23 and the
 * equivalence standard Art. 2(1)(3) are not a credit waiver: a full prescribed
 * period with an official transcript is independent evidence. Other equivalence
 * routes are not inferred from an incomplete in-game record. */
export function postCareerContinuation(academic,outcomes){
 const e=academic.entrance;
 if(e?.policy!==GENERAL_ENTRANCE_POLICY)return null;
 const graduatePlacements=postCareerPlacements(e,outcomes.filter(x=>x.qualification.eligible).map(x=>x.personId));
 const placements=new Map(graduatePlacements.map(x=>[x.personId,x]));
 const requiredTerms=Array.from({length:3},(_,year)=>[`${e.cohort+year}:autumn`,`${e.cohort+year+1}:spring`]).flat();
 const eligibility=[...outcomes].sort((a,b)=>a.personId.localeCompare(b.personId)).map(({personId,qualification:q})=>{
  const transcriptTermIds=requiredTerms.filter(id=>{
   const t=academic.terms[id];
   return t?.closed&&(!t.assessmentPolicy||t.publishedAt)&&t.results?.some(r=>r.id===personId&&r.courses?.length>0);
  });
  const diploma=q.eligible===true;
  const equivalent=!diploma&&q.version===2&&q.complete===true&&transcriptTermIds.length===requiredTerms.length&&!!academic.terms[requiredTerms.at(-1)].studyCompletedAt;
  const educationEligibility=diploma?'high-school-diploma':equivalent?'equivalent-full-study-transcript':'not-established';
  const credential=diploma?'graduation-certificate':q.certificateEligible===true?'completion-certificate':'no-certificate';
  const p=e.students[personId],confirmed=p?.confirmed;
  const offer=confirmed?p.offers.find(o=>o.id===confirmed.offerId&&o.route===confirmed.route&&o.programmeId===confirmed.programmeId&&o.status==='confirmed'&&o.confirmedAt===confirmed.date):null;
  const programme=offer?programmeById(confirmed.programmeId):null;
  let routeEligibility=confirmed?'not-established':'no-confirmation';
  if(offer&&programme){
   if(diploma)routeEligibility='confirmed';
   else if(equivalent&&['stars','stars8'].includes(confirmed.route))routeEligibility='requires-graduation';
   else if(equivalent&&p.gsat?.registered&&p.gsat.published&&
     (confirmed.route==='application'&&programme.kind==='university'||confirmed.route==='technical'&&programme.kind==='technical')){
    routeEligibility='confirmed';
    placements.set(personId,{personId,flow:'education',placement:{route:confirmed.route,programmeId:confirmed.programmeId,...existingBinding(confirmed),source:'confirmed-offer'}});
   }
  }
  return {personId,secondarySchool:{graduated:diploma,credential,transcriptTermIds},educationEligibility,
   admission:{route:confirmed?.route??null,offerId:confirmed?.offerId??null,routeEligibility},flow:placements.get(personId)?.flow??'undetermined'};
 });
 return {placements:[...placements.values()].sort((a,b)=>a.personId<b.personId?-1:a.personId>b.personId?1:0),eligibility};
}
