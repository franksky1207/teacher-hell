import {ORDINARY_FINAL_POLICY,ordinaryFinalStudents,ordinaryChoiceRows,ordinaryBlockedChoices,ordinaryFinalAllocation} from "../academics/ordinary-campus-entry.r-3167398ef2bdbf6b.js";
import {CAMPUS_ADMISSION_POLICY,campusSeats} from "../academics/campus-admissions.r-5dc4b494a07ab653.js";
import {namedFinalProjection} from "./campus-final-round.r-5dc4b494a07ab653.js";
/** Formal institutional owner for the isolated v3 summer lane. No marks,
 * preferences, seats, or dates are taken from the browser or the save lane. */
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {POST_GRADUATION_MILESTONES,AUGUST_RESULT_DAY,VACANCY_MILESTONES,FINAL_SCORE_MILESTONES,FINAL_SCORE_ONE_SEAT_MILESTONES,ORDINARY_FINAL_MILESTONES} from "../calendar/post-graduation.r-5dc4b494a07ab653.js";
import {PROGRAMMES} from "../academics/admissions.r-3167398ef2bdbf6b.js";
import {DISTRIBUTION_PROGRAMMES} from "../academics/distribution-programmes.generated.r-5dc4b494a07ab653.js";
import {chooseAugustPreferences} from "../academics/summer-student-choice.r-5dc4b494a07ab653.js";
import {academicState,checkedAcademicProjection} from "./academics.r-d9d5ed6de8a230f4.js";
import {summerIntakeOfValidatedWorld} from "./summer-intake.r-d9d5ed6de8a230f4.js";
import {finalScoreProjection,canRecordNoAdmission,finalScoreOneSeat} from "./final-score-round.r-5dc4b494a07ab653.js";
import {summerAdmissionsPolicy,recordedVacancySeats,vacancyParticipants,verifiedSummerSeasonComplete} from "./summer-admissions.r-3167398ef2bdbf6b.js";
const ids=Object.keys(DISTRIBUTION_PROGRAMMES).filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution');
const hash=s=>[...s].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);

