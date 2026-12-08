import test from 'node:test';
import assert from 'node:assert/strict';
import {SENIOR_CALENDAR_VERSION,calendarDay,gradeAt} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {tgCareerStory,TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {buildTgCareerEligibility,tgCareerDay,validateTgCareerReservation,TG_REVIEWED_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';

function world(date,slotId='early'){
 return {identity:{playerId:'player'},position:{date,slotId},numeric:{evolution:{world:{
  people:{old:{kind:'student'},a:{kind:'student'},b:{kind:'student'},care:{kind:'caregiver'}},
  careLinks:[{caregiverId:'care',studentId:'a'}],
  registry:{homeClassId:'home',enrollments:[
   {personId:'a',classId:'home',from:'2026-07-20',until:null,status:'enrolled'},
   {personId:'b',classId:'other',from:'2026-07-20',until:null,status:'enrolled'},
   {personId:'old',classId:'home',from:'2026-07-20',until:'2026-08-15',status:'withdrawn'}
  ],assignments:[]}
 }}},extensions:{'teacher-hell/world':{
  plan:{validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION,
   career:{mode:'three-year',version:2,difficulty:'normal',backgroundSeed:0}},
  history:[],facts:[],disclosures:[],knowledge:[]
 }}};
}
const rt=w=>w.extensions['teacher-hell/world'];
const gstory=tgCareerStory('G0008');
const tstory=tgCareerStory('T1-002');
const synthetic={id:'G9001',type:'G',tags:['G11'],sha256:'f'.repeat(64),roleSlots:[]};
const sandboxRule=(rule)=>({G9001:{sha256:synthetic.sha256,dayKinds:['school'],slotIds:['study1','study2','study3'],roles:[],...rule}});

test('550 TG days: guard covers six semesters without P dates, formal exams or H4',()=>{
 const years=new Set(),otherGrade=[];
 let n=0;
 for(let date='2026-07-20';date<='2029-06-29';date=addDays(date,1)){
  const d=tgCareerDay(world(date));if(!d.eligible)continue;
  ++n;
  const fixed=calendarDay(date,d.grade,SENIOR_CALENDAR_VERSION);
  assert.ok(['school','summer-camp','winter-camp'].includes(fixed.kind));
  assert.ok(!fixed.exam&&!fixed.holiday.length&&!fixed.activities.length);
  if(fixed.courseSemesterId)years.add(fixed.courseSemesterId);
  if([1,2,3].some(g=>g!==gradeAt(date,2026)&&calendarDay(date,g,SENIOR_CALENDAR_VERSION).activities.length))otherGrade.push(date);
 }
 assert.equal(n,550);assert.equal(years.size,6);assert.ok(otherGrade.length);
 for(const date of ['2026-09-05','2026-10-05','2026-12-24','2027-02-05','2028-07-29','2029-06-02','2029-06-29'])
  assert.equal(tgCareerDay(world(date)).eligible,false,date);
});

test('T20 determines the thematic date: plays outside quota day; wrong day, slot and used ID rejected',()=>{
 const day=world('2026-07-21');
 const confirmed=buildTgCareerEligibility(day,TG_CAREER_CATALOG);
 assert.equal(confirmed.hasTWindow,true);
 const chosen=confirmed.candidates.find(s=>s.storyId===tstory.id);
 assert.deepEqual(chosen.bindingsBySlot,{early:[{student_a:'a'}]});
 assert.equal(buildTgCareerEligibility(world('2026-07-27'),[tstory]).candidates.length,0);
 assert.equal(buildTgCareerEligibility(world(day.position.date,'p1'),[tstory]).candidates.length,0);
 assert.equal(buildTgCareerEligibility(day,[tstory],{usedStoryIds:[tstory.id]}).rejected[0].reason,'already-used');
 const poolStories=TG_CAREER_CATALOG.filter(s=>s.topicId==='T1-3');
 const after=poolStories.find(s=>s.window.phase==='after');
 const before=poolStories.find(s=>s.window.phase==='before');
 assert.equal(buildTgCareerEligibility(world(before.window.dates[0]),[after]).rejected[0].reason,'outside-t-window');
});

test('G11 is not a time assignment; approved noon G0008 uses an active homeroom student and is revalidated',()=>{
 const day=world('2026-09-01','noon');
 assert.equal(buildTgCareerEligibility(day,[gstory]).hasTWindow,false);
 const reservation={date:day.position.date,slotId:'noon',storyId:'G0008',bindings:{student_a:'a'}};
 assert.equal(validateTgCareerReservation(day,[gstory],reservation,{reservations:[reservation]}),true);
 for(const id of ['b','old','invented'])assert.equal(validateTgCareerReservation(day,[gstory],{...reservation,bindings:{student_a:id}}),false);
 rt(day).history.push({type:'event-selection',data:{selected:[{date:day.position.date,slotId:'noon',eventId:'other'}]}});
 assert.equal(validateTgCareerReservation(day,[gstory],reservation),false);
 rt(day).history.length=0;
 day.numeric.evolution.world.registry.enrollments[0].until='2026-08-30';
 assert.equal(validateTgCareerReservation(day,[gstory],reservation),false);
 assert.equal(buildTgCareerEligibility(world('2026-09-01','private'),[gstory]).candidates.length,0);
});
test('one night-study reservation excludes all three slots; unsupported stories fail closed',()=>{
 const day=world('2026-09-01');
 const qualifications=sandboxRule({});
 assert.deepEqual(buildTgCareerEligibility(day,[synthetic],{qualifications}).candidates[0].slotIds,['study1','study2','study3']);
 assert.equal(buildTgCareerEligibility(day,[synthetic],{qualifications,reservations:[{date:day.position.date,slotId:'study2',storyId:'G9002'}]}).candidates.length,0);
 assert.equal(buildTgCareerEligibility(day,[tgCareerStory('G0007')]).rejected[0].reason,'unverified-story-conditions');
 assert.equal(buildTgCareerEligibility(day,[{...gstory,sha256:synthetic.sha256}]).rejected[0].reason,'unverified-story-conditions');
 const t63=TG_CAREER_CATALOG.find(s=>s.topicId==='T6-3');
 const pending=buildTgCareerEligibility(world(t63.window.dates[0]),[t63,gstory]);
 assert.equal(pending.rejected[0].reason,'phase-boundary-review');
 assert.equal(pending.hasTWindow,false);
 assert.ok(pending.candidates.some(s=>s.type==='G'));
});

test('role scopes require documented contact and exact knowledge; unsupported predicates fail closed',()=>{
 const day=world('2026-09-01');
 const story={...synthetic,roleSlots:[{key:'guardian_a'}]};
 const qualifications=sandboxRule({
  roles:[{key:'guardian_a',kind:'caregiver',mode:'contact'}],
  checks:[{kind:'known-fact',role:'guardian_a',subjectRoles:['guardian_a'],factType:'contact'}]
 });
 const check=()=>buildTgCareerEligibility(day,[story],{qualifications}).candidates;
 assert.deepEqual(check(),[]);
 rt(day).history.push({type:'setup'},{type:'setup'});
 rt(day).facts.push({id:'contact-a',order:1,occurredAt:day.position,data:{type:'contact'},subjectIds:['player','care'],witnessIds:['player']});
 assert.deepEqual(check(),[]);
 rt(day).disclosures.push({actorId:'care',factId:'contact-a',order:2});
 assert.deepEqual(check()[0].bindingsBySlot.study1,[{guardian_a:'care'}]);
 qualifications.G9001.checks.push({kind:'unimplemented'});
 assert.deepEqual(check(),[]);
});


test('reviewed G catalogue classifications open only in the reviewed school slots',()=>{
 const approved=['G0004','G0008','G0023','G0047','G0051','G0067','G0068','G0099','G0119','G0121','G0215','G0244','G0284','G0412','G0485'].map(tgCareerStory);
 const day=world('2026-09-01');
 const result=buildTgCareerEligibility(day,approved);
 assert.deepEqual(result.candidates.map(c=>c.storyId),approved.map(s=>s.id));
 for(const c of result.candidates){
  if(c.storyId==='G0067')assert.deepEqual(c.slotIds,['p2','p3','p4','p5','p6','p7']);
  else if(c.storyId==='G0119')assert.deepEqual(c.slotIds,['lunch']);
  else assert.deepEqual(c.slotIds,['noon']);
 }
 assert.equal(buildTgCareerEligibility(world('2026-07-20'),approved).candidates.length,0);
});

test('every reviewed T rule matches the formal original, role keys, and at least one canonical date/slot',()=>{
 for(const [id,rule] of Object.entries(TG_REVIEWED_QUALIFICATIONS).filter(([id])=>id.startsWith('T'))){
  const s=tgCareerStory(id);
  assert.equal(s.sha256,rule.sha256,id);
  assert.deepEqual(s.roleSlots.map(x=>x.key).sort(),rule.roles.map(x=>x.key).sort(),id);
  assert.ok(s.window.phaseConfirmed,id);
  assert.ok(s.window.dates.some(date=>{
   const d=tgCareerDay(world(date));
   return d.eligible&&rule.dayKinds.includes(d.kind)&&d.slots.some(slot=>!slot.protected&&rule.slotIds.includes(slot.id));
  }),id);
 }
});


test('reviewed G0011 uses a verified caregiver’s own evening call, not a fabricated relationship',()=>{
 const active=world('2026-09-01','private'),story=tgCareerStory('G0011');
 const n=active.numeric.evolution.world;
 const candidates=()=>buildTgCareerEligibility(active,[story]).candidates;
 assert.deepEqual(candidates(),[]);
 n.registry.profiles={care:{primaryContact:true}};
 assert.deepEqual(candidates()[0].bindingsBySlot.private,[{guardian_a:'care'}]);
 n.careLinks.length=0;
 assert.deepEqual(candidates(),[]);
});
