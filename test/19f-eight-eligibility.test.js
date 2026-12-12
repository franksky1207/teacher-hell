import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assessmentCalendar,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {admissionCalendar,ADMISSIONS_POLICY} from '../src/calendar/admissions.js';
import {createRandom} from '../src/numeric/random.js';
import {addDays} from '../src/calendar/civil.js';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS,buildTgCareerEligibility,samePublishedGsatLevels,
 tgApplicationInterviewPhase,tgExamRankImproved} from '../src/runtime/tg-eligibility.js';

const version=SENIOR_CALENDAR_VERSION;
const caregiverIds=['T6-013','T6-035','T6-039','T6-101','T6-105','T6-144'];
const targets=new Set([...caregiverIds,'T6-015','G0904']);
const sha=text=>createHash('sha256').update(text).digest('hex');
const rule=id=>TG_ACTIVE_QUALIFICATIONS[id];
const role=id=>rule(id).roles[0];
test('the eight revised active rules leave 2,392 eligibility rules unchanged, with approved story pins',()=>{
 assert.equal(Object.keys(TG_ACTIVE_QUALIFICATIONS).length,2400);
 const unaffected=Object.entries(TG_ACTIVE_QUALIFICATIONS).filter(([id])=>!targets.has(id))
  .sort(([a],[b])=>a.localeCompare(b));
 assert.equal(unaffected.length,2392);
 // G1752's approved content migration refreshed story pins, not the rules.
 // This digest is from the original 19-F baseline with only the pins removed.
 const rules=unaffected.map(([id,{sha256,...qualification}])=>[id,qualification]);
 assert.equal(sha(JSON.stringify(rules)),'3586fca638fd5326d88f90ca3fd8c2548b230e632b39a9eb86200c9b93d13aa6');
 const optIns=Object.entries(TG_ACTIVE_QUALIFICATIONS).filter(([,q])=>q.roles.some(r=>r.contactPriority==='any-legal')).map(([id])=>id);
 assert.deepEqual(optIns,caregiverIds);
 for(const id of Object.keys(TG_ACTIVE_QUALIFICATIONS))
  assert.equal(rule(id).sha256,tgCareerStory(id).sha256,id);
});

test('T6-015 compares each of six published official grade points with the legitimate bounded tolerance',()=>{
 const result=()=>({published:true,subjects:{國文:8,英文:6,數學A:6,數學B:10,社會:9,自然:7}});
 const a=result(),b=result(),check=rule('T6-015').checks.find(c=>c.kind==='gsat-published-levels-match');
 assert.equal(check.maximumDifference,2);
 assert.notEqual(check.role,check.other);
 const match=()=>samePublishedGsatLevels(a,b,check.maximumDifference);
 assert.equal(match(),true);
 for(const [i,key] of Object.keys(b.subjects).entries())b.subjects[key]+=i%2===0?2:-2;
 assert.equal(match(),true);
 assert.equal(samePublishedGsatLevels(a,b),false,'no tolerance is implied for other callers');
 b.subjects['英文']=3;assert.equal(match(),false);
 b.subjects['英文']=4;delete b.subjects['自然'];assert.equal(match(),false);
 b.subjects['自然']=7;b.published=false;assert.equal(match(),false);
 b.published=true;b.subjects['國文']='8';assert.equal(match(),false);
});

test('G0904 verifies actual consecutive posted and comparable records: either rank by five',()=>{
 const termId='2026:autumn',policy=assessmentCalendar(termId,1,version);
 const day=policy.examPublications.find(p=>p.round===2).date, q=rule('G0904').checks[0];
 assert.deepEqual(q,{kind:'exam-rank-improved',role:'student_a',minimum:5,comparison:'either'});
 const row=(id,classId,average,subject='國文')=>({id,classId,marks:{[subject]:average},average});
 const mark=(round,classAbove,gradeOnlyAbove,subject='國文')=>({round,marks:[
  row('a','home',70,subject),...Array.from({length:12},(_,i)=>row('c'+i,'home',i<classAbove?80:60)),
  ...Array.from({length:12},(_,i)=>row('o'+i,'other',i<gradeOnlyAbove?80:60))
 ]});
 const go=(after,options={})=>{
  const t={termId,grade:1,assessments:[mark(1,8,8),...(options.missing?[]:[after])]};
  return tgExamRankImproved({grade:1,date:options.date??day},version,t,'home','a',q.minimum,
   options.enrolled??'2026-08-25',options.comparison??q.comparison);
 };
 assert.equal(go(mark(2,3,12)),true,'class only: +5 versus grade +1');
 assert.equal(go(mark(2,7,4)),true,'grade only: +5 versus class +1');
 assert.equal(go(mark(2,3,8)),true,'both');
 assert.equal(go(mark(2,4,8)),false,'neither');
 assert.equal(go(mark(2,3,8),{missing:true}),false,'missing recent recorded round');
 assert.equal(go(mark(2,3,8),{date:addDays(day,-1)}),false,'not yet officially posted');
 assert.equal(go(mark(2,3,8,'數學')),false,'different subject sets');
 assert.equal(go(mark(2,3,8),{enrolled:'2026-11-01'}),false,'not the same enrollment');
 assert.equal(go(mark(2,3,12),{comparison:'both'}),false,'unrelated default both comparison unchanged');
});

