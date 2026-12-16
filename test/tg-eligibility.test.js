import test from 'node:test';
import assert from 'node:assert/strict';
import {SENIOR_CALENDAR_VERSION,calendarDay,gradeAt} from '../src/calendar/calendar.js';
import {TG_REVIEWED_T63,interviewContextCompatible} from '../src/runtime/tg-reviewed-t63.js';
import {planTgDraw} from '../src/runtime/tg-draw.js';
import {createRandom} from '../src/numeric/random.js';
import {addDays} from '../src/calendar/civil.js';
import {tgCareerStory,TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {fileURLToPath} from 'node:url';
import {ownerQualificationPins} from '../scripts/tg-qualification-owner-pins.mjs';
import {numericEvidencePath,numericSourcePins} from '../scripts/tg-numeric-source-pins.mjs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {verifyG1752BalanceMigration} from '../scripts/g1752-balance-migration.js';
import {tgStoryPeriodForSlot} from '../src/runtime/tg-qualification-context.js';
import {buildTgCareerEligibility as currentEligibility,tgCareerDay,validateTgCareerReservation,TG_ACTIVE_QUALIFICATIONS,TG_REVIEWED_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';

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
// Pre-migration fixtures validate the historical qualified reservations and
// exact retained rule data. New behavior is covered separately on currentEligibility.
// Exercise the historical guard against its authentic historical digest.
// The current active rules are tested separately against current snapshots.
const repoRoot=fileURLToPath(new URL('../',import.meta.url));
const readNumericPin=numericSourcePins(repoRoot);
const readOwnerPin=ownerQualificationPins(repoRoot);
const historicalSources=new Map();
for(const story of TG_CAREER_CATALOG){
 const rule=TG_REVIEWED_QUALIFICATIONS[story.id];
 if(!rule||rule.sha256===story.sha256)continue;
 if(story.type==='G'){
  const evidence=JSON.parse(await readFile(join(repoRoot,numericEvidencePath(story)),'utf8'));
  const markdown=await readFile(join(repoRoot,story.sourcePath),'utf8');
  const migrated=verifyG1752BalanceMigration(markdown,evidence,story.sourcePath)?.proof;
  if(migrated){
   assert.ok([migrated.beforeSHA256,migrated.originallyApprovedSHA256,migrated.qualificationSourceSHA256].includes(rule.sha256),story.id);
   historicalSources.set(story.id,{...story,sha256:rule.sha256});
   continue;
  }
 }
 const cleanup=await readOwnerPin(story)??await readNumericPin(story);
 assert.equal(cleanup?.beforeSHA256,rule.sha256,story.id);
 historicalSources.set(story.id,{...story,sha256:cleanup.beforeSHA256});
}
const historicalStory=story=>story&&story.sha256===tgCareerStory(story.id)?.sha256?
 historicalSources.get(story.id)??story:story;
const buildTgCareerEligibility=(world,catalog,options={})=>currentEligibility(world,catalog.map(historicalStory),
 {qualifications:TG_REVIEWED_QUALIFICATIONS,...options});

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
 assert.equal(buildTgCareerEligibility(day,[tgCareerStory('G0007')],{qualifications:{}}).rejected[0].reason,'unverified-story-conditions');
 assert.equal(buildTgCareerEligibility(day,[{...gstory,sha256:synthetic.sha256}]).rejected[0].reason,'unverified-story-conditions');
 const t63=TG_CAREER_CATALOG.find(s=>s.topicId==='T6-3');
 const pending=buildTgCareerEligibility(world(t63.window.dates[0]),[t63,gstory],{qualifications:{[gstory.id]:TG_REVIEWED_QUALIFICATIONS[gstory.id]}});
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

test('every historical reviewed T rule matches its signed original, role keys, and at least one canonical date/slot',()=>{
 for(const [id,rule] of Object.entries(TG_REVIEWED_QUALIFICATIONS).filter(([id])=>id.startsWith('T'))){
  const s=historicalStory(tgCareerStory(id));
  assert.equal(s.sha256,rule.sha256,id);
  assert.deepEqual(s.roleSlots.map(x=>x.key).sort(),rule.roles.map(x=>x.key).sort(),id);
  assert.ok(s.window.phaseConfirmed||rule.phaseReviewed===true,id);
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

test('T6-3 all exact approved cast slots can enter the same nine-day pool with no prior interview record',()=>{
 const ts=TG_CAREER_CATALOG.filter(s=>s.topicId==='T6-3');
 assert.equal(ts.length,36);
 assert.equal(Object.keys(TG_REVIEWED_T63).length,36);
 const allowed=['14','15','16','17','21','22','23','24','25'].map(d=>'2029-05-'+d);
 for(const date of [...allowed,'2029-05-18','2029-05-28']){
  const w=world(date),n=w.numeric.evolution.world;
  n.registry.enrollments[1].classId='home';
  n.registry.profiles={care:{primaryContact:true}};
  const snapshot=structuredClone(w);
  const f=buildTgCareerEligibility(w,ts);
  assert.deepEqual(w,snapshot,'eligibility must not create history, facts, or applications');
  assert.equal(f.candidates.length,allowed.includes(date)?36:0,date);
  assert.equal(f.hasTWindow,allowed.includes(date),date);
  if(!allowed.includes(date))continue;
  for(const id of ['T6-073','T6-099','T6-106','T6-107']){
   const c=f.candidates.find(row=>row.storyId===id);
   const plan=planTgDraw(createRandom(8),{hasTWindow:f.hasTWindow,candidates:[c],slots:f.day.slots,casting:{reservedStudentIds:[],priorityChance:0,count:()=>0,factor:()=>1,roleWeight:()=>1}});
   assert.equal(plan.selected[0]?.storyId,id);
  }
 }
});

test('T6-3 requires distinct active cast and real child link; known conflicts do not become opening fiction',()=>{
 const date='2029-05-14',w=world(date,'noon'),n=w.numeric.evolution.world;
 const one=tgCareerStory('T6-075'),two=tgCareerStory('T6-107');
 const candidates=stories=>buildTgCareerEligibility(w,stories).candidates;
 assert.deepEqual(candidates([one,two]),[]);
 n.registry.profiles={care:{primaryContact:true}};
 assert.deepEqual(candidates([one])[0].bindingsBySlot.noon,[{student_a:'a',guardian_a:'care'}]);
 n.registry.enrollments[1].classId='home';
 assert.equal(candidates([two])[0].bindingsBySlot.noon.length,2);
 const reservation={date,slotId:'noon',storyId:two.id,bindings:{student_a:'a',student_b:'b'}};
 assert.equal(validateTgCareerReservation(w,[two],reservation),true);
 n.registry.enrollments[1].until=date;
 assert.equal(validateTgCareerReservation(w,[two],reservation),false);
 assert.equal(candidates([two]).length,0);
});

test('T6-3 absence of nonexclusive records is not a denial; closed applicable first-stage records do block',()=>{
 const date='2029-05-14';
 const student={joinedAt:'2028-09-01',applications:[]};
 const ledger={cohort:2026,students:{a:student},completed:[
  {kind:'application-register',date:'2029-03-23'},{kind:'application-screen',date:'2029-03-30'}
 ]};
 const valid=(minimum=1)=>interviewContextCompatible(ledger,'a',date,minimum);
 assert.equal(interviewContextCompatible(undefined,'a',date),true);
 assert.equal(interviewContextCompatible(ledger,'unrecorded',date),true);
 assert.equal(valid(),false);
 const cleared={programmeId:'p1',route:'application',status:'screened',screenedAt:'2029-03-30'};
 student.applications=[{...cleared,route:'technical'},cleared,{...cleared}];
 assert.equal(valid(),true);
 assert.equal(valid(2),false);
 student.applications.push({...cleared,programmeId:'p2'});
 assert.equal(valid(2),true);
 student.applications[3].status='rejected';
 assert.equal(valid(2),false);
 student.applications[3].reviewedAt='2029-05-12';
 assert.equal(valid(2),true,'later rejection does not negate first-stage qualification');
 student.confirmed={route:'stars',date:'2029-03-22'};
 assert.equal(valid(),false);
 student.confirmed.date='2029-05-15';
 assert.equal(valid(),true,'do not use future facts');
});

test('a reviewed T6-3 window keeps T priority even when every otherwise valid ID is already used',()=>{
 const ts=TG_CAREER_CATALOG.filter(s=>s.topicId==='T6-3');
 const w=world('2029-05-14');
 const result=buildTgCareerEligibility(w,ts,{usedStoryIds:ts.map(s=>s.id)});
 assert.equal(result.hasTWindow,true);
 assert.equal(result.candidates.length,0);
 assert.ok(result.rejected.every(s=>s.reason==='already-used'));
});

test('an explicit cross-event required history is not satisfied by an unrelated participant occurrence',()=>{
 const w=world('2026-09-01'),s={...synthetic,roleSlots:[{key:'student_a'}]};
 const qualifications=sandboxRule({
  roles:[{key:'student_a',kind:'student',mode:'onsite'}],
  checks:[{kind:'history',historyType:'event-exposure',historyId:'required-history',subjectRoles:['student_a']}]
 });
 const run=()=>buildTgCareerEligibility(w,[s],{qualifications}).candidates;
 assert.deepEqual(run(),[]);
 rt(w).history.push({type:'event-exposure',id:'irrelevant',data:{participantIds:['a']}});
 assert.deepEqual(run(),[]);
 rt(w).history.push({type:'event-exposure',id:'required-history',data:{participantIds:['a']}});
 assert.equal(run().length,1);
});

test('reusable reviewed cast scopes preserve player identity, caregiver relation and completed transfer authority',()=>{
 const w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true,familyRole:'father'}};
 const s={...synthetic,roleSlots:[{key:'teacher_a'},{key:'guardian_a'},{key:'student_a'}]};
 const qualifications=sandboxRule({slotIds:['noon'],roles:[
  {key:'teacher_a',kind:'player',mode:'onsite'},
  {key:'guardian_a',kind:'caregiver',mode:'opening-onsite',familyRole:'father'},
  {key:'student_a',kind:'student',mode:'onsite',completedTransfer:true},
 ],checks:[{kind:'relationship',role:'guardian_a',other:'student_a',relation:'careLink'}]});
 const candidates=()=>buildTgCareerEligibility(w,[s],{qualifications}).candidates;
 const from=n.registry.enrollments[0].from;
 n.registry.transfers=[{personId:'a',classId:'home',status:'scheduled',completedAt:null}];
 assert.equal(candidates().length,0);
 n.registry.transfers[0]={...n.registry.transfers[0],status:'completed',completedAt:from};
 assert.deepEqual(candidates()[0].bindingsBySlot.noon,[{teacher_a:'player',guardian_a:'care',student_a:'a'}]);
 n.registry.profiles.care.familyRole='mother';
 assert.equal(candidates().length,0);
});

test('G0030 uses T20 preparatory dates, not a student sleep record or blanket senior exclusion',()=>{
 const s=tgCareerStory('G0030'),can=date=>buildTgCareerEligibility(world(date),[s]).candidates.length;
 assert.equal(can('2026-09-01'),1);
 assert.equal(can('2028-09-01'),1);
 assert.equal(can('2028-12-28'),0);
 assert.equal(can('2029-01-05'),0);
 assert.equal(can('2026-10-05'),0);
});

test('G0839 casts an actual linked father, not any primary caregiver',()=>{
 const w=world('2026-09-01','noon'),s=tgCareerStory('G0839'),n=w.numeric.evolution.world;
 const can=()=>buildTgCareerEligibility(w,[s]).candidates;
 n.registry.profiles={care:{primaryContact:true,familyRole:'mother'}};
 assert.equal(can().length,0);
 n.registry.profiles.care={primaryContact:false,familyRole:'father'};
 assert.deepEqual(can()[0].bindingsBySlot.noon,[{guardian_a:'care'}]);
 n.careLinks.length=0;
 assert.equal(can().length,0);
});

test('G0960 is a single reservation during actual third evening study, never generic night',()=>{
 const s=tgCareerStory('G0960'),w=(date,slot)=>{
  const result=world(date,slot);
  result.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
  return result;
 };
 const day=w('2026-09-03','early'),r=buildTgCareerEligibility(day,[s]);
 assert.deepEqual(r.candidates[0].slotIds,['study3']);
 assert.equal(buildTgCareerEligibility(w('2026-09-02','early'),[s]).candidates.length,0);
 assert.equal(buildTgCareerEligibility(w('2026-09-03','private'),[s]).candidates.length,0);
 assert.equal(buildTgCareerEligibility(day,[s],{reservations:[{date:day.position.date,slotId:'study1',storyId:'G0002'}]}).candidates.length,0);
});

test('school phone engineering gap does not silently turn any noon or private slot into G0825',()=>{
 const s=tgCareerStory('G0825');
 for(const slot of ['noon','private']){
  const day=world('2026-09-01',slot);
  day.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
  assert.equal(buildTgCareerEligibility(day,[s]).candidates.length,0);
 }
});

test('fixed homeroom and assembly stay protected even without the calendar activity flag',()=>{
 let date='2026-08-24';
 for(;date<'2027-01-15';date=addDays(date,1)){
  const d=tgCareerDay(world(date));
  if(d.eligible&&d.slots.some(s=>s.kind==='assembly'&&!s.protected)&&d.slots.some(s=>s.kind==='class-meeting'&&!s.protected))break;
 }
 assert.ok(date<'2027-01-15','biweekly calendar fixture must have formally scheduled slots');
 const r=buildTgCareerEligibility(world(date),[synthetic],{qualifications:sandboxRule({slotIds:['p5','p6','p7','p8']})});
 assert.deepEqual(r.candidates[0].slotIds,['p5','p8']);
});

test('before-class-meeting requires a real later meeting that school day, not just Friday',()=>{
 const qualifications=sandboxRule({slotIds:['p5','p7','p8'],slotRequirements:['before-class-meeting']});
 const cand=date=>buildTgCareerEligibility(world(date),[synthetic],{qualifications}).candidates;
 assert.deepEqual(cand('2026-09-04')[0].slotIds,['p5']);
 assert.equal(cand('2026-09-11').length,0);
 assert.equal(cand('2026-09-25').length,0);
});

test('G1303 uses the on-campus caregiver before the actual class meeting, without occupying the meeting',()=>{
 const s=tgCareerStory('G1303');
 const can=(date,slot)=>{
  const w=world(date,slot);
  w.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
  return buildTgCareerEligibility(w,[s]).candidates;
 };
 assert.deepEqual(can('2026-09-04','p5')[0].bindingsBySlot.p5,[{parent_a:'care'}]);
 assert.equal(can('2026-09-04','p7').length,0);
 assert.equal(can('2026-09-11','p5').length,0);
});

test('named player slot in G0760 resolves to the actual player and cannot produce an extra NPC',()=>{
 const s=tgCareerStory('G0760');
 const day=world('2026-09-01','private'),r=buildTgCareerEligibility(day,[s]);
 assert.deepEqual(r.candidates[0].bindingsBySlot.private,[{player:'player'}]);
});

test('G1222 requires a distinct lawful earlier-grade transfer student still actually present',()=>{
 const w=world('2028-09-08','lunch'),s=tgCareerStory('G1222'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';
 n.registry.enrollments[1].from='2027-09-01';
 n.registry.transfers=[{personId:'b',classId:'home',status:'scheduled',completedAt:null}];
 const can=()=>buildTgCareerEligibility(w,[s]).candidates;
 assert.equal(can().length,0);
 n.registry.transfers[0]={personId:'b',classId:'home',status:'completed',completedAt:'2027-09-01'};
 assert.deepEqual(can()[0].bindingsBySlot.lunch,[{student_a:'a'}]);
 n.registry.enrollments[1].from='2028-09-01';n.registry.transfers[0].completedAt='2028-09-01';
 assert.equal(can().length,0,'new senior transfer is excluded by the story');
});

test('G1256 and G1321 require real night study on the legal day or cannot use their daytime opening slot',()=>{
 const q=(date,slot,id)=>{
  const w=world(date,slot);
  w.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
  return buildTgCareerEligibility(w,[tgCareerStory(id)]).candidates;
 };
 for(const [id,slot] of [['G1256','p8'],['G1321','noon']]){
  assert.equal(q('2026-09-03',slot,id).length,1);
  assert.equal(q('2026-09-02',slot,id).length,0);
 }
});

test('G0605 requires the caregiver’s own unique current in-class child as well as an onsite parent visit',()=>{
 const w=world('2026-09-01','noon'),s=tgCareerStory('G0605'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true}};
 const candidates=()=>buildTgCareerEligibility(w,[s]).candidates;
 assert.deepEqual(candidates()[0].bindingsBySlot.noon,[{guardian_a:'care'}]);
 n.careLinks.push({caregiverId:'care',studentId:'b'}); // sibling in another class is not a match
 assert.equal(candidates().length,1);
 n.registry.enrollments[1].classId='home';
 assert.equal(candidates().length,0);
 n.careLinks.shift();n.registry.enrollments[1].until='2026-09-01';
 assert.equal(candidates().length,0);
});

test('G1372 and G1376 use distinct approved school visit slots without assuming an unrestricted visitor',()=>{
 const eligible=(s,w)=>buildTgCareerEligibility(w,[tgCareerStory(s)]).candidates;
 const day=world('2026-09-01','early');
 assert.equal(eligible('G1372',day).length,0);
 day.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
 assert.deepEqual(eligible('G1372',day)[0].slotIds,['early']);
 assert.deepEqual(eligible('G1376',day)[0].slotIds,['noon']);
 day.position.slotId='p1';
 assert.equal(eligible('G1372',day).length,0);
});

test('independent approved caregiver meetings require the caregiver’s own current, present pupil',()=>{
 for(const id of ['G0037','G0060','G0089','G0651']){
  const w=world('2026-09-01','noon'),n=w.numeric.evolution.world,r=n.registry;
  const run=()=>buildTgCareerEligibility(w,[tgCareerStory(id)]).candidates;
  assert.equal(run().length,0,id);
  r.profiles={care:{primaryContact:true}};
  assert.deepEqual(run()[0].bindingsBySlot.noon,[{guardian_a:'care'}],id);
  assert.equal(buildTgCareerEligibility(w,[tgCareerStory(id)],{reservations:[{date:w.position.date,slotId:'noon',storyId:'G0999'}]}).candidates.length,0,id);
  r.enrollments[0].classId='other';
  assert.equal(run().length,0,id);
 }
});

test('G1404 permits an active non-homeroom teaching colleague, not a player or other office staff',()=>{
 const w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 n.registry.assignments=[
  {personId:'player',roleId:8,classId:'home',from:'2026-07-20',until:null},
  {personId:'teacher',roleId:8,classId:null,from:'2026-07-20',until:null},
  {personId:'office',roleId:2,classId:null,from:'2026-07-20',until:null},
  {personId:'retired',roleId:8,classId:'home',from:'2026-07-20',until:'2026-08-31'},
 ];
 const run=()=>buildTgCareerEligibility(w,[tgCareerStory('G1404')]).candidates;
 assert.deepEqual(run()[0].bindingsBySlot.noon,[{staff_a:'teacher'}]);
 n.registry.assignments[1].until='2026-09-01';
 assert.equal(run().length,0);
});

test('G0811 uses a real school Monday early slot with a remote caregiver and their present homeroom pupil',()=>{
 const run=(date,slot='early',home=true)=>{
  const w=world(date,slot),n=w.numeric.evolution.world;
  n.registry.profiles={care:{primaryContact:true}};
  if(!home)n.registry.enrollments[0].classId='other';
  return buildTgCareerEligibility(w,[tgCareerStory('G0811')]).candidates;
 };
 assert.deepEqual(run('2026-09-07')[0].bindingsBySlot.early,[{guardian_a:'care'}]);
 assert.equal(run('2026-09-08').length,0);
 assert.equal(run('2026-09-07','p1').length,0);
 assert.equal(run('2026-09-07','early',false).length,0);
 assert.equal(run('2026-07-20').length,0); // Monday, but summer camp.
});

test('official meeting guards allow only adjacent after-meeting and same-week upcoming cases',()=>{
 const go=(id,date,slot='noon')=>buildTgCareerEligibility(world(date,slot),[tgCareerStory(id)]).candidates;
 assert.deepEqual(go('G0823','2026-09-04')[0].slotIds,['p8']);
 assert.equal(go('G0823','2026-09-11').length,0);
 assert.equal(go('G0823','2026-09-04','private').length,0);
 assert.deepEqual(go('G1414','2026-09-01')[0].slotIds,['noon']);
 assert.equal(go('G1414','2026-09-08').length,0);
 assert.equal(go('G1414','2026-09-04','p8').length,0);
});

test('Wednesday off-campus colleagues require active homeroom assignment and private slot',()=>{
 const go=(date)=>{
  const w=world(date);
  w.numeric.evolution.world.registry.assignments=[
   {personId:'home-teacher',roleId:8,classId:'home',from:'2026-07-20',until:null},
   {personId:'other-teacher',roleId:8,classId:'other',from:'2026-07-20',until:null},
  ];
  return buildTgCareerEligibility(w,[tgCareerStory('G0160')]).candidates;
 };
 assert.deepEqual(go('2026-09-02')[0].bindingsBySlot,{private:[{teacher_a:'home-teacher'}]});
 assert.equal(go('2026-09-01').length,0);
});

test('G1464 excludes authoritative T admission windows without excluding an unrelated T theme',()=>{
 const go=d=>buildTgCareerEligibility(world(d,'noon'),[tgCareerStory('G1464')]).candidates;
 assert.equal(go('2029-05-14').length,0); // T6-3 interview
 assert.equal(go('2028-12-29').length,0); // T5-5 GSAT prep
 assert.equal(go('2029-05-28').length,1); // T6-5 is graduation, not admission
});

test('T3 prior anniversary gate rejects students who joined this class after the real previous festival',()=>{
 const date='2027-12-06',w=world(date,'noon'),r=w.numeric.evolution.world.registry;
 r.enrollments[1].classId='home';r.enrollments[1].from='2027-08-01';
 const id=tgCareerStory('T3-046');
 const go=()=>buildTgCareerEligibility(w,[id]).candidates;
 assert.equal(go().length,0);
 r.enrollments[1].from='2026-08-01';
 assert.ok(go()[0].bindingsBySlot.noon.some(b=>b.student_a==='a'&&b.student_b==='b'));
 r.enrollments[1].from='2026-12-13';
 // Prior attendance in another class does not support a personal memory of
 // this specific homeroom's stall; no participation record is invented.
 r.enrollments.push({personId:'b',classId:'other',from:'2026-08-01',until:'2026-12-13',status:'change-class'});
 assert.equal(go().length,0);
});

test('G0853 insists on yesterday’s actual instructional day and maternal care link',()=>{
 const go=(date,familyRole='mother')=>{
  const w=world(date,'noon');w.numeric.evolution.world.registry.profiles={care:{familyRole,primaryContact:true}};
  return buildTgCareerEligibility(w,[tgCareerStory('G0853')]).candidates;
 };
 assert.deepEqual(go('2026-09-08')[0].bindingsBySlot.noon,[{guardian_a:'care'}]);
 assert.equal(go('2026-09-07').length,0);
 assert.equal(go('2026-09-08','father').length,0);
});

test('T3-056 requires a real former pupil who was in this homeroom at the prior anniversary',()=>{
 const w=world('2027-12-06','noon'),r=w.numeric.evolution.world.registry;
 const e={personId:'old',classId:'home',from:'2026-07-20',until:'2027-07-15',status:'transferred-out'};
 r.enrollments[2]=e;
 const go=()=>buildTgCareerEligibility(w,[tgCareerStory('T3-056')]).candidates;
 assert.deepEqual(go()[0].bindingsBySlot.noon,[{student_a:'a'}]);
 e.status='change-class';assert.equal(go().length,0);
 e.status='transferred-out';
 r.enrollments.push({...e,classId:'other',from:'2027-09-01',until:null,status:'enrolled'});
 assert.equal(go().length,0);
});

test('T3-065 and T3-087 use their T20 school days without requiring a scheduled class meeting',()=>{
 for(const id of ['T3-065','T3-087']){
  const story=tgCareerStory(id);
  assert.equal(story.window.dates.length,4);
  for(const date of story.window.dates){
   const w=world(date,'noon');
   const d=tgCareerDay(w);
   assert.equal(d.slots.some(s=>s.kind==='class-meeting'),false,date);
   const c=currentEligibility(w,[story]).candidates[0];
   assert.deepEqual(c.bindingsBySlot.noon,[{student_a:'a'}]);
   assert.ok(c.slotIds.every(id=>!['private','study1','study2','study3','dinner'].includes(id)));
   const entry={storyId:id,date,slotId:'noon',bindings:{student_a:'a'}};
   assert.equal(validateTgCareerReservation(w,[story],entry),true);
   assert.equal(validateTgCareerReservation(w,[story],{...entry,bindings:{student_a:'old'}}),false);
   assert.equal(currentEligibility(w,[story],{usedStoryIds:[id]}).candidates.length,0);
  }
  for(const date of ['2027-12-11','2027-12-22','2026-12-08'])
   assert.equal(currentEligibility(world(date,'noon'),[story]).candidates.length,0,date);
 }
});

test('G0817 follows the current grade’s formal term-exam week and actual homeroom teaching appointment',()=>{
 const go=(date,cl='home')=>{
  const w=world(date,'noon'),n=w.numeric.evolution.world;
  n.registry.assignments=[{personId:'peer',roleId:8,classId:cl,from:'2026-07-20',until:null}];
  return buildTgCareerEligibility(w,[tgCareerStory('G0817')],{qualifications:TG_REVIEWED_QUALIFICATIONS}).candidates;
 };
 assert.deepEqual(go('2026-09-29')[0].bindingsBySlot.noon,[{teacher_a:'peer'}]);
 assert.equal(go('2026-09-29','other').length,0);
 assert.equal(go('2026-09-22').length,0);
 assert.equal(go('2026-10-05').length,0);
});

test('G0812 leaves fixed meetings untouched and requires an adjacent ordinary instructional period',()=>{
 const go=(date)=>{
  const w=world(date,'early'),r=w.numeric.evolution.world.registry;
  r.assignments=[{personId:'peer',roleId:8,classId:'home',from:'2026-07-20',until:null}];
  return buildTgCareerEligibility(w,[tgCareerStory('G0812')],{qualifications:TG_REVIEWED_QUALIFICATIONS}).candidates[0].slotIds;
 };
 assert.deepEqual(go('2026-09-04'),['p2','p3','p4']);
 assert.deepEqual(go('2026-09-11'),['p2','p3','p4','p6','p7','p8']);
});

test('T3-054 distinguishes a new homeroom subject teacher from one who previously taught this class',()=>{
 const w=world('2027-12-06'),r=w.numeric.evolution.world.registry;
 r.assignments=[{personId:'adult',roleId:8,classId:'home',from:'2027-08-15',until:null}];
 const go=()=>buildTgCareerEligibility(w,[tgCareerStory('T3-054')]).candidates;
 assert.deepEqual(go()[0].bindingsBySlot.p2,[{student_a:'a',subject_teacher_a:'adult'}]);
 const past={personId:'adult',roleId:8,classId:'home',from:'2026-08-01',until:'2027-06-30'};
 r.assignments.push(past);
 assert.equal(go().length,0);
 past.classId='other';
 assert.equal(go().length,1);
});

test('G1481 requires a second present homeroom student without adding a role binding and stays out of T theme dates',()=>{
 const go=(date,otherClass)=>{
  const w=world(date,'noon');
  w.numeric.evolution.world.registry.enrollments[1].classId=otherClass;
  return buildTgCareerEligibility(w,[tgCareerStory('G1481')]).candidates;
 };
 assert.equal(go('2026-09-01','other').length,0);
 assert.deepEqual(go('2026-09-01','home')[0].bindingsBySlot.noon,[{student_a:'a'},{student_a:'b'}]);
 assert.equal(go('2026-09-03','home').length,0);
});

test('public off-campus caregiver meetings are private-slot only and retain the enrolled child link',()=>{
 for(const id of ['G0371','G0385']){
  const s=tgCareerStory(id),w=world('2026-09-01','private'),n=w.numeric.evolution.world;
  n.registry.profiles={care:{primaryContact:true}};
  const eligible=()=>buildTgCareerEligibility(w,[s]).candidates[0];
  assert.deepEqual(eligible().bindingsBySlot,{private:[{guardian_a:'care'}]});
  n.registry.enrollments[0].until='2026-08-30';
  assert.equal(eligible(),undefined);
 }
});

test('ordinary examination preparation knows the two preceding weeks, not exams or arbitrary nearby weeks',()=>{
 const s=tgCareerStory('G0916');
 const go=date=>{
  const w=world(date,'noon');w.numeric.evolution.world.registry.assignments=[{personId:'subject-a',roleId:8,classId:'home',from:'2026-07-20',until:null}];
  return buildTgCareerEligibility(w,[s]).candidates;
 };
 assert.deepEqual(go('2026-09-22')[0]?.bindingsBySlot,{noon:[{teacher_a:'subject-a'}]});
 assert.equal(go('2026-09-29').length,1);
 assert.equal(go('2026-09-15').length,0);
 assert.equal(go('2026-10-05').length,0);
});

test('T1 classmates establish junior-high familiarity in dialogue, not a fabricated school history',()=>{
 for(const id of ['T1-003','T1-007']){
  const s=tgCareerStory(id),w=world('2026-07-20','early');
  w.numeric.evolution.world.registry.enrollments[1].classId='home';
  assert.deepEqual(buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot,
   {early:[{student_a:'a',student_b:'b'},{student_a:'b',student_b:'a'}]});
  w.numeric.evolution.world.registry.enrollments[1].classId='other';
  assert.equal(buildTgCareerEligibility(w,[s]).candidates.length,0);
 }
});

test('child relay checks an exact attended child and care link without a direct contact fact',()=>{
 const s={...synthetic,roleSlots:[{key:'student_a'},{key:'guardian_a'}]};
 const qualifications=sandboxRule({slotIds:['noon'],roles:[
  {key:'student_a',kind:'student',mode:'onsite'},
  {key:'guardian_a',kind:'caregiver',mode:'opening-child-relay'}
 ],checks:[{kind:'relationship',role:'guardian_a',other:'student_a',relation:'careLink'}]});
 const w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true}};
 n.registry.enrollments[1].classId='home';
 const candidates=()=>buildTgCareerEligibility(w,[s],{qualifications}).candidates;
 assert.deepEqual(candidates()[0].bindingsBySlot.noon,[{student_a:'a',guardian_a:'care'}]);
 assert.equal(rt(w).facts.length,0);
 n.careLinks[0].studentId='b';
 assert.deepEqual(candidates()[0].bindingsBySlot.noon,[{student_a:'b',guardian_a:'care'}]);
 qualifications.G9001.checks=[];
 assert.equal(candidates().length,0);
});

test('G1503 runs only at the boundary after ordinary morning study, not during study or lunch',()=>{
 const s=tgCareerStory('G1503');
 const w=world('2026-09-01','early');
 assert.deepEqual(buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot,{p1:[{student_a:'a'}]});
 w.position.slotId='lunch';
 assert.equal(buildTgCareerEligibility(w,[s]).candidates.length,0);
 assert.equal(buildTgCareerEligibility(world('2026-10-05'),[s]).candidates.length,0);
});

test('same-grade exam preparation needs real current class teaching, not a generic staff position or home-only filter',()=>{
 const s=tgCareerStory('G1527'),w=world('2026-09-01','p2'),n=w.numeric.evolution.world;
 n.registry.classes={other:{cohortStart:2026},older:{cohortStart:2025}};
 const assignment={roleId:8,from:'2026-07-20',until:null};
 n.registry.assignments=[
  {...assignment,personId:'same-grade',classId:'other'},
  {...assignment,personId:'older-grade',classId:'older'},
  {...assignment,personId:'unassigned',classId:null},
  {...assignment,personId:'expired',classId:'other',until:'2026-08-31'},
  {...assignment,personId:'office',classId:'other',roleId:2}
 ];
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.p2;
 assert.deepEqual(go(),[{teacher_a:'same-grade'}]);
 w.position.date='2026-10-05';
 assert.equal(go(),undefined);
});

test('G1546 uses only an ordinary Friday off-campus private slot',()=>{
 const s=tgCareerStory('G1546');
 const go=(date,slotId)=>buildTgCareerEligibility(world(date,slotId),[s]).candidates[0];
 assert.deepEqual(go('2026-09-04','private')?.bindingsBySlot,{private:[{teacher_self:'player'}]});
 assert.equal(go('2026-09-03','private'),undefined);
 assert.equal(go('2026-10-09','private'),undefined);
});

test('T4-027 uses the linked caregiver’s documented opening reply without assuming a campus visit',()=>{
 const s=tgCareerStory('T4-027');
 const make=date=>{const w=world(date,'noon');w.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};return w;};
 const w=make(s.window.dates[0]);
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 assert.deepEqual(go(),{noon:[{student_a:'a',guardian_a:'care'}]});
 assert.equal(rt(w).facts.length,0);
 w.numeric.evolution.world.careLinks[0].studentId='b';
 assert.equal(go(),undefined);
 w.position.date='2028-03-10';
 assert.equal(go(),undefined);
});

