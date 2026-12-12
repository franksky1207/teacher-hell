/** Post-vacancy inputs shared by the institution and the replay checker.
 * Only frozen, verified cohort records and previous admission receipts enter.
 */
import {approvedFinalScoreInventory,selectFinalScoreDistribution,inspectFinalScoreApplicant} from "../academics/final-score-distribution.r-5dc4b494a07ab653.js";

export function finalScoreProjection(candidates,unresolved,state,inventoryRef){
 const earlier=[...state.confirmation,...state.vacancy.confirmation];
 const confirmed=new Set(earlier.filter(r=>r.status==='confirmed').map(r=>r.personId));
 const inputs=candidates.filter(p=>!confirmed.has(p.personId)).map(p=>scoreInput(p,state,earlier));
 const catalogue=candidates.find(p=>p.schoolCatalogue)?.schoolCatalogue;
 const inventory=approvedFinalScoreInventory(catalogue,inventoryRef);
 const plan=selectFinalScoreDistribution({applicants:inputs,schoolCatalogue:catalogue,inventory});
 const byId=new Map(inputs.map(p=>[p.personId,p]));
 return {inventory,rows:[...plan.results.map(row=>{
  const p=byId.get(row.personId);
  const submitted=state.preferences.find(r=>r.personId===p.personId);
  return {...row,sources:{credential:p.credentialReceiptId,registration:p.registration.receiptId,
   ast:p.ast?.receiptRef??null,preferences:submitted?.preferenceReceiptId??null}};
 }),...unresolved.map(r=>({
  personId:r.personId,reason:r.reason,
  status:r.reason==='credential-not-established'?'credential-ineligible':
   r.reason==='no-eligible-subject-route'&&r.receiptId?'no-compatible-programme':'missing-record',
  ...(r.receiptId?{sourceRef:r.receiptId}:{})
 }))].sort((a,b)=>a.personId<b.personId?-1:a.personId>b.personId?1:0)};
}

export const canRecordNoAdmission=status=>['credential-ineligible','no-compatible-programme'].includes(status);


function scoreInput(person,state,earlier){
 return {...person,ast:state.publication[person.personId],
  savedPreferences:state.preferences.find(r=>r.personId===person.personId)?.preferences??[],
  declinedBindings:earlier.filter(r=>r.personId===person.personId&&r.status==='declined'&&r.programmeBinding).map(r=>r.programmeBinding),
 };
}

export const FINAL_SCORE_ONE_SEAT_POLICY='homeroom-final-score-single-low-seat-v1';
/** Preserve all accepted students. A single already-qualified applicant can
 * fill a single newly authorised seat, but only in their own full low pool.
 * No replay of the original matching, reserve increase or second extra seat. */
export function finalScoreOneSeat(candidates,state){
 const round=state.finalScore;
 if(!round?.confirmationRef||!round.dispositions)return null;
 const shortage=round.dispositions.filter(r=>r.status==='requires-resolution'&&['no-seat','no-compatible-reserve-model'].includes(r.reason));
 if(shortage.length!==1||shortage[0].reason!=='no-seat')return null;
 const pending=shortage[0],person=candidates.find(p=>p.personId===pending.personId);
 if(!person)return null;
 const earlier=[...state.confirmation,...state.vacancy.confirmation,...round.dispositions];
 if(earlier.some(r=>r.personId===person.personId&&r.status==='confirmed'))return null;
 const review=inspectFinalScoreApplicant(scoreInput(person,state,earlier),person.schoolCatalogue);
 const choice=review.choices.find(c=>c.reserveEligible&&c.programmeId.endsWith('-tier2')&&
  round.inventory.byModel[c.programmeId]===3&&
  round.dispositions.filter(r=>r.status==='confirmed'&&r.programmeId===c.programmeId&&
   r.programmeBinding?.universityId===c.binding.universityId&&r.programmeBinding?.departmentId===c.binding.departmentId).length===3);
 if(!choice)return null;
 return {version:FINAL_SCORE_ONE_SEAT_POLICY,capacityRef:round.inventory.capacityRef,
  finalConfirmationRef:round.confirmationRef,shortageRef:pending.evidenceId,
  personId:person.personId,programmeId:choice.programmeId,programmeBinding:choice.binding,weightedTotal:choice.score,seats:1};
}
