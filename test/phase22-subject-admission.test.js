import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PROGRAMMES} from '../src/academics/admissions.js';
import {subjectAdmissionRules,subjectAdmissionGrades,firstStageSubjectOrder,secondStageSubjectMerit,selectSubjectApplicationAllocations} from '../src/academics/subject-admission-rules.js';
const spec=JSON.parse(readFileSync(new URL('../simulation/phase21e/final-approved-results.json',import.meta.url)));
const by=id=>PROGRAMMES.find(p=>p.id===id);
test('all 30 subject-admission policies match the approved compiled reference',()=>{
 assert.equal(Object.keys(spec.compiledAdmission).length,30);
 for(const p of PROGRAMMES){
  const {starsSecondFloor,...rules}=subjectAdmissionRules(p);
  const prior=spec.compiledAdmission[p.id];
  const {originalThreshold,...expected}=prior;
  assert.deepEqual(rules,expected);
  assert.equal(starsSecondFloor,(p.group===8?[9,11,12]:[3,4,7])[rules.tier]);
 }
});
test('Stars examines the second subject, not average, and is separate from technical admissions',()=>{
 const p=by('group1-tier2'),gsat={published:true,subjects:{國文:8,英文:7,社會:3}};
 assert.equal(subjectAdmissionGrades(p,gsat,'stars').passed,true);
 assert.equal(subjectAdmissionGrades(p,gsat).passed,false);
 assert.equal(subjectAdmissionGrades(p,{...gsat,published:false}),null);
 assert.equal(subjectAdmissionGrades(p,{published:true,subjects:{國文:8,英文:7,社會:null}}),null);
 assert.equal(subjectAdmissionGrades(p,{published:true,subjects:{國文:8,英文:7,社會:null}},'stars').passed,true);
});
test('original screen capacity × factor, with same-average and same-primary ties only',()=>{
 const p=by('group1-tier0'),gsat=(primary,mean)=>({published:true,subjects:{國文:primary,英文:mean,社會:mean}});
 const rows=[['A',9,8],['B',8,8],['C',7,8],['D',6,8],['E',6,8],['F',4,9],['G',4,5]].map(([personId,k,m])=>({personId,gsat:gsat(k,m)}));
 assert.deepEqual(firstStageSubjectOrder(p,rows).map(r=>r.personId),['A','B','C','D','E']);
 assert.throws(()=>firstStageSubjectOrder(p,[rows[0],rows[0]]),/duplicate/);
});
test('approved second stage preserves original integer cut and does not require technical interview',()=>{
 const p=by('technical-2'),gsat={published:true,subjects:{英文:9,數學A:9,自然:9}};
 assert.deepEqual(secondStageSubjectMerit(p,gsat,{review:80}),{merit:66,regular:true});
 assert.equal(subjectAdmissionRules(p).screenFloor,4);
 assert.equal(subjectAdmissionRules(by('group1-tier2')).meritFloor,70);
});
test('allocation honours rank, preferences and available seats; no consent or confirmation is invented',()=>{
 const programmes=['group1-tier0','group1-tier1'].map(by);
 const [a,b]=programmes.map(p=>p.id);
 const gsat={published:true,subjects:{國文:10,英文:10,社會:10}};
 const applicant=(id,m,preferences=[a,b])=>({personId:id,preferences,gsat,offers:programmes.map(p=>({id:id+'/'+p.id,programmeId:p.id,route:'application',publishedAt:'2029-05-31',status:'regular',merit:m}))});
 const rows=[applicant('B',85),applicant('A',85),applicant('C',83),applicant('missing',100,[]),{...applicant('other',98),confirmed:{}}];
 const before=structuredClone(rows);
 assert.deepEqual(selectSubjectApplicationAllocations(programmes,rows,{[b]:1}),[
  {personId:'A',offerId:'A/'+a,programmeId:a},{personId:'B',offerId:'B/'+b,programmeId:b}]);
 assert.deepEqual(rows,before);
});

