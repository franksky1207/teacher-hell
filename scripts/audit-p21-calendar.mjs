/** Rerunnable P21 calendar matrix. Run as node scripts/audit-p21-calendar.mjs > /tmp/p21-calendar.json.
 * Static coverage, not evidence of real story or enrollment state: all candidates
 * still require the latest authorized planner request, ownership and stop gates.
 */
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root=process.env.P21_ROOT?pathToFileURL(resolve(process.env.P21_ROOT)+'/'):new URL('../',import.meta.url);
const {calendarDay,careerRange,gradeAt,positionFor,SENIOR_CALENDAR_VERSION,THREE_YEAR}=await import(new URL('src/calendar/calendar.js',root));
const {addDays}=await import(new URL('src/calendar/civil.js',root));
const {pDay}=await import(new URL('src/runtime/p-career.js',root));
const {boundaryKind}=await import(new URL('web/calendar-boundary-view.js',root));
const {ordinaryPool,ordinaryCalendarAdmission,ordinarySpecialPool,ordinaryCommand}=await import(new URL('web/ordinary-progression.js',root));
const {p5TransitionMarker}=await import(new URL('web/p5-transition.js',root));

const startYear=2026,{start,end}=careerRange(startYear,THREE_YEAR),calendarVersion=SENIOR_CALENDAR_VERSION;
const plan={id:'matrix-only',validation:'fixed-calendar-v2',startYear,calendarVersion,career:{mode:THREE_YEAR,version:2,difficulty:'easy',backgroundSeed:0}};
const dayRequest={operations:[{type:'advance-time',steps:1,planId:plan.id}]};
const rows=[],by={},counts={},coldCalendarAdmission={};
const inc=(t,k)=>t[k]=(t[k]??0)+1;
const fixedKinds=new Set(['activity','exam','assembly','class-meeting','travel-day']);
const p5PastWindow=(day,slot)=>day.activities.some(a=>!a.slots.includes('all')&&day.slots.some(s=>s.activityIds.includes(a.id))&&
 day.slots.filter(s=>s.activityIds.includes(a.id)).every(s=>day.slots.indexOf(s)<day.slots.indexOf(slot)));
