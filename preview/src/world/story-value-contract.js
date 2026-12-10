import {numericValue} from '../numeric/math.js';
import {usesFormalStoryPersonValue,missingFormalStoryRelationshipCode} from './formal-story-values.js';
import {directedKey} from './relationships.js';

const codes=text=>Object.freeze(text.split(' '));
export const TEACHER_STORY_CODES=codes('1-1 1-2 1-3 1-4 2-1 2-2 2-3 2-4 3-1 3-2 3-3 3-4 4-1 4-2 4-3 4-4 6-1 6-2 6-3 6-4 7-1 7-2 7-3 7-4 8-3 8-4 9-3 9-4 11-1 11-2');
export const STUDENT_STORY_CODES=TEACHER_STORY_CODES;
export const CAREGIVER_STORY_CODES=Object.freeze(STUDENT_STORY_CODES.filter(k=>!['9-3','9-4'].includes(k)));
export const TOWARD_TEACHER_CODES=codes('5-1 5-2 5-3 5-4 8-1 8-2 9-1 9-2 10-1 10-2 10-3 10-4 11-3 11-4 12-1 12-2 12-3 12-4');

export function formalNpcPersonalCodes(kind){
 return kind==='student'?STUDENT_STORY_CODES:kind==='caregiver'?CAREGIVER_STORY_CODES:Object.freeze([]);
}
/** One authoritative location per semantic code; same-number legacy fields
 * are not fallbacks for the overlay. Context roles own no persistent score. */
export function formalNpcValue(world,id,code,domain){
 const person=world.people[id],teacher=world.player.current.playerId;
 if(!person||!['student','caregiver'].includes(person.kind))throw new RangeError('No persistent story score for this actor');
 let raw;
 if(domain==='personal'&&formalNpcPersonalCodes(person.kind).includes(code))
  raw=(usesFormalStoryPersonValue(person.kind,code)?world.formalStoryValues?.people[id]:person.values)?.[code];
 else if(domain==='toward-teacher'&&TOWARD_TEACHER_CODES.includes(code))
  raw=(missingFormalStoryRelationshipCode(code)?world.formalStoryValues?.towardTeacher[id]:world.relationships[directedKey(id,teacher)]?.values)?.[code];
 else throw new RangeError('Invalid story code ownership or domain');
 return numericValue(raw); // 0 is data; undefined, non-finite, and out-of-range values are errors.
}

export function validateFormalNpcScoreRoster(world){
 const students=new Set(world.classroom.studentIds);
 const caregivers=new Set(world.careLinks.filter(link=>students.has(link.studentId)).map(link=>link.caregiverId));
 for(const [ids,kind] of [[students,'student'],[caregivers,'caregiver']])for(const id of ids){
  if(world.people[id]?.kind!==kind)throw new RangeError('Invalid formal story score owner');
  for(const code of formalNpcPersonalCodes(kind))formalNpcValue(world,id,code,'personal');
  for(const code of TOWARD_TEACHER_CODES)formalNpcValue(world,id,code,'toward-teacher');
 }
}
