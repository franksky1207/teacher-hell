import {EIGHT_CAMPUS_POLICY,campusCompetition,eightTarget,eightFitDistance} from "./campus-competition.r-5dc4b494a07ab653.js";
/** Last ordinary entrance route. It does not modify any older route's
 * cutoff. Basic eligibility, the actual GSAT journal and a new student
 * submission are required; original template subjects decide merit. */
import {campusProgrammes,namedCampusProgramme} from "./campus-admissions.r-5dc4b494a07ab653.js";
import {campusPreferenceKey,CAMPUS_TIER_FIT_POLICY,academicTargetTier} from "./campus-preferences.r-5dc4b494a07ab653.js";
import {subjectAdmissionGrades,subjectAdmissionRules} from "./subject-admission-rules.r-5dc4b494a07ab653.js";
import {originalSchoolGsatEvidence,ORIGINAL_SCHOOL_GSAT_POLICY} from "./gsat-journal.r-3167398ef2bdbf6b.js";
import {GSAT_SUBJECTS} from "./gsat-score.r-5dc4b494a07ab653.js";
export const ORDINARY_FINAL_POLICY='named-campus-ordinary-stage-v1';
const credentials=new Set(['high-school-diploma','equivalent-full-study-transcript']);
const fields={
 4:{group:1,pattern:/社會|圖書資訊|教育|文學/},
 5:{group:1,pattern:/文學|教育|歷史/},
 6:{group:1,pattern:/文學|教育|語文/},
 7:{group:2,pattern:/生物|生命|食品|環境/},
 8:{group:2,pattern:/生物|生命|食品|化學|環境/},
};
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const receiptOrder=n=>Number.isSafeInteger(n)&&n>0;
const catalogue=campusProgrammes().filter(p=>p.capacityByRoute.final>0);
function authenticGsatEvidence(p){
 const proof=p.gsatEvidence;
 if(p.gsat?.published!==true||!receiptOrder(proof?.publicationOrder)||
  !(proof.registeredOn<proof.examOn&&proof.examOn<proof.publishedOn))return false;
 if(!Object.hasOwn(proof,'originalSchool'))return receiptOrder(proof.registrationOrder)&&proof.registrationOrder<proof.publicationOrder;
 const source=proof.originalSchool,transfer=source?.transfer,reg=source?.registration,sittings=source?.sittings;
 // Source receipt and official dates are already validated at the school
 // transaction. Recheck the frozen input here; an external score alone or
 // a late home registration cannot establish ordinary-admission eligibility.
 const hasId=value=>typeof value==='string'&&value.trim().length>0;
 const sameSubjects=(given,expected)=>Array.isArray(given)&&given.length===expected.length&&expected.every(s=>given.includes(s));
 if(source?.policy!==ORIGINAL_SCHOOL_GSAT_POLICY||source.personId!==p.personId||source.publicationDate!==proof.publishedOn||
  Object.hasOwn(proof,'registrationOrder')||!hasId(source.schoolId)||!hasId(transfer?.enrollmentId)||
  !hasId(transfer.schoolReceiptId)||!hasId(transfer.movementReceiptId)||
  !receiptOrder(transfer.sourceOrder)||transfer.sourceOrder>=proof.publicationOrder||
  !(proof.examOn<transfer.acceptedAt&&transfer.acceptedAt<proof.publishedOn)||transfer.acceptedAt!==proof.transferredOn||
  proof.registeredOn!==reg?.date||!sameSubjects(reg.subjects,GSAT_SUBJECTS)||
  !Array.isArray(sittings)||sittings.length!==3)return false;
 const ids=[reg.id,source.resultReceiptId,...sittings.map(s=>s?.id),transfer.schoolReceiptId,transfer.movementReceiptId];
 if(!ids.every(hasId)||new Set(ids).size!==ids.length||
  sittings.some((s,i)=>!Array.isArray(s.subjects)||s.subjects.length!==2||!(s.date>(sittings[i-1]?.date??reg.date)))||
  !sameSubjects(sittings.flatMap(s=>s.subjects),GSAT_SUBJECTS)||sittings.at(-1).date!==proof.examOn)return false;
 const reference=originalSchoolGsatEvidence({personId:p.personId,transfer,registrationDate:reg.date,days:sittings,publicationDate:source.publicationDate});
 return source.schoolId===reference.schoolId&&reg.id===reference.registration.id&&source.resultReceiptId===reference.resultReceiptId&&
  sittings.every((s,i)=>s.id===reference.sittings[i].id)&&
  GSAT_SUBJECTS.every(subject=>Number.isInteger(p.gsat.subjects?.[subject])&&p.gsat.subjects[subject]>=0&&p.gsat.subjects[subject]<=15);
}
const profileEligible=p=>p&&['university','technical'].includes(p.intent)&&credentials.has(p.credential)&&
 typeof p.credentialReceiptId==='string'&&p.credentialReceiptId&&authenticGsatEvidence(p);

