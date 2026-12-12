/** 21-E research only. Official academic transitions on the versioned school
 * calendar; no world/story loop. Fixed enrollment, no discretionary actions. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {addDays,weekday} from '../../src/calendar/civil.js';
import {assessmentCalendar,semester,teachingTerm,calendarDay,gradeAt,SENIOR_CALENDAR_VERSION as V} from '../../src/calendar/calendar.js';
import {admissionCalendar,ADMISSIONS_POLICY} from '../../src/calendar/admissions.js';
import {restoreRandom} from '../../src/numeric/random.js';
import {emptyAcademics,FIXED_ANONYMOUS_TERM,STABLE_ANONYMOUS_COHORT,MASTERY_PAPER,ranking} from '../../src/academics/learning.js';
import {schoolRanking,publicEntrance,GENERAL_ENTRANCE_POLICY,postCareerPlacements,postCareerContinuation} from '../../src/academics/admissions.js';
import {academicInput,applyAcademic,academicSupportDue} from '../../src/runtime/academics.js';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {manifest,DIFFICULTIES} from '../phase21d-contract.mjs';
const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const mastery=l=>Object.fromEntries(Object.entries(l.subjects).map(([k,v])=>[k,v.mastery]));
const mapRows=(s,ids)=>Object.fromEntries(ids.map(id=>[id,mastery(s.students[id])]));
const phases=admissionCalendar(2026,V);
const adopted=process.env.PHASE21E_ADOPTED==='1';
const scenarios=adopted?'adopted-21e':process.env.PHASE21E||'base';
const outputs=process.argv[3]??'/tmp/21e-academics.json';
const n=Number(process.argv[2]??'1');
assert(Number.isInteger(n)&&n>=1&&n<=manifest.seeds.length);
const start=performance.now();
const paths=[];
for(const {seed,seedIndex} of manifest.seeds.slice(0,n))for(const difficulty of DIFFICULTIES){
 const prior=paths.find(p=>p.seed===seed);
 global.gc?.();
 const begun=performance.now();
 const w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject:'數學',taipeiDate:'2026-12-11',careerKey:'phase21e-study-'+seedIndex});
 const base=academicInput(w,{type:'academic',action:'open',termId:terms[0]});
 const exposureKey=JSON.stringify([w.identity.careerId,base,w.random.academics??w.random.events]);
 if(prior&&process.env.PHASE21E_RUN_ALL_LANES!=='1'){assert.equal(exposureKey,prior.inputKey,'difficulty changes academic inputs; disable shared replay');paths.push({...prior,difficulty,elapsedMs:0,sharedReplay:true});continue;}
 globalThis.__phase21eSeed=seed;
 const s=emptyAcademics(),rng=restoreRandom(w.random.academics??w.random.events);
 const ids=base.roster.map(r=>r.personId), people=[...ids].sort(), home=base.roster[0].classId;
 assert.equal(ids.length,40);assert.equal(base.classes.length,10);
 const records={}, nodes=[], published=new Map(), supportCounts={count:0}, peerRan={};
 let entrance=false, lastStudyDate=null, studySlots=0, current=null;
 const apply=(i)=>applyAcademic(s,i,rng,2);
 for(let date=w.position.date;date<='2029-06-29';date=addDays(date,1)){
  const grade=gradeAt(date,2026),term=teachingTerm(date,V),day=calendarDay(date,grade,V);
  if(term&&!s.terms[term.id]&&terms.includes(term.id)){
   const {id:termId}=term,meta=semester(termId,V),policy=assessmentCalendar(termId,grade,V);
   apply({...base,termId,date,year:meta.academicYear,grade,anonymousPolicy:adopted?STABLE_ANONYMOUS_COHORT:FIXED_ANONYMOUS_TERM,...(policy.assessmentPolicy?{assessmentPolicy:policy.assessmentPolicy,assessmentWindow:policy}:{})});
   current=termId;
   records[termId]={opening:date,assessmentDates:policy.examPublications,initial:mapRows(s,ids),exams:[]};
  }
  const t=term&&s.terms[term.id];
  if(t&&!term.camp){
   const policy=assessmentCalendar(t.termId,grade,V);
   for(const {round,dates} of [...policy.exams,{round:0,dates:policy.ordinaryAssessmentDates}]){
    if(date!==dates?.at(-1))continue;
    const before=mapRows(s,ids);
    const {marks,difficulty:paper}=apply({action:'assess',termId:t.termId,date,round,activeIds:ids,...(adopted&&round!==0?{paperPolicy:MASTERY_PAPER}:{})});
    const ranks=ranking(t,round),byId=new Map(ranks.map(r=>[r.id,r]));
    if(round!==0)records[t.termId].exams.push({round,date,published:policy.examPublications.find(p=>p.round===round).date,paper,marks:marks.filter(r=>r.classId===home).map(r=>({...r,id:ids.indexOf(r.id)+1,classRank:byId.get(r.id).classRank,gradeRank:byId.get(r.id).gradeRank,gradePopulation:byId.get(r.id).gradePopulation})),natural:marks.filter(r=>r.classId===home).flatMap(r=>Object.keys(r.marks).map(k=>{const old=before[r.id][k];return [old,s.students[r.id].subjects[k].mastery-old];}))});
   }
   if(!t.closed&&date===(policy.marksCloseDate??semester(t.termId,V).end)){
    apply({action:'close',termId:t.termId,date,activeIds:ids});records[t.termId].close=date;
    peerRan[t.termId]=t.results.filter(r=>r.classId!==home).map(r=>[r.id,r.average]);
   }
   if(t.assessmentPolicy&&t.closed&&!t.publishedAt&&date>=policy.publicationDate)apply({action:'release',termId:t.termId,date,activeIds:ids});
  }
  // The numeric model uses school-calendar availability, not synthetic attendance.
  if(day.slots.length&&academicSupportDue(s,date,ids)){
   const senior=s.terms['2029:spring'];
   apply({action:'support',termId:current,date,activeIds:ids,...(senior&&date>=senior.assessmentWindow.marksCloseDate?{supportWindow:senior.assessmentWindow,studyAllowed:weekday(date)<=5&&!day.holiday.length&&day.kind==='school'&&!day.activities.length&&!day.exam}:{})});
   supportCounts.count++;
  }
  const senior=s.terms['2029:spring'];
  if(senior?.publishedAt&&date>senior.closedAt&&date<=senior.assessmentWindow.studyCompletionDate&&day.kind==='school'){
   studySlots+=day.slots.length;lastStudyDate=date;
  }
  if(senior?.publishedAt&&date===senior.assessmentWindow.studyCompletionDate){
   // This evidence is local to the projection; it is never submitted to a save.
   apply({action:'complete-study',termId:senior.termId,date,activeIds:ids,studyEvidence:{slotCount:studySlots,lastStudyDate,kind:'calendar-projection'}});
   apply({action:'review',termId:senior.termId,date,people:people.map(id=>({id,cohort:2026,entryYears:[2026]})),sourceOrders:[]});
  }
  if(grade===3&&!entrance&&day.slots.length){
   apply({action:'entrance',node:'init',date,policy:GENERAL_ENTRANCE_POLICY,cohort:2026,people,continuousIds:people,seed:w.identity.careerId+':2026:'+ADMISSIONS_POLICY});entrance=true;
  }
  for(const node of phases.filter(x=>x.date===date)){
   const portfolio=Object.fromEntries(ids.map(id=>[id,{courseTermIds:Object.values(s.terms).filter(t=>t.closed&&t.rows.some(r=>r.id===id)).map(t=>t.termId),activityOrders:[],personalHistoryOrders:[]}]));
   const o=apply({action:'entrance',node:node.kind,nodeId:node.id,date,policy:GENERAL_ENTRANCE_POLICY,people,continuousIds:people,sourceOrder:nodes.length+1,examDates:node.dates,...(node.kind==='application-review'?{portfolio}:{})});
   nodes.push([node.kind,date,o.changed?.length??0]);if(node.kind==='gsat-exam')assert(!Object.values(publicEntrance(s.entrance).students).some(p=>p.gsat?.subjectPerformance));
   if(node.kind==='gsat-release')for(const p of Object.values(publicEntrance(s.entrance).students))if(p.gsat?.published)published.set(p.personId,p.gsat.publishedAt);
  }
  for(const termId of terms)if(date===semester(termId,V).end)records[termId].final=mapRows(s,ids);
 }
 assert.equal(Object.keys(s.terms).length,6);assert(Object.values(s.terms).every(t=>t.closed));
 const compact=(r)=>Object.fromEntries(ids.map((id,i)=>[i+1,r[id]]));
 for(const r of Object.values(records)){r.initial=compact(r.initial);r.final=compact(r.final);}
 const rank5=schoolRanking(s,2026);
 const reviewed=s.terms['2029:spring'].review.outcomes;
 const graduateIds=reviewed.filter(x=>x.qualification.eligible).map(x=>x.personId);
 const continuation=adopted?postCareerContinuation(s,reviewed):null;
 const outcomes=new Map((continuation?.placements??postCareerPlacements(s.entrance,graduateIds)).map(o=>[o.personId,o]));
 const qualifications=new Map(reviewed.map(x=>[x.personId,x.qualification]));
 const entry=new Map(continuation?.eligibility.map(x=>[x.personId,x])??[]);
 const students=ids.map((id,i)=>{const p=publicEntrance(s.entrance).students[id];const {mocks,preparation,intent,route,confirmed,gsat,stars}=p??{};
 return {id:i+1,...adopted?{qualification:qualifications.get(id),universityEntry:entry.get(id)}:{},mock:mocks?.filter(x=>x.family==='gsat').map(x=>x.score),preparation,intent,route,confirmed:confirmed?.route,registered:!!gsat?.registered,sat:!!gsat?.examDate,flow:outcomes.get(id)?.flow??null,finalPlacement:outcomes.get(id)?.placement??null,gsat:gsat?.published?{...gsat}:null,stars:stars?.status,
 schoolRank:rank5.find(x=>x.personId===id)?.rank,schoolPopulation:rank5.length,graduate:s.terms['2029:spring'].review?.outcomes.find(x=>x.personId===id)?.qualification.eligible};});
 assert(students.every(x=>x.registered&&x.sat&&x.gsat?.published));
 assert(students.filter(x=>x.gsat).every(x=>Object.values(x.gsat.subjects).every(v=>Number.isInteger(v)&&v>=0&&v<=15)));
 paths.push({seed,seedIndex,difficulty,inputKey:exposureKey,elapsedMs:Math.round(performance.now()-begun),records,nodes,students,supportCounts,peerStateBytes:JSON.stringify(globalThis.__phase21ePeerState?.get(s)?[...globalThis.__phase21ePeerState.get(s).entries()]:[]).length,
 peerTermRanges:Object.values(peerRan).map(rows=>({count:rows.length,min:Math.min(...rows.map(r=>r[1])),max:Math.max(...rows.map(r=>r[1])),mean:mean(rows.map(r=>r[1]))})),
 peerRankDeltas:Object.values(peerRan).slice(1).flatMap((rows,i)=>{
  const rank=a=>new Map([...a].sort((x,y)=>y[1]-x[1]).map(([id,v],j,all)=>[id,1+all.findIndex(x=>x[1]===v)]));
  const prev=rank(Object.values(peerRan)[i]);
  return [...rank(rows)].flatMap(([id,value])=>prev.has(id)?[Math.abs(value-prev.get(id))]:[]);
 }),
 peerOverlap:Object.values(peerRan).slice(1).map((r,i)=>{const x=new Set(Object.values(peerRan)[i].map(v=>v[0]));return r.filter(v=>x.has(v[0])).length;})});
}
await writeFile(outputs,JSON.stringify({scenario:scenarios,elapsedMs:Math.round(performance.now()-start),node:process.version,rss:process.resourceUsage().maxRSS*1024,paths:paths.map(({inputKey,...p})=>p)})+'\n');
console.log(scenarios,paths.length,Math.round(performance.now()-start),outputs);
