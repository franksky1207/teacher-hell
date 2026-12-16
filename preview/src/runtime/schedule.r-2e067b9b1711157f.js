import {firstJournalRow,journalRows,indexedReference,pendingReferenceEvents} from "./history-query.r-3167398ef2bdbf6b.js";
import { SCHOOL_SUBJECTS } from '../world/school-subjects.js';
import {rejectedIssueReservation} from "./issue-candidates.r-3167398ef2bdbf6b.js";
import {currentPCareerStory,pAllowsTG,pCareerAction} from "./p-career-state.r-2e067b9b1711157f.js";
import { runtimeCalendarDay,aftercareActive,aftercareWeekBoundary,retiredAftercareReservation } from "./aftercare-calendar.r-2e067b9b1711157f.js";
import { permitsStoryFollowup } from "./story-content.r-2e067b9b1711157f.js";
/** Calendar boundary used by runtime/model and transactions; never imports runtime authority. */
import { createId } from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import { assertShape,STATE_NAMES } from '../player/panel.js';
import { planMode,careerYears,THREE_YEAR,DIFFICULTY_TENURE,CALENDAR_VERSION,SENIOR_CALENDAR_VERSION,requireCalendarVersion,careerRange,calendarDay,gradeAt,positionFor,positionAt,cursorFor,nextPosition,yearData } from "../calendar/calendar.r-2e067b9b1711157f.js";
import { requireCalendar as need } from '../calendar/civil.js';
/** Frozen calendars may start camp with a mock's morning, rather than early study. */
export function isCampOpeningPosition(plan,p){const y=yearData(Number(p.date.slice(0,4)));return [y.summerCamp,y.winterCamp].includes(p.date)&&p.slotId===calendarDay(p.date,gradeAt(p.date,plan.startYear),plan.calendarVersion).slots[0].id;}
export function summerTransitionDue(plan,position,academicYear){
 const next=nextPosition(position,plan.startYear,planMode(plan),plan.calendarVersion);
 const year=Number(next.date.slice(0,4));
 return next.date===yearData(year).summerCamp&&isCampOpeningPosition(plan,next)&&academicYear<year;
}
export const isFormal=plan=>plan.validation==='fixed-calendar-v2';
export const calendarPlanId=plan=>`calendar:${plan.calendarVersion}:${plan.startYear}:three-year:${plan.career.difficulty}`+(plan.career.version===2?`:background-v1:${plan.career.backgroundSeed}`:'');
/** The difficulty is the only persisted tenure authority; no cached year or fictitious experience. */
export function teacherTenure(world){
 const plan=world.extensions['teacher-hell/world'].plan;validateFormalPlan(plan);
 const position=planPosition(plan),year=position.serviceYear;
 need(Object.keys(position).every(k=>world.position[k]===position[k])&&world.numeric.evolution.world.player.year===year,'TIME','Play year differs from authoritative calendar');
 return teacherTenureAt(world,position);
}
/** Explicit target position during a legal autumn transition, before numeric year catches up. */
export function teacherTenureAt(world,position){
 const plan=world.extensions['teacher-hell/world'].plan,mode=planMode(plan);
 const expected=positionFor(position.date,position.slotId,plan.startYear,mode,plan.calendarVersion);
 need(Object.keys(expected).every(k=>position[k]===expected[k]),'TIME','Tenure target differs from fixed calendar');
 return DIFFICULTY_TENURE[plan.career.difficulty]+position.serviceYear-1;
}
export function validateFormalPlan(plan){
 assertShape(plan,['id','validation','calendarVersion','startYear','subject','cursor','vacation','career']);
 need(isFormal(plan)&&requireCalendarVersion(plan.calendarVersion)&&plan.id===calendarPlanId(plan),'CALENDAR_VERSION','Unknown or forged fixed calendar');
 need(plan.calendarVersion===SENIOR_CALENDAR_VERSION&&plan.startYear===2026&&planMode(plan)===THREE_YEAR,'MODE','Only the fixed three-year cohort is playable');
 need(SCHOOL_SUBJECTS.includes(plan.subject),'SUBJECT','Unknown teaching subject');
 need(plan.vacation===null||typeof plan.vacation==='object'&&!Array.isArray(plan.vacation),'VACATION','Expected a persisted vacation task or null');
 if(plan.vacation){const task=plan.vacation;assertShape(task.before,STATE_NAMES);need(STATE_NAMES.every(k=>Number.isFinite(task.before[k])&&task.before[k]>=0&&task.before[k]<=100),'VACATION','Invalid baseline panel');assertShape(task,['id','direction','startDate','endDate','before']);need(typeof task.id==='string'&&task.id.length>0&&['rest','private-life'].includes(task.direction)&&task.startDate<=task.endDate,'VACATION','Invalid fast-forward task');for(const date of [task.startDate,task.endDate])need(calendarDay(date,gradeAt(date,plan.startYear),plan.calendarVersion).kind==='long-vacation','VACATION','Fast-forward cannot contain camps or festival');need(calendarDay(task.startDate,gradeAt(task.startDate,plan.startYear),plan.calendarVersion).segment.continuousEnd>=task.endDate,'VACATION','Fast-forward crosses protected boundary');}
 const position=positionAt(plan.cursor,plan.startYear,planMode(plan),plan.calendarVersion);if(plan.vacation)need(position.date>=plan.vacation.startDate&&position.date<=plan.vacation.endDate,'VACATION','Task cursor outside saved vacation');
 return plan;
}
export function planPosition(plan,cursor=plan.cursor){return isFormal(plan)?positionAt(cursor,plan.startYear,planMode(plan),plan.calendarVersion):plan.positions[cursor];}
export function formalSlot(world){
 const day=runtimeCalendarDay(world),slot=day.slots.find(s=>s.id===world.position.slotId);
 need(slot,'SLOT','Current slot is not in the calendar');return {day,slot};
}
export function createCalendarBaseline(foundation,{startYear,subject,career=null}){
 const f=structuredClone(foundation),existing=f.extensions['teacher-hell/world'];
 need(!f.events.length&&!f.numeric.receipts.length&&f.numeric.evolution.clock.lastNaturalDate===null&&(!existing||existing.version===1&&existing.revision===0&&!existing.history.length&&!existing.commits.length),'MIGRATION','Only an untouched initial baseline can adopt a formal calendar; existing unverified history remains unverified');
 need(f.numeric.evolution.world.player.year===1,'CALENDAR','Initial formal career must begin in year one');
 need(career!==null,'MODE','A three-year career identity is required');
 const identity={validation:'fixed-calendar-v2',career},mode=planMode(identity);
 delete f.extensions['teacher-hell/world'];const range=careerRange(startYear,mode),p=positionFor(range.start,'early',startYear,mode);
 f.position=p;Object.assign(f.numeric.evolution.clock,{date:p.date,lastNaturalDate:null,schoolYearId:p.schoolYearId,openingId:p.openingId});
 const plan={id:`calendar:${CALENDAR_VERSION}:${startYear}`,...identity,calendarVersion:SENIOR_CALENDAR_VERSION,startYear,subject,vacation:null,cursor:cursorFor(p.date,p.slotId,startYear)};
 plan.id=calendarPlanId(plan);validateFormalPlan(plan);return {foundation:f,plan};
}
export function guardCalendarOperation(world,command,op){
 const plan=world.extensions['teacher-hell/world'].plan;if(!isFormal(plan))return;
 const {slot}=formalSlot(world),context=command.calendarContext??{kind:'formal-event'};
 if(aftercareActive(world)&&['school-action','campus','finish-slot','advance-time'].includes(op.type))need(command.operations.some(o=>o.type==='aftercare-week')||op.type==='advance-time'&&context.kind==='routine'&&command.operations.length===1&&command.operations[0]===op&&aftercareWeekBoundary(world)||op.type==='finish-slot'&&command.operations.length===1&&command.operations[0].type==='story'&&command.operations[0].action==='finish','AFTERCARE','Use the weekly aftercare operation; original slots are internal coverage only');
 assertShape(context,context.kind==='activity'?['kind','activityId']:['kind']);
 need(['formal-event','activity','procedure','routine'].includes(context.kind),'CALENDAR_CONTEXT','Unknown calendar result channel');
 if(aftercareActive(world)&&op.type==='open-event'&&context.kind==='formal-event')need(world.extensions['teacher-hell/world'].history.some(h=>h.type==='event-selection'&&h.data.selected.some(s=>s.eventId===op.event.id))&&!retiredAftercareReservation(world,op.event.id),'AFTERCARE','Aftercare formal events require a qualified registered reservation');
 need(op.type==='transition-school-year'||op.type==='settle-school-year'||op.type==='read-semester-review'||op.type==='advance-time'||op.type==='aftercare-week'||!firstJournalRow(world,plan.cursor,h=>h.type==='slot-complete','cursor'),'TIME_BARRIER','Completed slot is closed to further work; advance before starting another action');
 if(['academic','campus','school-action','institution'].includes(op.type))need(context.kind==='routine'||context.kind==='procedure','CALENDAR_CONTEXT','School operations require routine/procedure context');
 if(['advance-time','finish-slot','plan-vacation'].includes(op.type))return;
 const domain=['story','draw-events','admit-event','event-lifecycle','event-exposure','school','open-event','fact','link-fact','claim','learn','belief','reveal','result','confirm-choice','stage','enrollment-reference','role'].includes(op.type);
 if(!domain)return;
 if(['story','draw-events','admit-event','event-lifecycle','event-exposure'].includes(op.type))need(context.kind==='formal-event','CALENDAR_CONTEXT','Event selection requires the formal channel');
 if(op.type==='school')need(context.kind==='procedure','CALENDAR_CONTEXT','School affiliations require the procedure channel');
 need(context.kind!=='routine','CALENDAR_CONTEXT','Routine operations cannot disguise formal event work');
 if(slot.protected&&op.type!=='draw-events')need(context.kind==='activity'||context.kind==='procedure','ACTIVITY_PROTECTED','Formal new events and old continuations stop in protected activity slots');
 if(context.kind==='activity'){
  need(slot.activityIds.includes(context.activityId),'ACTIVITY_PROTECTED','Activity result does not belong to this occupied slot');
  const event=op.event??world.events.find(e=>e.id===op.eventId);if(event)need(event.definitionId===`activity:${context.activityId}`,'ACTIVITY_PROTECTED','Cannot relabel an existing formal event as an activity');
 }
 if(context.kind==='procedure')need(!['result','confirm-choice','stage'].includes(op.type),'ACTIVITY_PROTECTED','Background deadlines can progress; formal event consequences cannot run under a procedure label');
 if(context.kind==='procedure'){
  const factId=op.factId??indexedReference(world,'claims',op.claimId,op.versionId)?.factId,eventId=op.eventId??indexedReference(world,'facts',factId)?.eventId;
  const event=op.event??world.events.find(e=>e.id===eventId);if(event)need(event.definitionId.startsWith('procedure:'),'CALENDAR_CONTEXT','Procedure facts need a separate identified cause');
 }
}
export function finishCalendarSlot(world,op){
 assertShape(op,['type','completedActivityIds']);const r=world.extensions['teacher-hell/world'];need(isFormal(r.plan),'CALENDAR','Formal slot completion requires calendar');
 const {slot}=formalSlot(world);need(Array.isArray(op.completedActivityIds)&&new Set(op.completedActivityIds).size===op.completedActivityIds.length&&JSON.stringify([...op.completedActivityIds].sort())===JSON.stringify([...slot.activityIds].sort()),'TIME_BARRIER','Must acknowledge exactly the occupied activities');
 need(!firstJournalRow(world,'event-selection',h=>h.data.selected.some(s=>s.date===world.position.date&&s.slotId===world.position.slotId&&!retiredAftercareReservation(world,s.eventId)&&!rejectedIssueReservation(world,s.eventId)&&!world.events.some(e=>e.id===s.eventId))),'TIME_BARRIER','Admit the locked event before leaving its slot');
 need(!(pendingReferenceEvents(world)??world.events).some(e=>e.choice&&e.choice.confirmedOptionId===null),'TIME_BARRIER','Unresolved player decision blocks time');
 need(!firstJournalRow(world,r.plan.cursor,h=>h.type==='slot-complete','cursor'),'DUPLICATE','Slot already completed');
}
export function advanceFormalSlot(world,op){
 const r=world.extensions['teacher-hell/world'];need(op.steps===1,'TIME_BARRIER','Formal time advances exactly one legal slot; vacation drivers must stop at each required operation');
 need(firstJournalRow(world,r.plan.cursor,h=>h.type==='slot-complete','cursor'),'TIME_BARRIER','Complete current slot before advancing');
 need(!(pendingReferenceEvents(world)??world.events).some(e=>e.choice&&e.choice.confirmedOptionId===null),'TIME_BARRIER','Unresolved player decision blocks time');
 const next=nextPosition(world.position,r.plan.startYear,planMode(r.plan),r.plan.calendarVersion);
 world.position=next;r.plan.cursor=cursorFor(next.date,next.slotId,r.plan.startYear,r.plan.calendarVersion);
}
export function validateOpeningSnapshot(world){
 const plan=world.extensions['teacher-hell/world'].plan;if(!isFormal(plan))return;
 const range=careerRange(plan.startYear,planMode(plan)),date=world.position.date,y=yearData(Number(date.slice(0,4)));
 need((date===range.start||date===y.autumnStart&&world.position.serviceYear>1)&&world.position.slotId==='early','SNAPSHOT','Formal retry snapshots belong only to initial summer opening or a subsequent actual autumn opening');
 const r=world.extensions['teacher-hell/world'];
 if(date===range.start){const initialized=r.revision===1&&r.history.length===1&&r.history[0].type==='school'&&r.history[0].data.change.type==='school-initialize'&&r.commits.length===1&&!r.commits[0].draws.length&&!world.events.length;need(r.revision===0||initialized,'SNAPSHOT','Initial opening snapshot precedes the first world action');return;}
 const entries=journalRows(world,plan.cursor,'cursor'),entry=entries.find(h=>h.type==='time'),last=r.commits.at(-1);
 const annual=world.extensions['teacher-hell/annual-observations'],owned=entry?.type==='time'&&last?.id===entry.operationId;
 const legal=annual?owned&&entries.some(h=>h.type==='academic-opening')&&entries.every(h=>h.operationId===last.id)&&JSON.parse(last.request).operations?.some(op=>['advance-time','school-action'].includes(op.type)):owned&&entries.length===1&&JSON.parse(last.request).operations?.at(-1)?.type==='advance-time';
 need(legal,'SNAPSHOT','Capture an autumn opening immediately on entry, before any work in its first slot');
}
/** Consume only a caller-selected event's calendar admission; no candidates, weights or draws here. */
export function calendarAdmission(world,command){
 const plan=world.extensions['teacher-hell/world'].plan;if(!isFormal(plan)||(command.calendarContext?.kind??'formal-event')!=='formal-event')return null;
 const {day,slot}=formalSlot(world);need(!slot.protected,'ACTIVITY_PROTECTED','Protected activity cannot admit a formal event');
 const groupId=day.segment?.id??`day:${day.date}`,prior=world.extensions['teacher-hell/world'].history.flatMap(h=>h.data.calendarAdmission?[h.data.calendarAdmission]:[]).filter(a=>a.groupId===groupId);
 const quota=day.quota;
 if(day.segment)need(prior.length<day.segment.quota,'EVENT_QUOTA','Vacation/festival quota already used');
 else if(quota.kind==='saturday'){
  const max=world.position.slotId==='morning'?quota.morningMax:world.position.slotId==='afternoon'?quota.afternoonMax:quota.privateMax;
  need(prior.filter(a=>a.slotId===world.position.slotId).length<max,'EVENT_QUOTA','Grade 3 Saturday slot quota exhausted');
 }else{
  need(prior.length<quota.max,'EVENT_QUOTA','Daily new-event quota exhausted');
  if(world.position.slotId.startsWith('study'))need(prior.filter(a=>a.slotId.startsWith('study')).length<quota.nightStudyMax,'EVENT_QUOTA','Three night-study periods share one new-event place');
 }
 return {groupId,date:world.position.date,slotId:world.position.slotId};
}

