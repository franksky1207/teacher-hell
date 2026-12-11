import test from 'node:test';
import assert from 'node:assert/strict';
import {SUBJECT_MAP,exam,programmePolicy,simulateDistribution,to60} from './subject-distribution-study.mjs';
const school=Object.fromEntries([...new Set(Object.values(SUBJECT_MAP))].map(k=>[k,{mastery:75,state:75,participation:75,attendance:75}]));
const p=(id,extra={})=>({personId:id,group:1,secondaryGroup:2,intent:'university',graduationFlow:'education',preparation:75,academicSubjects:school,gsat:{published:true,registered:true,score:55,subjectPerformance:{國文:55,英文:55}},subject:{registered:true,distributionProgrammeIds:['group1-tier0']},eligibility:{educationEligibility:'high-school-diploma',secondarySchool:{graduated:true}},...extra});
const run=(...students)=>simulateDistribution([{seed:11,students}]).cohorts[0];
test('exam measures only the eight published subjects, keyed once per student and subject',()=>{
 const names=Object.keys(SUBJECT_MAP);assert.equal(names.length,8);assert.deepEqual(Object.keys(exam(11,p('a'),[...names,'國文','英文','不存在'])),names);
 const a=exam(11,p('a'),names),b=exam(11,p('a'),names.reverse());assert.deepEqual(a,b);
 assert.ok(Object.values(a).every(x=>x.raw>=50&&x.raw<=60&&x.grade>=0&&x.grade<=60));
 assert.equal(to60(0,1.5),0);assert.equal(to60(100,1.5),60);assert.equal(to60(undefined,1.5),null);
 assert.ok(programmePolicy.filter(c=>c.assess).every(c=>c.assess.length>=3&&c.assess.length<=5&&c.assess.some(([s])=>s in SUBJECT_MAP)));
});
test('missing exam is distinct from registered absence; neither fabricates a score',()=>{
 const absent=p('absent',{subject:{registered:true,distributionProgrammeIds:['group1-tier0'],registeredSubjects:['歷史','地理'],absentSubjects:['歷史']}});
 const missed=p('missed',{subject:{registered:true,distributionProgrammeIds:['group1-tier0'],registeredSubjects:['地理']}});
 const result=new Map(run(absent,missed).entries.map(x=>[x.id,x]));
 assert.equal(result.get('absent').julyExam.歷史.grade,0);assert.equal(result.get('absent').julyExam.歷史.status,'absent-registered');
 assert.equal(result.get('missed').julyExam.歷史,undefined);assert.equal(result.get('missed').confirmation,null);
});
test('one assignment within portfolio and capacity, deterministic under input reorder',()=>{
 const xs=[p('a'),p('b'),p('c')];const a=run(...xs);assert.deepEqual(a,run(...xs.reverse()));
 assert.equal(a.counts['distribution-admitted'],1);assert.equal(a.counts['eligible-unplaced'],2);
 assert.equal(a.entries.find(x=>x.confirmation).confirmation.programmeId,'group1-tier0');
});
test('earlier confirmed, employment, unregistered, protection, illegal qualifications are not redistributed',()=>{
 const earlier=p('prior',{confirmed:{route:'stars'},placement:{route:'stars',programmeId:'group1-tier0',source:'confirmed-offer'}});earlier.eligibility.admission={routeEligibility:'confirmed'};
 const protection={route:'post-career-placement',source:'guaranteed-continuation',programmeId:'technical-0'};
 const bad=p('bad',{placement:protection,eligibility:{educationEligibility:'not-established'}});
 const t=run(earlier,p('employed',{graduationFlow:'employment'}),p('unregistered',{subject:null}),p('protected',{subject:null,placement:protection}),bad);
 assert.deepEqual(t.entries.map(x=>x.outcome),['eligibility-undetermined','employment','earlier-confirmed','internal-protection','eligible-unplaced']);
 assert.ok(t.entries.every(x=>x.julyExam===null&&x.confirmation===null));
});
test('unmodelled skills and technology remain separate; medicine requires listening record',()=>{
 const xs=[p('arts',{group:4,secondaryGroup:5,subject:{registered:true}}),p('tech',{intent:'technical'}),
  p('med',{group:8,secondaryGroup:8,subject:{registered:true}})];
 const a=run(...xs);assert.ok(a.entries.every(x=>x.outcome==='eligible-unplaced'&&!x.julyExam));
 const med=p('med',{group:8,secondaryGroup:8,subject:{registered:true},listening:{published:true,level:'A'}});
 assert.equal(run(med).entries[0].julyExam.生物.status,'present');
});
