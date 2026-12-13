/** Evidence and publication for the six-registered-subject 22-B contract.
 * These functions consume authoritative academic inputs, never a UI command. */
import {completeSubjects} from './complete-records.js';
import {GSAT_SUBJECTS,GSAT_CALIBRATED_V1,scoreGsatSitting,validGsatMark} from './gsat-score.js';
import {createRandom} from '../numeric/random.js';
import {need} from './rules.js';

export const GSAT_JOURNAL_POLICY='gsat-six-registered-recorded-v1';
export const GSAT_ROSTER_POLICY='gsat-formal-registration-roster-v1';
export function formalGsatRegistrationIds(entrance){
 const registration=entrance?.completed?.find(n=>n.kind==='gsat-register');
 need(registration&&order(registration.sourceOrder),'GSAT needs its completed registration receipt');
 return Object.values(entrance.students).filter(p=>{
  const row=p.gsat?.registration;
  return p.gsat?.registered===true&&row?.sourceOrder===registration.sourceOrder&&row.date===registration.date&&
   row.subjects?.length===GSAT_SUBJECTS.length&&GSAT_SUBJECTS.every(subject=>row.subjects.includes(subject));
 }).map(p=>p.personId).sort();
}
const order=n=>Number.isSafeInteger(n)&&n>0;
export function gsatRegistration(date,sourceOrder){
 need(order(sourceOrder),'GSAT registration requires an institutional receipt');
 return {registered:true,published:false,registration:{date,sourceOrder,subjects:[...GSAT_SUBJECTS]}};
}
const keyed=(seed,personId)=>{
 const key=JSON.stringify([GSAT_JOURNAL_POLICY,seed,personId]);
 let n=2166136261;
 for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619)>>>0;
 return createRandom(n);
};
export const completeGsatResults=marks=>completeSubjects(marks,GSAT_SUBJECTS,(mark,subject)=>validGsatMark(subject,mark));

export function compileGsatRecord(gsat,learner,preparation,{days,attendance,personId,seed,date,complete=false}){
 need(gsat?.registered&&gsat.registration?.date<date&&!gsat.examDate,'valid prior GSAT registration required');
 need(days?.length===3&&days.at(-1).date===date&&days.every((d,i)=>order(d.sourceOrder)&&
  (i===0||d.date>days[i-1].date&&d.sourceOrder>days[i-1].sourceOrder)),'GSAT requires all three actual exam day receipts');
 const rows=attendance??[];
 const subjects=days.flatMap(({subjects})=>subjects);
 need(subjects.length===6&&GSAT_SUBJECTS.every(s=>subjects.includes(s)&&gsat.registration.subjects.includes(s))&&gsat.registration.subjects.length===6,'GSAT subject registration or exam schedule differs');
 const facts=new Map(rows.map(({subject,...rest})=>[subject,rest]));
 need(rows.length===facts.size&&rows.every(({subject,date,sourceOrder,status})=>
  ['present','absent'].includes(status)&&days.some(d=>d.date===date&&d.sourceOrder===sourceOrder&&d.subjects.includes(subject))),
 'GSAT attendance differs from the exam schedule or duplicates a subject');
 // Unknown is not zero and not participation. Report the missing evidence
 // instead of assigning marks from another student's day or inventing absence.
 if(complete)need(facts.size===6&&rows.every(row=>row.status==='present'),'incomplete scheduled GSAT sitting');
 if(facts.size!==6)return null;
 const status=Object.fromEntries(GSAT_SUBJECTS.map(subject=>[subject,facts.get(subject).status]));
 return {examDate:date,examDates:days.map(day=>day.date),sittings:structuredClone(rows),
  sealedResults:scoreGsatSitting(learner,preparation,status,keyed(seed,personId)),scale:GSAT_CALIBRATED_V1};
}
export function publishGsatRecord(gsat,date,sourceOrder){
 need(order(sourceOrder)&&gsat?.examDate<date&&gsat.sealedResults&&!gsat.published,'GSAT publication requires a preceding sealed exam');
 const {sealedResults,...saved}=gsat;
 return {...saved,results:sealedResults,published:true,publishedAt:date,publicationOrder:sourceOrder};
}
