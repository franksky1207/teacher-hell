/** B-tier inputs, not a completion world/save. Do not import in a production entry. */
import {ABILITY_NAMES,STATE_NAMES} from '../../src/player/panel.js';
import {CLASS_RATING_CODES,RELATION_RATING_CODES,REVERSED_RELATION_RATING_CODES,PHASE20_RATING_KEY} from '../../src/runtime/phase20-rating-data.js';
import {projectPhase20Rating} from '../../src/runtime/phase20-rating.js';
import {academicState} from '../../src/runtime/academics.js';
import {fictionalProgrammeBindings} from '../../src/academics/fictional-programmes.js';
import {EIGHT_CAMPUS_POLICY} from '../../src/academics/campus-competition.js';
import {CAMPUS_ADMISSION_POLICY} from '../../src/academics/campus-admissions.js';
import {CAMPUS_TIER_FIT_POLICY} from '../../src/academics/campus-preferences.js';
import {ORDINARY_FINAL_POLICY} from '../../src/academics/ordinary-campus-entry.js';
import {semester,yearData} from '../../src/calendar/calendar.js';

export const CONTROLLED_LABEL='B — controlled prerequisites; not a lawful naturally completed slot';
const values=(names,n)=>Object.fromEntries(names.map(k=>[k,n]));
const group=(ids,cols,value)=>Object.fromEntries(ids.map(id=>[id,Object.fromEntries(cols.map(c=>[c,value(c)]))]));
export function makeControlledTerminalInputs(world) {
 if(world.position.date!=='2026-07-20')throw Error('Use a real first-day world; no date jumping');
 const n=world.numeric.evolution.world;
 const classIds=[...n.classroom.studentIds],classSet=new Set(classIds);
 const caregivers=[...new Set(n.careLinks.filter(row=>classSet.has(row.studentId)).map(row=>row.caregiverId))];
 const {opening}=world.extensions[PHASE20_RATING_KEY];
 const teacherAbilities=values(ABILITY_NAMES,85),teacherStates=values(STATE_NAMES,75);
 // Formal rating calculation on explicit samples, never capture terminal from a synthetic live world.
 const ratedInputs={version:1,opening:structuredClone(opening),terminal:{
  careerId:world.identity.careerId,classId:n.classroom.id,date:'2029-06-29',abilities:teacherAbilities,states:teacherStates,
  classStudents:group(classIds,CLASS_RATING_CODES,()=>53),
  relationshipStudents:group(classIds,RELATION_RATING_CODES,c=>REVERSED_RELATION_RATING_CODES.includes(c)?47:53),
  relationshipCaregivers:group(caregivers,RELATION_RATING_CODES,c=>REVERSED_RELATION_RATING_CODES.includes(c)?48:52),
 }};
 const calculated=projectPhase20Rating(ratedInputs);
 const anchor={careerId:world.identity.careerId,completionId:'phase25-tier-b-controlled-completion',
  at:'2029-06-29',teacherStates,teacherAbilities,rating:calculated};
 const personId=classIds[0];
 const original=academicState(world).students[personId]??{subjects:{}};
 const academic={...structuredClone(original),subjects:Object.fromEntries(['歷史','地理','公民'].map(name=>[
  name,{...structuredClone(original.subjects[name]??{}),mastery:100,state:100,participation:100,attendance:100}
 ]))};
 const results=Object.fromEntries(['國文','英文','數學A','數學B','社會','自然'].map(name=>[name,{status:'present',grade15:15,grade60:60,raw:100,rawMax:100}]));
 const candidates=[{personId,credential:'high-school-diploma',credentialReceiptId:'phase25-tier-b-cohort-proof',
  graduationFlow:'education',confirmed:false,group:1,preparation:100,registration:{receiptId:'phase25-tier-b-subject-registration',date:'2029-06-19',subjects:['歷史','地理','公民與社會']},
  gsat:{published:true,subjects:results},listening:{published:true,level:'A'},academic,
  schoolCatalogue:fictionalProgrammeBindings('phase25-tier-b-controlled-catalogue')}];
 const intake={anchor,candidates,unresolved:[],excluded:[],campusPolicy:CAMPUS_ADMISSION_POLICY,
  campusPreferenceSeed:'phase25-tier-b-preference-seed',campusTierFitPolicy:CAMPUS_TIER_FIT_POLICY,
  campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,ordinaryFinalPolicy:ORDINARY_FINAL_POLICY,finalApplicants:[]};
 const people=classIds.map(personId=>({personId,displayName:n.registry.profiles[personId].displayName}));
 // Terms are expectations for existing review/renderer evidence, not successful term receipts in the saved first-day journal.
 const expectedTermIds=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
 return {label:CONTROLLED_LABEL,anchor,candidates,intake,people,ratedInputs,expectedTermIds};
}

/** Explicit review view inputs, deliberately outside all world/v3 serialization. */
export function makeControlledReviewProjection(inputs) {
 const names=['高一上','高一下','高二上','高二下','高三上','高三下'];
 const compare=(fields,before,after)=>Object.fromEntries(fields.map(key=>[key,{start:before,end:after}]));
 return inputs.expectedTermIds.map((periodId,i)=>{
  const term=semester(periodId);
  const date=periodId.endsWith(':autumn')?yearData(Number(periodId.slice(0,4))+1).winterFinal:term.end;
  return {id:`controlled-semester-${i+1}`,periodId,date,title:names[i]+'學期',status:'已完成',
   abilities:compare(ABILITY_NAMES,60+i,61+i),states:compare(STATE_NAMES,75-i,74-i),
   summary:`控制輸入・第 ${i+1} 期回顧`,events:[`控制輸入・第 ${i+1} 期事件`],classGrades:i===4?null:35+i,
   arrivals:i===1?1:0,departures:i===2?1:0};
 });
}
