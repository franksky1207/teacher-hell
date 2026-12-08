import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from '../src/calendar/calendar.js';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {TG_STORY_PERIODS,tgStoryPeriodForSlot,allowsTgStoryPeriod} from '../src/runtime/tg-qualification-context.js';

test('broad T/G time eligibility projects existing carriers without adding calendar positions',()=>{
 assert.deepEqual(TG_STORY_PERIODS,['morning','afternoon','evening']);
 const day=calendarDay('2026-09-01',1);
 const before=JSON.stringify(day);
 const project=period=>day.slots.filter(slot=>allowsTgStoryPeriod(slot,[period])).map(slot=>slot.id);
 assert.deepEqual(project('morning'),['early','p1','p2','p3','p4']);
 assert.deepEqual(project('afternoon'),['lunch','noon','p5','p6','p7','p8']);
 assert.deepEqual(project('evening'),['dinner','study1','study2','study3','private']);
 assert.equal(JSON.stringify(day),before);
 assert.equal(tgStoryPeriodForSlot('festival-day'),null);
 assert.equal(tgStoryPeriodForSlot('constructor'),null);
 assert.equal(tgStoryPeriodForSlot(null),null);
 assert.equal(allowsTgStoryPeriod({id:'vacation-day'},[null]),false);
 assert.equal(allowsTgStoryPeriod({id:'p5'},[]),false);
 assert.equal(allowsTgStoryPeriod({id:'p5'},'afternoon'),false);
});

test('ordinary narrative meeting can use an afternoon carrier without a recurring meeting; protected school slots cannot be replaced',()=>{
 for(const id of ['T3-065','T3-087']){
  const story=tgCareerStory(id);
  for(const date of story.window.dates){
   const day=calendarDay(date,story.window.grade);
   assert.ok(day.kind==='school'&&!day.exam&&!day.activities.length,date);
   assert.equal(day.slots.some(s=>s.kind==='class-meeting'),false,date);
   assert.ok(day.slots.some(s=>allowsTgStoryPeriod(s,['afternoon'])),date);
  }
 }
 for(const kind of ['assembly','class-meeting','exam','activity'])
  assert.equal(allowsTgStoryPeriod({id:'p7',kind,protected:false},['afternoon']),false,kind);
 assert.equal(allowsTgStoryPeriod({id:'p7',kind:'period',protected:true},['afternoon']),false);
});
