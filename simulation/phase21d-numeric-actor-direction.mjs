/** Exact T/G 4-code directional score from an already-existing 48/46
 * numeric actor vector. This is NOT actor generation or an eligibility test.
 * Code ownership and polarity follow formal story value/casting contracts.
 */
import {STUDENT_STORY_CODES,CAREGIVER_STORY_CODES,TOWARD_TEACHER_CODES} from '../src/world/story-value-contract.js';
import {castingDirections} from '../src/runtime/tg-cast-directions.generated.js';
import {tgDirectionScore} from '../src/runtime/tg-exposure-selection.js';
const reversals=new Set(['4-4','1-2','2-1','2-2','2-3','5-4','8-2']);
const recognized=new Set(['4-4','8-4','9-4','1-2','2-1','2-2','2-3','5-1','5-3','5-4','8-1','8-2']);
export const NUMERIC_ACTOR_CODES=Object.freeze({
 student:Object.freeze([...STUDENT_STORY_CODES,...TOWARD_TEACHER_CODES]),
 caregiver:Object.freeze([...CAREGIVER_STORY_CODES,...TOWARD_TEACHER_CODES])
});
const indices=Object.fromEntries(Object.entries(NUMERIC_ACTOR_CODES).map(([kind,codes])=>
 [kind,new Map(codes.map((code,index)=>[code,index]))]));
/** Required vector is in formal personal-codes then toward-teacher-code order.
 * No extrapolation: undefined polarity/owner projects to source-authorized 50.
 */
export function numericTgDirection(story,kind,values){
 const codes=NUMERIC_ACTOR_CODES[kind];
 if(!codes||!(values instanceof Float64Array)||values.length!==codes.length)
  throw new RangeError('Invalid source-shaped numeric actor vector');
 const direction=castingDirections.get(story.id);
 if(!direction)return 50;
 const map=indices[kind];
 const four=story.fourCodes.map(code=>{
  if(!recognized.has(code)||!map.has(code))return 50;
  const v=values[map.get(code)];
  if(!Number.isFinite(v)||v<0||v>100)throw new RangeError('Invalid formal numeric actor score');
  return v;
 });
 return tgDirectionScore(four,story.fourCodes.map(code=>reversals.has(code)),direction);
}
