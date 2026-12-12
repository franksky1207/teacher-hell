/** The separate final allocation round, using verifiable institutional inputs.
 * Selection is pure; this module never writes a placement or confirmation.
 */
import {distributionCandidateScore} from "./distribution-score.r-5dc4b494a07ab653.js";
import {DISTRIBUTION_PROGRAMMES} from "./distribution-programmes.generated.r-5dc4b494a07ab653.js";
import {FICTIONAL_UNIVERSITIES,fictionalProgrammeCompatible} from "./fictional-programmes.r-5dc4b494a07ab653.js";
import {need} from './rules.js';

const schools=new Map(FICTIONAL_UNIVERSITIES.map(s=>[s.id,s]));
const ordinarySchools=new Set(['national','private']);
const credentials=new Set(['high-school-diploma','equivalent-full-study-transcript']);
const ids=Object.keys(DISTRIBUTION_PROGRAMMES).sort();
const distinct=a=>Array.isArray(a)&&new Set(a).size===a.length;
const proof=s=>typeof s==='string'&&s.trim().length>0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const groupOf=id=>Number(/^group([1-8])-tier[0-2]$/.exec(id)?.[1]);
const reserveModel=p=>/^group[1-7]-tier[12]$/.test(p);
function sameBinding(a,b){
 return a?.universityId===b?.universityId&&a?.departmentId===b?.departmentId;
}

export const FINAL_SCORE_CAPACITY_POLICY='homeroom-final-score-capacity-1-3-v1';
export function approvedFinalScoreInventory(schoolCatalogue,capacityRef){
 need(proof(capacityRef),'capacity receipt identity required');
 const byModel=Object.fromEntries(ids.filter(id=>{
  const b=schoolCatalogue?.[id];
  return reserveModel(id)&&DISTRIBUTION_PROGRAMMES[id].route==='general-distribution'&&b&&
   ordinarySchools.has(schools.get(b.universityId)?.tier)&&fictionalProgrammeCompatible(id,b.universityId,b.departmentId);
 }).map(id=>[id,id.endsWith('tier1')?1:3]));
 return {version:FINAL_SCORE_CAPACITY_POLICY,capacityRef,total:17,byModel};
}

// Saved late-August lists are auto-expanded to all score-eligible programmes.
// Treat a recorded race-to-submit list as a preference order *within* the
// student's saved directions, not as permission to assign an unrelated major.
export function inspectFinalScoreApplicant(applicant,schoolCatalogue){
 if(applicant.confirmed||applicant.graduationFlow==='employment')return {personId:applicant.personId,status:'already-resolved',choices:[]};
 const {personId,graduationFlow,credential,credentialReceiptId,registration,gsat,ast,group,secondaryGroup}=applicant;
 const result=(status,choices=[])=>({personId,status,choices});
 if(graduationFlow!=='education'||!proof(credentialReceiptId)||!proof(registration?.receiptId)||
  !gsat?.published||!ast?.published||!proof(ast.receiptRef))return result('missing-record');
 if(!credentials.has(credential))return result('credential-ineligible');
 if(!schoolCatalogue||!Object.keys(schoolCatalogue).length)return result('missing-catalogue');
 if(!proof(personId)||![group,secondaryGroup].some(x=>Number.isInteger(x)&&x>=1&&x<=8))return result('missing-direction');
 const direction=new Set([group,secondaryGroup]);
 const submitted=applicant.savedPreferences??[];
 const declined=applicant.declinedBindings??[];
 need(distinct(submitted)&&submitted.every(proof),'invalid saved final-round preferences');
 need(Array.isArray(declined)&&declined.every(b=>proof(b?.universityId)&&proof(b?.departmentId)),'invalid declined binding');
 const catalogue=schoolCatalogue;
 const take=ids.filter(id=>direction.has(groupOf(id))).flatMap(id=>{
  const binding=catalogue[id],exam=distributionCandidateScore(id,applicant);
  if(!exam||!binding||!fictionalProgrammeCompatible(id,binding.universityId,binding.departmentId)||declined.some(x=>sameBinding(x,binding)))return [];
  return [{...exam,binding:{...binding},reserveEligible:reserveModel(id)&&ordinarySchools.has(schools.get(binding.universityId)?.tier)}];
 });
 const priority=id=>{
  const index=submitted.indexOf(id);return index<0?submitted.length:index;
 };
 take.sort((a,b)=>priority(a.programmeId)-priority(b.programmeId)||Number(groupOf(a.programmeId)!==group)-Number(groupOf(b.programmeId)!==group)||cmp(a.programmeId,b.programmeId));
 return result(take.length?'eligible':'no-compatible-programme',take);
}