test('22-C official admissions journal uses recorded subject grades for Stars and never invents a June continuation',async()=>{
 const {applyEntrance,GENERAL_ENTRANCE_POLICY,postCareerPlacements}=await import('../src/academics/admissions.js');
 const {emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS,createLearner}=await import('../src/academics/learning.js');
 const {createRandom}=await import('../src/numeric/random.js');
 const {GSAT_JOURNAL_POLICY}=await import('../src/academics/gsat-journal.js');
 const {GSAT_SUBJECTS}=await import('../src/academics/gsat-score.js');
 const s=emptyAcademics(2);s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const ids=['乙','甲'],peerIds=Array.from({length:398},(_,i)=>'匿名'+i);
 for(const [i,id] of ids.entries())s.students[id]=createLearner(createRandom(55+i),2,s.paths);
 for(const [j,termId] of ['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn'].entries())
  s.terms[termId]={termId,year:2026+Math.floor(j/2),grade:1+Math.floor(j/2),closed:true,rows:[],results:[
   ...ids.map((id,i)=>({id,average:99-i})),...peerIds.map(id=>({id,average:35})),
  ]};
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
  gsatPolicy:GSAT_JOURNAL_POLICY,people:ids,continuousIds:ids,seed:'22-c-stars'});
 for(const id of ids){
  const p=s.entrance.students[id];Object.assign(p,{intent:'university',graduationFlow:'education',group:1,secondaryGroup:1});
  p.gsat={published:true,registered:true,score:id==='乙'?0:100,results:Object.fromEntries(
   GSAT_SUBJECTS.map(k=>[k,{grade15:id==='乙'?10:k==='英文'?1:15}]))};
 }
 const run=(node,date,i)=>applyEntrance(s,{node,nodeId:node,date,sourceOrder:i,people:ids,continuousIds:ids});
 const school=structuredClone(s.terms);
 run('gsat-release','2029-02-26',3);
 const result=run('stars-nominate','2029-03-09',4);
 assert.equal(result.schoolCompetition.ranking.length,400);
 assert(result.schoolCompetition.ranking.every(r=>r.population===400&&r.termIds.length===5));
 assert.equal(s.entrance.students.乙.stars.status,'nominated');
 assert.equal(s.entrance.students.甲.stars,undefined,'missing second required grade cannot be overridden by a legacy index');
 run('stars-screen','2029-03-21',5);
 assert.equal(s.entrance.students.乙.confirmed.route,'stars');
 run('subject-register','2029-06-19',10);
 const recorded=postCareerPlacements(s.entrance,ids);
 assert.equal(recorded.length,1);
 assert.equal(recorded[0].personId,'乙');
 assert.equal(recorded[0].placement.source,'confirmed-offer');
 assert.deepEqual(s.terms,school);
});

test('22-C official applicant flow enforces subject-screen cap, separate technical weights and competition without duplicate seats',async()=>{
 const {applyEntrance,GENERAL_ENTRANCE_POLICY,PROGRAMMES,publicEntrance}=await import('../src/academics/admissions.js');
 const {emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS,createLearner}=await import('../src/academics/learning.js');
 const {createRandom}=await import('../src/numeric/random.js');
 const {GSAT_JOURNAL_POLICY}=await import('../src/academics/gsat-journal.js');
 const {GSAT_SUBJECTS}=await import('../src/academics/gsat-score.js');
 const s=emptyAcademics(2);s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const people=['甲','乙','丙','丁','戊','己','庚','四技'];
 for(const [i,id] of people.entries()){
  const l=s.students[id]=createLearner(createRandom(i+100),2,s.paths);
  for(const subject of Object.values(l.subjects))Object.assign(subject,{state:95,mastery:95,participation:95,attendance:95});
 }
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
  gsatPolicy:GSAT_JOURNAL_POLICY,people,continuousIds:people,seed:'22-c-screen'});
 for(const [i,id] of people.entries()){
  const p=s.entrance.students[id],tech=id==='四技';
  Object.assign(p,{intent:tech?'technical':'university',graduationFlow:'education',group:1,secondaryGroup:1});
  p.gsat={published:true,registered:true,score:0,results:Object.fromEntries(GSAT_SUBJECTS.map(k=>[k,{grade15:tech?14:15-i}]))};
 }
 const run=(node,date,i)=>applyEntrance(s,{node,nodeId:node,date,sourceOrder:i,people,continuousIds:people});
 run('application-register','2029-03-23',4);
 assert.equal(s.entrance.students.四技.applications.length,6);
 run('application-screen','2029-03-30',5);
 const accepted=people.filter(id=>s.entrance.students[id].applications.some(a=>a.programmeId==='group1-tier0'&&a.status==='screened'));
 assert.equal(accepted.length,4);
 run('application-review','2029-05-28',6);
 const tech=s.entrance.students.四技;
 assert.ok(tech.applications.some(a=>a.status==='reviewed'));
 assert(tech.applications.every(a=>a.interview===undefined));
 assert(tech.applications.every(a=>!('review' in publicEntrance(s.entrance).students.四技.applications.find(b=>b.programmeId===a.programmeId))));
 run('application-result','2029-05-31',7);
 const row=tech.applications.find(a=>a.programmeId==='technical-0'),offer=tech.offers.find(o=>o.programmeId===row.programmeId);
 assert.equal(offer.merit,Math.round(.7*(14*100/15)+.3*row.review));
 const allocated=run('application-allocation','2029-06-12',8);
 const byProgramme=new Map();
 for(const p of Object.values(s.entrance.students)){
  const match=p.offers.filter(o=>o.status==='allocated');
  assert(match.length<=1);
  for(const o of match)byProgramme.set(o.programmeId,(byProgramme.get(o.programmeId)??0)+1);
  if(match.length)assert(allocated.results.some(r=>r.personId===p.personId&&r.allocation===match[0].id));
 }
 assert(byProgramme.size>0&&[...byProgramme].every(([id,n])=>n<=PROGRAMMES.find(c=>c.id===id).capacity));
 run('application-confirm','2029-06-14',9);
 assert(Object.values(s.entrance.students).every(p=>p.offers.filter(o=>o.status==='confirmed').length<=1));
});
