import test from 'node:test';
import assert from 'node:assert/strict';
import { eventWorld } from './support/event-fixtures.js';
import { academicAt,academicApply } from './support/senior-academic.js';
import { calendarDay,THREE_YEAR,SENIOR_CALENDAR_VERSION } from '../src/calendar/calendar.js';
import { runtimeOf,restoreWorldState } from '../src/runtime/model.js';
import { prepareWorldOperation } from '../src/runtime/transactions.js';
import { currentPCareerStory,pCareerHistory } from '../src/runtime/p-career-state.js';
import { nextAftercareOperation,readAftercare } from '../src/runtime/aftercare.js';
import { planP6Draw,p6Week,P6_WARDROBE_CELLS } from '../src/runtime/p6-career.js';
import { P6_CAREER_STORIES } from '../src/runtime/p6-career-catalog.generated.js';
import { makePCareerStoryRequest } from '../web/p-career-view.js';
import { createSave,encodeSave,restoreSave } from '../src/storage/format.js';
import { readAdmissions } from '../src/runtime/academics.js';
import { datesBetween } from '../src/calendar/civil.js';

function isolated(date){
 const position=calendarDay(date,3,SENIOR_CALENDAR_VERSION).slots[0].id;
 const w=academicAt(eventWorld(74,date,position,{version:1,mode:THREE_YEAR,difficulty:'hard'}),date);
 return academicApply(w,[{type:'academic',action:'open'}]);
}
const advance=w=>nextAftercareOperation(w,{enableP6:true}).request;
const through=(w,q)=>prepareWorldOperation(w,q).world;

test('P6 deterministic unbiased indexing produces all candidates with distinct role bindings and real authored dates',()=>{
 const all=datesBetween('2029-06-02','2029-06-29'), ids=['a','b','c','d'];
 for(const date of all.filter(d=>['02','09','16','23'].includes(d.slice(-2)))){
  const seen=new Set(),clothes=new Set();let duplicateCell=false;
  for(let trial=0;trial<120;trial++){
   const args={date,attemptId:'reproducible-test:'+trial,graduateIds:ids,availableDates:all};
   const {plan,candidateIds}=planP6Draw(args),story=P6_CAREER_STORIES.find(s=>s.id===plan.storyId);
   assert.equal(candidateIds.length,3);seen.add(plan.storyId);
   assert.deepEqual(planP6Draw(args).plan,plan);
   assert.ok(story.trigger.dates.includes(plan.date));
   assert.ok(story.trigger.slots.includes(plan.narrativeSlot));
   assert.equal(p6Week(plan.date),story.trigger.poolRef);
   assert.equal(new Set(Object.values(plan.roleBindings)).size,Object.keys(plan.roleBindings).length);
   assert.equal(plan.startSlot,'vacation-day');
   assert.deepEqual(Object.keys(plan.wardrobe),Object.keys(story.participants).filter(key=>story.participants[key].onsite));
   assert.ok(Object.values(plan.wardrobe).every(cell=>P6_WARDROBE_CELLS.includes(cell)));
   const cells=Object.values(plan.wardrobe);cells.forEach(cell=>clothes.add(cell));
   if(cells.length===2&&cells[0]===cells[1])duplicateCell=true;
  }
  assert.equal(seen.size,3);
  if(date.endsWith("-02")||date.endsWith("-09")){assert.equal(clothes.size,3);assert.ok(duplicateCell);}
 }
 const late={date:'2029-06-18',attemptId:'late',graduateIds:ids,availableDates:all};
 assert.equal(planP6Draw(late).candidateIds.includes('P6-007'),false);
 assert.equal(planP6Draw({...late,date:'2029-06-30'}),null);
});

