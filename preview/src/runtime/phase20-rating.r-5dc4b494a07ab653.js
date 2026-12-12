import {ABILITY_NAMES,STATE_NAMES,assertShape,identifier} from '../player/panel.js';
import {numericValue} from '../numeric/math.js';
import {
 CLASS_RATING_CODES, RELATION_RATING_CODES, REVERSED_RELATION_RATING_CODES, validatePhase20RatingData,
} from "./phase20-rating-data.r-5dc4b494a07ab653.js";

export const PHASE20_RATING_WEIGHTS=Object.freeze({s1:0.35,s2:0.10,s3:0.30,s4:0.25});
// 21-F decision, 2026-12-12 (Taiwan). This read-only policy is not supplied by saves.
export const PHASE20_RATING_POLICY=Object.freeze({
 version:'21-f-standardized-six-v1',
 gradeThresholds:Object.freeze([
  {grade:'SSS',min:95},{grade:'SS',min:90},{grade:'S',min:85},
  {grade:'A',min:80},{grade:'B',min:70},{grade:'C',min:0},
 ].map(Object.freeze)),
});
export function gradePhase20Score(score){
 numericValue(score);
 return PHASE20_RATING_POLICY.gradeThresholds.find(row=>score>=row.min).grade;
}
const total=components=>Object.entries(PHASE20_RATING_WEIGHTS).reduce((sum,[key,weight])=>sum+weight*components[key],0);

const average=(object,names)=>names.reduce((sum,name)=>sum+object[name],0)/names.length;
const reverse=new Set(REVERSED_RELATION_RATING_CODES);
function groupAverage(group,codes,reverseCodes=false){
 const ids=Object.keys(group).sort();
 let total=0;
 for(const id of ids)for(const code of codes){
  const value=group[id][code];
  total+=reverseCodes&&reverse.has(code)?100-value:value;
 }
 return total/(ids.length*codes.length);
}

/** Collapses the already validated opening identity and pre-archive terminal
 * samples into non-personal inputs. Does not write any score into a save. */
function measures(data){
 const {opening,terminal}=validatePhase20RatingData(data,data.opening?.careerId,data.opening?.classId);
 identifier(opening.careerId);identifier(opening.classId);
 if(!terminal)throw new RangeError('Rating requires terminal samples');
 const m3=groupAverage(terminal.classStudents,CLASS_RATING_CODES);
 const students=groupAverage(terminal.relationshipStudents,RELATION_RATING_CODES,true);
 const caregivers=groupAverage(terminal.relationshipCaregivers,RELATION_RATING_CODES,true);
 const delta3=m3-opening.value,delta4Students=students-opening.value,delta4Caregivers=caregivers-opening.value;
 return {
  s1:average(terminal.abilities,ABILITY_NAMES),s2:average(terminal.states,STATE_NAMES),
  classManagement:{openingMean:opening.value,terminalMean:m3,delta:delta3,openingCount:opening.studentCount,terminalCount:Object.keys(terminal.classStudents).length},
  relationships:{
   students:{openingMean:opening.value,terminalMean:students,delta:delta4Students,openingCount:opening.studentCount,terminalCount:Object.keys(terminal.relationshipStudents).length},
   caregivers:{openingMean:opening.value,terminalMean:caregivers,delta:delta4Caregivers,openingCount:opening.caregiverCount,terminalCount:Object.keys(terminal.relationshipCaregivers).length},
   delta:0.8*delta4Students+0.2*delta4Caregivers,
  },
 };
}

/** Optional trial inputs: null means unapproved/unset. Thresholds are unique
 * labels with inclusive minima in strictly descending order, covering 0. */
function validateCalibration({k3,k4,gradeThresholds}){
 for(const [key,k] of Object.entries({k3,k4}))
  if(k!==null&&(!Number.isFinite(k)||k<=0))throw new RangeError(`Invalid ${key}: expected a positive finite coefficient`);
 if(gradeThresholds===null)return;
 if(!Array.isArray(gradeThresholds)||gradeThresholds.length===0)throw new RangeError('Expected a complete grade threshold table');
 let previous=Infinity;
 const labels=new Set();
 for(const row of gradeThresholds){
  assertShape(row,['grade','min']);
  const grade=identifier(row.grade);
  if(grade!==grade.trim()||labels.has(grade)||numericValue(row.min)>=previous)throw new RangeError('Grade thresholds require unique labels and descending minima');
  labels.add(grade);previous=row.min;
 }
 if(previous!==0)throw new RangeError('Grade thresholds must cover zero');
}
function calculate(data,calibration,mode){
 assertShape(calibration,['k3','k4','gradeThresholds']);validateCalibration(calibration);
 const {k3,k4,gradeThresholds}=calibration;
 const raw=measures(data);
 const scaled=(k,delta)=>k===null?null:Math.min(100,Math.max(0,50+k*delta));
 const components={s1:raw.s1,s2:raw.s2,s3:scaled(k3,raw.classManagement.delta),s4:scaled(k4,raw.relationships.delta)};
 const score=components.s3===null||components.s4===null?null:total(components);
 const grade=score===null||gradeThresholds===null?null:gradeThresholds.find(row=>score>=row.min).grade;
 return {
  version:1,mode,status:grade===null?'pending':'rated',components,score,grade,
  missing:['k3','k4','gradeThresholds'].filter(key=>calibration[key]===null),
  classManagement:raw.classManagement,relationships:raw.relationships,
 };
}

/** Read model for the game; callers cannot inject trial parameters. */
export function projectPhase20Rating(data){
 const raw=measures(data),A=raw.s1,H=raw.s2;
 const delta3=raw.classManagement.delta,delta4=raw.relationships.delta;
 const components={
  s1:Math.min(100,Math.max(0,100-3*(100-A))),
  s2:100*Math.min(1,(H/60)**.65),
  s3:50+50*Math.tanh(.9*delta3),
  s4:50+50*Math.tanh(1.75*delta4),
 };
 const score=total(components);
 return {version:2,policyVersion:PHASE20_RATING_POLICY.version,mode:'formal',status:'rated',
  components,score,grade:gradePhase20Score(score),missing:[],
  original:{A,H,delta3,delta4},classManagement:raw.classManagement,relationships:raw.relationships};
}
/** Pure 21-F analysis entry point; never connected to a live save operation. */
export const scorePhase20RatingCandidate=(data,calibration)=>calculate(data,calibration,'calibration');