function direction(p,c){
 const existing=p.preferences.indexOf(c.id);
 if(c.kind==='technical'){
  if(p.intent!=='technical'&&!(p.technicalBackup===true&&existing>=0))return Infinity;
  if(existing>=0)return 0;
  // Reuse the existing two technical areas; specialised degrees are never
  // selected as an ordinary fallback (catalogue scopes this above).
  const science=Number(c.templateId.at(-1))%2===0;
  return science===[2,7,8].includes(p.group)?3:Infinity;
 }
 if(p.intent!=='university')return Infinity;
 const ranked=[p.group,p.secondaryGroup].flatMap((g,i)=>{
  if(c.group===g&&[1,2,3].includes(g))return [i];
  const related=fields[g];
  return related&&c.group===related.group&&related.pattern.test(c.label.split('・')[1])?[i+2]:[];
 });
 return Math.min(Infinity,...ranked);
}

export function ordinaryChoiceRows(p,seed,blocked=new Set(),tierFitPolicy=null,campusCompetitionPolicy=null){
 if(!profileEligible(p))return [];
 const eight=campusCompetitionPolicy===EIGHT_CAMPUS_POLICY;
 const options=[],target=x=>tierFitPolicy===CAMPUS_TIER_FIT_POLICY?Math.min(1,academicTargetTier(x.score)):Number(x.score>=45);
 for(const c of catalogue){
  const competition=eight?campusCompetition(c.id):null;
  if(blocked.has(c.id)||(eight?competition.index>3:c.tier>=2))continue;
  const fit=direction(p,c);
  if(!Number.isFinite(fit))continue;
  const channel=c.kind==='technical'?'technical':'application';
  const merit=subjectAdmissionGrades(c,p.gsat,channel);
  // The old "passed" field is not the new route threshold. Missing results
  // are not zeros; actual, published 0 is a score and is still sortable.
  if(!merit)continue;
  const subjects=subjectAdmissionRules(c).subjects;
  const rank=Math.max(0,p.preferences.indexOf(c.id));
  options.push({programmeId:c.id,programmeBinding:c.binding,subjects,score:merit.score100,primary:merit.primary,
   fit,oldPreference:p.preferences.includes(c.id)?rank:Infinity,tier:c.tier,competitionIndex:competition?.index??null,key:campusPreferenceKey(seed,p.personId,c)});
 }
 return options.sort((a,b)=>cmp(a.oldPreference,b.oldPreference)||a.fit-b.fit||
  (eight?eightFitDistance(a.competitionIndex,Math.min(3,eightTarget(a.score)))-eightFitDistance(b.competitionIndex,Math.min(3,eightTarget(b.score))):Math.abs(a.tier-target(a))-Math.abs(b.tier-target(b)))||
  b.score-a.score||a.key-b.key||cmp(a.programmeId,b.programmeId));
}

export function ordinaryBlockedChoices(state,personId){
 return new Set([...(state.confirmation??[]),...(state.vacancy?.confirmation??[])]
  .filter(r=>r.personId===personId&&r.status==='declined').map(r=>r.programmeId));
}
export function ordinaryFinalStudents(applicants,state){
 const waiting=new Set((state.finalScore?.dispositions??[]).filter(r=>r.status==='requires-resolution').map(r=>r.personId));
 return applicants.filter(p=>waiting.has(p.personId)&&profileEligible(p)).sort((a,b)=>cmp(a.personId,b.personId));
}
export function ordinaryFinalAllocation(submissions,applicants,state,preferenceSeed,tierFitPolicy=null,campusCompetitionPolicy=null){
 const people=ordinaryFinalStudents(applicants,state);
 const queue=people.map(p=>{
  const byId=new Map(ordinaryChoiceRows(p,preferenceSeed,ordinaryBlockedChoices(state,p.personId),tierFitPolicy,campusCompetitionPolicy).map(c=>[c.programmeId,c]));
  const submitted=submissions.find(r=>r.personId===p.personId);
  const choices=submitted.choices.map(id=>byId.get(id));
  return {p,submitted,choices,next:0};
 });
 const seated=new Map();
 for(let i=0;i<queue.length;i++){
  const a=queue[i],choice=a.choices[a.next++];
  if(!choice)continue;
  const place=seated.get(choice.programmeId)??[];
  place.push({a,choice});
  place.sort((x,y)=>y.choice.score-x.choice.score||y.choice.primary-x.choice.primary||cmp(x.a.p.personId,y.a.p.personId));
  if(place.length>namedCampusProgramme(choice.programmeId).capacityByRoute.final)queue.push(place.pop().a);
  seated.set(choice.programmeId,place);
 }
 const rows=[...seated.values()].flat().map(({a,choice})=>{
  const {programmeId,programmeBinding,subjects,score,primary}=choice;
  return {personId:a.p.personId,programmeId,programmeBinding,subjects,score,primary,
   preferenceRef:a.submitted.evidenceId,credentialRef:a.p.credentialReceiptId,examEvidence:a.p.gsatEvidence};
 }).sort((a,b)=>cmp(a.personId,b.personId));
 const capacities=Object.fromEntries([...seated].sort(([a],[b])=>cmp(a,b)).map(([id,held])=>[id,held.length]));
 return {rows,capacities};
}