test('G0402 requires the present linked child and a distinct present pupil, without adding extra bindings',()=>{
 const s=tgCareerStory('G0402'),w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true}};
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 assert.equal(go(),undefined);
 n.registry.enrollments[1].classId='home';
 assert.deepEqual(go(),{noon:[{guardian_a:'care'}]});
 n.registry.enrollments[0].until='2026-08-30';
 assert.equal(go(),undefined);
});

test('G0454 excludes the bound and duplicate pupil from its required two distinct witnesses',()=>{
 const s=tgCareerStory('G0454'),w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';
 n.registry.enrollments.push({...n.registry.enrollments[1]});
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.noon;
 assert.equal(go(),undefined);
 n.people.c={kind:'student'};
 n.registry.enrollments.push({...n.registry.enrollments[1],personId:'c'});
 assert.deepEqual(go(),[{student_a:'a'},{student_a:'b'},{student_a:'c'}]);
});

test('G1581 requires a completed regular exam of its own grade and term',()=>{
 const s=tgCareerStory('G1581');
 const go=date=>buildTgCareerEligibility(world(date,'noon'),[s]).candidates[0]?.bindingsBySlot;
 assert.equal(go('2026-09-29'),undefined);
 assert.equal(go('2026-10-05'),undefined);
 assert.deepEqual(go('2026-10-12'),{noon:[{student_a:'a'}]});
});

