import assert from 'node:assert/strict';
import test from 'node:test';
import {applyEntrance,publicEntrance,GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY} from '../src/academics/admissions.js';
import {GSAT_JOURNAL_POLICY} from '../src/academics/gsat-journal.js';
import {GENERAL_HIGH_SCHOOL_PATHS,emptyAcademics,createLearner} from '../src/academics/learning.js';
import {bestPublishedListening,listeningForAdmissions,SECOND_LISTENING_POLICY} from '../src/academics/listening.js';
import {admissionCalendar,SECOND_LISTENING_DATE,SECOND_LISTENING_RELEASE} from '../src/calendar/admissions.js';
import {calendarDay,SENIOR_CALENDAR_VERSION,THREE_YEAR} from "../src/calendar/calendar.js";
import {entranceInput,nextEntranceOperations} from "../src/runtime/entrance.js";
import {createRandom} from '../src/numeric/random.js';
import {distributionPrequalification} from "../src/academics/distribution-score.js";
const firstDate='2028-10-31';
const mark=(level,publishedAt=firstDate)=>({level,published:true,publishedAt});

for(const [first,second,expected] of [
 ['A','B','A'],['B','A','A'],['C','B','B'],['F','C','C'],['B','B','B'],['A',null,'A'],
 [null,'B','B'],[null,null,null],[null,'F','F'],['C','pending','C'],['B','absent','B'],
 [null,'absent',null],[null,'pending',null],
]){
 test(`listening best: ${first}/${second} → ${expected}`,()=>{
  const p={listening:first&&mark(first),listeningSecond:second==='pending'?{published:false,sealedScore:100}:
   second==='absent'?{status:'absent'}:second&&mark(second,SECOND_LISTENING_RELEASE)};
  const result=bestPublishedListening(p);
  assert.equal(result?.level??null,expected);
  assert.equal(bestPublishedListening(p,'2028-12-28')?.level??null,first);
  if(p.listeningSecond)assert.equal(listeningForAdmissions(p)?.level??null,expected);
 });
}

function fixture(){
 const s=emptyAcademics(2);s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const rng=createRandom(12);
 for(const key of ['first-only','both','second-only','neither'])s.students[key]=createLearner(rng,2,s.paths);
 const people=Object.keys(s.students);
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
  gsatPolicy:GSAT_JOURNAL_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,people,continuousIds:people,seed:'p28-listening-test'});
 return s;
}
const input=(node,date,people,sourceOrder,listeningPolicy)=>({node,nodeId:node,date,sourceOrder,people,continuousIds:people,...(listeningPolicy?{listeningPolicy}:{})});
test('two official sitters remain separate, publication works across roster changes, and leaves shared RNG unchanged',()=>{
 const s=fixture(),first=['both','first-only'],second=['both','second-only'];
 applyEntrance(s,input('listening-exam','2028-10-21',first,10));
 applyEntrance(s,input('listening-release',firstDate,first,20));
 const e=s.entrance,original=structuredClone(e.students.both.listening),originalRng=structuredClone(e.random);
 for(const id of second){s.students[id].subjects.英文.mastery=100;e.students[id].preparation=100;}
 const secondInput=input('listening-exam-second',SECOND_LISTENING_DATE,second,30,SECOND_LISTENING_POLICY);
 const clone=structuredClone(s);
 const result=applyEntrance(s,secondInput);
 assert.deepEqual(applyEntrance(clone,secondInput),result);
 assert.deepEqual(result.participation.listening.sort(),second);
 assert.throws(()=>applyEntrance(s,secondInput),/duplicate/);
 assert.deepEqual(e.students.both.listening,original);
 assert.deepEqual(e.random,originalRng);
 assert.equal(e.students['first-only'].listeningSecond,undefined);
 assert.equal(e.students.neither.listeningSecond,undefined);
 const before=publicEntrance(e).students;
 assert.deepEqual(before.both.listening,original);
 assert.equal(before.both.listeningSecond.sealedScore,undefined);
 assert.equal(before.both.listeningSecond.level,undefined);
 assert.equal(before['second-only'].bestListeningLevel,null);
 const release=input('listening-release-second',SECOND_LISTENING_RELEASE,['both','first-only','neither'],40,SECOND_LISTENING_POLICY);
 applyEntrance(s,release);
 assert.throws(()=>applyEntrance(s,release),/duplicate/);
 assert.equal(publicEntrance(e).students['second-only'].bestListeningLevel,'A');
 assert.equal(publicEntrance(e).students['second-only'].listeningSecond.publishedAt,SECOND_LISTENING_RELEASE);
 assert.deepEqual(e.students.both.listening,original);
 assert.deepEqual(e.random,originalRng);
 assert.equal(e.students.both.listeningSecond.sealedScore,undefined);
});