export function officialSummerAuthority(anchor,candidates,seats,{unresolved=[],campusPolicy,finalApplicants=[],seed=0,campusPreferenceSeed=null,ordinaryFinalPolicy,campusTierFitPolicy,campusCompetitionPolicy}={}){
 const named=campusPolicy===CAMPUS_ADMISSION_POLICY;
 const reference=(node,...parts)=>createId('history',[anchor.careerId,anchor.completionId,'summer-institution-v1',node,...parts]);
 return (nodeId,state)=>{
  const node=POST_GRADUATION_MILESTONES.find(n=>n.id===nodeId)??VACANCY_MILESTONES.find(n=>n.id===nodeId)??FINAL_SCORE_MILESTONES.find(n=>n.id===nodeId)??FINAL_SCORE_ONE_SEAT_MILESTONES.find(n=>n.id===nodeId)??ORDINARY_FINAL_MILESTONES.find(n=>n.id===nodeId);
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
  if(nodeId==='distribution-preferences-close')return {...common,rows:candidates.map(p=>{
   const choices=chooseAugustPreferences(p,state.publication[p.personId],named,campusPreferenceSeed,campusTierFitPolicy,campusCompetitionPolicy);
   return {id:reference(nodeId,p.personId),personId:p.personId,submittedBy:p.personId,registrationReceiptId:p.registration.receiptId,
    date,status:choices.length?'submitted':'no-eligible-programme',choices};
  })};
  if(nodeId==='distribution-result-release')return {...common,availableSeats:seats};
  if(nodeId==='vacancy-preferences-close'){
   const availableSeats=recordedVacancySeats(state);
   if(!availableSeats)return undefined;
   const participants=new Set(vacancyParticipants(state));
   return {...common,availableSeats,distributionRef:state.allocationRef,confirmationRef:state.confirmationRef,
    rows:candidates.filter(p=>participants.has(p.personId)).map(p=>{
     const previous=state.confirmation.find(row=>row.personId===p.personId&&row.status==='declined');
     const choices=chooseAugustPreferences(p,state.publication[p.personId],named,campusPreferenceSeed,campusTierFitPolicy,campusCompetitionPolicy).filter(id=>availableSeats[id]>0&&id!==previous?.programmeId);
     return {id:reference(nodeId,p.personId),personId:p.personId,submittedBy:p.personId,registrationReceiptId:p.registration.receiptId,
      date,status:choices.length?'submitted':'no-eligible-vacancy',choices};
    })};
  }
  if(nodeId==='vacancy-result-release')return state.vacancy?{...common,availableSeats:state.vacancy.seats}:undefined;
  if(nodeId==='vacancy-confirmation')return state.vacancy?.outcomes?{...common,rows:state.vacancy.outcomes.filter(o=>o.status==='offered').map(o=>({
   id:reference(nodeId,o.personId),personId:o.personId,submittedBy:o.personId,date,status:'confirmed',programmeId:o.programmeId,
   preferenceReceiptId:o.preferenceReceiptId,allocationReceiptId:state.vacancy.allocationRef,
  }))}:undefined;
  if(nodeId==='final-score-release'){
   if(!state.vacancy?.confirmationRef)return undefined;
   const vacancyRef=state.vacancy.confirmationRef;
   const inventoryRef=reference(nodeId,named?CAMPUS_ADMISSION_POLICY:'independent-inventory-1-3',vacancyRef);
   return {...common,vacancyRef,...(named?namedFinalProjection(seed,candidates,unresolved,finalApplicants,state,inventoryRef,campusCompetitionPolicy):finalScoreProjection(candidates,unresolved,state,inventoryRef))};
  }
  if(nodeId==='final-score-confirmation'){
   if(!state.finalScore?.outcomes)return undefined;
   const allocationRef=state.finalScore.allocationRef;
   return {...common,allocationRef,rows:state.finalScore.outcomes.map(o=>{
    const id=reference(nodeId,o.personId);
    if(o.status==='offered')return {id,personId:o.personId,submittedBy:o.personId,status:'confirmed',date,
     programmeId:o.programmeId,programmeBinding:o.programmeBinding};
    return {id,personId:o.personId,date,status:canRecordNoAdmission(o.status)?'not-enrolled':'requires-resolution',reason:o.status};
   })};
  }
  if(nodeId==='final-score-one-seat-release'){
   const seat=finalScoreOneSeat(candidates,state);
   return seat?{...common,seat,seatReceiptId:reference(nodeId,seat.version,seat.shortageRef)}:undefined;
  }
  if(nodeId==='final-score-one-seat-confirmation'){
   const offer=state.oneSeat;
   if(!offer||offer.confirmation)return undefined;
   const {personId,programmeId,programmeBinding}=offer.seat;
   return {...common,offerRef:offer.offerRef,seatReceiptId:offer.seatReceiptId,personId,programmeId,programmeBinding,
    submittedBy:personId,status:'confirmed'};
  }
  if(nodeId==='ordinary-final-preferences'&&ordinaryFinalPolicy===ORDINARY_FINAL_POLICY&&state.finalScore?.confirmationRef){
   const rows=ordinaryFinalStudents(finalApplicants,state).map(p=>({
    personId:p.personId,id:reference(nodeId,p.personId),submittedBy:p.personId,date,
    choices:ordinaryChoiceRows(p,campusPreferenceSeed,ordinaryBlockedChoices(state,p.personId),campusTierFitPolicy,campusCompetitionPolicy).slice(0,12).map(c=>c.programmeId)
   }));
   return {...common,priorRef:state.finalScore.confirmationRef,rows};
  }
  if(nodeId==='ordinary-final-release'&&ordinaryFinalPolicy===ORDINARY_FINAL_POLICY&&state.ordinary?.submissions){
   const plan=ordinaryFinalAllocation(state.ordinary.submissions,finalApplicants,state,campusPreferenceSeed,campusTierFitPolicy,campusCompetitionPolicy);
   return {...common,preferenceRef:state.ordinary.preferenceRef,capacityRef:reference(nodeId,'ordinary-independent-roster-capacity'),...plan};
  }
  if(nodeId==='ordinary-final-confirmation'&&ordinaryFinalPolicy===ORDINARY_FINAL_POLICY&&state.ordinary?.offers){
   const offerRef=state.ordinary.offerRef;
   return {...common,offerRef,rows:state.ordinary.offers.map(o=>({id:reference(nodeId,o.personId),personId:o.personId,
    submittedBy:o.personId,date,status:'confirmed',programmeId:o.programmeId,programmeBinding:o.programmeBinding}))};
  }
  if(!node)return {...common,rows:state.outcomes.filter(o=>o.status==='offered').map(o=>({
   id:reference(nodeId,o.personId),personId:o.personId,submittedBy:o.personId,date,status:'confirmed',programmeId:o.programmeId,
   preferenceReceiptId:o.preferenceReceiptId,allocationReceiptId:state.allocationRef,
  }))};
  return common;
 };
}
export function officialSummerOfValidatedWorld(world,anchor,academicProof){
 const academic=checkedAcademicProjection(world,academicProof)??academicState(world);
 const intake=summerIntakeOfValidatedWorld(world,anchor,academic);
 const seats=intake.campusPolicy===CAMPUS_ADMISSION_POLICY?campusSeats('distribution'):Object.fromEntries(ids.map(id=>[id,Math.max(0,PROGRAMMES.find(p=>p.id===id).capacity-
  Object.values(academic.entrance.students).filter(p=>p.confirmed?.programmeId===id).length)]));
 const seed=hash(JSON.stringify([anchor.careerId,anchor.completionId]));
 const authority=officialSummerAuthority(anchor,intake.candidates,seats,{unresolved:intake.unresolved,campusPolicy:intake.campusPolicy,
  finalApplicants:intake.finalApplicants,seed,campusPreferenceSeed:intake.campusPreferenceSeed,ordinaryFinalPolicy:intake.ordinaryFinalPolicy,campusTierFitPolicy:intake.campusTierFitPolicy,campusCompetitionPolicy:intake.campusCompetitionPolicy});
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates:intake.candidates},authority,vacancyRound:true,completeRecords:intake.completeRecords,finalRound:{unresolved:intake.unresolved,oneSeat:!intake.campusPolicy,campusPolicy:intake.campusPolicy,applicants:intake.finalApplicants,campusPreferenceSeed:intake.campusPreferenceSeed,ordinaryFinalPolicy:intake.ordinaryFinalPolicy,campusTierFitPolicy:intake.campusTierFitPolicy,campusCompetitionPolicy:intake.campusCompetitionPolicy},
  seasonComplete:s=>verifiedSummerSeasonComplete(s,intake.candidates,intake.unresolved)});
 return {policy,authority,...intake};
}
