/** Formal institutional owner for the isolated v3 summer lane. No marks,
 * preferences, seats, or dates are taken from the browser or the save lane. */
import {createId} from '../contracts/foundation.js';
import {POST_GRADUATION_MILESTONES,AUGUST_RESULT_DAY} from '../calendar/post-graduation.js';
import {PROGRAMMES} from '../academics/admissions.js';
import {DISTRIBUTION_PROGRAMMES} from '../academics/distribution-programmes.generated.js';
import {chooseAugustPreferences} from '../academics/summer-student-choice.js';
import {academicState} from './academics.js';
import {summerIntakeOfValidatedWorld} from './summer-intake.js';
import {summerAdmissionsPolicy} from './summer-admissions.js';
const ids=Object.keys(DISTRIBUTION_PROGRAMMES).filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution');
const hash=s=>[...s].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);

export function officialSummerAuthority(anchor,candidates,seats){
 const reference=(node,...parts)=>createId('history',[anchor.careerId,anchor.completionId,'summer-institution-v1',node,...parts]);
 return (nodeId,state)=>{
  const node=POST_GRADUATION_MILESTONES.find(n=>n.id===nodeId);
  if(!node&&nodeId!=='distribution-confirmation')return undefined;
  if(!node&&!state.outcomes)return undefined;
  const date=node?.date??AUGUST_RESULT_DAY;
  const common={id:reference(nodeId),nodeId,date,careerId:anchor.careerId,completionId:anchor.completionId,final:true};
  if(node?.kind==='exam'){
   // As for formal GSAT, each eligible registered NPC sits the legal
   // time slot; nothing is awarded on import or backfilled on release.
   return {...common,rows:candidates.flatMap(p=>p.registration.subjects.filter(subject=>node.subjects.includes(subject))
    .map(subject=>({id:reference(nodeId,p.personId,subject),personId:p.personId,subject,registrationReceiptId:p.registration.receiptId,status:'present'})))};
  }
  if(node?.kind==='preference')return {...common,rows:candidates.map(p=>{
   const choices=chooseAugustPreferences(p,state.publication[p.personId]);
   return {id:reference(nodeId,p.personId),personId:p.personId,submittedBy:p.personId,registrationReceiptId:p.registration.receiptId,
    date,status:choices.length?'submitted':'no-eligible-programme',choices};
  })};
  if(node?.kind==='allocation')return {...common,availableSeats:seats};
  if(!node)return {...common,rows:state.outcomes.filter(o=>o.status==='offered').map(o=>({
   id:reference(nodeId,o.personId),personId:o.personId,submittedBy:o.personId,date,status:'confirmed',programmeId:o.programmeId,
   preferenceReceiptId:o.preferenceReceiptId,allocationReceiptId:state.allocationRef,
  }))};
  return common;
 };
}
export function officialSummerOfValidatedWorld(world,anchor){
 const intake=summerIntakeOfValidatedWorld(world,anchor);
 const profiles=Object.values(academicState(world).entrance.students);
 const seats=Object.fromEntries(ids.map(id=>[id,Math.max(0,PROGRAMMES.find(p=>p.id===id).capacity-
  profiles.filter(p=>p.confirmed?.programmeId===id).length)]));
 const authority=officialSummerAuthority(anchor,intake.candidates,seats);
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed:hash(JSON.stringify([anchor.careerId,anchor.completionId])),candidates:intake.candidates},authority,
  seasonComplete:s=>intake.unresolved.length===0&&s.confirmation.length===intake.candidates.length&&s.confirmation.every(x=>x.status==='confirmed')});
 return {policy,authority,...intake};
}