const p5Candidate=(day,slot,p)=>{
 const a=day.activities.find(a=>a.id===p.poolRef);
 if(slot.id!=='p8'||!a)return null;
 const id='operation:'+JSON.stringify(['matrix-test','p5-transition-v1','0','p5-'+a.kind,a.id]);
 return p5TransitionMarker({id,attemptId:'matrix-test',revision:1},{
  id,attemptId:'matrix-test',expectedRevision:0,calendarContext:{kind:'routine'},
  operations:[{type:'school-action',activity:'automatic'}]})?.date===day.date?'p5-'+a.kind:null;
};
for(let date=start;date<=end;date=addDays(date,1)){
 const grade=gradeAt(date,startYear),day=calendarDay(date,grade,calendarVersion),p=pDay(date);
 const totals=by[p.category]??={days:0,slots:0,kinds:{},routes:{},boundaries:{}};
 totals.days++;inc(totals.kinds,day.kind);
 for(const slot of day.slots){
  const last=slot.id===day.slots.at(-1).id;
  const pos=positionFor(date,slot.id,startYear,THREE_YEAR,calendarVersion);
  // The formal H4 planner projects aftercare and its weekly segment. Civil days
  // under it are NOT separate player cursors eligible for daily automation.
  const boundary=p.category==='H4'?(last?'h4-week-planner-dependent':null):boundaryKind(pos,plan,day,dayRequest);
  const activeVacationBoundary=p.category==='P2'?boundaryKind(pos,{...plan,vacation:{id:'shape-only-vacation'}},day,dayRequest):null;
  const fixed=slot.protected||slot.activityIds.length>0||fixedKinds.has(slot.kind);
  const owner={day,slotId:slot.id,category:p.category,poolRef:p.poolRef,dayRows:[],attemptId:'matrix-only'};
  const admission=ordinaryCalendarAdmission(owner)??'calendar-open';
  inc(coldCalendarAdmission,admission);
  if(fixed&&p.category!=='H4')assert.equal(admission,'formal-slot',date+'/'+slot.id);
  if(p.category==='H4')assert.equal(admission,'owned-week');
  const sameDay=!last;
  // Contract tests, not a forged career: a synthetic explicit offer demonstrates
  // that the new command resolver cannot mint a cross-date advance. The outer
  // admission/required-story/calendar checks are separately counted above.
  const offer={status:'action',request:{...dayRequest,calendarContext:{kind:'routine'}}};
  assert.equal(ordinaryCommand({next:offer,position:pos,plan,day,boundary,slotComplete:true,consumed:false,sameDay})?.kind??null,
    !last?'advance':null,date+'/'+slot.id);
  assert.equal(ordinaryCommand({next:offer,position:pos,plan,day,boundary,slotComplete:false,consumed:false,sameDay}),null);
  const stage=date===end||day.annualBoundary||day.finalReview;
  const pool=(p.category==='TG'||p.category==='P1')?ordinaryPool(day,slot.id):null;
  const p5=p.category==='P5'?p5Candidate(day,slot,p):null;
  let route;
  if(p.category==='H4'||p.category==='P2')route='existing-week-driver';
  else if(stage)route='annual-semester-terminal-stop';
  else if(fixed)route='fixed-calendar-stop';
  else if(day.exam)route='exam-review-planner-dependent';
  else if(p.category==='P4'&&p.interlude)route='saturday-procedure-planner-dependent';
  else if(p.category==='P4'&&p.poolRef==='gsat-eve')route='senior-procedure-planner-dependent';
  else if(p5)route='p5-dedicated-candidate';
  else if(pool)route='p03-candidate';
  else if(p.category==='P4'&&p.poolRef==='parents'&&['afternoon','evening'].includes(slot.id))route='parents-tail-planner-dependent';
  else if(p.category==='P5'&&p5PastWindow(day,slot))route='activity-tail-planner-dependent';
  else if(p.category==='P3')route='festival-planner-dependent';
  else route='planner-dependent';
  inc(counts,route);inc(totals.routes,route);totals.slots++;
  if(boundary)inc(totals.boundaries,boundary);
  rows.push({date,grade,kind:day.kind,category:p.category,poolRef:p.poolRef??null,slot:slot.id,slotKind:slot.kind,
   activityIds:slot.activityIds,fixed,hasExam:day.exam,annual:day.annualBoundary,review:day.finalReview,last,boundary,activeVacationBoundary,route,
   p03Pool:pool,p5Pool:p5,specialPool:ordinarySpecialPool(owner),coldCalendarAdmission:admission,needsStoryCheck:true,interludeBefore:p.interlude?.beforeSlot===slot.id});
 }
}
assert.equal(Object.values(by).reduce((n,x)=>n+x.days,0),1076);
assert.equal(rows.length,9527);
assert.equal(new Set(rows.map(r=>r.date+'/'+r.slot)).size,rows.length);
assert.equal(rows.filter(r=>r.p5Pool).length,14);
assert.ok(rows.every(r=>!r.boundary||r.last));
assert.equal(rows.filter(r=>r.activeVacationBoundary==='week').length,22);
assert.equal(rows.filter(r=>r.activeVacationBoundary==='day').length,0);
assert.ok(rows.filter(r=>r.category==='P2'||r.category==='H4').every(r=>r.route==='existing-week-driver'));
assert.equal(rows.filter(r=>r.date==='2026-09-05'&&r.slot==='morning')[0].route,'fixed-calendar-stop');
assert.equal(rows.filter(r=>r.date==='2026-09-05'&&r.slot==='evening')[0].boundary,'day');
console.log(JSON.stringify({evidence:'static calendar and presentation input only; no played story or synthetic save',startYear,start,end,calendarVersion,by,counts,coldCalendarAdmission,rows},null,2));
