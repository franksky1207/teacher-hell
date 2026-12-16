// Diagnostic fixture only: never imported, saved or advertised as a natural career.
// A real high-three school calendar and pinned G stories, with explicitly modeled
// enrollment departure between their slots to probe the production gate.
import assert from 'node:assert/strict';
import {SENIOR_CALENDAR_VERSION} from '../../../src/calendar/calendar.js';
import {tgCareerStory,TG_CAREER_CATALOG} from '../../../src/runtime/tg-career-catalog.js';
import {buildTgCareerEligibility,tgCareerDay,TG_ACTIVE_QUALIFICATIONS} from '../../../src/runtime/tg-eligibility.js';
import {guardTgCareerTime,tgCareerProgress,tgCurrentCareerReservation,tgCareerEventIdentity} from '../../../src/runtime/tg-career-state.js';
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

const w=world('2028-09-05','early'), date=w.position.date;
w.identity.attemptId='attempt:["test-a08"]';
const n=w.numeric.evolution.world,r=w.extensions['teacher-hell/world'];
n.people.office={kind:'other',roleIds:[2,5]};
n.registry.assignments=[{personId:'office',roleId:2,classId:null,from:'2028-07-24',until:null}];
assert.equal(tgCareerDay(w).grade,3);
n.registry.enrollments.find(e=>e.personId==='b').classId='home';
const samples=buildTgCareerEligibility(w,TG_CAREER_CATALOG,{allowGInstructionalCamps:true}).candidates;
const late=samples.find(c=>c.type==='G'&&c.slotIds.includes('p4')&&TG_ACTIVE_QUALIFICATIONS[c.storyId].roles.some(role=>role.kind==='student'&&role.mode==='onsite'&&c.bindingsBySlot.p4[0][role.key]==='a'));
assert(late,'an eligible onsite student reservation is required');
const early=samples.find(c=>c.storyId!==late.storyId&&c.type==='G'&&c.slotIds.includes('early'));
assert(early,'must have an independently eligible first manuscript');
function row(c,slotId,position){
 return {storyId:c.storyId,sourceSha256:tgCareerStory(c.storyId).sha256,slotId,position,type:c.type,bindings:c.bindingsBySlot[slotId][0]};
}
const chosen=[row(early,'early',0),row(late,'p4',1)];
const draw={type:'tg-career-draw',order:1,at:{date,slotId:'early'},data:{version:6,date,zero:null,selected:chosen}};
r.history.push(draw);
const issued=JSON.stringify(draw);
assert.equal(tgCurrentCareerReservation(w)?.storyId,chosen[0].storyId);
const opened=tgCareerEventIdentity(w,{...chosen[0],date});
// Stand-in for the already-completed lifecycle of the independent earlier
// story; this fixture does not claim to have authored a production save.
r.history.push({type:'tg-career-start',...opened,order:2,at:{date,slotId:'early'}},{type:'tg-career-finish',...opened,order:3,at:{date,slotId:'early'}});
assert.equal(tgCareerProgress(w,true).consumed,true);
guardTgCareerTime(w);
w.position.slotId='p4';
assert.equal(tgCurrentCareerReservation(w)?.storyId,late.storyId);
assert.equal(tgCareerProgress(w,true).blocked,true);
// A dated enrollment end is modeled explicitly, not assumed to be emitted by the
// first G story; tests the unresolved branch regardless of the trigger.
n.registry.enrollments.find(e=>e.personId==='a').until=date;
assert.equal(tgCurrentCareerReservation(w),null);
const alternative=buildTgCareerEligibility(w,[tgCareerStory(late.storyId)],{allowGInstructionalCamps:true}).candidates[0];
assert(alternative?.bindingsBySlot.p4?.some(tuple=>Object.values(tuple).includes('b')),'another eligible cast exists but must not substitute the locked student');
const p=tgCareerProgress(w,true);
assert.equal(p.action,null);
assert.equal(p.blocked,true);
assert.throws(()=>guardTgCareerTime(w),{code:'TG_PRESENTATION_PENDING'});
assert.equal(JSON.stringify(draw),issued);
assert.equal(r.history.filter(h=>h.type==='tg-career-draw').length,1);
console.log(JSON.stringify({date,grade:3,fixture:'controlled enrollment end; not a persisted natural career and not a production trigger replay',first:chosen[0].storyId,firstConsumed:true,later:chosen[1].storyId,observedRoleLoss:'dated enrollment end for an onsite student',openAfterLoss:false,timeGuard:'TG_PRESENTATION_PENDING',redraw:false,recast:false,alternativeCastExists:true,lockedRowUnchanged:true,result:'stalled after modeled role change'}));
