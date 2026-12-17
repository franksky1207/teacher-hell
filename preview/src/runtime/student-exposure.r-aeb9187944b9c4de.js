/** Phase 17-C: read-only coverage diagnostics for the initial 40 students.
 * This is NOT an event issuer, NPC update, success threshold or player stat.
 * Only confirmed, disclosed substantive 'event-exposure' history is counted.
 */
import {eventIndex,buildEventCandidates} from "./event-candidates.r-aeb9187944b9c4de.js";
const need=(ok,message)=>{if(!ok)throw new RangeError('EXPOSURE_AUDIT: '+message);};
function initialStudents(world){
 const registry=world.numeric.evolution.world.registry;
 const initial=registry.cohorts?.find(c=>c.classId===registry.homeClassId)?.initialStudentIds;
 need(Array.isArray(initial)&&initial.length===40&&new Set(initial).size===40,'initial 40-person cohort missing');
 return initial;
}
export function originalCohortExposure(world){
 const initial=initialStudents(world),index=eventIndex(world),active=new Set(index.school.studentIds);
 const students=initial.map(id=>({
  id,active:active.has(id),substantiveCount:index.exposures.get(id)??0
 }));
 return {
  initialCount:students.length,
  observedCount:students.filter(s=>s.substantiveCount>0).length,
  unseenCount:students.filter(s=>s.substantiveCount===0).length,
  activeCount:students.filter(s=>s.active).length,
  students
 };
}
/** A content-coverage probe, not a second picker; no RNG or save writes.
 * In particular, an unseen student with no eligible stories is reported as
 * unavailable, rather than artificially assigned a fabricated interaction.
 */
export function studentCandidateCoverage(world,definitions,{engineering=false}={}){
 const index=eventIndex(world),{candidates,rejected}=buildEventCandidates(world,definitions,{engineering});
 const totals=new Map(index.school.studentIds.map(id=>[id,0]));
 for(const c of candidates)if(totals.has(c.participantIds[0]))totals.set(c.participantIds[0],totals.get(c.participantIds[0])+1);
 const original=originalCohortExposure(world);
 return {
  ...original,
  eligibleOriginalCount:original.students.filter(s=>(totals.get(s.id)??0)>0).length,
  unseenEligibleCount:original.students.filter(s=>s.substantiveCount===0&&(totals.get(s.id)??0)>0).length,
  unseenWithoutCandidateCount:original.students.filter(s=>s.substantiveCount===0&&(totals.get(s.id)??0)===0).length,
  candidateCount:candidates.length,
  rejectedCount:rejected.length,
  students:original.students.map(s=>({...s,eligibleCandidateCount:totals.get(s.id)??0}))
 };
}

/** 19-C formal interaction evidence. The AVG transaction owns creation of the
 * fact; planning, rendering, and input callers cannot award an exposure. */
export const TG_INTERACTION_FACT='tg-substantive-interaction';
export function tgExposureFromFact(world,fact,lock,studentSlots,lookup){
 if(fact.data?.type!==TG_INTERACTION_FACT)return null;
 const {storyId,sourceSha256,students}=fact.data;
 const reservation=lock?.selected.find(r=>r.storyId===storyId&&r.slotId===fact.occurredAt.slotId);
 const event=lookup?lookup.event:world.events.find(e=>e.id===fact.eventId);
 const people=world.numeric.evolution.world;
 if(reservation?.sourceSha256!==sourceSha256||lock?.date!==fact.occurredAt.date||
  event?.definitionId!==`formal-tg:${storyId}`||!fact.witnessIds.includes(world.identity.playerId)||
  !Array.isArray(students)||!students.length||new Set(students).size!==students.length||
  !students.every(id=>fact.subjectIds.includes(id)&&event.participantIds.includes(id)&&
   people.people[id]?.kind==='student'&&studentSlots.some(key=>reservation.bindings[key]===id)))
  throw new RangeError('Illegal formal T/G substantive interaction');
 return {occurrence:JSON.stringify([lock.date,reservation.slotId,storyId]),students};
}