test('legacy milestone remains a no-score event and cannot authorize a new release',()=>{
 const s=fixture(),people=Object.keys(s.students),old=input('listening-exam-second',SECOND_LISTENING_DATE,people,30);
 const first=structuredClone(s.entrance.students.both.listening);
 applyEntrance(s,old);
 assert.deepEqual(s.entrance.students.both.listening,first);
 assert.equal(s.entrance.students.both.listeningSecond,undefined);
 assert.throws(()=>applyEntrance(s,input('listening-release-second',SECOND_LISTENING_RELEASE,people,40,SECOND_LISTENING_POLICY)),/milestone/);
});
test('fixed calendar offers opt-in release without moving any existing date',()=>{
 const old=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
 const updated=admissionCalendar(2026,SENIOR_CALENDAR_VERSION,{secondListening:true});
 assert.deepEqual(updated.filter(n=>n.id!=='listening-release-second'),old);
 assert.equal(updated.find(n=>n.id==='listening-release-second').date,SECOND_LISTENING_RELEASE);
 const s=fixture(),people=Object.keys(s.students);
 assert.throws(()=>applyEntrance(s,input('listening-exam-second',SECOND_LISTENING_DATE,people,0,SECOND_LISTENING_POLICY)),/milestone/);
 assert.throws(()=>applyEntrance(s,input('listening-exam-second',SECOND_LISTENING_DATE,people,30,'garbage')),/milestone/);
});

test('group-8 Stars, application and distribution all use the same published listening gate',()=>{
 const gsatMarks=Object.fromEntries(['國文','英文','數學A','數學B','社會','自然']
  .map(name=>[name,{grade15:15,grade60:60,raw:100,rawMax:100,status:'present'}]));
 for(const [label,first,second,passes] of [
  ['improved','C',mark('A',SECOND_LISTENING_RELEASE),true],
  ['declined','A',mark('C',SECOND_LISTENING_RELEASE),true],
  ['sealed','C',{published:false,sealedScore:100},false],
 ]){
  const s=fixture(),people=['both','first-only','second-only','neither'],p=s.entrance.students.both;
  Object.assign(p,{intent:'university',group:8,secondaryGroup:8,continuous:true,
   gsat:{registered:true,published:true,score:100,results:gsatMarks},listening:mark(first),listeningSecond:second});
  for(const [i,termId] of ['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn'].entries()){
   s.terms[termId]={termId,year:2026+Math.floor(i/2),grade:1+Math.floor(i/2),closed:true,
    results:people.map((id,j)=>({id,average:100-j*10}))};
  }
  const stars=structuredClone(s);
  applyEntrance(stars,input('stars-nominate','2029-03-05',people,50));
  assert.equal(stars.entrance.students.both.stars?.group===8,passes,label+' Stars');
  applyEntrance(s,input('application-register','2029-03-23',people,55));
  assert.equal(p.applications.some(a=>a.programmeId.startsWith('group8')),passes,label+' application');
  assert.equal(Boolean(distributionPrequalification('group8-tier0',{
   gsat:{published:true,subjects:gsatMarks},listening:listeningForAdmissions(p)
  })),passes,label+' distribution');
 }
});

