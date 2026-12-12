import {eightCompetitionRules} from "./campus-competition.r-5dc4b494a07ab653.js";
/** 21-E FINAL-APPROVED-SPEC §3. Numeric rules only. The journal must separately
 * prove eligibility, examination publication, applications, consent and seats. */
import {need} from './rules.js';
const sets={
 1:['國文','英文','社會'],2:['英文','數學A','自然'],3:['國文','英文','數學B'],
 4:['國文','英文','社會'],5:['國文','社會'],6:['國文','英文'],7:['國文','自然'],8:['英文','數學A','自然'],
};
const average=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const mark15=n=>Number.isInteger(n)&&n>=0&&n<=15;
const mark100=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
export function subjectAdmissionRules(programme){
 const tech=programme.kind==='technical',med=programme.group===8;
 const suffix=Number((programme.templateId??programme.id).at(-1)),tier=tech?Math.floor(suffix/2):suffix;
 const subjects=tech?suffix%2?['國文','英文','數學B']:['英文','數學A','自然']:sets[programme.group];
 need(subjects&&[0,1,2].includes(tier)&&Number.isInteger(programme.capacity)&&programme.capacity>0,'invalid subject-admission programme');
 const original={tier,subjects:[...subjects],
  weights:tech?[.7,.3,0]:med?[.5,.2,.3]:programme.group>=4?[.3,.35,.35]:tier===2?[.5,.3,.2]:[.4,.3,.3],
  screenFloor:(tech?[2,4,6]:med?[8,10,11]:[3,5,8])[tier],
  meritFloor:(tech?[46,54,63]:med?[67,75,82]:[51,60,70])[tier],
  starsSecondFloor:(med?[9,11,12]:[3,4,7])[tier],
  capacity:programme.capacity,screenFactor:(med?[3,3,2]:[4,4,3])[tier],
 };
 if(!programme.competitionLevel)return original;
 const r=eightCompetitionRules(programme.competitionLevel),protectedField=med||programme.group>=4;
 return {...original,...r,
  screenFloor:protectedField?Math.max(original.screenFloor,r.screenFloor):r.screenFloor,
  starsSecondFloor:protectedField?Math.max(original.starsSecondFloor,r.starsSecondFloor):r.starsSecondFloor,
  meritFloor:protectedField?Math.max(original.meritFloor,r.meritFloor):r.meritFloor,
  screenFactor:med?Math.min(original.screenFactor,r.screenFactor):r.screenFactor,
  primaryMeanBonus:protectedField?Math.max(tier===2?1:0,Number(programme.competitionIndex>=5)):Number(programme.competitionIndex>=5),
 };
}
export function subjectAdmissionGrades(programme,gsat,channel='application'){
 need(['application','technical','stars'].includes(channel),'invalid admission channel');
 if(!gsat?.published)return null;
 const rules=subjectAdmissionRules(programme),grades=(channel==='stars'?rules.subjects.slice(0,2):rules.subjects).map(k=>gsat.subjects?.[k]);
 if(!grades.every(mark15))return null;
 const [primary,second]=grades,mean=average(grades);
 return {primary,mean,score100:mean*100/15,passed:primary>=rules.screenFloor&&
 (channel==='stars'?programme.kind!=='technical'&&second>=rules.starsSecondFloor:mean>=rules.screenFloor+(rules.primaryMeanBonus??(rules.tier===2?1:0)))};
}
export function secondStageSubjectMerit(programme,gsat,{review,interview}){
 const rules=subjectAdmissionRules(programme),scores=subjectAdmissionGrades(programme,gsat,programme.kind==='technical'?'technical':'application');
 need(scores?.passed&&mark100(review)&&(rules.weights[2]===0||mark100(interview)),'valid published GSAT and component scores required');
 const merit=Math.round(rules.weights[0]*scores.score100+rules.weights[1]*review+(rules.weights[2]?rules.weights[2]*interview:0));
 return {merit,regular:merit>=rules.meritFloor};
}
/** Only accept rows the caller has already verified for the programme. A tie at
 * the screen boundary carries forward, but never implies a second-stage seat. */
export function firstStageSubjectOrder(programme,registeredEligible){
 const rules=subjectAdmissionRules(programme),channel=programme.kind==='technical'?'technical':'application';
 need(new Set(registeredEligible.map(r=>r.personId)).size===registeredEligible.length,'duplicate verified applications');
 const candidates=registeredEligible.flatMap(({personId,gsat})=>{
  const scores=subjectAdmissionGrades(programme,gsat,channel);
  return scores?.passed?[{personId,...scores}]:[];
 }).sort((a,b)=>b.mean-a.mean||b.primary-a.primary||a.personId.localeCompare(b.personId));
 const limit=rules.capacity*rules.screenFactor,boundary=candidates[limit-1];
 return boundary?candidates.filter(p=>p.mean>boundary.mean||p.mean===boundary.mean&&p.primary>=boundary.primary):candidates;
}

/** Order published, eligible offers under programme seat limits. This does
 * not confirm offers; the transaction must prove the preference submission
 * and any already occupied seats. No preference means no placement. */
export function selectSubjectApplicationAllocations(programmes,applicants,occupiedSeats={}){
 const byId=new Map(programmes.map(p=>[p.id,p]));
 need(byId.size===programmes.length,'duplicate admissions programme');
 const remaining=new Map(programmes.map(p=>{
  const occupied=occupiedSeats[p.id]??0;
  need(Number.isInteger(occupied)&&occupied>=0&&occupied<=p.capacity,'invalid occupied seat count');
  return [p.id,p.capacity-occupied];
 }));
 need(new Set(applicants.map(p=>p.personId)).size===applicants.length,'duplicate verified applicants');
 const queue=applicants.flatMap(p=>{
  if(p.confirmed||p.employment||!p.preferences?.length)return [];
  need(new Set(p.preferences).size===p.preferences.length,'duplicate preference');
  const choices=p.preferences.flatMap(id=>{
   const programme=byId.get(id),route=programme?.kind==='technical'?'technical':'application';
   const offer=p.offers.find(o=>o.programmeId===id&&o.route===route&&o.publishedAt&&['regular','waitlist'].includes(o.status));
   if(!programme||!offer||!mark100(offer.merit)||!offer.id)return [];
   const grades=subjectAdmissionGrades(programme,p.gsat,route);
   return grades?.passed?[{offer,gsat:grades.score100}]:[];
  });
  return [{personId:p.personId,choices,next:0}];
 });
 const held=new Map();
 for(let i=0;i<queue.length;i++){
  const student=queue[i],choice=student.choices[student.next++];
  if(!choice)continue;
  const programmeId=choice.offer.programmeId;
  if(remaining.get(programmeId)===0){queue.push(student);continue;}
  const rows=held.get(programmeId)??[];
  rows.push({student,choice});
  rows.sort((a,b)=>b.choice.offer.merit-a.choice.offer.merit||b.choice.gsat-a.choice.gsat||a.student.personId.localeCompare(b.student.personId));
  if(rows.length>remaining.get(programmeId))queue.push(rows.pop().student);
  held.set(programmeId,rows);
 }
 return [...held.values()].flat().map(({student,choice})=>({personId:student.personId,offerId:choice.offer.id,programmeId:choice.offer.programmeId}))
  .sort((a,b)=>a.personId.localeCompare(b.personId));
}