test('G0904 waits past the grade’s actual publication date rather than treating exam completion as disclosure',()=>{
 const s=tgCareerStory('G0904');
 const go=date=>buildTgCareerEligibility(world(date,'noon'),[s]).candidates[0]?.bindingsBySlot;
 assert.equal(go('2026-10-06'),undefined);
 assert.equal(go('2026-10-07'),undefined);
 assert.deepEqual(go('2026-10-08'),{noon:[{student_a:'a'}]});
 assert.equal(go('2027-03-03'),undefined);
});

test('peer count supports larger reviewed groups without adding extra bindings or counting duplicate records',()=>{
 const s={...synthetic,roleSlots:[{key:'student_a'}]};
 const permits=minimum=>sandboxRule({slotIds:['noon'],roles:[{key:'student_a',kind:'student',mode:'onsite'}],
  checks:[{kind:'other-present-home-student',role:'student_a',minimum}]});
 const w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 const go=(min=8)=>buildTgCareerEligibility(w,[s],{qualifications:permits(min)}).candidates[0]?.bindingsBySlot.noon;
 for(let i=1;i<=7;i++){
   n.people['peer'+i]={kind:'student'};
   n.registry.enrollments.push({...n.registry.enrollments[0],personId:'peer'+i});
 }
 n.registry.enrollments.push({...n.registry.enrollments.at(-1)});
 assert.equal(go(),undefined);
 n.registry.enrollments[1].classId='home';
 assert.equal(go().length,9);
 assert.ok(go().every(b=>Object.keys(b).join()==='student_a'));
 for(const min of [0,1.5,42,'8'])assert.equal(go(min),undefined);
});

