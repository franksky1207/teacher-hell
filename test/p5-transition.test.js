import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {calendarDay,positionFor,gradeAt,CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {pDay} from '../src/runtime/p-career.js';
import {systemSceneContext} from '../web/system-calendar-view.js';
import {selectScene} from '../web/scene-context.js';
import {ordinaryJournal,narrationDuration,narrationLine,narrationCounts,narrationRequestId} from '../web/ordinary-progression.js';
import {p5TransitionKinds,p5TransitionStep,p5TransitionRequestId} from '../web/p5-transition.js';
import {loadTransitionNarration} from '../web/transition-narration.js';

const path=k=>new URL('../content/events-v1/P/P5/transitions/'+k+'.json',import.meta.url);
const audit=JSON.parse(await readFile(new URL('../research/p21-p5-activity-transition-audit-20261216.json',import.meta.url),'utf8'));
// Keep the P-21 research receipt historical; P-26 moves just these two activities.
const movedTeacherDays={
 '2026:autumn:teachers-day:123':['2026-10-01','2026-09-24'],
 '2027:autumn:teachers-day:123':['2027-09-30','2027-09-27'],
};
const auditRows=audit.rows.map(row=>{
 const moved=movedTeacherDays[row.activityId];
 return moved&&row.date===moved[0]?{...row,date:moved[1]}:row;
});
const slots=auditRows.filter(r=>r.candidate.conditionalC);
const legacyCounts={weekday:0,'holiday-morning':0,'holiday-afternoon':0,'holiday-evening':0};
const key='teacher-hell/world';

// Pure admission-contract witnesses; not V3 fixtures or natural gameplay.
function contract({date,slotId='p8'},history=[],commits=[]){
 const day=calendarDay(date,gradeAt(date,2026));
 const attemptId='p5-unit-attempt',position=positionFor(date,slotId,2026);
 const dayType=pDay(date),revision=commits.length;
 const world={position,identity:{attemptId},extensions:{[key]:{
  plan:{startYear:2026,career:{mode:'three-year'},calendarVersion:CALENDAR_VERSION},
  revision,history,commits,
 }}};
 const occupied=day.slots.filter(s=>s.activityIds.includes(dayType.poolRef));
 const occurrence={category:'P5',status:'selected',date,completedAt:date,completed:true,
  storyId:'p5-contract',occurrenceKey:dayType.occurrenceKey,coveredSlots:occupied.map(s=>s.id)};
 const dayRows=[...occupied.map(s=>({type:'slot-complete',at:{date,slotId:s.id},attemptId,data:{activityIds:s.activityIds}})),
  {type:'p-career-complete',attemptId,data:{occurrenceKey:occurrence.occurrenceKey,storyId:occurrence.storyId}}];
 const request={id:'contract',attemptId,expectedRevision:revision,calendarContext:{kind:'routine'},
  operations:[{type:'school-action',activity:'automatic'}]};
 const next={status:'action',request};
 return {world,day,dayRows,occurrence,next,animationResolved:true,
  scene:selectScene(systemSceneContext(day,slotId)),journal:ordinaryJournal(world)};
}

function commit({world,...args}, history,commits,mutate=(r)=>r){
 const step=p5TransitionStep({world,...args});
 assert.ok(step);
 const r=mutate(step.request),h={id:'slot-'+commits.length,cursor:commits.length,operationId:r.id,
  attemptId:r.attemptId,type:'slot-complete',at:world.position};
 history.push(h);
 commits.push({id:r.id,revision:commits.length+1,attemptId:r.attemptId,request:JSON.stringify(r),historyIds:[h.id]});
 return step;
}
test('all six pinned runtime assets preserve reviewed bytes and existing duration/cycles',async()=>{
 const original=globalThis.fetch;
 const hits=[];
 globalThis.fetch=async url=>{
  const name=new URL(url).pathname.split('/').at(-1),kind=name.replace('.json','');
  hits.push(kind);return new Response(await readFile(path(kind)));
 };
 try{
  const counts={};
  for(const [kind,count] of Object.entries(p5TransitionKinds)){
   const expected=JSON.parse(await readFile(path(kind),'utf8')).lines;
   const [a,b]=await Promise.all([loadTransitionNarration('p5-'+kind),loadTransitionNarration('p5-'+kind)]);
   assert.equal(a,b);assert.ok(Object.isFrozen(a));assert.deepEqual(a,expected);assert.equal(a.length,count);
   assert.equal(narrationLine('p5-'+kind,count,a),a[0]);
   for(const l of a){const ms=narrationDuration(l);assert.ok(ms!==null);counts[ms]=(counts[ms]??0)+1;}
  }
  assert.deepEqual(hits,Object.keys(p5TransitionKinds));
  assert.equal(Object.values(counts).reduce((n,k)=>n+k),42);
  assert.equal(Object.values(narrationCounts).reduce((n,k)=>n+k),4500);
 }finally{globalThis.fetch=original;}
});
test('approved formal calendar has exactly 14 same-day P5 transitions and six independent pool mappings',()=>{
 assert.equal(slots.length,14);
 let all=[];
 for(const row of slots){
  const w=contract(row),step=p5TransitionStep(w);assert.ok(step,row.date);
  assert.equal(step.pool,'p5-'+row.activitySubtype);
  assert.equal(step.activityId,row.activityId);
  assert.deepEqual(step.request.operations,w.next.request.operations);
  assert.equal(step.index,0);
  all.push(step.pool);
 }
 assert.equal(new Set(all).size,6);
 // Walk the full legal date list from the audit; outside the slots no implicit opt-in.
 for(const row of auditRows.filter(r=>!r.candidate.conditionalC))
  assert.equal(p5TransitionStep(contract(row)),null,row.date+' '+row.slotId);
});
test('P5 cannot start with a partial activity, occupied slot, blocked animator, wrong image, or unsafe request',()=>{
 const w=contract(slots[0]);const v=w.occurrence;
 for(const variant of [
  {occurrence:{...v,completed:false}},
  {occurrence:{...v,coveredSlots:['p8']}},
  {dayRows:w.dayRows.filter(h=>h.type!=='p-career-complete')},
  {dayRows:w.dayRows.filter(h=>h.at?.slotId!=='p7')},
  {dayRows:[...w.dayRows,{type:'slot-complete',attemptId:w.world.identity.attemptId,at:w.world.position}]},
  {day:{...w.day,annualBoundary:true}},
  {animationResolved:false},
  {scene:{filename:'home-living-room-night.webp'}},
  {next:{...w.next,automaticP:true}},
  {next:{...w.next,request:{...w.next.request,operations:[{type:'advance-time',steps:1}]}}},
  {next:{...w.next,request:{...w.next.request,operations:[{type:'school-action',activity:'class-talk'}]}}},
 ])assert.equal(p5TransitionStep({...w,...variant}),null);
});
test('four clubs consume 0,1,2,3 and a distinct university fair still starts at zero',()=>{
 const h=[],c=[];
 for(const [i,row] of slots.filter(r=>r.activitySubtype==='clubs').entries()){
  const w=contract(row,h,c);
  const step=commit(w,h,c);assert.equal(step.index,i);
  w.journal=ordinaryJournal(w.world,w.journal);
  assert.equal(p5TransitionStep(w),null);
 }
 const w=contract(slots.find(r=>r.activitySubtype==='university-fair'),h,c);
 assert.equal(commit(w,h,c).index,0);
 const cold=ordinaryJournal(w.world);
 assert.equal(cold.p5.counts['p5-clubs'],4);
 assert.equal(cold.p5.counts['p5-university-fair'],1);
 assert.deepEqual(cold.counts,legacyCounts);
 assert.equal(cold.p5.used.size,5);
 assert.deepEqual(ordinaryJournal(structuredClone(w.world)),cold);
});
test('no P5 count for legacy completion, a malformed or unowned marker, the wrong date, or old P03 ledger',()=>{
 const h=[],c=[],r=slots[0],w=contract(r,h,c),{attemptId}=w.world.identity;
 commit(w,h,c,q=>({...q,id:p5TransitionRequestId(attemptId,0,{pool:'p5-clubs',activityId:r.activityId})}));
 let a=contract(r,h,c);assert.equal(a.journal.p5.used.size,0);
 commit(a,h,c,q=>({...q,id:'operation:[,"p5-transition-v1", "x"]'}));
 a=contract(r,h,c);assert.equal(a.journal.p5.used.size,0);
 commit(a,h,c);
 c.at(-1).historyIds=['wrong'];assert.equal(ordinaryJournal(a.world).p5.used.size,0);
 c.at(-1).historyIds=[h.at(-1).id];const orig=h.at(-1).at;
 h.at(-1).at={...orig,date:'2026-10-01'};assert.equal(ordinaryJournal(a.world).p5.used.size,0);
 h.at(-1).at=orig;
 const prior=ordinaryJournal(a.world);assert.equal(prior.p5.used.size,1);
 const id=narrationRequestId(attemptId,c.length,'weekday');
 const q={...a.next.request,id,expectedRevision:c.length};
 c.push({id,attemptId,revision:c.length+1,request:JSON.stringify(q),historyIds:['legacy-slot']});
 h.push({id:'legacy-slot',type:'slot-complete',at:orig,attemptId,cursor:100,operationId:id});
 const cold=ordinaryJournal(a.world);assert.deepEqual(ordinaryJournal(a.world,prior),cold);
 assert.equal(cold.p5.counts['p5-teachers-day'],1);assert.equal(cold.counts.weekday,1);
 assert.equal(p5TransitionStep({...a,journal:cold}),null);
});