/** Stable matching: each programme ranks its own weighted subjects, never
 * global averages. Different model IDs cannot create multiple pools for the
 * same binding. This is not a transaction and cannot create an offer receipt. */
export function selectFinalScoreDistribution({applicants,schoolCatalogue,inventory}){
 const {version,capacityRef,total,byModel}=inventory??{};
 need(proof(version)&&proof(capacityRef)&&Number.isSafeInteger(total)&&total>=0&&total<=44&&
  byModel&&typeof byModel==='object'&&!Array.isArray(byModel),'explicit independent capacity receipt required');
 const modelIds=Object.keys(byModel),keys=new Set();
 let seatCount=0;
 for(const id of modelIds){
  const binding=schoolCatalogue?.[id],n=byModel[id];
  need(reserveModel(id)&&DISTRIBUTION_PROGRAMMES[id]?.route==='general-distribution'&&binding&&
   ordinarySchools.has(schools.get(binding.universityId)?.tier)&&fictionalProgrammeCompatible(id,binding.universityId,binding.departmentId),
   'no supplemental capacity for a protected, incompatible or unsupported programme');
  const key=JSON.stringify([binding.universityId,binding.departmentId]);
  need(!keys.has(key)&&Number.isSafeInteger(n)&&n>=0,'invalid or duplicated final-round pool');
  keys.add(key);seatCount+=n;
 }
 need(seatCount<=total,'supplemental capacity exceeds its cohort limit');
 need(Array.isArray(applicants)&&applicants.length<=44&&distinct(applicants.map(x=>x?.personId))&&applicants.every(x=>proof(x?.personId)),
  'one validated record per homeroom student required');
 const review=applicants.map(a=>inspectFinalScoreApplicant(a,schoolCatalogue)).sort((a,b)=>cmp(a.personId,b.personId));
 const queue=review.filter(a=>a.status==='eligible').map(a=>({...a,choices:a.choices.filter(c=>Object.hasOwn(byModel,c.programmeId)&&byModel[c.programmeId]>0),cursor:0}));
 const held=new Map();
 const rank=(a,b)=>b.choice.score-a.choice.score||
  a.choice.vector.reduce((d,x,i)=>d||b.choice.vector[i].grade-x.grade,0)||
  a.choice.vector.reduce((d,x,i)=>d||Math.round(b.choice.vector[i].raw*100)-Math.round(x.raw*100),0)||cmp(a.student.personId,b.student.personId);
 for(let i=0;i<queue.length;i++){
  const student=queue[i],choice=student.choices[student.cursor++];
  if(!choice)continue;
  const id=choice.programmeId,items=held.get(id)??[];
  items.push({student,choice});items.sort(rank);
  if(items.length>byModel[id])queue.push(items.pop().student);
  held.set(id,items);
 }
 const matched=new Map([...held.values()].flatMap(items=>items.map(({student,choice})=>[student.personId,{
  status:'suggested',programmeId:choice.programmeId,programmeBinding:choice.binding,weightedTotal:choice.score
 }])));
 return {version,capacityRef,results:review.map(row=>({personId:row.personId,...(matched.get(row.personId)??{
  status:row.status==='eligible'?(row.choices.some(c=>c.reserveEligible)?'no-seat':'no-compatible-reserve-model'):row.status
 })}))};
}