test('isolated late H4 uses actual cursor, existing P navigation, replay, and unchanged weekly transactions',()=>{
 let w=isolated('2029-06-27');
 const original=through(w,nextAftercareOperation(w).request);
 const q=advance(w);
 w=through(w,q);
 assert.equal(runtimeOf(w).history.filter(h=>h.type==='p-career-h4-draw').length,1);
 assert.equal(w.position.date,'2029-06-27');
 if(!currentPCareerStory(w))w=through(w,advance(w));
 const initial=currentPCareerStory(w);
 assert.ok(initial?.storyId.startsWith('P6-01'));
 assert.ok(initial.date>='2029-06-27');
 assert.equal(w.position.date,initial.date);
 assert.equal(w.position.slotId,'vacation-day');
 assert.equal(initial.narrativeSlot,'afternoon');
 assert.equal(readAftercare(w).weeks.length,0);
 assert.equal(prepareWorldOperation(w,q).duplicate,true);
 assert.throws(()=>through(w,makePCareerStoryRequest(w,{...initial,page:initial.pageCount-1},'finish')),/最後一頁/);
 assert.throws(()=>through(w,advance(w)),/讀完本時段|本時段/);
 const first=makePCareerStoryRequest(w,initial,'next');w=through(w,first);
 w=restoreSave(encodeSave(createSave(w))).world;
 assert.equal(currentPCareerStory(w).page,1);
 w=through(w,makePCareerStoryRequest(w,currentPCareerStory(w),'previous'));
 assert.equal(currentPCareerStory(w).page,0);
 const before=structuredClone(w.numeric);
 for(let i=0;i<initial.pageCount-1;i++)w=through(w,makePCareerStoryRequest(w,currentPCareerStory(w),'next'));
 const finish=makePCareerStoryRequest(w,currentPCareerStory(w),'finish');
 w=through(w,finish);
 assert.deepEqual(w.numeric,before);
 assert.equal(currentPCareerStory(w).completed,true);
 assert.equal(prepareWorldOperation(w,finish).duplicate,true);
 assert.throws(()=>through(w,{...finish,id:first.id+':another',expectedRevision:runtimeOf(w).revision}));
 const bad=structuredClone(w);runtimeOf(bad).history.find(h=>h.type==='p-career-h4-draw').data.plan.narrativeSlot='morning';
 assert.throws(()=>restoreWorldState(bad),/P6 eligibility/);
 w=through(w,advance(w));
 assert.equal(w.position.date,'2029-06-29');
 assert.equal(readAftercare(w).weeks.length,1);
 assert.deepEqual(readAdmissions(w),readAdmissions(original));
 assert.deepEqual(w.numeric.evolution.world,original.numeric.evolution.world);
 assert.deepEqual(pCareerHistory(w).map(s=>[s.storyId,s.completed]),[[initial.storyId,true]]);
 assert.equal(nextAftercareOperation(w,{enableP6:true}).status,'boundary');
 assert.deepEqual(restoreWorldState(JSON.stringify(w)),w);
});

test('an existing priority H4 story completes first without spending the independent P6 opportunity',async()=>{
 const { aftercareCatalogue }=await import('../src/runtime/story-content.js');
 const { readStory }=await import('../src/runtime/story.js');
 const { request }=await import('./support/runtime.js');
 let w=academicApply(isolated('2029-06-02'),[aftercareCatalogue()]);
 w=through(w,advance(w));
 assert.equal(nextAftercareOperation(w,{enableP6:true}).status,'attention-required');
 const selected=runtimeOf(w).history.filter(h=>h.type==='event-selection').flatMap(h=>h.data.selected);
 assert.equal(selected.length,1);
 const eventId=selected[0].eventId,date=w.position.date;
 const op=operation=>request(w,'p6-priority-'+runtimeOf(w).revision,[operation]);
 w=through(w,op({type:'admit-event',eventId}));
 for(let i=0;i<20;i++){
  const a=readStory(w,eventId);
  if(a.ended)break;
  const action=a.canNext?'next':a.confirmation?'confirm':a.choices.length?'select':a.canFinish?'finish':null;
  assert.ok(action);
  w=through(w,op({type:'story',eventId,action,optionId:action==='select'?a.choices[0].id:null}));
 }
 assert.equal(readStory(w,eventId).ended,true);
 assert.equal(w.position.date,date);
 assert.equal(runtimeOf(w).history.some(h=>h.type==='slot-complete'&&h.at.date===date),false);
 assert.deepEqual(restoreWorldState(JSON.stringify(w)),w);
 if(!currentPCareerStory(w))w=through(w,advance(w));
 if(!currentPCareerStory(w))w=through(w,advance(w));
 const p=currentPCareerStory(w);
 assert.ok(p);assert.ok(['P6-001','P6-002'].includes(p.storyId));
 assert.equal(runtimeOf(w).history.filter(h=>h.type==='p-career-h4-draw').length,1);
 assert.equal(runtimeOf(w).history.filter(h=>h.type==='aftercare-week-start').length,1);
});

test('June 29 P6 must finish before its ordinary H4 day closes, and never settles the career itself',async()=>{
 const { request }=await import('./support/runtime.js');
 let w=isolated('2029-06-29');
 w=through(w,advance(w)); // immediately persist the one remaining date's draw
 const p=currentPCareerStory(w);
 assert.equal(p.date,'2029-06-29');
 assert.equal(w.position.slotId,'vacation-day');
 assert.ok(!runtimeOf(w).history.some(h=>h.type==='slot-complete'&&h.at.date===p.date));
 const q={...request(w,'p6-pre-terminal',[{type:'settle-school-year'}]),calendarContext:{kind:'routine'}};
 assert.throws(()=>through(w,q));
 assert.throws(()=>through(w,advance(w)),{code:'P_STORY_PENDING'});
 for(let page=0;page<p.pageCount-1;page++)w=through(w,makePCareerStoryRequest(w,currentPCareerStory(w),'next'));
 w=through(w,makePCareerStoryRequest(w,currentPCareerStory(w),'finish'));
 assert.ok(!runtimeOf(w).history.some(h=>h.type==='career-completion'));
 w=through(w,advance(w));
 const events=runtimeOf(w).history;
 assert.ok(events.find(h=>h.type==='p-career-complete').order<events.find(h=>h.type==='aftercare-week-summary').order);
 assert.equal(events.filter(h=>h.type==='aftercare-week-summary').length,1);
 assert.equal(events.some(h=>h.type==='career-completion'),false);
 assert.equal(w.position.date,'2029-06-29');
 assert.equal(nextAftercareOperation(w,{enableP6:true}).status,'boundary');
});