export function planVacation(world,op,before){
 assertShape(op,['type','id','weeks','direction']);const plan=world.extensions['teacher-hell/world'].plan;need(isFormal(plan)&&!plan.vacation,'VACATION','One formal vacation task at a time');
 const {day}=formalSlot(world);need(day.kind==='long-vacation'&&world.position.slotId==='vacation-day','VACATION','Weekly fast-forward is unavailable during camps, festival or ordinary weekends');
 need(typeof op.id==='string'&&op.id.length>0&&Number.isInteger(op.weeks)&&op.weeks>=1&&op.weeks<=52&&['rest','private-life'].includes(op.direction),'VACATION','Explicit direction and bounded weeks required');
 const requestedEnd=new Date((Date.parse(world.position.date+'T00:00:00Z')/86400000+op.weeks*7-1)*86400000).toISOString().slice(0,10);
 plan.vacation={id:op.id,direction:op.direction,startDate:world.position.date,endDate:[requestedEnd,day.segment.continuousEnd].sort()[0],before};
}
export function nextVacationOperation(world){
 const plan=world.extensions['teacher-hell/world'].plan,task=plan.vacation;if(!isFormal(plan)||!task)return {status:'idle'};
 const state=world.extensions['teacher-hell/world'], legacy=pAllowsTG(world);
 const pStory=currentPCareerStory(world), pAction=pCareerAction(world);
 if(pStory&&!pStory.completed)return {status:'p-story-required',storyId:pStory.storyId,occurrenceKey:pStory.occurrenceKey,direction:task.direction,endDate:task.endDate};
 if(pAction?.type==='p-draw'){
  return {status:'p-draw-required',direction:task.direction,endDate:task.endDate,request:{id:createId('operation',[world.identity.attemptId,task.id,String(plan.cursor),'vacation-p-draw']),attemptId:world.identity.attemptId,expectedRevision:state.revision,actorId:world.identity.playerId,preconditions:[],operations:[pAction],calendarContext:{kind:'formal-event'}}};
 }
 if(legacy&&state.history.some(h=>h.type==='academic')){
  const reserved=state.history.filter(h=>h.type==='event-selection').flatMap(h=>h.data.selected).find(s=>s.date===world.position.date&&s.slotId===world.position.slotId&&!retiredAftercareReservation(world,s.eventId)&&!rejectedIssueReservation(world,s.eventId)&&!world.events.some(e=>e.id===s.eventId));
  if(reserved)return {status:'admission-required',eventId:reserved.eventId};
  if(!state.history.some(h=>h.type==='event-selection'&&h.at.date===world.position.date))return {status:'event-draw-required',catalogueId:state.history.findLast(h=>h.type==='event-catalogue')?.data.catalogueId??null,direction:task.direction,endDate:task.endDate};
 }
 const story=legacy?journalRows(world,'story'):null;
 const attention=legacy&&world.events.map(e=>({event:e,state:story.findLast(h=>h.eventId===e.id)?.data.state})).find(x=>x.state&&x.state.mode!=='ended'&&(x.state.mode!=='waiting'||x.state.dueDate<=world.position.date&&permitsStoryFollowup(world,x.event)&&!formalSlot(world).slot.protected));
 if(legacy&&attention)return {status:attention.state.mode==='waiting'?'follow-up-required':'decision-required',eventId:attention.event.id,direction:task.direction,endDate:task.endDate};
 if(world.events.some(e=>e.choice&&e.choice.confirmedOptionId===null))return {status:'decision-required',direction:task.direction,endDate:task.endDate};
 const complete=!!firstJournalRow(world,plan.cursor,h=>h.type==='slot-complete','cursor');
 // The last vacation slot and the grade change must commit separately before
 // the summer checkpoint. finish-slot already honors the saved direction.
 const transition=world.extensions['teacher-hell/annual-observations']&&
  summerTransitionDue(plan,world.position,world.numeric.evolution.world.registry.academicYear);
 const finish={type:'finish-slot',completedActivityIds:[]},advance={type:'advance-time',planId:plan.id,steps:1};
 const operations=transition?(complete?[{type:'transition-school-year'}]:[finish]):(complete?[advance]:[finish,advance]);
 const step=transition?'vacation-'+operations[0].type:'vacation-step';
 return {status:'advance',direction:task.direction,endDate:task.endDate,request:{
  id:createId('operation',[world.identity.attemptId,task.id,String(plan.cursor),step]),
  attemptId:world.identity.attemptId,expectedRevision:state.revision,actorId:world.identity.playerId,
  preconditions:[],operations,calendarContext:{kind:'routine'}}};
}

/** Milestones are permissions for the later annual controller, never a pass/fail verdict. */
export function calendarMilestones(world){
 const plan=world.extensions['teacher-hell/world'].plan;need(isFormal(plan),'CALENDAR','Formal calendar required');
 const {day}=formalSlot(world),complete=firstJournalRow(world,plan.cursor,h=>h.type==='slot-complete','cursor'),lastSlot=day.slots.at(-1).id===world.position.slotId;
 const ready=complete&&lastSlot&&!world.events.some(e=>e.choice&&e.choice.confirmedOptionId===null),y=Number(world.position.date.slice(0,4)),meta=yearData(y);
 return {semesterReviewReady:ready&&day.finalReview,annualSettlementReady:ready&&day.annualBoundary,postAnnualSummer:y>plan.startYear&&world.position.date>meta.springFinal&&world.position.date<meta.autumnStart,backgroundProceduresContinue:true};
}
