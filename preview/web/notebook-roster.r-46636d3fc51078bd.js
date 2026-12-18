/** Current class, or the T3 class archive after completion; never a new roster. */
import {seatNumbers,schoolGender} from '../src/runtime/seats.js';
import {careerResult} from "../src/runtime/career.r-aeb9187944b9c4de.js";
import {readSchoolRoster,readSchoolRosterFromStoredWorld} from "../src/runtime/views.r-46636d3fc51078bd.js";
import {requireDurablyValidatedWorld} from "../src/storage/indexeddb.r-46636d3fc51078bd.js";
export function readHomeCompletionArchive(world){
 const result=careerResult(world),classId=world.numeric.evolution.world.registry?.homeClassId;
 if(!result||!classId)return null;
 const ref=result.data.cohorts?.find(c=>c.classId===classId)?.qualificationRef;
 return world.extensions['teacher-hell/world'].history.find(h=>
  h.type==='cohort-completion'&&h.data.classId===classId&&h.order<result.order&&
  (ref?h.id===ref:h.operationId===result.operationId&&h.attemptId===result.attemptId))??null;
}
export function notebookRoster(world){return archivedRoster(world,readSchoolRoster(world));}
export function notebookRosterFromStoredWorld(world){
 requireDurablyValidatedWorld(world);
 return archivedRoster(world,readSchoolRosterFromStoredWorld(world));
}
function archivedRoster(world,roster){
 if(!roster)return roster;
 const archive=readHomeCompletionArchive(world);
 if(!archive)return roster;
 const n=world.numeric.evolution.world,name=id=>n.registry.profiles[id].displayName,seats=seatNumbers(n.registry,roster.classId);
 return {...roster,archived:true,students:[...archive.data.outcomes].sort((a,b)=>(seats.get(a.personId)??Infinity)-(seats.get(b.personId)??Infinity)).map(o=>({id:o.personId,name:name(o.personId),seatNo:seats.get(o.personId),gender:schoolGender(n.registry.profiles[o.personId]),caregivers:n.careLinks.filter(l=>l.studentId===o.personId).map(l=>({id:l.caregiverId,name:name(l.caregiverId),role:n.registry.profiles[l.caregiverId].familyRole??null,primaryContact:n.registry.profiles[l.caregiverId].primaryContact===true}))}))};
}
