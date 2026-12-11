// Execute with --import ./simulation/phase21e/admission-replay-preload.mjs.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {applyEntrance,postCareerContinuation,PROGRAMMES} from '../../src/academics/admissions.js';
import {policy,tierOf} from './admission-policy.mjs';
import {gsatGrade} from './final-approved-model.mjs';
const [capture,previousLive,previousC,out]=process.argv.slice(2);
const read=path=>JSON.parse(readFileSync(path));
const cohorts=read(capture);
const finalSpec=process.env.FINAL_SPEC==='1';
const rescore=process.env.SIX_SCORES?read(process.env.SIX_SCORES):null;
const gradeWidths=rescore?read(new URL('./ceec-111-115.json',import.meta.url)):null;
const makeExam=(gsat,s)=>{
 const g=Object.fromEntries(gradeWidths.subjects.map((k,i)=>[k,finalSpec?gsatGrade(s[k],k):Math.min(15,Math.ceil(s[k]/gradeWidths.normalizedMean[i]))]));
 assert(Object.values(s).every(v=>Number.isFinite(v)&&v>=0&&v<=100));
 return {...gsat,subjectPerformance:s,subjects:g,score:Math.round(Object.values(s).reduce((a,b)=>a+b,0)/6)};
};
const exports={};
const control=Object.fromEntries([['live',previousLive],['C',previousC]].map(([m,p])=>[m,new Map(read(p).paths.filter(x=>!x.sharedReplay).map(x=>[x.seed,x.students]))]));
const seeds=Object.keys(cohorts).map(Number).sort((a,b)=>a-b);
assert.equal(seeds.length,4);
const by=new Map(PROGRAMMES.map(c=>[c.id,c]));
assert(!finalSpec||rescore,'final replay requires frozen audited score input');
const modes=finalSpec?[['new-C-final-approved','subjects','C']]:rescore?[['old-C-subjects','subjects','C'],['new-C-subjects','subjects','C'],['new-C-micro','subjects','C']]:[['live-original',null,'live'],['C-original',null,'C'],['C-original-keyed','control','C'],['C-strata','strata','C'],['C-subjects','subjects','C']];
const elapsed=performance.now(),summaries={};
const ensure=(o,k,v={})=>o[k]??=v;
const count=(o,k)=>o[k]=(o[k]??0)+1;
const routeOf=a=>['stars','stars8'].includes(a)?'stars':a;
function update(s,phase,c,band){
 const route=c;
 count(ensure(s,route),phase);count(ensure(ensure(s,'byCGradeBand'),band)[route]??=Object.create(null),phase);
}
for(const [name,rule,exam] of modes){
 globalThis.__admissionMode=rule;
 globalThis.__admissionTuning=name==='new-C-micro'?'six-micro-v1':null;
 const regrade=rescore&&name.startsWith('new-C');
 if(rescore)exports[name]={cohorts:[]};
 const start=performance.now(),sums={tierAllocation:{},programmes:{},seedCounts:{},unchangedQualifications:0};
 const capturedKeyed={}, examAudit=new Map();
 for(const seed of seeds){
  const co=cohorts[seed], entrance=structuredClone(co.start);
  assert.equal(co.ids.length,40);
  assert.equal(new Set(co.ids).size,40);
  const original=control[exam].get(seed),comparison=control.C.get(seed);
  const nominated=new Set(),starScreened=new Set();
  const attempts={grades:{},cohortRankingSize:0,appChoices:0,final:0,eligibleUndetermined:0};
  const setFinal=new Set(),fixedGrades=new Map();
  for(const [i,id] of co.ids.entries()){
   const p=entrance.students[id];
   if(exam==='live')p.gsat=structuredClone(original[i].gsat);
   else assert.deepEqual(p.gsat,original[i].gsat);
   if(regrade)p.gsat=makeExam(p.gsat,rescore[seed][id]);
   examAudit.set(id,structuredClone(p.gsat));
   assert.deepEqual(Object.values(p.gsat.subjects).map(g=>[Number.isInteger(g),g>=0&&g<=15]),Array(6).fill([true,true]));
   const g=Object.values(comparison[i].gsat.subjects).reduce((a,b)=>a+b,0)/6, band=g<7?'low:avg<7':g<10?'mid:7≤avg<10':'high:avg≥10';
   fixedGrades.set(id,band);count(attempts.grades,band);
  }
  const pending=new Set(),programmeStages={};
  for(const {i,students,terms} of co.steps){
   const state={entrance,students,terms};
   applyEntrance(state,i);
   if(i.node==='stars-nominate'){
    attempts.cohortRankingSize=entrance.ranking.length;assert.equal(entrance.ranking.length,400);
    for(const p of Object.values(entrance.students))if(p.stars)nominated.add(p.personId);
   }
   if(i.node==='stars-screen')for(const p of Object.values(entrance.students))if(p.stars&&p.stars.status!=='rejected')starScreened.add(p.personId);
   if(i.node==='application-register')attempts.appChoices=Object.values(entrance.students).reduce((a,p)=>a+p.applications.length,0);
   if(i.node==='application-review'&&rule)for(const p of Object.values(entrance.students))for(const a of p.applications)if(a.reviewedAt){
    const key=[seed,p.personId,a.programmeId].join('|'),value=[a.review,a.interview];
    capturedKeyed[key]=value;
    const old=globalThis.__keyedEvidence?.[key];
    if(old)assert.deepEqual(value,old,'common applicant/programme changed assessment result');
   }
   if(i.node==='subject-register')for(const p of Object.values(entrance.students))if(p.subject?.registered){
    assert.equal(p.subject.officialScore,null);assert.equal(p.subject.distribution,null);pending.add(p.personId);
   }
  }
  if(rule==='subjects')for(const c of PROGRAMMES){
   const placed=Object.values(entrance.students).filter(p=>p.confirmed?.programmeId===c.id&&['application','technical'].includes(p.confirmed.route));
   assert(placed.length<=c.capacity,'actual confirmed applicants exceeded the application capacity');
  }
  const cont=postCareerContinuation({entrance,terms:co.endTerms},co.reviewed);
  const placements=new Map(cont.placements.map(row=>[row.personId,row]));
  assert.equal(placements.size,cont.placements.length);
  const eligibility=new Map(cont.eligibility.map(row=>[row.personId,row]));
  for(const [j,id] of co.ids.entries()){
   const p=entrance.students[id],placement=placements.get(id),band=fixedGrades.get(id);
   assert.deepEqual(p.gsat,examAudit.get(id),'replay must not change exam');
   if(!rule){assert.deepEqual(placement?.placement??null,original[j].finalPlacement,'exact control terminal placement');
    assert.equal(p.confirmed?.route,original[j].confirmed,'exact control formal confirmation');}
   assert.equal(eligibility.get(id).secondarySchool.graduated,original[j].graduate);
   sums.unchangedQualifications++;
   if(nominated.has(id))update(sums,'registered','stars',band);
   if(starScreened.has(id))update(sums,'screened','stars',band);
   if(p.stars?.status==='admitted')update(sums,'offered','stars',band);
   if(p.special)update(sums,'registered','special',band);
   if(p.offers.some(o=>o.route==='special'&&o.publishedStatus==='regular'))update(sums,'offered','special',band);
   for(const route of ['application','technical']){
    const rows=p.applications.filter(a=>a.route===route);
    if(rows.length)update(sums,'registered',route,band);
    if(rows.some(a=>a.reviewedAt))update(sums,'screened',route,band);
    if(p.offers.some(o=>o.route===route&&o.publishedStatus==='regular'))update(sums,'offered',route,band);
    if(p.offers.some(o=>o.route===route&&o.publishedStatus==='waitlist'))update(sums,'waitlisted',route,band);
   }
   if(pending.has(id))update(sums,'registeredPending','distribution',band);
   if(p.confirmed)update(sums,'confirmed',routeOf(p.confirmed.route),band);
   for(const a of p.applications){
    const v=ensure(ensure(sums,'programmeStages'),a.programmeId);
    count(v,'registered');if(a.reviewedAt)count(v,'screened');
    const o=p.offers.find(o=>o.programmeId===a.programmeId&&o.route===a.route);
    if(o)count(v,o.publishedStatus);
    if(p.confirmed?.programmeId===a.programmeId)count(v,'confirmed');
   }
   const route=routeOf(placement?.placement?.route??(placement?.flow==='employment'?'employment':'undetermined'));
   assert(!setFinal.has(id));setFinal.add(id);count(attempts,route);
   update(sums,'final',route,band);
   if(route==='undetermined'&&eligibility.get(id).educationEligibility!=='not-established')attempts.eligibleUndetermined++;
   if(placement?.placement){
    const c=by.get(placement.placement.programmeId);
    count(ensure(sums.tierAllocation,route),tierOf(c));
    count(ensure(sums.programmes,route),c.id);
   }
  }
  for(const [k,v] of Object.entries(attempts))if(typeof v==='number'&&!['cohortRankingSize','appChoices','final','eligibleUndetermined'].includes(k))attempts.final+=v;
  assert.equal(attempts.final,40);
  sums.seedCounts[seed]=attempts;
  if(rescore)exports[name].cohorts.push({seed,students:co.ids.map((id,i)=>{
   const p=entrance.students[id], placement=placements.get(id)?.placement??null;
   return {personId:id,gsat:p.gsat,subject:p.subject??null,preparation:p.preparation,
    intent:p.intent,group:p.group,secondaryGroup:p.secondaryGroup,graduationFlow:p.graduationFlow,
    confirmed:p.confirmed??null,listening:p.listening??null,skills:p.skills??null,academicSubjects:co.steps.at(-1).students[id].subjects,
    eligibility:eligibility.get(id),placement,band:fixedGrades.get(id)};
  })});
 }
 if(rule==='control'||name==='old-C-subjects')globalThis.__keyedEvidence=capturedKeyed;
 else if(rule)sums.keyedComparisonsAgainstControl=Object.keys(capturedKeyed).filter(k=>Object.hasOwn(globalThis.__keyedEvidence??{},k)).length;
 assert.equal(sums.unchangedQualifications,160);
 sums.elapsedMs=Math.round(performance.now()-start);
 summaries[name]=sums;
}
writeFileSync(out,JSON.stringify({seeds,n:160,elapsedMs:Math.round(performance.now()-elapsed),programmes:PROGRAMMES.map(c=>({id:c.id,kind:c.kind,group:c.group,originalThreshold:c.threshold,originalInterviewThreshold:c.interviewThreshold,...policy(c)})),models:summaries},null,2)+'\n');
if(rescore)writeFileSync(process.env.SIX_EXPORT,JSON.stringify(exports));
console.log(modes.length+' matched admission replays, 160 students each; per-case academic/GSAT invariants verified');
