/** P results are raw points in four separately derived teacher states, not
 * hidden 48-code changes. A versioned correction preserves those base formulas
 * and existing natural recovery while allowing an exact, saturating P result. */
import {assertShape,STATE_NAMES} from './panel.js';
import {applyDelta,inRange} from '../numeric/math.js';
export const P_STATE_VERSION=1;
export const zeroPOffset=()=>Object.fromEntries(STATE_NAMES.map(k=>[k,0]));
export function validatePTeacherDelta(category,raw){
 assertShape(raw,STATE_NAMES);
 if(!['P3','P4','P5'].includes(category))throw new RangeError('Category has no P story settlement');
 const values=STATE_NAMES.map(k=>raw[k]),max=category==='P4'?2:4;
 if(!values.every(value=>Number.isInteger(value)&&value>=-1&&value<=max)||values.reduce((a,b)=>a+b,0)!==(category==='P4'?0:8)||(category!=='P5'&&values.filter(value=>value===0).length>1))throw new RangeError('Invalid raw P teacher state values');
 return raw;
}
export function validatePTeacherOffset(offset){
 assertShape(offset,STATE_NAMES);
 for(const name of STATE_NAMES)inRange(offset[name],-100,100);
 return offset;
}
export function validatePTeacherState(state){
 assertShape(state,['version','offset']);
 if(state.version!==P_STATE_VERSION)throw new RangeError('Unknown P teacher state version');
 return validatePTeacherOffset(state.offset);
}
export function pTeacherTransition(category,raw,base,previousOffset){
 validatePTeacherDelta(category,raw);
 return teacherStateTransition(raw,base,previousOffset);
}
export function validateTgTeacherDelta(storyType,raw){
 assertShape(raw,STATE_NAMES);
 const values=STATE_NAMES.map(name=>raw[name]);
 if(!['T','G'].includes(storyType)||values.some(v=>!Number.isInteger(v)||Math.abs(v)>(storyType==='T'?6:2)))
  throw new RangeError('Invalid T/G teacher state values');
 if(storyType==='G'&&(values.reduce((a,b)=>a+b,0)!==-2||!values.some(v=>v>0)||values.filter(v=>v===0).length>1))
  throw new RangeError('Invalid G 58-profile values');
 return raw;
}
export function tgTeacherTransition(storyType,raw,base,previousOffset){
 validateTgTeacherDelta(storyType,raw);
 return teacherStateTransition(raw,base,previousOffset);
}
function teacherStateTransition(raw,base,previousOffset){
 validatePTeacherOffset(previousOffset);
 assertShape(base,STATE_NAMES);for(const name of STATE_NAMES)inRange(base[name],0,100);
 const before={},after={},offset={};
 for(const name of STATE_NAMES){
  before[name]=Math.min(100,Math.max(0,base[name]+previousOffset[name]));
  after[name]=applyDelta(before[name],raw[name]);
  offset[name]=after[name]-base[name];
 }
 return {version:P_STATE_VERSION,base,previousOffset,before,after,offset};
}