test('T6-101/T6-105 require a published first-stage pass and source-compatible private scene phases',()=>{
 const nodes=admissionCalendar(2026,version);
 const registered=nodes.find(n=>n.kind==='application-register');
 const screened=nodes.find(n=>n.kind==='application-screen');
 const application={programmeId:'group1-tier0',route:'application',status:'screened',screenedAt:screened.date};
 const e={cohort:2026,completed:[registered,screened],students:{a:{joinedAt:'2028-07-20',applications:[application]}}};
 const check=id=>rule(id).checks[0];
 const go=(id,w=e,date='2029-05-24')=>tgApplicationInterviewPhase(w,'a',date,version,check(id).phase);
 assert.equal(go('T6-101'),true);
 assert.equal(go('T6-105'),true,'the reviewed opening supplies completed individual interview, not a fabricated school record');
 for(const id of ['T6-101','T6-105']){
  assert.equal(go(id,{...e,completed:[registered]}),false,'unpublished');
  assert.equal(go(id,e,'2029-05-13'),false,'outside canonical interview window');
  assert.equal(go(id,e,'2029-05-31'),false,'official release day');
  const refused=structuredClone(e);refused.students.a.applications[0].status='rejected';
  assert.equal(go(id,refused),false,'no passage to second stage');
  const released=structuredClone(e);released.students.a.applications[0].publishedAt='2029-05-24';
  assert.equal(go(id,released),false,'known result publication excludes both');
 }
 const reviewed=structuredClone(e);Object.assign(reviewed.students.a.applications[0],{status:'reviewed',reviewedAt:'2029-05-23'});
 assert.equal(go('T6-101',reviewed),false,'known completed interview contradicts preparation');
 assert.equal(go('T6-105',reviewed),true);
 const wrongDate=structuredClone(e);wrongDate.students.a.applications[0].screenedAt='2029-03-29';
 assert.equal(go('T6-105',wrongDate),false);
});

function homeWorld(date){
 return {identity:{playerId:'teacher'},position:{date,slotId:'early'},numeric:{evolution:{world:{
  people:{a:{kind:'student',familyId:'fa'},b:{kind:'student',familyId:'fb'},c:{kind:'student',familyId:'fc'},
   pa:{kind:'caregiver',familyId:'fa'},pb:{kind:'caregiver',familyId:'fa'},ga:{kind:'caregiver',familyId:'fb'},
   po:{kind:'caregiver',familyId:'fc'},mismatch:{kind:'caregiver',familyId:'fc'},stranger:{kind:'other',familyId:'fa'}},
  families:{fa:{},fb:{},fc:{}},
  careLinks:[{caregiverId:'pa',studentId:'a'},{caregiverId:'pb',studentId:'a'},{caregiverId:'ga',studentId:'b'},
   {caregiverId:'po',studentId:'c'},{caregiverId:'mismatch',studentId:'a'},{caregiverId:'stranger',studentId:'a'}],
  registry:{homeClassId:'home',enrollments:['a','b','c'].map(id=>({personId:id,classId:id==='c'?'other':'home',
   from:'2026-07-20',until:null,status:'enrolled'})),assignments:[],
   profiles:{pa:{familyRole:'mother',primaryContact:true},pb:{familyRole:'father',primaryContact:false},
    ga:{familyRole:'guardian',primaryContact:false},po:{familyRole:'father',primaryContact:true},
    mismatch:{familyRole:'father',primaryContact:true},stranger:{familyRole:'father',primaryContact:true}}}
 }}},extensions:{'teacher-hell/world':{plan:{validation:'fixed-calendar-v2',startYear:2026,calendarVersion:version,
  career:{mode:'three-year',version:2,difficulty:'normal',backgroundSeed:0}},history:[],facts:[],knowledge:[],disclosures:[]}}};
}
const query=(w,id,options)=>buildTgCareerEligibility(w,[tgCareerStory(id)],options);
const castIds=(w,id,options)=>[...new Set(Object.values(query(w,id,options).candidates[0]?.bindingsBySlot??{})
 .flat().map(b=>b.guardian_a))].sort();