test('runtime bridge requires the exact day-completion receipt, and reconstructs legacy input without the new marker',()=>{
 // Controlled registry/journal boundary fixture. The reducer tests above
 // cover output; this probe never claims a played V3 history.
 const s=fixture();
 const enrollments=['both','second-only'].map(id=>({
  id:'enrollment:'+id,personId:id,classId:'class:1',from:'2026-07-20',until:null,
 }));
 const byDate=(date,finished)=>{const slotId=calendarDay(date,3,SENIOR_CALENDAR_VERSION).slots.at(-1).id;
  return {position:{date,slotId},numeric:{evolution:{world:{registry:{
   academicYear:2028,cohortStart:2026,homeClassId:'class:1',classes:{'class:1':{cohortStart:2026}},enrollments,
  }}}},extensions:{'teacher-hell/world':{plan:{validation:'fixed-calendar-v2',startYear:2026,career:{version:2,mode:THREE_YEAR,backgroundSeed:1,difficulty:'normal'},calendarVersion:SENIOR_CALENDAR_VERSION},
   facts:[],history:finished?[{type:'slot-complete',at:{date,slotId},order:40}]:[]}}};
 };
 const sitting=byDate(SECOND_LISTENING_DATE,true);
 const op=nextEntranceOperations(sitting,s).find(op=>op.node==='listening-exam-second');
 assert.ok(op);
 assert.throws(()=>entranceInput(byDate('2028-12-15',true),op,s),/admissions calendar mismatch/);
 assert.throws(()=>entranceInput(byDate(SECOND_LISTENING_DATE,false),op,s),/actual completed day/);
 assert.deepEqual(entranceInput(sitting,op,s,{useSecondListening:false}).people,['both','second-only']);
 assert.equal(entranceInput(sitting,op,s,{useSecondListening:false}).listeningPolicy,undefined);
 const published=byDate(SECOND_LISTENING_RELEASE,true);
 assert.ok(!nextEntranceOperations(published,s).some(op=>op.node==='listening-release-second'));
 const verified=entranceInput(sitting,op,s);
 assert.equal(verified.listeningPolicy,SECOND_LISTENING_POLICY);
 assert.equal(verified.sourceOrder,40);
 applyEntrance(s,verified);
 published.extensions['teacher-hell/world'].history[0].order=51;
 const release=nextEntranceOperations(published,s).find(op=>op.node==='listening-release-second');
 assert.ok(release);
 assert.throws(()=>entranceInput(byDate('2028-12-28',true),release,s),/admissions calendar mismatch/);
 const receipt=entranceInput(published,release,s);assert.equal(receipt.sourceOrder,51);
 applyEntrance(s,receipt);
 assert.ok(!nextEntranceOperations(published,s).some(op=>op.node==='listening-release-second'));
});

test('no published listening is not a prerequisite for a group-1 programme',()=>{
 const s=fixture(),people=['both','first-only','second-only','neither'],p=s.entrance.students.both;
 const gsatMarks=Object.fromEntries(['國文','英文','數學A','數學B','社會','自然']
  .map(name=>[name,{grade15:15,grade60:60,raw:100,rawMax:100,status:'present'}]));
 Object.assign(p,{intent:'university',group:1,secondaryGroup:1,continuous:true,
  gsat:{registered:true,published:true,score:100,results:gsatMarks},listeningSecond:{published:false,sealedScore:100}});
 for(const [i,termId] of ['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn'].entries()){
  s.terms[termId]={termId,year:2026+Math.floor(i/2),grade:1+Math.floor(i/2),closed:true,
   results:people.map((id,j)=>({id,average:100-j*10}))};
 }
 assert.equal(listeningForAdmissions(p),undefined);
 const stars=structuredClone(s);
 applyEntrance(stars,input('stars-nominate','2029-03-09',people,50));
 assert.equal(stars.entrance.students.both.stars?.group,1);
 applyEntrance(s,input('application-register','2029-03-23',people,55));
 assert.ok(p.applications.some(a=>a.programmeId.startsWith('group1')));
 assert.ok(distributionPrequalification('group1-tier0',{
  gsat:{published:true,subjects:gsatMarks},listening:listeningForAdmissions(p),
 }));
});

test('second listening eligibility excludes a work-bound or already-confirmed pupil without replacing first results',()=>{
 const s=fixture(),people=['both','first-only','second-only','neither'];
 applyEntrance(s,input('listening-exam','2028-10-21',people,10));
 applyEntrance(s,input('listening-release',firstDate,people,20));
 const profiles=s.entrance.students;
 profiles['first-only'].intent='work';
 profiles.neither.confirmed={route:'special'};
 const old=Object.fromEntries(people.map(id=>[id,structuredClone(profiles[id].listening)]));
 const receipt=applyEntrance(s,input('listening-exam-second',SECOND_LISTENING_DATE,people,30,SECOND_LISTENING_POLICY));
 assert.deepEqual([...receipt.participation.listening].sort(),['both','second-only']);
 assert.equal(profiles['first-only'].listeningSecond,undefined);
 assert.equal(profiles.neither.listeningSecond,undefined);
 applyEntrance(s,input('listening-release-second',SECOND_LISTENING_RELEASE,people,40,SECOND_LISTENING_POLICY));
 assert.deepEqual(Object.fromEntries(people.map(id=>[id,profiles[id].listening])),old);
});
