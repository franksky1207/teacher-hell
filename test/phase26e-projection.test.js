import test from 'node:test';
import assert from 'node:assert/strict';
import {beginDemo,apply,storyAction} from './support/story-scenario.js';
import {calendarDay} from '../src/calendar/calendar.js';
import {runtimeOf} from '../src/runtime/model.js';
import {readStory} from '../src/runtime/story.js';
import {readPlayerView,readPlayerViewFromStoredWorld,readSchoolRoster,readSchoolRosterFromStoredWorld} from '../src/runtime/views.js';
import {academicBaseline,completeAcademic} from './support/academic-scenario.js';
import {academicState,readGrades,readGradesFromProjection} from '../src/runtime/academics.js';

test('E3: indexed audience is ordered, disclosure-led and detached through formal choice transactions',()=>{
 let {world,eventId}=beginDemo();
 const first=readPlayerView(world);
 while(readStory(world,eventId).canNext)world=apply(world,[storyAction(eventId,'next')]);
 world=apply(world,[storyAction(eventId,'select','listen')]);
 assert.deepEqual(readPlayerViewFromStoredWorld(world).facts,first.facts);
 world=apply(world,[storyAction(eventId,'confirm')]);
 const before=JSON.stringify(world),indexed=readPlayerViewFromStoredWorld(world),original=readPlayerView(world);
 assert.deepEqual(indexed,original);
 assert.deepEqual(readSchoolRosterFromStoredWorld(world),readSchoolRoster(world));
 assert.ok(indexed.facts.length>0);
 indexed.facts[0].subjectIds.push('outside');
 indexed.facts[0].learnedAt.date='2030-01-01';
 indexed.position.date='2030-01-01';
 assert.equal(JSON.stringify(world),before);
 const damaged=structuredClone(world);damaged.schemaVersion=0;
 assert.throws(()=>readPlayerView(damaged));
 assert.throws(()=>readSchoolRoster(damaged));
});

test('E3: shared academic replay preserves the cutoff for exams and term results without aliasing',()=>{
 const w=completeAcademic(),id=readSchoolRoster(w).students[0].id,term='2026:autumn';
 const next=academicBaseline(w,'2027-01-23',calendarDay('2027-01-23',1,runtimeOf(w).plan.calendarVersion).slots[0].id);
 for(const world of [w,next]){
  const state=academicState(world),before=JSON.stringify(state);
  const grade=readGradesFromProjection(world,id,term,state);
  assert.deepEqual(grade,readGrades(world,id,term));
  if(grade.assessments[0]?.marks)grade.assessments[0].marks.數學=0;
  assert.equal(JSON.stringify(state),before);
 }
 assert.equal(readGradesFromProjection(w,id,term,academicState(w)).assessments.some(a=>a.round===3),false);
 assert.equal(readGradesFromProjection(next,id,term,academicState(next)).assessments.some(a=>a.round===3),true);
});