test('field-trip precondition is grade-matched, uses the current term and excludes a graduation trip',async()=>{
 const {allowsTgReviewDay}=await import('../src/runtime/tg-qualification-context.js');
 const go=(date,grade)=>allowsTgReviewDay({...calendarDay(date,grade),grade},['before-field-trip-in-term']);
 assert.equal(go('2026-12-03',1),true);
 assert.equal(go('2026-12-03',2),false);
 assert.equal(go('2026-12-04',1),false);
 assert.equal(go('2026-12-07',1),false);
 assert.equal(go('2027-05-03',1),true);
 assert.equal(go('2027-05-03',2),false);
 assert.equal(go('2026-08-03',1),false);
});

test('G0502 checks the next civil day is a real class meeting but uses only today’s ordinary slot',()=>{
 const s=tgCareerStory('G0502');
 const go=date=>buildTgCareerEligibility(world(date,'noon'),[s]).candidates[0]?.bindingsBySlot;
 assert.equal(go('2026-09-02'),undefined);
 assert.deepEqual(go('2026-09-03'),{noon:[{student_a:'a'}]});
 assert.equal(go('2026-09-04'),undefined);
 assert.equal(go('2026-09-10'),undefined);
});

test('G1019 lets a registered caregiver initiate the request before the trip without pre-granting consent',()=>{
 const s=tgCareerStory('G1019'),w=world('2026-12-01','noon'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true}};
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 assert.deepEqual(go(),{noon:[{parent_a:'care'}]});
 assert.equal(rt(w).facts.length,0);
 n.careLinks[0].studentId='b';
 assert.equal(go(),undefined);
 n.careLinks[0].studentId='a';
 w.position.date='2026-12-04';
 assert.equal(go(),undefined);
 w.position.date='2026-12-08';
 assert.equal(go(),undefined);
});

test('T5-064 checks the bound student’s latest consecutive official GSAT mocks without recording new facts',async()=>{
 const {entranceRecordEligible}=await import('../src/runtime/record-qualifications.js');
 const {seniorCalendar}=await import('../src/calendar/calendar.js');
 const w=world('2028-12-28','noon');
 const nodes=seniorCalendar.nodes.filter(n=>n.kind==='mock-gsat');
 const [n2,n3,n4]=nodes.slice(-3);
 const mark=(n,score)=>({nodeId:n.id,family:'gsat',date:n.date,score,countsTowardSemester:false});
 const mocks=[mark(n2,50),mark(n3,70),mark(n4,75)];
 const entrance={cohort:2026,completed:nodes.map(n=>({id:n.id,date:n.date})),students:{a:{mocks}}};
 const testRule=TG_REVIEWED_QUALIFICATIONS['T5-064'].checks[0].query;
 const go=(id='a')=>entranceRecordEligible({entrance},id,testRule,w);
 assert.equal(go(),true);
 assert.equal(go('b'),false);
 mocks[2].score=65;
 assert.equal(go(),false); // an earlier increase does not excuse a latest decline
 mocks[2].score=75;
 entrance.completed.pop();
 assert.equal(go(),false);
 entrance.completed.push({id:n4.id,date:n4.date});
 mocks[2].family='subject';
 assert.equal(go(),false);
 mocks[2].family='gsat';
 mocks.push({...mocks[2]});
 assert.equal(go(),false);
 mocks.pop();
 w.position.date=n4.dates.at(-1);
 assert.equal(go(),true); // latest ended rounds are now n2 and n3 only
});

test('G1525 uses an actual administrative office appointment, not a casual teacher or expired assignment',()=>{
 const s=tgCareerStory('G1525'),w=world('2026-09-01','p2'),n=w.numeric.evolution.world;
 const a={from:'2026-07-20',until:null,classId:null};
 n.registry.assignments=[
  {...a,roleId:2,personId:'officeA'},
  {...a,roleId:5,personId:'officeB'},
  {...a,roleId:6,personId:'expired',until:'2026-08-25'},
  {...a,roleId:2,personId:'not-office',classId:'home'},
  {...a,roleId:8,personId:'teacher'},
  {...a,roleId:10,personId:'helper'}
 ];
 assert.deepEqual(buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.p2,[{staff_a:'officeA'},{staff_a:'officeB'}]);
 w.position.slotId='lunch';
 assert.equal(buildTgCareerEligibility(w,[s]).candidates.length,0);
});

test('G1004 is restricted to a grade-two upcoming ordinary Friday field trip and registered parent',()=>{
 const s=tgCareerStory('G1004');
 const go=date=>{
  const w=world(date,'noon');w.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
  return buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 };
 assert.deepEqual(go('2027-11-24'),{noon:[{parent_a:'care'}]});
 assert.equal(go('2027-12-03'),undefined);
 assert.equal(go('2027-12-06'),undefined);
 assert.equal(go('2026-12-01'),undefined);
 assert.equal(go('2028-05-04'),undefined);
});

test('GSAT registration requires the canonical completed node; missing or recently joined profiles prove neither status',async()=>{
 const {entranceRecordEligible}=await import('../src/runtime/record-qualifications.js');
 const {admissionCalendar}=await import('../src/calendar/admissions.js');
 const node=admissionCalendar(2026,SENIOR_CALENDAR_VERSION).find(n=>n.kind==='gsat-register');
 const w=world('2028-12-28','noon'),student={joinedAt:'2028-07-24'};
 const entrance={cohort:2026,completed:[{id:node.id,kind:node.kind,date:node.date}],students:{a:student}};
 const go=(query,id='a')=>entranceRecordEligible({entrance},id,{kind:'record-v1',subject:'participant',query},w);
 assert.equal(go('gsat-not-registered'),true);assert.equal(go('gsat-registered'),false);
 student.gsat={registered:true};
 assert.equal(go('gsat-not-registered'),false);assert.equal(go('gsat-registered'),true);
 assert.equal(go('gsat-not-registered','b'),false);
 student.joinedAt=addDays(node.date,1);
 assert.equal(go('gsat-registered'),false);
 student.joinedAt='2028-07-24';
 delete student.gsat;
 entrance.completed[0].date=addDays(node.date,-1);
 assert.equal(go('gsat-not-registered'),false);
 entrance.completed[0].date=node.date;
 w.position.date=node.date;
 assert.equal(go('gsat-not-registered'),false);
});

test('two days ago is a real instruction day and private remote windows exclude actual late study',async()=>{
 const {allowsTgReviewDay}=await import('../src/runtime/tg-qualification-context.js');
 const go=(date,key)=>allowsTgReviewDay({...calendarDay(date,1),grade:1},[key]);
 assert.equal(go('2026-09-02','two-days-ago-instruction-day'),true);
 assert.equal(go('2026-09-01','two-days-ago-instruction-day'),false);
 assert.equal(go('2026-09-02','school-without-night-study'),true);
 assert.equal(go('2026-09-03','school-without-night-study'),false);
});

test('G0539 checks the exact next school day and a distinct present student, never the next available day',()=>{
 const s=tgCareerStory('G0539'),w=world('2026-09-03','p2'),n=w.numeric.evolution.world;
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 assert.equal(go(),undefined);
 n.registry.enrollments[1].classId='home';
 assert.ok(go()?.p2);
 w.position.date='2026-09-04';
 assert.equal(go(),undefined);
});

test('G1066 is available only through the ordinary private slot without scheduled night study',()=>{
 const s=tgCareerStory('G1066');
 const go=(date,slot)=>buildTgCareerEligibility(world(date,slot),[s]).candidates[0]?.bindingsBySlot;
 assert.deepEqual(go('2026-09-02','private'),{private:[{student_a:'a'}]});
 assert.equal(go('2026-09-03','private'),undefined);
 assert.equal(go('2026-09-05','private'),undefined);
});