test('T6-144 preserves original nine dates and household legality while ignoring individual admissions progress',()=>{
 const story=tgCareerStory('T6-144'), dates=['2029-05-21','2029-05-22','2029-05-23','2029-05-24','2029-05-25',
  '2029-05-28','2029-05-29','2029-05-30','2029-05-31'];
 assert.deepEqual(story.window.dates,dates);
 assert.equal(role(story.id).contactPriority,'any-legal');
 assert.equal(rule(story.id).checks,undefined);
 for(const date of dates)
  assert.deepEqual(castIds(homeWorld(date),story.id),['ga','pa','pb'],date);
 for(const date of ['2029-05-17','2029-05-27','2029-06-01'])
  assert.equal(query(homeWorld(date),story.id).candidates.length,0,date);
 const grade3=homeWorld('2029-05-24');
 grade3.numeric.evolution.world.registry.enrollments[1].status='withdrawn';
 assert.deepEqual(castIds(grade3,story.id),['pa','pb']);
 // An unopted role cannot widen merely because the shared engine supports it.
 const oldRule={...rule(story.id),roles:[{key:'guardian_a',kind:'caregiver',mode:'opening-contact'}]};
 assert.deepEqual(castIds(grade3,story.id,{qualifications:{[story.id]:oldRule}}),['mismatch','pa']);
});
test('T6-013/035/039 do not use caretaker widening to bypass actual GSAT publication or T story date',()=>{
 for(const id of ['T6-013','T6-035','T6-039']){
  const story=tgCareerStory(id), date=story.window.dates[0];
  assert.equal(role(id).contactPriority,'any-legal');
  assert.equal(rule(id).checks[0].query.query,'gsat-own-published');
  assert.equal(query(homeWorld(date),id).candidates.length,0);
  assert.equal(query(homeWorld('2029-06-02'),id).candidates.length,0);
 }
 assert.deepEqual(rule('T6-013').checks.at(-1),{kind:'linked-present-child',role:'guardian_a'});
});

test('formal eligibility rejects same-student pairs and keeps real caregiver GSAT guards on academic history replay',()=>{
 const w=homeWorld('2029-02-27');
 const n=w.numeric.evolution.world;
 const history=w.extensions['teacher-hell/world'].history;
 const append=input=>history.push({type:'academic',data:{version:2,input,randomBefore:createRandom(18).snapshot()}});
 const people=['a','b'];
 const nodes=admissionCalendar(2026,version);
 append({action:'open',termId:'2028:autumn',year:2028,grade:3,
  roster:people.map(personId=>({personId,id:personId,classId:'home'})),classes:[{id:'home',size:2}],offered:null});
 append({action:'entrance',node:'init',date:'2028-07-24',cohort:2026,policy:ADMISSIONS_POLICY,
  people,continuousIds:people,seed:'tg-own-vs-no-gsat'});
 for(const personId of people)append({action:'entrance',node:'decision',date:'2028-09-05',
  sourceOrder:history.length+1,personId,windows:nodes.filter(n=>n.kind==='application-register'),
  decision:{kind:'strategy',intent:'university',group:1}});
 const commit=kind=>{
  const node=nodes.find(n=>n.kind===kind);
  append({action:'entrance',node:kind,nodeId:node.id,date:node.date,sourceOrder:history.length+1,
   people,continuousIds:people,...(node.dates?{examDates:node.dates}:{})});
 };
 commit('gsat-register');commit('gsat-exam');
 for(const id of [...caregiverIds.slice(0,3),'T6-015'])
  assert.equal(query(w,id).candidates.length,0,id+' cannot use sealed results');
 commit('gsat-release');
 for(const id of caregiverIds.slice(0,3))
  assert.deepEqual(castIds(w,id),['ga','pa','pb'],id+' both qualified family contacts and no unrelated contact');
 const bindings=Object.values(query(w,'T6-015').candidates[0]?.bindingsBySlot??{}).flat();
 assert.ok(bindings.length>0,'real projected six-subject records have a qualifying pair');
 assert.ok(bindings.every(r=>r.student_a!==r.student_b));
 n.registry.enrollments[1].classId='other';
 assert.equal(query(w,'T6-015').candidates.length,0,'one lawful student cannot fill both roles even with matching marks');
});
