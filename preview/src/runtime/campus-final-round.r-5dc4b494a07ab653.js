import {EIGHT_CAMPUS_POLICY,campusCompetition} from "../academics/campus-competition.r-5dc4b494a07ab653.js";
/** Individual results remain anchored to declared intent and real evidence.
 * A final reserve is an independent, finite programme ledger, never a
 * reassignment of a previously confirmed enrolment. */
import {campusSeats,namedCampusProgramme,CAMPUS_ADMISSION_POLICY,competitionProgramme} from "../academics/campus-admissions.r-5dc4b494a07ab653.js";
import {distributionCandidateScore} from "../academics/distribution-score.r-5dc4b494a07ab653.js";
import {selectAugustDistribution} from "../academics/distribution-allocation.r-5dc4b494a07ab653.js";
import {selectSubjectApplicationAllocations,subjectAdmissionGrades,subjectAdmissionRules,secondStageSubjectMerit} from "../academics/subject-admission-rules.r-5dc4b494a07ab653.js";

export function namedFinalProjection(seed,candidates,unresolved,applicants,state,inventoryRef,campusCompetitionPolicy){
 const earlier=[...state.confirmation,...state.vacancy.confirmation];
 const closed=new Set(earlier.filter(r=>r.status==='confirmed').map(r=>r.personId));
 const declined=id=>new Set(earlier.filter(r=>r.personId===id&&r.status==='declined').map(r=>r.programmeId));
 const table=campusSeats('final');
 if(campusCompetitionPolicy===EIGHT_CAMPUS_POLICY)for(const id of Object.keys(table))if(campusCompetition(id).index>4)delete table[id];
 if(new Set([...candidates,...unresolved].map(p=>p.personId)).size!==candidates.length+unresolved.length||candidates.length+unresolved.length>44)
  throw new RangeError('named final allocation must use one bounded homeroom roster');
 // Reserve is bounded by the cohort, not the number of catalogue entries:
 // open at most one seat for each still-unplaced accepted class member.
 const byModel={},rows=[],matched=new Map();
 const inputs=candidates.filter(p=>!closed.has(p.personId)).map(p=>{
  const refused=declined(p.personId),gsat=p.gsat,ast=state.publication[p.personId];
  const submitted=state.preferences.find(r=>r.personId===p.personId);
  const preferences=(submitted?.preferences??[]).filter(id=>{
   const c=namedCampusProgramme(id);
   return table[id]>0&&c.kind==='university'&&[p.group,p.secondaryGroup].includes(c.group)&&!refused.has(id)&&
    distributionCandidateScore(id,{gsat,ast,listening:p.listening,campusCompetitionPolicy});
  });
  for(const id of preferences)byModel[id]=table[id];
  return {personId:p.personId,registered:true,eligible:true,confirmed:false,graduationFlow:'education',
   preferenceReceiptId:submitted?.preferenceReceiptId??p.registration.receiptId,preferences,gsat,ast,listening:p.listening,...(campusCompetitionPolicy?{campusCompetitionPolicy}:{})};
 });
 const ast=selectAugustDistribution({seed,availableSeats:byModel,submissions:inputs,channel:'final'});
 for(const a of ast){
  const campus=namedCampusProgramme(a.programmeId);
  matched.set(a.personId,{personId:a.personId,status:'suggested',programmeId:campus.id,programmeBinding:campus.binding,
   weightedTotal:a.weightedTotal,basis:'published-ast',sourceRef:state.publication[a.personId].receiptRef,preferenceRef:a.preferenceReceiptId});
 }
 const programmeIds=new Set();
 const applicationInputs=applicants.filter(p=>!closed.has(p.personId)&&!matched.has(p.personId)).map(p=>{
  const refused=declined(p.personId),offers=p.offers.filter(o=>{
   const c=competitionProgramme(namedCampusProgramme(o.programmeId),campusCompetitionPolicy);
   const a=p.applications.find(x=>x.programmeId===o.programmeId);
   if(!c||!a||!table[c.id]||refused.has(c.id)||!p.preferences.includes(c.id)||
    c.kind==='technical'&&!(p.intent==='technical'||p.technicalBackup)||
    c.kind==='university'&&(p.intent!=='university'||![p.group,p.secondaryGroup].includes(c.group)))return false;
   if(!subjectAdmissionGrades(c,p.gsat,o.route)?.passed)return false;
   const merit=secondStageSubjectMerit(c,p.gsat,a).merit;
   if(merit!==o.merit||merit<subjectAdmissionRules(c).meritFloor-5)return false;
   programmeIds.add(c.id);return true;
  });
  return {...p,offers};
 });
 const hold=new Map();
 for(const row of ast)hold.set(row.programmeId,(hold.get(row.programmeId)??0)+1);
 const programmes=[...programmeIds].sort().map(id=>({...competitionProgramme(namedCampusProgramme(id),campusCompetitionPolicy),capacity:table[id]}));
 for(const a of selectSubjectApplicationAllocations(programmes,applicationInputs,Object.fromEntries(hold))){
  const p=applicationInputs.find(x=>x.personId===a.personId),o=p.offers.find(x=>x.id===a.offerId),c=namedCampusProgramme(a.programmeId);
  matched.set(a.personId,{personId:a.personId,status:'suggested',programmeId:c.id,programmeBinding:c.binding,
   weightedTotal:o.merit,basis:o.route==='technical'?'published-technical-offer':'published-application-offer',sourceRef:o.id,credentialRef:p.credentialReceiptId});
  hold.set(c.id,(hold.get(c.id)??0)+1);
 }
 for(const p of [...candidates,...unresolved].filter(p=>!closed.has(p.personId))){
  const match=matched.get(p.personId);
  if(match)rows.push(match);
  else rows.push({personId:p.personId,status:p.reason==='credential-not-established'?'credential-ineligible':'no-verified-compatible-route',
   ...(p.receiptId?{sourceRef:p.receiptId}:{})});
 }
 return {inventory:{version:CAMPUS_ADMISSION_POLICY,capacityRef:inventoryRef,physicalModelCeilings:Object.fromEntries([...new Set([...Object.keys(byModel),...programmeIds])].sort().map(id=>[id,table[id]])),
  byModel:Object.fromEntries([...hold].sort(([a],[b])=>a.localeCompare(b))),total:matched.size},
  rows:rows.sort((a,b)=>a.personId.localeCompare(b.personId))};
}