test('G0480 requires the same person to hold active homeroom teaching and academic office appointments',()=>{
 const s=tgCareerStory('G0480'),w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 const a={from:'2026-07-20',until:null};
 n.registry.assignments=[{...a,personId:'teacher',roleId:8,classId:'home'},{...a,personId:'office',roleId:2,classId:null}];
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 assert.equal(go(),undefined);
 n.registry.assignments[1].personId='teacher';
 assert.deepEqual(go(),{noon:[{teacher_a:'teacher'}]});
 n.registry.assignments[1].until='2026-09-01';
 assert.equal(go(),undefined);
});

test('G0187 needs a distinct recent transfer with a true effective enrollment, never the bound speaker',()=>{
 const s=tgCareerStory('G0187'),w=world('2026-09-10','p2'),n=w.numeric.evolution.world;
 const row=n.registry.enrollments[1];
 Object.assign(row,{classId:'home',from:'2026-09-04'});
 n.registry.transfers=[{personId:'b',classId:'home',completedAt:'2026-09-04',status:'completed'}];
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.p2;
 assert.deepEqual(go(),[{student_a:'a'}]);
 w.position.date='2026-09-14';
 assert.equal(go(),undefined);
 w.position.date='2026-09-10';row.from='2026-09-03';
 assert.equal(go(),undefined);
});

