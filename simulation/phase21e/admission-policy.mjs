// Isolated game calibration values: not Taiwanese university cutoffs or quotas.
import {createRandom} from '../../src/numeric/random.js';
const subjectSets={
 1:['國文','英文','社會'],2:['英文','數學A','自然'],3:['國文','英文','數學B'],
 4:['國文','英文','社會'],5:['國文','社會'],6:['國文','英文'],7:['國文','自然'],
 8:['英文','數學A','自然']
};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const phase=(s)=>s.toString().split('').reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
export function keyedRandom(seed,node,who,programme=''){
 return createRandom(phase(JSON.stringify([seed,node,who,programme])));
}
export const tierOf=c=>c.kind==='technical'?Math.floor(Number(c.id.at(-1))/2):Number(c.id.at(-1));
export function policy(c,tuning=globalThis.__admissionTuning) {
 const tier=tierOf(c), tech=c.kind==='technical', med=c.group===8;
 const subjects=tech?(Number(c.id.at(-1))%2?['國文','英文','數學B']:['英文','數學A','自然']):subjectSets[c.group];
 const weights=tech?[.7,.3,0]:med?[.5,.2,.3]:c.group>=4?[.3,.35,.35]:tier===2?[.5,.3,.2]:[.4,.3,.3];
 const screenFloor=(tech?[2,4,6]:med?[8,10,11]:[3,5,8])[tier]-
  (tuning==='six-micro-v1'&&tech&&tier===1?1:0);
 return {tier,subjects,weights,screenFloor,
  meritFloor:(tech?[46,54,63]:med?[67,75,82]:[51,60,70])[tier]+(tuning==='six-micro-v1'&&!tech&&!med&&tier===2?2:0),
  originalThreshold:c.threshold,capacity:c.capacity,screenFactor:(med?[3,3,2]:[4,4,3])[tier]};
}
export function testScore(p,c){
 return mean(policy(c).subjects.map(s=>p.gsat.subjects[s]))*100/15;
}
export function cut(p,c,mode,route='application'){
 if(mode==='strata'){
  const t=tierOf(c),tech=c.kind==='technical';
  return p.gsat.score>=(tech?[32,43,58]:c.group===8?[65,72,80]:[39,51,65])[t];
 }
 if(mode==='subjects'){
  const {subjects,screenFloor,tier}=policy(c),g=subjects.map(s=>p.gsat?.subjects?.[s]);
  if(!g.every(Number.isInteger))return false;
  if(route==='stars')return g[0]>=screenFloor&&g[1]>=(c.group===8?[9,11,12]:[3,4,7])[tier];
  return g[0]>=screenFloor&&mean(g)>=screenFloor+(tier===2?1:0);
 }
 return p.gsat.score>=c.threshold;
}
export function merit(p,a,c,mode){
 const d=policy(c), weights=mode==='subjects'?d.weights:[.4,.3,.3];
 const values=[mode==='subjects'?testScore(p,c):p.gsat.score,a.review,a.interview];
 return Math.round(weights.reduce((n,w,i)=>n+w*values[i],0));
}
export function limit(c,mode){
 const t=tierOf(c);
 return mode==='subjects'?policy(c).meritFloor:
   mode==='strata'?(c.kind==='technical'?[48,56,67]:c.group===8?[78,83,89]:[54,62,73])[t]:c.interviewThreshold;
}
export function firstStage(students,programmes){
 for(const c of programmes){
  const d=policy(c), rows=students.flatMap(p=>p.applications
   .filter(a=>a.programmeId===c.id&&a.status==='screened').map(a=>({p,a,mark:testScore(p,c),tie:p.gsat.subjects[d.subjects[0]]})));
  rows.sort((x,y)=>y.mark-x.mark||y.tie-x.tie||x.p.personId.localeCompare(y.p.personId));
  const bound=rows[d.capacity*d.screenFactor-1];
  if(bound)for(const {a,mark,tie} of rows)if(mark<bound.mark||mark===bound.mark&&tie<bound.tie)a.status='rejected';
 }
}
// One seat per student, honoring the existing choice order; each programme retains
// its strongest applicants across rounds. Reserve changes stay within the research run.
export function allocate(students,programmes,active,routeOpen,date){
 const by=new Map(programmes.map(c=>[c.id,c])), healthy=students.filter(p=>active(p)&&routeOpen(p));
 const states=healthy.map(p=>{
  const choices=(p.preferences??p.applications.map(a=>a.programmeId)).flatMap(id=>{
   const o=p.offers.find(o=>o.programmeId===id&&['application','technical'].includes(o.route)&&['regular','waitlist'].includes(o.status));
   return o?[o]:[];
  });
  return {p,choices,next:0};
 });
 const holds=new Map(),queue=[...states];
 while(queue.length){
  const s=queue.shift(),offer=s.choices[s.next++];
  if(!offer)continue;
  const list=holds.get(offer.programmeId)??[];
  list.push({s,offer});list.sort((x,y)=>y.offer.merit-x.offer.merit||
    testScore(y.s.p,by.get(offer.programmeId))-testScore(x.s.p,by.get(offer.programmeId))||x.s.p.personId.localeCompare(y.s.p.personId));
  if(list.length>by.get(offer.programmeId).capacity)queue.push(list.pop().s);
  holds.set(offer.programmeId,list);
 }
 const accepted=new Map([...holds.values()].flat().map(({s,offer})=>[s.p.personId,offer]));
 for(const p of healthy){
  const offer=accepted.get(p.personId);
  if(!offer){p.route='subject-preparing';continue;}
  if(offer.status==='waitlist')offer.advancedAt=date;
  offer.status='allocated';p.allocation=offer.id;p.route='allocated';
 }
}
