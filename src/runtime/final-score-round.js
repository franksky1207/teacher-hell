/** Post-vacancy inputs shared by the institution and the replay checker.
 * Only frozen, verified cohort records and previous admission receipts enter.
 */
import {approvedFinalScoreInventory,selectFinalScoreDistribution} from '../academics/final-score-distribution.js';

export function finalScoreProjection(candidates,unresolved,state,inventoryRef){
 const earlier=[...state.confirmation,...state.vacancy.confirmation];
 const confirmed=new Set(earlier.filter(r=>r.status==='confirmed').map(r=>r.personId));
 const inputs=candidates.filter(p=>!confirmed.has(p.personId)).map(p=>({...p,ast:state.publication[p.personId],
  savedPreferences:state.preferences.find(r=>r.personId===p.personId)?.preferences??[],
  declinedBindings:earlier.filter(r=>r.personId===p.personId&&r.status==='declined'&&r.programmeBinding).map(r=>r.programmeBinding),
 }));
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
