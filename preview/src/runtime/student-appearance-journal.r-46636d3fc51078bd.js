/** Authority for non-event student appearances. All state is a projection of the
 * existing ordered world ledger; neither picker advances the game's random streams. */
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";
import {createRandom} from '../numeric/random.js';
import {calendarDay,gradeAt} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {pDay} from "./p-career.r-8865a87d3cef0033.js";
import {seatNumbers} from './seats.js';
import {journalRows,lastJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {visiblePanelChanges} from '../player/panel-display.js';
import {hasBalance21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {PHASE21D_NARRATION_COPY} from "./phase21d-narration-copy.r-5dc4b494a07ab653.js";
import {STATE_NAMES} from '../player/panel.js';

const K='teacher-hell/world';
export const STUDENT_APPEARANCE_HISTORY='student-appearance-v1';
export const STUDENT_APPEARANCE_VERSION=1;
export const STUDENT_APPEARANCE_OPS=Object.freeze(['p29-reserve','p29-displayed','p29-complete','p29-cancel']);
export const isStudentAppearanceOperation=op=>STUDENT_APPEARANCE_OPS.includes(op?.type);
export const APPEARANCE_WEAR=Object.freeze(['uniform-summer','uniform-winter','sports-summer','sports-winter']);
export const APPEARANCE_EXPRESSIONS=Object.freeze(['calm','happy','angry','sad','surprised','embarrassed']);
const daySlots=new Set(['early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8','morning','afternoon']);
const schoolDays=new Set(['school','summer-camp','winter-camp','grade3-saturday']);
const need=(ok,msg)=>{if(!ok){const e=new Error(msg);e.code='STUDENT_APPEARANCE';throw e;}};
const equal=(a,b)=>canonicalData(a)===canonicalData(b);
const newState=()=>({current:null,counts:Object.create(null),used:Object.create(null)});
const pair=(wear,expression)=>wear+':'+expression;
const pending=phase=>phase==='reserved'||phase==='displayed';
export function studentAppearanceCurrent(w){
 const h=w.extensions[K].studentAppearance&&lastJournalRow(w,STUDENT_APPEARANCE_HISTORY);
 if(!h)return null;
 const {operation,version,...current}=h.data;return current;
}
export function studentAppearancePending(w){return pending(studentAppearanceCurrent(w)?.phase);}
export function studentAppearanceOperationId(attemptId,type,unitKey,revision){
 return createId('operation',[attemptId,type,unitKey,String(revision)]);
}
export function studentAppearanceUnit(plan,date){
 if(plan?.validation!=='fixed-calendar-v2')return null;
 const p=pDay(date);
 if(p.category==='H4')return null;
 // Follow P12 raw segment boundaries, not the P2 occurrence. GSAT
 // P4 days remain three independent daily units inside the raw vacation.
 if(p.category==='P2'){const day=calendarDay(date,gradeAt(date,plan.startYear),plan.calendarVersion);return day.segment?.end===date?{unitKey:'week:'+day.segment.id,weekly:true}:null;}
 return {unitKey:'day:'+date,weekly:false};
}
function rng(w,attemptId,domain,unitKey,suffix=''){
 const input=JSON.stringify(['teacher-hell:student-appearance:v1',w.identity.careerId,w.extensions[K].plan.career.backgroundSeed,attemptId,domain,unitKey,suffix]);
 let h=2166136261;
 for(const c of input)h=Math.imul(h^c.codePointAt(0),16777619)>>>0;
 return createRandom(h);
}
export function studentAppearanceArt(registry,id){
 const initial=registry?.cohorts?.find(c=>c.classId===registry.homeClassId)?.initialStudentIds;
 if(!Array.isArray(initial)||initial.length!==40)return null;
 const index=initial.indexOf(id),portrait=registry.profiles?.[id]?.appearance?.portraitIndex;
 if(index>=0){const n=portrait??index+1;return Number.isInteger(n)&&n>=1&&n<=40?'student-'+String(n).padStart(3,'0'):null;}
 const arrivals=[...new Set(registry.enrollments.filter(e=>e.classId===registry.homeClassId&&!initial.includes(e.personId)).map(e=>e.personId))];
 const transfer=arrivals.indexOf(id);
 const n=transfer>=0&&portrait>=41&&portrait<=44?portrait:transfer>=0&&transfer<4?transfer+41:null;
 return Number.isInteger(n)&&n>=1&&n<=44?'student-'+String(n).padStart(3,'0'):null;
}
export function studentAppearanceRoster(w){
 const numeric=w.numeric.evolution.world,r=numeric.registry;
 if(!r)return [];
 return [...new Set(r.enrollments.filter(e=>e.classId===r.homeClassId&&e.status==='enrolled'&&e.from<=w.position.date&&e.until===null&&numeric.people[e.personId]?.kind==='student').map(e=>e.personId))].sort();
}
export function selectStudentAppearance(w,state,roster,attemptId,unitKey,replacement=0){
 const r=w.numeric.evolution.world.registry,seats=seatNumbers(r,r.homeClassId);
 const pool=roster.filter(id=>(state.counts[id]??0)<24&&studentAppearanceArt(r,id)&&seats.get(id)&&r.profiles[id]?.displayName).sort();
 if(!pool.length)return null;
 const min=Math.min(...pool.map(id=>state.counts[id]??0)),low=pool.filter(id=>(state.counts[id]??0)===min);
 const seedSuffix=String(replacement);
 const draw=rng(w,attemptId,'selection',unitKey,seedSuffix),actorId=low[draw.integer(0,low.length-1)];
 const used=new Set(state.used[actorId]??[]),choices=APPEARANCE_WEAR.flatMap(wear=>APPEARANCE_EXPRESSIONS.map(expression=>({wear,expression}))).filter(c=>!used.has(pair(c.wear,c.expression)));
 need(choices.length===24-min,'Appearance usage is inconsistent');
 const c=choices[draw.integer(0,choices.length-1)];
 return {selectionId:createId('operation',[attemptId,'p29-selection',unitKey,seedSuffix]),actorId,artId:studentAppearanceArt(r,actorId),...c,seatNo:seats.get(actorId),name:r.profiles[actorId].displayName,replacement};
}
function storedTransition(state,data){
 if(data.phase==='completed'){
  const id=data.actorId,key=pair(data.wear,data.expression);
  need(!(state.used[id]??[]).includes(key),'Repeated appearance');
  (state.used[id]??=[]).push(key);state.counts[id]=(state.counts[id]??0)+1;
 }
 state.current={...data};delete state.current.operation;delete state.current.version;
}
export function studentAppearanceState(w){
 const state=newState();
 if(w.extensions[K].studentAppearance)for(const h of journalRows(w,STUDENT_APPEARANCE_HISTORY))storedTransition(state,h.data);
 return state;
}
function schoolSlot(slot,p,day,last){
 return daySlots.has(slot.id)&&slot.id!==last.id&&!slot.protected&&!slot.activityIds.length&&
 !['exam','assembly','class-meeting','travel-day','travel'].includes(slot.kind)&&
 !p.activitySlots?.includes(slot.id)&&p.interlude?.slotId!==slot.id&&!(p.category==='P5'&&slot.id==='p8');
}
export function appearanceWindow(w,state,at,attemptId,rows,roster){
 const plan=w.extensions[K].plan,unit=studentAppearanceUnit(plan,at.date);
 if(!unit)return null;
 const previous=state.current?.unitKey===unit.unitKey?state.current:null;
 if(previous&&!(previous.phase==='cancelled'&&previous.reason==='departed'&&!previous.wasDisplayed))return null;
 const p=pDay(at.date),day=calendarDay(at.date,gradeAt(at.date,plan.startYear),plan.calendarVersion),last=day.slots.at(-1),i=day.slots.findIndex(s=>s.id===at.slotId);
 if(i<0)return null;
 const latest=type=>rows.findLast(h=>h.type===type);
 const complete=rows.some(h=>h.type==='slot-complete'&&h.at.slotId===at.slotId);
 let choices=[],targetSlotId=null;
 const tg=latest('tg-career-draw'),pd=latest('p-career-draw');
 // A date's fully configured draw must exist before a daytime appointment
 // can be derived. Existing older/adopted-midday dates get only the safe fallback.
 if(!unit.weekly&&(p.category==='TG'?tg:pd)){
  const occupied=new Set([...(tg?.data.selected??[]).map(s=>s.slotId),...(pd?.data.plan?.coveredSlots??[]),...rows.filter(h=>h.type==='event-selection').flatMap(h=>h.data.selected.filter(s=>s.date===at.date).map(s=>s.slotId))]);
  choices=day.slots.filter(s=>schoolSlot(s,p,day,last)&&!occupied.has(s.id));
  if(choices.length)targetSlotId=choices[rng(w,attemptId,'timing',unit.unitKey).integer(0,choices.length-1)].id;
 }
 let mode;
 if(at.slotId===last.id&&(complete||unit.weekly))mode=unit.weekly?'week-end':'day-end';
 else if(!complete&&choices.some(s=>s.id===at.slotId)&&i>=day.slots.findIndex(s=>s.id===targetSlotId)){
  // Protected earlier fixed duties must really have been finished. The
  // live planner additionally checks all unresolved event/settlement queues.
  if(day.slots.slice(0,i).filter(s=>s.activityIds.length||s.protected).some(s=>!rows.some(h=>h.type==='slot-complete'&&h.at.slotId===s.id&&s.activityIds.every(id=>h.data?.activityIds?.includes(id)))))return null;
  mode='daytime';
 }else return null;
 const picked=selectStudentAppearance(w,state,roster,attemptId,unit.unitKey,previous?previous.replacement+1:0);
 if(!picked)return null;
 return {careerId:w.identity.careerId,attemptId,date:at.date,slotId:at.slotId,unitKey:unit.unitKey,targetSlotId,mode,background:mode==='daytime'&&schoolDays.has(day.kind)?'campus':'neutral',...picked,phase:'reserved'};
}
function transition(w,state,op,at,attemptId,rows,roster){
 const unit=studentAppearanceUnit(w.extensions[K].plan,at.date);
 need(unit&&op.unitKey===unit.unitKey,'Appearance not in this date/week');
 let data;
 if(op.type==='p29-reserve'){
  data=appearanceWindow(w,state,at,attemptId,rows,roster);
  need(data,'No appearance opportunity');
 }else{
  const c=state.current;
  need(c?.unitKey===unit.unitKey&&c.attemptId===attemptId&&c.date===at.date&&c.slotId===at.slotId&&pending(c.phase),'No pending appearance');
  if(op.type==='p29-displayed'){
   need(c.phase==='reserved'&&roster.includes(c.actorId),'Student no longer available or already displayed');
   data={...c,phase:'displayed'};
  }else if(op.type==='p29-complete'){
   need(c.phase==='displayed'&&roster.includes(c.actorId),'Cannot complete an unseen or departed student');
   data={...c,phase:'completed'};
  }else if(op.type==='p29-cancel'){
   need(op.reason==='resource-failed'||op.reason==='departed'&&!roster.includes(c.actorId),'Invalid appearance cancellation');
   data={...c,phase:'cancelled',reason:op.reason,wasDisplayed:c.phase==='displayed'};
  }else need(false,'Unknown appearance operation');
 }
 data={operation:op.type,version:STUDENT_APPEARANCE_VERSION,...data};
 storedTransition(state,data);
 return data;
}
function validCommand(w,command,revision){
 const [op]=command.operations;
 return command.actorId===w.identity.playerId&&command.operations.length===1&&isStudentAppearanceOperation(op)&&
 equal(Object.keys(op).sort(),(op.type==='p29-cancel'?['reason','type','unitKey']:['type','unitKey']))&&
 equal(command.preconditions,[])&&equal(command.calendarContext,{kind:'routine'})&&
 command.id===studentAppearanceOperationId(command.attemptId,op.type,op.unitKey,revision);
}
export function proposeStudentAppearance(w,command){
 const r=w.extensions[K];
 need(validCommand(w,command,r.revision),'Invalid student appearance command');
 return transition(w,studentAppearanceState(w),command.operations[0],w.position,w.identity.attemptId,journalRows(w,w.position.date,'date'),studentAppearanceRoster(w));
}
export function validateStudentAppearanceHistory(w,owners,numericReceipts){
 const r=w.extensions[K],all=r.history,rows=all.filter(h=>h.type===STUDENT_APPEARANCE_HISTORY),tagged=r.commits.filter(c=>c.request.includes('"type":"p29-'));
 need(rows.length===tagged.length,'Unowned student appearance command or receipt');
 if(!rows.length){need(!Object.hasOwn(r,'studentAppearance'),'Unexpected student appearance marker');return;}
 need(isIntegratedDirectCareer(w)&&Object.hasOwn(r,'studentAppearance')&&equal(r.studentAppearance,{version:STUDENT_APPEARANCE_VERSION}),'Invalid student appearance writer marker');
 const registry=w.numeric.evolution.world.registry,initial=registry.cohorts.find(c=>c.startYear===r.plan.startYear)?.initialStudentIds??[];
 const active=new Map(initial.map(id=>[id,registry.homeClassId])),seen=new Set(initial);
 const state=newState(),owned=new Set(tagged.map(c=>c.id));
 let latest=0,from=0,priorCursor=null,dayRows=[],date=null,privatePhase=null;
 const panels=new Set(),reviews=new Set(),rescue=new Set(),narrations=new Map(),pages=new Map();
 const evidence=(attempt,id)=>JSON.stringify([attempt,id]);
 const applyRow=h=>{
  if(date!==h.at.date){date=h.at.date;dayRows=[];}
  dayRows.push(h);
  if(h.type==='private-time-v1')privatePhase=h.data.phase;
  if(h.type==='panel-settlement-record'||h.type==='tg-career-finish'){
   if(visiblePanelChanges(h.data.before,h.data.after).length)panels.add(evidence(h.attemptId,h.data.receiptId));
  }
  if(h.type==='p-career-complete'&&h.data.receiptId){
   const n=numericReceipts.get(evidence(h.attemptId,h.data.receiptId))?.pTeacherState;
   if(n&&visiblePanelChanges(n.before,n.after).length)panels.add(evidence(h.attemptId,h.data.receiptId));
  }
  if(h.type==='panel-settlement-read')panels.delete(evidence(h.attemptId,h.data.receiptId));
  if(h.type==='semester-review')reviews.add(h.id);
  if(h.type==='semester-review-read')reviews.delete(h.data.reviewId);
  if(h.type==='rescue-supply-draw')rescue.add(h.data.resultId);
  if(h.type==='rescue-card-use'&&h.data.presentation===2)rescue.add(h.data.receiptId);
  if(h.type==='rescue-card-ack'||h.type==='rescue-supply-ack')rescue.delete(h.data.resultId);
  if(hasBalance21D(w)){
   let kind=null;
   if(h.order===1&&h.type==='school')kind='opening';
   if(h.type==='teacher-state-policy'&&h.data.kind==='semester'){
    const n=numericReceipts.get(evidence(h.attemptId,h.data.receiptId))?.teacherStatePolicy;
    if(n)kind=STATE_NAMES.some(k=>n.after[k]>n.before[k])?'semesterA':'semesterB';
   }
   if(h.type==='rescue-annual-award'){
    const year=h.at.date==='2027-07-19'?'year2':h.at.date==='2028-07-24'?'year3':null;
    if(year&&(h.data.granted===0||h.data.granted===1))kind=year+(h.data.granted===1?'A':'B');
   }
   if(kind)narrations.set(h.id,{date:h.at.date,kind,required:PHASE21D_NARRATION_COPY[kind].length});
   if(h.type==='phase21d-narration-page')pages.set(h.data.sourceId,h.data.page);
  }
  if(h.type!=='school')return;
  const change=h.data.change;
  if(change.type==='school-leave')active.delete(change.personId);
  if(change.type==='school-graduate')for(const id of change.personIds)active.delete(id);
  if(change.type==='school-enroll'||change.type==='school-transfer-complete'){
   const transfer=change.type==='school-transfer-complete'?registry.transfers.find(t=>t.id===change.id):null,cls=transfer?.classId??change.classId;
   const id=transfer?.personId??change.personId??registry.enrollments.find(e=>e.classId===cls&&e.from===h.at.date&&e.reason===change.source&&!seen.has(e.personId))?.personId;
   need(id,'School record lacks enrolled person');active.set(id,cls);seen.add(id);
  }
 };
 for(const h of rows){
  for(let i=from;i<h.order-1;i++)applyRow(all[i]);from=h.order;
  if(date!==h.at.date){date=h.at.date;dayRows=[];}
  const c=owners.get(JSON.stringify([h.attemptId,h.operationId])),req=c&&JSON.parse(c.request);
  need(c&&owned.delete(c.id)&&validCommand(w,req,c.revision-1)&&c.historyIds.length===1&&c.historyIds[0]===h.id&&!c.numericReceiptIds.length&&!c.draws.length&&h.eventId===null&&h.stageId===null&&!h.factIds.length,'Appearance receipt is not an exclusive transaction');
  need(c.revision>latest&&(!pending(state.current?.phase)||c.revision===latest+1&&h.cursor===priorCursor),'Interrupted student appearance');
  need(h.id===createId('history',[h.attemptId,h.operationId,String(h.order)]),'Appearance history identity mismatch');
  if(req.operations[0].type==='p29-reserve'){
   const appPanels=[...panels].some(k=>JSON.parse(k)[0]===h.attemptId);
   const narrationPending=[...narrations].some(([id,n])=>n.date===h.at.date&&(n.kind!=='opening'||h.at.slotId==='early')&&(pages.get(id)??0)<n.required);
   need(!appPanels&&!reviews.size&&!rescue.size&&!narrationPending&&(!privatePhase||privatePhase==='failed-home'||privatePhase==='returned'),'Appearance bypassed a protected presentation');
   const drawn=dayRows.findLast(row=>row.type==='p-career-draw')?.data.plan;
   if(drawn?.status==='selected')need(drawn.startSlot!==h.at.slotId||dayRows.some(row=>row.type==='p-career-complete'&&row.data.occurrenceKey===drawn.occurrenceKey),'Appearance bypassed a selected P story');
  }
  const roster=[...active].filter(([,cls])=>cls===registry.homeClassId).map(([id])=>id).sort();
  // Names/portrait identities are immutable registry data. Seat ordering
  // appends later enrollments, so use only historically introduced actors.
  const pastRegistry={...registry,enrollments:registry.enrollments.filter(e=>seen.has(e.personId)&&e.from<=h.at.date)};
  const past={...w,numeric:{...w.numeric,evolution:{...w.numeric.evolution,world:{...w.numeric.evolution.world,registry:pastRegistry}}}};
  const data=transition(past,state,req.operations[0],h.at,h.attemptId,dayRows,roster);
  need(equal(h.data,data),'Student appearance selection/phase differs from deterministic ledger');
  latest=c.revision;priorCursor=h.cursor;
  applyRow(h);
 }
 need(!owned.size&&(!pending(state.current?.phase)||latest===r.revision),'Advanced with unresolved student appearance');
}
