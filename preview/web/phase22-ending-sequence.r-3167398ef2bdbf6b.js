/** Read-only 22-E sequence. This module never writes a save or advances time.
 * Afterword and rating presentation belong to the admissions/sealing flow. */
import {runtimeOf,validateWorldState} from "../src/runtime/model.r-3167398ef2bdbf6b.js";
import {requireDurablyValidatedWorld} from "../src/storage/indexeddb.r-3167398ef2bdbf6b.js";
import {careerResult} from "../src/runtime/career.r-3167398ef2bdbf6b.js";
import {isIntegratedDirectCareer} from '../src/runtime/phase20-rules.js';
import {seatNumbers} from '../src/runtime/seats.js';
import {studentArtForActor} from "./story-scene.r-3167398ef2bdbf6b.js";
import {endingSequenceForStudents} from "./phase22-ending-pages.r-5dc4b494a07ab653.js";

const END='2029-06-29';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const fail=msg=>{throw new RangeError('ENDING: '+msg);};

/** Registry projection used by the sequence and testable without a terminal.
 * Callers must supply the original cohort and the official archive cutoff. */
export function endingStudents(registry,classId,cutoff){
 const cohort=registry.cohorts.find(c=>c.classId===classId);
 if(registry.initialClassId!==classId||registry.homeClassId!==classId||!cohort||
    cohort.initialStudentIds.length!==40||new Set(cohort.initialStudentIds).size!==40)
  fail('the original forty are required');
 const first=new Map();
 for(const e of registry.enrollments)if(e.classId===classId&&e.from<=cutoff&&
    (!first.has(e.personId)||e.from<first.get(e.personId)))first.set(e.personId,e.from);
 const original=cohort.initialStudentIds;
 if(original.some(id=>!first.has(id)))fail('an opening student is missing their enrollment');
 const originalSet=new Set(original);
 const transfers=[...first].filter(([id])=>!originalSet.has(id))
  .sort(([a,fromA],[b,fromB])=>cmp(fromA,fromB)||cmp(a,b)).map(([id])=>id);
 if(transfers.length>4)fail('the official farewell cast exceeds forty-four');
 const seen=new Set();
 return [...original,...transfers].map((id,i)=>{
  const profile=registry.profiles[id],portrait=profile?.appearance?.portraitIndex;
  const min=i<40?1:41,max=i<40?40:44,artId=studentArtForActor(registry,id);
  if(!profile?.displayName?.trim()||!Number.isInteger(portrait)||portrait<min||portrait>max||!artId||seen.has(artId))
   fail('missing or repeated durable student identity/portrait');
  seen.add(artId);return {id,name:profile.displayName,artId};
 });
}

/** A formal projection only becomes available for an independently validated
 * three-year completion. It does not mean July/August admissions are sealed. */
export function readFormalEndingSequence(world){
 validateWorldState(world);
 return projectEnding(world);
}
export function readFormalEndingSequenceFromStoredWorld(world){
 requireDurablyValidatedWorld(world);
 return projectEnding(world);
}
function projectEnding(world){
 const completion=careerResult(world);
 if(!isIntegratedDirectCareer(world)||!completion||completion.at.date!==END||completion.data.years!==3||world.position.date!==END)return null;
 const archives=runtimeOf(world).history.filter(h=>h.type==='cohort-completion'&&h.operationId===completion.operationId&&h.attemptId===completion.attemptId&&h.order<completion.order);
 if(archives.length!==1)fail('the career completion lacks its unique original cohort archive');
 const archive=archives[0];
 const registry=world.numeric.evolution.world.registry,seats=seatNumbers(registry,archive.data.classId);
 const students=endingStudents(registry,archive.data.classId,archive.at.date).map(row=>({...row,seat:seats.get(row.id)??null}));
 return {completionId:completion.id,archiveId:archive.id,teacherEnd:END,students,
  graduatingIds:archive.data.outcomes.map(o=>o.personId),pages:endingSequenceForStudents(students)};
}
