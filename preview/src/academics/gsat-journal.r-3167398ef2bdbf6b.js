/** Evidence and publication for the six-registered-subject 22-B contract.
 * These functions consume authoritative academic inputs, never a UI command. */
import {completeSubjects} from "./complete-records.r-5dc4b494a07ab653.js";
import {GSAT_SUBJECTS,GSAT_CALIBRATED_V1,scoreGsatSitting,validGsatMark} from "./gsat-score.r-5dc4b494a07ab653.js";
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
 if(gsat.originalSchool)need(gsat.originalSchool.policy===ORIGINAL_SCHOOL_GSAT_POLICY&&gsat.originalSchool.publicationDate===date,
  'original-school GSAT may only be released on the regular publication day');
 const {sealedResults,...saved}=gsat;
 return {...saved,results:sealedResults,published:true,publishedAt:date,publicationOrder:sourceOrder};
}

// The game models the original school as its own institution, not as another
// official sitting at the home school. The transfer is the source event for
// accepting custody; the three dated external sitting receipts belong to it.
export const ORIGINAL_SCHOOL_GSAT_POLICY='gsat-original-school-transfer-v1';
export function originalSchoolGsatEvidence({personId,transfer,registrationDate,days,publicationDate}){
 const schoolId='origin-school:'+JSON.stringify([ORIGINAL_SCHOOL_GSAT_POLICY,personId,transfer.enrollmentId]);
 const id=(kind,date)=>'gsat-source:'+JSON.stringify([schoolId,kind,date]);
 return {policy:ORIGINAL_SCHOOL_GSAT_POLICY,schoolId,personId,transfer:structuredClone(transfer),
  registration:{id:id('registration',registrationDate),date:registrationDate,subjects:[...GSAT_SUBJECTS]},
  sittings:days.map(({date,subjects})=>({id:id('sitting',date),date,subjects:[...subjects]})),
  resultReceiptId:id('sealed-result',days.at(-1).date),publicationDate};
}

const canonicalProof=value=>JSON.stringify(value,(_key,node)=>node&&typeof node==='object'&&!Array.isArray(node)?
 Object.fromEntries(Object.keys(node).sort().map(key=>[key,node[key]])):node);
export function acceptOriginalSchoolGsat(learner,preparation,seed,evidence){
 const {personId,transfer,registration,sittings,publicationDate}=evidence;
 need(evidence.policy===ORIGINAL_SCHOOL_GSAT_POLICY&&sittings.length===3&&
  registration.date<sittings[0].date&&sittings.every((d,i)=>!i||d.date>sittings[i-1].date)&&
  sittings.at(-1).date<transfer.acceptedAt&&transfer.acceptedAt<publicationDate,
 'invalid original-school GSAT custody dates');
 const rebuilt=originalSchoolGsatEvidence({personId,transfer,registrationDate:registration.date,days:sittings,publicationDate});
 need(canonicalProof(rebuilt)===canonicalProof(evidence),'invalid original-school GSAT receipt linkage');
 const subjects=sittings.flatMap(day=>day.subjects);
 need(subjects.length===GSAT_SUBJECTS.length&&GSAT_SUBJECTS.every(subject=>subjects.includes(subject)),
 'original-school GSAT must evidence all six sittings');
 const attendance=Object.fromEntries(subjects.map(subject=>[subject,'present']));
 const sealedResults=scoreGsatSitting(learner,preparation,attendance,keyed(JSON.stringify([ORIGINAL_SCHOOL_GSAT_POLICY,seed]),personId));
 need(completeGsatResults(sealedResults),'original-school GSAT requires complete scores');
 return {registered:true,published:false,registration:structuredClone(registration),
  examDate:sittings.at(-1).date,examDates:sittings.map(day=>day.date),
  sittings:sittings.flatMap(day=>day.subjects.map(subject=>({subject,date:day.date,receiptId:day.id,status:'present'}))),
  scale:GSAT_CALIBRATED_V1,sealedResults,originalSchool:structuredClone(evidence)};
}