test('G1675 uses the actual teaching subject and an ordinary previous class with a distinct peer',()=>{
 const s=tgCareerStory('G1675'),w=world('2026-09-01','p2'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 rt(w).plan.subject='數學';assert.equal(go(),undefined);
 for(const subject of ['國文','英文']){
  rt(w).plan.subject=subject;assert.deepEqual(go().p2,[{student_a:'a'},{student_a:'b'}]);
 }
 n.registry.enrollments[1].classId='other';assert.equal(go(),undefined);
});

test('own senior-autumn report requires an actual same-enrollment result and the official publication day',async()=>{
 const {academicRecordEligible}=await import('../src/runtime/record-qualifications.js');
 const {assessmentCalendar}=await import('../src/calendar/calendar.js');
 const termId='2028:autumn',calendar=assessmentCalendar(termId,3);
 const w=world(calendar.publicationDate,'noon'),n=w.numeric.evolution.world;
 n.registry.enrollments[0].id='own-current';
 const term={closed:true,closedAt:calendar.marksCloseDate,grade:3,results:[{id:'a'}],rows:[{id:'a',enrollmentId:'own-current'}]};
 const s={version:2,terms:{[termId]:term},students:{a:{}}};
 const go=()=>academicRecordEligible(w,'a',{kind:'record-v1',query:'published-own-autumn-grade-3',subject:'participant'},s);
 assert.equal(go(),true);
 w.position.date=addDays(calendar.publicationDate,-1);
 assert.equal(go(),false);
 w.position.date=calendar.publicationDate;term.rows[0].enrollmentId='other';
 assert.equal(go(),false);
 term.rows[0].enrollmentId='own-current';term.results[0].id='b';
 assert.equal(go(),false);
});

test('T5-124 only reserves the student, with a distinct peer and an actual appointed non-player homeroom subject teacher',()=>{
 const s=tgCareerStory('T5-124'),w=world(s.window.dates[0],'noon'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.noon;
 const appointment={from:'2026-07-20',until:null,roleId:8,classId:'home'};
 n.registry.assignments=[{...appointment,personId:'player'}];
 assert.equal(go(),undefined);
 n.registry.assignments.push({...appointment,personId:'teacher',classId:'other'});
 assert.equal(go(),undefined);
 n.registry.assignments[1].classId='home';
 assert.deepEqual(go(),[{student_a:'a'},{student_a:'b'}]);
 n.registry.assignments[1].until=w.position.date;
 assert.equal(go(),undefined);
});

test('T5-129 uses a real primary caregiver for the bound child without binding or persisting an opening contact',()=>{
 const s=tgCareerStory('T5-129'),w=world(s.window.dates[0],'noon'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';n.registry.profiles={care:{primaryContact:true}};
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.noon;
 assert.deepEqual(go(),[{student_a:'a'}]);
 n.careLinks.push({caregiverId:'care',studentId:'b'});
 assert.equal(go(),undefined);
 assert.equal(rt(w).facts.length,0);
});

test('T6 GSAT release requires committed canonical milestones and separates registered examinees from a nonparticipant',async()=>{
 const {entranceRecordEligible}=await import('../src/runtime/record-qualifications.js');
 const {admissionCalendar}=await import('../src/calendar/admissions.js');
 const nodes=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
 const [register,exam,release]=['gsat-register','gsat-exam','gsat-release'].map(kind=>nodes.find(n=>n.kind===kind));
 const w=world(release.date,'noon'),a={joinedAt:'2026-07-20'},b={joinedAt:'2026-07-20',
   gsat:{registered:true,examDate:exam.date,published:true,publishedAt:release.date}};
 const mark=({id,kind,date})=>({id,kind,date});
 const entrance={cohort:2026,completed:[mark(register),mark(exam)],students:{a,b}};
 const go=(query,person)=>entranceRecordEligible({entrance},person,{kind:'record-v1',query,subject:'participant'},w);
 const own='gsat-own-published', non='gsat-nonparticipant-after-release';
 assert.equal(go(own,'b'),false);
 assert.equal(go(non,'a'),false);
 entrance.completed.push(mark(release));
 assert.equal(go(own,'b'),true);
 assert.equal(go(non,'a'),true);
 assert.equal(go(own,'a'),false);
 assert.equal(go(non,'b'),false);
 w.position.date=addDays(release.date,-1);
 assert.equal(go(own,'b'),false);
 assert.equal(go(non,'a'),false);
 w.position.date=release.date;
 b.gsat.publishedAt=addDays(release.date,-1);
 assert.equal(go(own,'b'),false);
 b.gsat.publishedAt=release.date;
 entrance.completed[1].date=addDays(exam.date,-1);
 assert.equal(go(own,'b'),false);
 a.gsat={registered:false,published:true};
 assert.equal(go(non,'a'),false);
 a.gsat=null;a.joinedAt=addDays(register.date,1);
 assert.equal(go(non,'a'),false);
});

test('reviewed private G player-only parts bind the actual player and no student',()=>{
 const w=world('2026-09-02','early'),ids=['G1700','G1708'],catalog=ids.map(tgCareerStory);
 const actual=buildTgCareerEligibility(w,catalog);
 assert.deepEqual(actual.candidates.map(c=>c.bindingsBySlot),[{private:[{player_teacher:'player'}]},{private:[{player_teacher:'player'}]}]);
 assert.deepEqual(buildTgCareerEligibility(w,catalog,{usedStoryIds:ids}).candidates,[]);
 w.position.date='2026-09-05';
 assert.deepEqual(buildTgCareerEligibility(w,catalog).candidates,[]);
});

test('G0116 establishes rain in its opening without simulating weather, but must have a present linked child',()=>{
 const w=world('2026-09-02','noon'),story=tgCareerStory('G0116'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true}};
 const go=()=>buildTgCareerEligibility(w,[story]).candidates[0]?.bindingsBySlot;
 assert.deepEqual(go(),{noon:[{guardian_a:'care'}]});
 n.registry.enrollments[0].until='2026-09-02';
 assert.equal(go(),undefined);
 n.registry.enrollments[0].until=null;w.position.date='2026-10-05';
 assert.equal(go(),undefined);
});

test('T6-001 and T6-007 read actual replayed GSAT publication and bind different students',async()=>{
 const {admissionCalendar,ADMISSIONS_POLICY}=await import('../src/calendar/admissions.js');
 const w=world('2029-02-27','noon'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';
 const nodes=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
 const append=input=>rt(w).history.push({type:'academic',data:{version:2,input,randomBefore:createRandom(17).snapshot()}});
 append({action:'open',termId:'2028:autumn',year:2028,grade:3,roster:['a','b'].map(personId=>({personId,id:personId,classId:'home'})),classes:[{id:'home',size:2}],offered:null});
 append({action:'entrance',node:'init',date:'2028-07-24',cohort:2026,policy:ADMISSIONS_POLICY,people:['a','b'],continuousIds:['a','b'],seed:'tg-own-vs-no-gsat'});
 for(const [personId,intent] of [['a','university'],['b','work']])append({action:'entrance',node:'decision',
   date:'2028-09-05',sourceOrder:rt(w).history.length+1,personId,
   windows:nodes.filter(n=>n.kind==='application-register'),decision:{kind:'strategy',intent,group:1}});
 const commitNode=kind=>{
  const node=nodes.find(n=>n.kind===kind);
  append({action:'entrance',node:kind,nodeId:node.id,date:node.date,sourceOrder:rt(w).history.length+1,
    people:['a','b'],continuousIds:['a','b'],...(node.dates?{examDates:node.dates}:{})});
 };
 const stories=['T6-001','T6-007'].map(tgCareerStory);
 const go=()=>buildTgCareerEligibility(w,stories).candidates.map(c=>[c.storyId,c.bindingsBySlot]);
 commitNode('gsat-register');commitNode('gsat-exam');
 assert.deepEqual(go(),[]);
 commitNode('gsat-release');
 const snapshot=JSON.stringify(w);
 assert.deepEqual(go(),[['T6-001',{noon:[{student_a:'a'}]}],['T6-007',{noon:[{student_a:'b'}]}]]);
 assert.equal(JSON.stringify(w),snapshot);
 const scale=tgCareerStory('T6-025');
 const getScale=()=>buildTgCareerEligibility(w,[scale]).candidates[0]?.bindingsBySlot;
 assert.equal(getScale(),undefined);
 n.school={id:'school:demo'};
 const mathId='staff:school%3Ademo:teacher:數學:0';
 n.people[mathId]={kind:'other',roleIds:[8]};
 const math={id:'appointment:teacher:數學:0',personId:mathId,classId:null,roleId:8,from:'2026-07-20',until:null};
 n.registry.assignments.push(math);
 assert.deepEqual(getScale(),{noon:[{student_a:'a'}]});
 assert.equal(rt(w).facts.length,0);
 n.registry.enrollments[1].classId='other';assert.equal(getScale(),undefined);
 n.registry.enrollments[1].classId='home';
 math.until=w.position.date;assert.equal(getScale(),undefined);
 n.registry.assignments.pop();

 const officer=tgCareerStory('T6-020');
 const getOfficer=()=>buildTgCareerEligibility(w,[officer]).candidates[0]?.bindingsBySlot;
 assert.equal(getOfficer(),undefined);
 n.people.a.roleIds=[11,14];
 assert.equal(getOfficer(),undefined);
 const job={personId:'a',classId:'other',roleId:14,from:'2028-09-01',until:null};
 n.registry.assignments.push(job);
 assert.equal(getOfficer(),undefined);
 job.classId='home';
 assert.deepEqual(getOfficer(),{noon:[{student_a:'a',student_b:'b'}]});
 job.until=w.position.date;
 assert.equal(getOfficer(),undefined);
 w.position.date='2029-03-06';w.position.slotId='p5';
 assert.deepEqual(go(),[]);
 w.position.date='2029-03-12';w.position.slotId='noon';
 assert.deepEqual(go(),[]);
});

test('on-site safety staff does not replace two distinct present homeroom pupils',()=>{
 const w=world('2026-09-02','p2'),n=w.numeric.evolution.world,s=tgCareerStory('G1115');
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot.p2;
 n.people.s={kind:'other'};n.registry.assignments.push({personId:'s',classId:null,roleId:10,from:'2026-07-20',until:null});
 assert.equal(go(),undefined);
 n.registry.enrollments[1].classId='home';
 assert.deepEqual(go(),[{staff_a:'s'}]);
 n.registry.assignments[0].until=w.position.date;
 assert.equal(go(),undefined);
});

test('noon handoff requires an intact noon-to-p5 pair, not lunch, evening or a protected slot',async()=>{
 const {allowsTgReviewSlot}=await import('../src/runtime/tg-qualification-context.js');
 const orig={...calendarDay('2026-09-02',1),grade:1};
 const noon=orig.slots.find(s=>s.id==='noon'),p5=orig.slots.find(s=>s.id==='p5');
 const allow=(day,slot=p5)=>allowsTgReviewSlot(day,slot,['immediately-after-noon']);
 assert.equal(allow(orig),true);
 assert.equal(allow(orig,noon),false);
 assert.equal(allow({...orig,slots:orig.slots.filter(s=>s.id!=='noon')}),false);
 for(const s of [noon,p5]){
  const protectedSlot={...s,protected:true};
  assert.equal(allow({...orig,slots:orig.slots.map(a=>a===s?protectedSlot:a)},s===p5?protectedSlot:p5),false);
 }
});

test('G1113 uses the registered son and continuous real enrollment across two formal semesters, not a stored cleaning duty',()=>{
 const w=world('2027-02-22','early'),n=w.numeric.evolution.world,s=tgCareerStory('G1113');
 n.registry.profiles={a:{gender:'male'},care:{primaryContact:true}};
 const go=()=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 assert.deepEqual(go(),{early:[{parent_a:'care'}]});
 n.registry.enrollments[0].from='2026-08-25'; // Missed previous term opening.
 assert.equal(go(),undefined);
 n.registry.enrollments[0].from='2026-08-24';
 n.registry.profiles.a.gender='female';assert.equal(go(),undefined);
 delete n.registry.profiles.a.gender;assert.equal(go(),undefined);
 n.registry.profiles.a.gender='male';
 w.position.date='2026-09-02';assert.equal(go(),undefined);
 w.position.date='2027-02-22';w.position.slotId='p1';assert.equal(go(),undefined);
});

test('G1160 checks literal civil month end without making up a range or allowing holidays',()=>{
 const s=tgCareerStory('G1160');
 const go=date=>buildTgCareerEligibility(world(date,'private'),[s]).candidates[0]?.bindingsBySlot;
 assert.deepEqual(go('2026-09-30'),{private:[{teacher_self:'player'}]});
 assert.equal(go('2026-09-29'),undefined);
 assert.equal(go('2026-10-31'),undefined);
 assert.deepEqual(go('2028-02-29'),{private:[{teacher_self:'player'}]});
});

test('first-stage admission qualification distinguishes published pass counts and excludes other routes or later outcomes',async()=>{
 const {applicationFirstStage,entranceRecordEligible}=await import('../src/runtime/record-qualifications.js');
 const {admissionCalendar}=await import('../src/calendar/admissions.js');
 const ns=admissionCalendar(2026,SENIOR_CALENDAR_VERSION),w=world('2029-04-02','noon');
 const [reg,screen]=['application-register','application-screen'].map(kind=>ns.find(n=>n.kind===kind));
 const row=(programmeId,status='screened',route='application')=>({programmeId,status,route,screenedAt:screen.date});
 const a={joinedAt:'2028-07-24',applications:[row('a'),row('b'),row('c','rejected'),row('d','screened','technical')]};
 const entrance={cohort:2026,completed:[reg],students:{a}};
 const go=query=>entranceRecordEligible({entrance},'a',{kind:'record-v1',subject:'participant',query:'application-first-stage-'+query},w);
 const list=()=>applicationFirstStage({entrance},'a','participant',w);
 assert.equal(go('published'),false);
 entrance.completed.push(screen);
 assert.deepEqual(list(),['a','b']);
 assert.equal(go('multiple'),true);
 assert.equal(go('three'),false);
 assert.equal(go('one'),false);
 assert.equal(go('none'),false);
 a.applications[2].status='screened';
 assert.equal(go('three'),true);
 a.applications[0].status='rejected';
 a.applications[2].status='rejected';
 assert.equal(go('one-with-rejection'),true);
 assert.equal(go('one'),true);
 a.applications[1].status='rejected';
 assert.equal(go('none'),true);
 assert.equal(go('pass'),false);
 a.applications[1].reviewedAt='2029-05-28';
 assert.equal(list(),null);
 delete a.applications[1].reviewedAt;
 a.applications[1].programmeId='a';
 assert.equal(list(),null);
 a.applications=[row('only-treatment','screened','technical')];
 assert.equal(go('none'),false);
 a.applications=[row('only-general')];
 assert.equal(go('one'),true);assert.equal(go('one-with-rejection'),false);
 w.position.date='2029-03-29';
 assert.equal(go('published'),false);
});

test('the tomorrow camp guard uses the next civil day in the same first-week T1 theme',async()=>{
 const {allowsTgReviewDay}=await import('../src/runtime/tg-qualification-context.js');
 const go=(date,grade=1)=>allowsTgReviewDay(calendarDay(date,grade),['tomorrow-first-summer-instruction']);
 assert.equal(go('2026-07-23'),true);
 assert.equal(go('2026-07-24'),false);
 assert.equal(go('2026-07-27'),false);
 assert.equal(go('2026-07-23',2),false);
 assert.equal(go('2026-09-02'),false);
});

test('T1-147 checks the actual mother privately without creating a new story binding or past message',()=>{
 const w=world('2026-12-07','noon'),n=w.numeric.evolution.world;
 const story=tgCareerStory('T1-147');
 const candidates=()=>buildTgCareerEligibility(w,[story]).candidates;
 n.registry.profiles={care:{familyRole:'father',primaryContact:true}};
 assert.deepEqual(candidates(),[]);
 n.registry.profiles.care.familyRole='mother';
 n.registry.profiles.care.primaryContact=false;
 const before=structuredClone(w);
 assert.deepEqual(candidates()[0]?.bindingsBySlot,{noon:[{student_a:'a'}]});
 assert.deepEqual(w,before);
 n.careLinks[0].studentId='b';
 assert.deepEqual(candidates(),[]);
});

test('T1 first festival aftermath uses approved after-window and actual former-day enrollment, not quota',()=>{
 const w=world('2026-12-17','noon'),n=w.numeric.evolution.world;
 const story=tgCareerStory('T1-151');
 assert.equal(story.quotaDate,'2026-12-15');
 const candidates=()=>buildTgCareerEligibility(w,[story]).candidates;
 assert.ok(candidates()[0]?.slotIds.includes('noon'));
 n.registry.enrollments[0].from='2026-12-13';
 assert.deepEqual(candidates(),[]);
 assert.deepEqual(buildTgCareerEligibility(world('2026-12-11','noon'),[story]).candidates,[]);
});

test('T6 final fair and graduation use separate official windows before and after the protected fair',()=>{
 const fair=tgCareerStory('T6-110'),grad=tgCareerStory('T6-113');
 const hits=(date)=>buildTgCareerEligibility(world(date,'noon'),[fair,grad]).candidates.map(c=>c.storyId);
 assert.deepEqual(hits('2029-05-17'),['T6-110']);
 assert.deepEqual(hits('2029-05-18'),[]);
 assert.deepEqual(hits('2029-05-21'),['T6-113']);
 assert.deepEqual(hits('2029-05-31'),['T6-113']);
 assert.deepEqual(hits('2029-06-01'),[]);
 assert.deepEqual(hits('2029-06-04'),[]);
});

test('senior final-placement gates separate authoritative confirmation from offers and actual publication', async()=>{
 const {entranceRecordEligible}=await import('../src/runtime/record-qualifications.js');
 const {admissionCalendar}=await import('../src/calendar/admissions.js');
 const w=world('2029-05-30','noon'), n=w.numeric.evolution.world;
 const release=admissionCalendar(2026,SENIOR_CALENDAR_VERSION).find(x=>x.kind==='application-result');
 const p={personId:'a',joinedAt:'2028-08-28',offers:[{status:'regular',route:'application'}]};
 const entrance={cohort:2026,adoptedAt:'2028-08-28',completed:[],students:{a:p}};
 const base=(query,person,subject)=>entranceRecordEligible({entrance},person,{kind:'record-v1',subject,query},w);
 const placement=()=>base('unconfirmed-final-placement','a','participant');
 const beforeRelease=()=>base('unconfirmed-final-placement-before-application-release','care','caregiver-student');
 const original=structuredClone({w,entrance});
 assert.equal(placement(),true);assert.equal(beforeRelease(),true);
 assert.deepEqual({w,entrance},original);
 p.confirmed={offerId:'o1',route:'stars',programmeId:'j',date:'2029-03-21'};
 assert.equal(placement(),false);assert.equal(beforeRelease(),false);
 delete p.confirmed;
 w.position.date=release.date;
 assert.equal(beforeRelease(),true);
 entrance.completed.push({id:release.id,kind:release.kind,date:release.date});
 assert.equal(beforeRelease(),false);assert.equal(placement(),true);
 entrance.completed.pop();w.position.date=addDays(release.date,1);
 assert.equal(beforeRelease(),false);
 w.position.date='2029-05-30'; n.careLinks[0].studentId='b';
 assert.equal(beforeRelease(),false);
});

test('the early portfolio story requires an actual grade 1/2 term and the registered caregiver',()=>{
 const story=tgCareerStory('G0918');
 const grade1=world('2026-09-02','noon'), grade2=world('2027-09-02','noon'), grade3=world('2028-09-05','noon');
 for(const w of [grade1,grade2,grade3])w.numeric.evolution.world.registry.profiles={care:{primaryContact:true}};
 const go=w=>buildTgCareerEligibility(w,[story]).candidates;
 assert.deepEqual(go(grade1)[0]?.bindingsBySlot,{noon:[{guardian_a:'care'}]});
 assert.ok(go(grade2).length);
 assert.deepEqual(go(grade3),[]);
 grade1.numeric.evolution.world.registry.profiles.care.primaryContact=false;
 assert.deepEqual(go(grade1),[]);
});

test('approved parent openings use the exact registered relationship; physically required child stays mandatory',()=>{
 const w=world('2026-09-02','noon'),n=w.numeric.evolution.world;
 n.registry.profiles={care:{primaryContact:true}};
 const ids=['G0022','G0153','G0155','G0541','G0573','G0634'];
 const story=ids.map(tgCareerStory);
 const matches=()=>buildTgCareerEligibility(w,story,{qualifications:TG_REVIEWED_QUALIFICATIONS}).candidates;
 assert.equal(matches().length,6);
 assert.ok(matches().every(c=>c.bindingsBySlot.noon.some(b=>b.guardian_a==='care')));
 n.registry.enrollments[0].until=w.position.date;
 assert.deepEqual(matches(),[]);
});

test('school staff story roles require the actual dated appointment, not just an NPC label',()=>{
 const w=world('2026-09-02','noon'),n=w.numeric.evolution.world;
 n.people.office={kind:'other',roleIds:[2,5]};n.people.other={kind:'other',roleIds:[2,5]};
 n.registry.assignments=[
  {personId:'office',roleId:2,classId:null,from:'2026-08-24',until:null},
  {personId:'other',roleId:5,classId:null,from:'2026-08-24',until:null}
 ];
 const stories=['G0237','G0890'].map(tgCareerStory);
 const read=()=>Object.fromEntries(buildTgCareerEligibility(w,stories,{qualifications:TG_REVIEWED_QUALIFICATIONS}).candidates.map(c=>[c.storyId,c.bindingsBySlot]));
 assert.deepEqual(read(),{G0237:{noon:[{staff_a:'office'}]},G0890:{noon:[{staff_a:'other'}]}});
 n.registry.assignments[0].until=w.position.date;
 assert.deepEqual(read(),{G0890:{noon:[{staff_a:'other'}]}});
});

test('G1092 requires matching active Chinese appointments without office duty, not a resurrected timetable',()=>{
 const story=tgCareerStory('G1092'),w=world('2026-09-01','noon'),n=w.numeric.evolution.world;
 n.school={id:'school:demo'};
 const id='staff:school%3Ademo:teacher:國文:0';
 n.people[id]={kind:'other',roleIds:[8]};
 const home={id:'valid-class-appointment',personId:id,roleId:8,classId:'home',from:'2026-07-20',until:null};
 const school={...home,id:'appointment:teacher:國文:0',classId:null};
 rt(w).plan.subject='國文';
 n.registry.assignments=[home,school];
 const go=()=>buildTgCareerEligibility(w,[story],{qualifications:TG_REVIEWED_QUALIFICATIONS}).candidates[0]?.bindingsBySlot;
 const snapshot=JSON.stringify(w);
 assert.deepEqual(go(),{noon:[{teacher_a:id}]});
 assert.equal(JSON.stringify(w),snapshot);
 w.position.date='2026-09-04';assert.equal(go(),undefined);
 w.position.date='2026-09-01';
 rt(w).plan.subject='英文';assert.equal(go(),undefined);
 rt(w).plan.subject='國文';
 school.id='appointment:teacher:英文:0';assert.equal(go(),undefined);
 school.id='appointment:teacher:國文:0';
 home.classId='other';assert.equal(go(),undefined);
 home.classId='home';
 school.until=w.position.date;assert.equal(go(),undefined);
 school.until=null;
 n.people[id].roleIds.push(2);
 n.registry.assignments.push({...school,id:'actual-office-appointment',roleId:2});
 assert.equal(go(),undefined);
});

test('parent-day contacts bind the actual family: a returned form is not consent and a handover cannot cross households',()=>{
 const w=world('2026-09-02','noon'),n=w.numeric.evolution.world;
 n.registry.enrollments[1].classId='home';
 n.people.a.familyId='family-a';n.people.b.familyId='family-b';
 n.families={'family-a':{id:'family-a'},'family-b':{id:'family-b'}};
 n.people.care.familyId='family-a';
 n.people.otherCare={kind:'caregiver',familyId:'family-b'};
 n.people.altCare={kind:'caregiver',familyId:'family-a'};
 n.registry.profiles={care:{familyRole:'mother',primaryContact:true},
  otherCare:{familyRole:'father',primaryContact:true},altCare:{familyRole:'father',primaryContact:false}};
 n.careLinks.push({caregiverId:'otherCare',studentId:'b'},{caregiverId:'altCare',studentId:'a'});
 const before=tgCareerStory('T1-070'),after=tgCareerStory('T1-073'),handover=tgCareerStory('T1-081');
 const go=s=>buildTgCareerEligibility(w,[s]).candidates[0]?.bindingsBySlot;
 w.position.date=before.window.dates[0];
 const state=JSON.stringify(w);
 assert.deepEqual(go(before),{noon:[{guardian_a:'care',guardian_b:'otherCare'},{guardian_a:'otherCare',guardian_b:'care'}]});
 assert.equal(go(after),undefined);
 assert.equal(go(handover),undefined);
 assert.equal(JSON.stringify(w),state);
 w.position.date='2026-09-05';
 assert.equal(go(before),undefined);assert.equal(go(after),undefined);assert.equal(go(handover),undefined);
 w.position.date=after.window.dates[0];
 assert.equal(go(before),undefined);
 assert.deepEqual(go(after),{noon:[{guardian_a:'care',guardian_b:'otherCare'},{guardian_a:'otherCare',guardian_b:'care'}]});
 assert.deepEqual(go(handover),{noon:[{guardian_a:'care',guardian_b:'altCare'}]});
 const r={storyId:handover.id,date:w.position.date,slotId:'noon',bindings:{guardian_a:'care',guardian_b:'altCare'}};
 assert.equal(validateTgCareerReservation(w,[handover],r),true);
 n.people.altCare.familyId='family-b';
 assert.equal(validateTgCareerReservation(w,[handover],r),false);
 n.people.altCare.familyId='family-a';
 n.careLinks.push({caregiverId:'care',studentId:'b'});
 assert.equal(go(handover),undefined);assert.equal(go(after),undefined);
 assert.equal(rt(w).facts.length,0);
});

test('scenario-local staff need no appointment: their binding belongs only to that story and retains date/period authority',()=>{
 const w=world('2026-09-01','noon');
 const originals=['G0237','G0890'].map(tgCareerStory);
 const rules=Object.fromEntries(originals.map(s=>[s.id,{
  sha256:s.sha256,dayKinds:['school'],grades:[1],periods:['afternoon'],roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]
 }]));
 const before=JSON.stringify(w);
 const got=currentEligibility(w,originals,{qualifications:rules});
 assert.deepEqual(got.candidates.map(s=>s.bindingsBySlot.noon),[
  [{staff_a:'tg-local:G0237:staff_a'}],[{staff_a:'tg-local:G0890:staff_a'}]
 ]);
 assert.equal(JSON.stringify(w),before);
 assert.equal(validateTgCareerReservation(w,originals,{date:w.position.date,slotId:'noon',storyId:'G0237',
  bindings:{staff_a:'tg-local:G0890:staff_a'}},{qualifications:rules}),false);
 w.position.slotId='private';assert.equal(currentEligibility(w,originals,{qualifications:rules}).candidates.length,0);
 w.position.slotId='noon';w.position.date='2027-09-01';
 assert.equal(currentEligibility(w,originals,{qualifications:rules}).candidates.length,0);
});

test('corrected G staff cases use scene actors, retaining the formal exam-week exception',()=>{
 const go=(id,date,slot='noon')=>currentEligibility(world(date,slot),[tgCareerStory(id)]).candidates[0];
 for(const id of ['G0237','G0890','G0812','G1092']){
  const row=go(id,'2026-09-01');
  const key=tgCareerStory(id).roleSlots[0].key;
  assert.deepEqual(row?.bindingsBySlot.noon,[{[key]:`tg-local:${id}:${key}`}]);
  assert.equal(go(id,'2026-10-05'),undefined);
  assert.equal(go(id,'2026-09-01','private'),undefined);
 }
 assert.ok(go('G0817','2026-09-29'));
 assert.equal(go('G0817','2026-09-22'),undefined);
 assert.equal(go('G0817','2026-10-05'),undefined);
});

test('an older manuscript lock stays untouched; the current manuscript accepts only its scoped scene role',async()=>{
 const {tgCurrentCareerReservation}=await import('../src/runtime/tg-career-state.js');
 const story=tgCareerStory('G0237'),w=world('2026-09-01','noon');
 w.numeric.evolution.world.registry.assignments.push({personId:'office',roleId:2,classId:null,from:'2026-07-20',until:null});
 const row={storyId:story.id,sourceSha256:historicalStory(story).sha256,slotId:'noon',bindings:{staff_a:'office'},type:'G'};
 assert.notEqual(row.sourceSha256,story.sha256);
 const lock={version:2,date:w.position.date,catalogueVersion:'fixture',selected:[row]};
 const before=JSON.stringify({w,lock});
 assert.equal(tgCurrentCareerReservation(w,lock),null);
 assert.equal(tgCurrentCareerReservation(w,{...lock,version:4}),null);
 assert.equal(tgCurrentCareerReservation(w,{...lock,version:4,selected:[{...row,sourceSha256:story.sha256,bindings:{staff_a:'tg-local:G0237:staff_a'}}]})?.bindings.staff_a,'tg-local:G0237:staff_a');
 assert.equal(JSON.stringify({w,lock}),before);
});

test('broad caregiver visits retain the registered child and parent identity while freeing ordinary carriers',()=>{
 const w=world('2026-09-01','early'),n=w.numeric.evolution.world;
 const s=tgCareerStory('G0028'),child=tgCareerStory('G0037');
 n.registry.profiles={care:{familyRole:'father',primaryContact:true}};
 assert.ok(currentEligibility(w,[s]).candidates[0]?.slotIds.includes('p4'));
 assert.ok(currentEligibility(w,[s]).candidates[0]?.slotIds.includes('noon'));
 n.registry.profiles.care.familyRole='mother';
 assert.equal(currentEligibility(w,[s]).candidates.length,0);
 assert.ok(currentEligibility(w,[child]).candidates.length);
 n.registry.enrollments[0].until='2026-09-01';
 assert.equal(currentEligibility(w,[child]).candidates.length,0);
});

test('published B8 promotion manifest regenerates and is disjoint from pilot',async()=>{
 const {compileB8Promotions}=await import('../scripts/tg-promote-b8.mjs');
 const result=await compileB8Promotions();
 assert.ok(result.revised>=157);
 assert.ok(result.revised<=2400);
});

test('new rules preserve the official grade and the exact regular-exam eve established by the source',()=>{
 const g=tgCareerStory('G0912'),t=tgCareerStory('T1-005');
 const query=(date,story)=>currentEligibility(world(date),[story]).candidates;
 for(const date of ['2026-12-01','2027-05-04','2028-06-27'])assert.equal(query(date,g).length,1,date);
 for(const date of ['2026-11-30','2026-12-02','2028-06-26'])assert.equal(query(date,g).length,0,date);
 const w=world('2026-07-20');
 w.numeric.evolution.world.registry.profiles={care:{primaryContact:true,familyRole:'mother'}};
 assert.ok(currentEligibility(w,[t]).candidates.length);
 w.position.date='2027-07-20';
 assert.equal(currentEligibility(w,[t]).candidates.length,0);
});

test('current draws never silently fall back to retired fixed-time rules for an unverified manuscript version',()=>{
 assert.ok(Object.values(TG_ACTIVE_QUALIFICATIONS).every(rule=>rule.periods.length>0&&!rule.slotIds&&!rule.slotRequirements));
 const s={...tgCareerStory('G0032'),sha256:'f'.repeat(64)};
 const actual=currentEligibility(world('2026-10-08'),[s]);
 assert.deepEqual(actual.candidates,[]);
 assert.equal(actual.rejected[0].reason,'unverified-story-conditions');
});

test('express roster-level conditions count only active home members and distinguish compound surnames',()=>{
 const w=world('2026-09-01','early'),n=w.numeric.evolution.world,r=n.registry;
 const g=tgCareerStory('G1223'),h=tgCareerStory('G1278'),names=tgCareerStory('G1173');
 for(let i=0;i<39;i++){
  const id='extra'+i;n.people[id]={kind:'student'};
  r.enrollments.push({personId:id,classId:'home',from:'2026-07-20',until:null,status:'enrolled'});
 }
 const go=s=>currentEligibility(w,[s]).candidates;
 assert.ok(go(g).length);assert.ok(go(h).length);
 r.enrollments.at(-1).until='2026-09-01';
 assert.equal(go(g).length,0);assert.equal(go(h).length,0);
 r.enrollments.at(-1).until=null;
 r.profiles={a:{displayName:'歐陽明'},extra0:{displayName:'歐亮'},old:{displayName:'歐陽華'}};
 assert.equal(go(names).length,0);
 r.profiles.extra0.displayName='歐陽亮';
 const before=JSON.stringify(w);
 assert.equal(go(names).length,1);
 assert.equal(JSON.stringify(w),before);
});

test('story participants in a flashback must be the registered family; bindings do not establish contact',()=>{
 const s=tgCareerStory('G1752'),w=world('2026-09-01','early'),n=w.numeric.evolution.world;
 n.people.care.familyId='family-a';n.people.a.familyId='family-a';n.families={'family-a':{id:'family-a'}};
 n.registry.profiles={care:{familyRole:'mother',primaryContact:true}};
 const qualifications={[s.id]:{sha256:s.sha256,dayKinds:['school'],periods:['morning'],
  roles:[{key:'parent_a',kind:'caregiver',mode:'story-participant'}],
  checks:[{kind:'linked-present-child',role:'parent_a'}]}};
 const query=()=>currentEligibility(w,[s],{qualifications}).candidates;
 const before=JSON.stringify(w);
 assert.deepEqual(query()[0]?.bindingsBySlot.early,[{parent_a:'care'}]);
 assert.equal(JSON.stringify(w),before);assert.equal(rt(w).facts.length,0);
 n.people.care.familyId='unrelated';assert.equal(query().length,0);
 n.people.care.familyId='family-a';n.registry.enrollments[0].until='2026-08-31';
 assert.equal(query().length,0);
});

test('a second family contact must belong to the same enrolled child, not just be another contact',()=>{
 const s=tgCareerStory('G1088'),w=world('2026-09-01','early'),n=w.numeric.evolution.world;
 n.people.care.familyId='family-a';n.people.a.familyId='family-a';
 n.people.b.familyId='family-b';n.people.extra={kind:'caregiver',familyId:'family-b'};
 n.families={'family-a':{id:'family-a'},'family-b':{id:'family-b'}};
 n.registry.enrollments[1].classId='home';
 n.registry.profiles={care:{familyRole:'mother',primaryContact:true},extra:{familyRole:'father',primaryContact:false}};
 n.careLinks.push({caregiverId:'extra',studentId:'b'});
 const key=s.roleSlots[0].key;
 const qualifications={[s.id]:{sha256:s.sha256,dayKinds:['school'],periods:['morning'],
  roles:[{key,kind:'caregiver',mode:'opening-contact'}],checks:[{kind:'linked-additional-caregiver',role:key}]}};
 const query=()=>currentEligibility(w,[s],{qualifications}).candidates;
 assert.equal(query().length,0);
 n.people.extra.familyId='family-a';n.careLinks.at(-1).studentId='a';
 assert.deepEqual(query()[0]?.bindingsBySlot.early,[{[key]:'care'}]);
 assert.equal(rt(w).facts.length,0);
});

test('an official ranking improvement needs two published comparable regular exam records',async()=>{
 const {tgExamRankImproved}=await import('../src/runtime/tg-eligibility.js');
 const {assessmentCalendar}=await import('../src/calendar/calendar.js');
 const termId='2026:autumn', version=SENIOR_CALENDAR_VERSION;
 const policy=assessmentCalendar(termId,1,version);
 const round=(id,mark)=>({round:id,marks:[{id:'a',classId:'home',marks:{國文:mark},average:mark},
  ...Array.from({length:11},(_,i)=>({id:'peer'+i,classId:'home',marks:{國文:80-i},average:80-i}))]});
 const exams={termId,grade:1,assessments:[round(1,20),round(2,99)]};
 const go=(date,min=10,from='2026-08-25')=>tgExamRankImproved({grade:1,date},version,exams,'home','a',min,from);
 const publish=policy.examPublications.find(p=>p.round===2).date;
 assert.equal(go(publish,10),true);
 assert.equal(go(addDays(publish,-1),10),false);
 assert.equal(go(publish,12),false);
 assert.equal(go(publish,10,'2026-11-01'),false);
 exams.assessments[1].marks[0].marks={數學:99};
 assert.equal(go(publish,10),false);
});

test('the authoritative similar-score subset never compares incomplete, sealed or blended GSAT records',async()=>{
 const {samePublishedGsatLevels}=await import('../src/runtime/tg-eligibility.js');
 const make=()=>({published:true,subjects:{國文:8,英文:6,數學A:0,數學B:15,社會:9,自然:7}});
 const a=make(),b=make();
 assert.equal(samePublishedGsatLevels(a,b),true);
 b.published=false;assert.equal(samePublishedGsatLevels(a,b),false);
 b.published=true;b.subjects.數學B=14;assert.equal(samePublishedGsatLevels(a,b),false);
 b.subjects.數學B=15;delete b.subjects.自然;
 assert.equal(samePublishedGsatLevels(a,b),false);
});

test('the seven owner-approved situations are narration, never new global records',()=>{
 const cases={G0842:['2026-09-01'],G1262:['2026-09-01'],G1510:['2026-09-01'],
  G1068:['2026-09-01'],G1355:['2026-09-01'],'T2-034':['2027-04-12','2027-04-13'],'T6-109':['2029-05-17']};
 for(const [id,dates] of Object.entries(cases)){
  const story=tgCareerStory(id);
  for(const date of dates){
   const w=world(date);
   w.numeric.evolution.world.registry.enrollments[1].classId='home';
   const before=JSON.stringify(w);
   const actual=currentEligibility(w,[story]).candidates[0];
   assert.equal(actual?.storyId,id,date);
   assert.equal(JSON.stringify(w),before);
   assert.equal(currentEligibility(w,[story],{usedStoryIds:[id]}).candidates.length,0,id);
   if(id==='T6-109')assert.ok(Object.values(actual.bindingsBySlot).flat().every(b=>b.student_a!==b.student_b&&b.student_a!=='old'&&b.student_b!=='old'));
   if(['G0842','G1510','G1355'].includes(id))assert.ok(tgCareerDay(w).slots
    .filter(s=>actual.slotIds.includes(s.id)).every(s=>tgStoryPeriodForSlot(s)===(id==='G0842'?'morning':'afternoon')));
  }
  assert.equal(currentEligibility(world('2026-12-24'),[story]).candidates.length,0,id);
 }
 for(const [id,date] of [['T2-034','2027-04-14'],['T6-109','2029-05-16']])
  assert.equal(currentEligibility(world(date),[tgCareerStory(id)]).candidates.length,0,id);
 const w=world('2029-05-17');
 assert.equal(currentEligibility(w,[tgCareerStory('T6-109')]).candidates.length,0,'cannot reuse the only enrolled student for both roles');
});

test('the seven rebuilt G cases enter lawful draw slots using only verified caregiver links',()=>{
 const cases={
  G0032:['guardian_a','afternoon'],G0240:['guardian_a','afternoon'],G1008:['parent_a',null],
  G1090:['parent_a',null],G1132:['parent_a',null],G1142:['parent_a','morning'],G1228:['parent_a','morning']
 };
 for(const [id,[key,band]] of Object.entries(cases)){
  const w=world('2026-09-01'), n=w.numeric.evolution.world, story=tgCareerStory(id);
  n.registry.profiles={care:{primaryContact:true,familyRole:'guardian'}};
  let candidate=currentEligibility(w,[story]).candidates[0];
  assert.ok(candidate,id);
  assert.ok(Object.values(candidate.bindingsBySlot).flat().every(b=>b[key]==='care'&&Object.keys(b).length===1),id);
  if(band)assert.ok(tgCareerDay(w).slots.filter(s=>candidate.slotIds.includes(s.id)).every(s=>tgStoryPeriodForSlot(s)===band),id);
  assert.equal(currentEligibility(w,[story],{usedStoryIds:[id]}).candidates.length,0,id);
  w.position.date='2026-12-24';
  assert.equal(currentEligibility(w,[story]).candidates.length,0,id);
  w.position.date='2026-09-01';
  n.careLinks[0].studentId='b';
  assert.equal(currentEligibility(w,[story]).candidates.length,0,id);
 }
 assert.equal(Object.keys(TG_ACTIVE_QUALIFICATIONS).length,2400);
});


test('v6 all 1,752 pinned G rules gain the common camp day kind, not other qualifications',()=>{
 const all=TG_CAREER_CATALOG.filter(s=>s.type==='G');assert.equal(all.length,1752);
 assert.equal(new Set(all.map(s=>s.id)).size,1752);
 for(const s of all){
  assert.equal(TG_ACTIVE_QUALIFICATIONS[s.id].sha256,s.sha256);
  assert.ok(TG_ACTIVE_QUALIFICATIONS[s.id].dayKinds.includes('school'));
 }
 for(const [date,kind] of [['2026-08-03','summer-camp'],['2027-01-25','winter-camp'],['2027-07-19','summer-camp'],['2028-02-07','winter-camp'],['2028-07-24','summer-camp']]){
  const w=world(date),old=currentEligibility(w,all),next=currentEligibility(w,all,{allowGInstructionalCamps:true});
  assert.equal(next.day.kind,kind);
  assert.equal(old.rejected.filter(r=>r.reason==='outside-story-day-kind').length,1752);
  assert.equal(next.rejected.some(r=>r.reason==='outside-story-day-kind'),false);
  assert.equal(next.candidates.length+next.rejected.length,1752);
  assert.ok(next.candidates.length>0&&next.rejected.some(r=>r.reason==='no-legal-bindings'));
  const t=TG_CAREER_CATALOG.filter(s=>s.type==='T');
  assert.deepEqual(currentEligibility(w,t,{allowGInstructionalCamps:true}),currentEligibility(w,t));
 }
 for(const date of ['2028-07-27','2028-07-28','2028-07-29','2028-07-30'])
  assert.equal(currentEligibility(world(date),all,{allowGInstructionalCamps:true}).day.eligible,false);
});
