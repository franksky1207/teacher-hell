import test from 'node:test';
import assert from 'node:assert/strict';
import {addDays} from '../src/calendar/civil.js';
import {SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {tgCareerDay,tgLegalCarrierIds,TG_ACTIVE_QUALIFICATIONS,validateTgCareerReservation} from '../src/runtime/tg-eligibility.js';
import {tgCareerStory,TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {tgSlotOrder} from '../src/runtime/tg-draw.js';
import {allocationPlan} from '../src/runtime/tg-slot-allocation.js';

const nights=['study1','study2','study3'];
const schoolWorld=(date,slotId='early')=>({
 identity:{playerId:'teacher'},position:{date,slotId},
 numeric:{evolution:{world:{people:{},registry:{homeClassId:'home',enrollments:[],assignments:[]}}}},
 extensions:{'teacher-hell/world':{plan:{validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION,
 career:{mode:'three-year',version:2,difficulty:'normal',backgroundSeed:0}},history:[],facts:[],disclosures:[],knowledge:[]}}
});

test('official calendar/qualification audit: all grades have legal G night carriers, no T has a legal night carrier',()=>{
 const ts=TG_CAREER_CATALOG.filter(s=>s.type==='T');
 const gs=TG_CAREER_CATALOG.filter(s=>s.type==='G');
 assert.equal(ts.length,648);
 const dates=new Map(),covered=new Map();
 for(let date='2026-07-20';date<='2029-06-29';date=addDays(date,1)){
  const day=tgCareerDay(schoolWorld(date));
  if(!day.eligible||!day.slots.some(s=>nights.includes(s.id)))continue;
  dates.set(day.grade,(dates.get(day.grade)??0)+1);
  const occupied=new Set();
  const carriers=s=>tgLegalCarrierIds(day,'early',s,TG_ACTIVE_QUALIFICATIONS[s.id],occupied);
  assert.ok(ts.every(s=>!carriers(s).some(id=>nights.includes(id))),date);
  const active=covered.get(day.grade)??new Set(), needed=nights.filter(x=>!active.has(x));
  if(needed.length){
   for(const s of gs)for(const slot of carriers(s))if(nights.includes(slot))active.add(slot);
   covered.set(day.grade,active);
  }
  const p=allocationPlan(nights.map(slot=>({legalSlotIds:[slot]})),tgSlotOrder(day.slots));
  assert.equal(p.best,1,date);assert.equal(p.total,3,date);
 }
 assert.deepEqual([...dates],[[1,72],[2,98],[3,93]]);
 for(const [grade,slots] of covered)assert.equal(slots.size,3,String(grade));
 assert.equal(covered.size,3);
});

test('ordinary slot completion only closes its own carrier at pinned playback; conflicts still fail closed',()=>{
 // Isolated projection probe for the distinction between ordinary completion
 // and an event reservation; this is not a constructed playable V3.
 const story=tgCareerStory('G0168'),rules=TG_ACTIVE_QUALIFICATIONS;
 assert.deepEqual(TG_ACTIVE_QUALIFICATIONS[story.id].periods,['evening']);
 for(const date of ['2026-10-01','2027-08-23','2028-08-28']){
  for(const [index,slotId] of nights.entries()){
   const w=schoolWorld(date,slotId), rt=w.extensions['teacher-hell/world'];
   for(const prior of nights.slice(0,index))rt.history.push({type:'slot-complete',at:{date,slotId:prior}});
   const pinned={date,slotId,storyId:story.id,bindings:{teacher_a:"tg-local:G0168:teacher_a"}};
   const valid=(reservations=[])=>validateTgCareerReservation(w,[story],pinned,{qualifications:rules,reservations});
   assert.equal(valid(),true,date+' '+slotId);
   assert.equal(valid([{date,slotId:nights[(index+1)%3],storyId:'G0001'}]),false,'another real reservation still uses nightly capacity');
   rt.history.push({type:'event-selection',at:{date,slotId:'early'},data:{selected:[{date,slotId:nights[(index+1)%3],eventId:'event:earlier'}]}});
   assert.equal(valid(),false,'existing formal journal reservation still uses nightly capacity');
   rt.history.pop();
   rt.history.push({type:'slot-complete',at:{date,slotId}});
   assert.equal(valid(),false,'cannot reopen a completed carrier');
  }
 }
});
