/** 21-E §4: deterministic seat allocation for verified August submissions.
 * This pure selector does not validate external evidence or confirm admission.
 * The journal owner passes candidates and the officially available seats. */
import {createRandom} from '../numeric/random.js';
import {DISTRIBUTION_PROGRAMMES} from "./distribution-programmes.generated.r-5dc4b494a07ab653.js";
import {distributionCandidateScore} from "./distribution-score.r-5dc4b494a07ab653.js";
import {need} from './rules.js';
import {PROGRAMMES} from "./programme-templates.r-5dc4b494a07ab653.js";
import {namedCampusProgramme} from "./campus-admissions.r-5dc4b494a07ab653.js";

const compareId=(a,b)=>a<b?-1:a>b?1:0;
const realProgramme=id=>Object.hasOwn(DISTRIBUTION_PROGRAMMES,id)&&DISTRIBUTION_PROGRAMMES[id].route==='general-distribution';
const oldCapacity=new Map(PROGRAMMES.map(p=>[p.id,p.capacity]));
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
function tie(seed,personId,programmeId){
 const key=JSON.stringify([seed,'august-complete-tie',personId,programmeId]);
 let h=2166136261;
 for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619)>>>0;
 return createRandom(h).nextUint32();
}
function place(a,b){
 const av=a.result.vector,bv=b.result.vector;
 return b.result.score-a.result.score||
  av.reduce((d,x,i)=>d||bv[i].grade-x.grade,0)||
  av.reduce((d,x,i)=>d||Math.round(100*bv[i].raw)-Math.round(100*x.raw),0)||
  a.tie-b.tie||compareId(a.personId,b.personId);
}

export function selectAugustDistribution({seed,availableSeats,submissions,channel='distribution'}){
 need(['distribution','final'].includes(channel),'invalid distribution channel');
 need(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,'fixed uint32 distribution seed required');
 need(availableSeats&&typeof availableSeats==='object'&&!Array.isArray(availableSeats),'verified remaining seats required');
 const seats=new Map(Object.entries(availableSeats));
 need([...seats].every(([id,n])=>Number.isSafeInteger(n)&&n>=0&&n<=(namedCampusProgramme(id)?.capacityByRoute[channel]??(realProgramme(id)?oldCapacity.get(id):-1))),'invalid general distribution seat inventory');
 need(Array.isArray(submissions),'verified preference submissions required');
 const people=new Set(),proofs=new Set(),queue=[];
 for(const p of submissions){
  need(nonempty(p.personId)&&nonempty(p.preferenceReceiptId)&&!people.has(p.personId)&&!proofs.has(p.preferenceReceiptId),'duplicate or missing distribution submission');
  people.add(p.personId);proofs.add(p.preferenceReceiptId);
  need(p.eligible===true&&p.registered===true&&p.confirmed===false&&p.graduationFlow==='education','only lawful registered participants may enter allocation');
  need(Array.isArray(p.preferences)&&p.preferences.every(nonempty)&&new Set(p.preferences).size===p.preferences.length,'invalid submitted preference list');
  const choices=p.preferences.flatMap(programmeId=>{
   if(!seats.get(programmeId))return [];
   const result=distributionCandidateScore(programmeId,p);
   return result?[result]:[];
  });
  if(choices.length)queue.push({personId:p.personId,preferenceReceiptId:p.preferenceReceiptId,choices,next:0});
 }
 queue.sort((a,b)=>compareId(a.personId,b.personId));
 const held=new Map();
 for(let i=0;i<queue.length;i++){
  const entry=queue[i],result=entry.choices[entry.next++];
  if(!result)continue;
  const id=result.programmeId,rows=held.get(id)??[];
  rows.push({entry,result,personId:entry.personId,tie:tie(seed,entry.personId,id)});
  rows.sort(place);
  if(rows.length>seats.get(id))queue.push(rows.pop().entry);
  held.set(id,rows);
 }
 return [...held.values()].flat().map(({entry,result})=>({
  personId:entry.personId,preferenceReceiptId:entry.preferenceReceiptId,programmeId:result.programmeId,weightedTotal:result.score,
 })).sort((a,b)=>compareId(a.personId,b.personId));
}
