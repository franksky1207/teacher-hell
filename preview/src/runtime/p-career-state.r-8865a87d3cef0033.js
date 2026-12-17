import {compilerJournalProjection,forkJournalMap,forkJournalSet} from "./history-query.r-3167398ef2bdbf6b.js";
import {BALANCE_21D,hasBalance21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {isDirectCareer} from './phase20-rules.js';
/** The P-v1 journal is part of the existing world transaction history (not a
 * parallel save). A semester checkpoint retains only its effective prefix.
 * Existing v3 worlds without a P journal may adopt it prospectively. */
import {addDays,datesBetween} from '../calendar/civil.js';
import {CALENDAR_VERSION,calendarDay,gradeAt} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";
import {createRandom} from '../numeric/random.js';
import {assertShape,identifier,STATE_NAMES} from '../player/panel.js';
import {validatePTeacherDelta,zeroPOffset} from "../player/p-state.r-5dc4b494a07ab653.js";
import {pActiveStudents,pDay,planPDraw,selectPZeroLine} from "./p-career.r-8865a87d3cef0033.js";
import {P_CAREER_STORIES,P_ZERO_POOLS} from './p-career-catalog.generated.js';

import {P6_CAREER_STORIES} from './p6-career-catalog.generated.js';
import {p6OccurrenceKey,p6QualifiedGraduates,planP6Draw} from './p6-career.js';
import {aftercareActive,aftercareAdoption,runtimeCalendarDay} from "./aftercare-calendar.r-8865a87d3cef0033.js";

const WORLD_KEY='teacher-hell/world';
const r=w=>w.extensions[WORLD_KEY];
const version=1;
const saturdayDrawVersion=2;
const entranceSlot=draw=>draw.interlude?.beforeSlot??draw.startSlot;
const prefix='p-career-';
const need=(ok,text,code='P_CAREER')=>{if(!ok)throw Object.assign(new RangeError(text),{code});};
const equal=(a,b)=>canonicalData(a)===canonicalData(b);
const storiesById=new Map([...P_CAREER_STORIES,...P6_CAREER_STORIES].map(s=>[s.id,s]));
export const pCareerStoryMetadata=id=>storiesById.get(id)??null;
const pMode=world=>r(world).plan.validation==='fixed-calendar-v2'&&r(world).plan.startYear===2026&&r(world).plan.calendarVersion===CALENDAR_VERSION;
function seedFor(attemptId){
 // Isolate P draws from the authoritative T/G, campus and social streams.
 // Attempt IDs themselves are locked by the existing retry ledger.
 let seed=0x811c9dc5;
 for(const ch of 'P-career-v1:'+attemptId)seed=Math.imul(seed^ch.codePointAt(0),0x01000193);
 return createRandom(seed>>>0).snapshot();
}
const zeroState=()=>({nextIndexByPool:{},lastShown:null});
const historyFields=()=>({adoption:null,draws:new Map(),used:new Set(),zero:zeroState(),random:null,attemptId:null,offset:zeroPOffset(),numericReceiptCount:0});
function pEventData(state,h){
 let draw;
 if(h.type===prefix+'adopt'){state.adoption=h.data;return;}
 if(h.type===prefix+'draw'||h.type===prefix+'h4-draw'){
  draw={...h.data.plan,bindings:h.data.plan.roleBindings??{},page:0,completed:false,settlement:null,zero:h.data.zero};
  state.draws.set(draw.occurrenceKey,draw);
  if(draw.storyId)state.used.add(draw.storyId);
  if(draw.zero)state.zero=selectPZeroLine({day:pDay(draw.date),resources:P_ZERO_POOLS,state:state.zero}).state;
  if(h.type===prefix+'draw'){state.random=h.data.plan.random;state.attemptId=h.attemptId;}return;
 }
 draw=state.draws.get(h.data.occurrenceKey);
 need(draw,'P 事件演出缺少抽選紀錄');draw={...draw};state.draws.set(h.data.occurrenceKey,draw);
 if(h.type===prefix+'page'){draw.page=h.data.page;return;}
 draw.completed=true;draw.settlement=h.data.receiptId;draw.completedAt=h.at.date;
}
/** State is derived, not a second mutable copy of the lock or used-ID ledger. */
export function pCareerState(world){
 const state=historyFields();
 for(const h of r(world).history)if(h.type.startsWith(prefix))pEventData(state,h);
 return state;
}
// Private, append-only transaction drafts may reuse derived journal state.
// Normal reads and restore validators never require or populate this index.
const draftJournals=new WeakMap();
function newDraftJournal(history){
 return {history,cursor:0,state:historyFields(),slots:new Set(),days:new Set(),catalogueIds:[],selectedIds:new Set(),bySlot:new Map(),states:new Map(),types:new Set()};
}
export function indexProgressionDraft(world){
 draftJournals.set(world,newDraftJournal(r(world).history));
}
const slotKey=(date,slotId)=>JSON.stringify([date,slotId]);
export function progressionJournal(world){
 let journal=draftJournals.get(world);
 if(!journal)return null;
 const history=r(world).history;
 if(journal.history!==history||journal.cursor>history.length||journal.cursor&&history[journal.cursor-1]!==journal.last){
  journal=newDraftJournal(history);draftJournals.set(world,journal);
 }
 while(journal.cursor<history.length){
  const h=history[journal.cursor];journal.types.add(h.type);
  if(h.type.startsWith(prefix))pEventData(journal.state,h);
  else if(h.type==='slot-complete')journal.slots.add(h.cursor);
  else if(h.type==='event-catalogue')journal.catalogueIds.push(h.data.catalogueId);
  else if(h.type==='story')journal.states.set(h.eventId,h.data.state);
  else if(h.type==='event-selection'){
   journal.days.add(h.at.date);
   for(const selection of h.data.selected){
    journal.selectedIds.add(selection.eventId);
    const key=slotKey(selection.date,selection.slotId);
    if(!journal.bySlot.has(key))journal.bySlot.set(key,[]);
    journal.bySlot.get(key).push(selection);
   }
  }
  journal.last=h;journal.cursor++;
 }
 return journal;
}
export const progressionSlotSelections=(journal,position)=>journal.bySlot.get(slotKey(position.date,position.slotId))??[];
const pReducer=Object.freeze({create:historyFields,accept:h=>h.type.startsWith(prefix),apply:pEventData,
 fork:s=>({...s,draws:forkJournalMap(s.draws),used:forkJournalSet(s.used)})});
const projectedPCareerState=world=>progressionJournal(world)?.state??compilerJournalProjection(world,pReducer)??pCareerState(world);
function adoptedAt(world,state=projectedPCareerState(world)){
 return pMode(world)&&!!state.adoption&&world.position.date>=state.adoption.eligibleFrom;
}
const projectedAftercareActive=world=>progressionJournal(world)?.types.has('aftercare-adoption')!==false&&aftercareActive(world);
function occurrence(world,state=projectedPCareerState(world)){
 if(projectedAftercareActive(world))return state.draws.get(p6OccurrenceKey(world.position.date))??null;
 if(!adoptedAt(world,state))return null;
 return state.draws.get(pDay(world.position.date).occurrenceKey)??null;
}
function visibleRecord(draw){
 if(!draw)return null;
 const {random,roleBindings,zero,...output}=draw;
 const story=draw.storyId?pCareerStoryMetadata(draw.storyId):null;
 const pool=zero?P_ZERO_POOLS[draw.category]?.find(p=>p.id===zero.poolId):null;
 return structuredClone({...output,...(story?{title:story.title,summary:story.summary??null}:{}),zeroLine:zero?.line??pool?.lines?.[zero.index]??null,zeroPool:zero?.poolId??null});
}
export const currentPCareerOccurrence=world=>visibleRecord(occurrence(world));
export function currentPCareerStory(world){
 const record=occurrence(world);
 return record?.status==='selected'&&record.date===world.position.date&&entranceSlot(record)===world.position.slotId?visibleRecord(record):null;
}
export function pendingPCareerH4(world){
 if(!projectedAftercareActive(world))return null;
 const draw=occurrence(world);
 return draw?.category==='P6'&&draw.date===world.position.date&&draw.startSlot===world.position.slotId&&!draw.completed?visibleRecord(draw):null;
}
export function pH4DrawRecord(world,order=Infinity){
 const state=r(world),adoption=aftercareAdoption(world);
 if(!pMode(world)||!aftercareActive(world)||!p6OccurrenceKey(world.position.date))return null;
 const {date,slotId}=world.position;
 if(!runtimeCalendarDay(world,date).slots.some(s=>s.id===slotId&&s.id==='vacation-day'))return null;
 if(state.history.some(h=>h.order<order&&(h.type===prefix+'h4-draw'&&h.data.plan.occurrenceKey===p6OccurrenceKey(date)||
   h.type==='slot-complete'&&h.at.date===date&&h.at.slotId===slotId)))return null;
 const availableDates=datesBetween(date,adoption.data.endDate).filter(d=>runtimeCalendarDay(world,d).slots.some(s=>s.id==='vacation-day'&&!s.protected));
 return planP6Draw({date,attemptId:world.identity.attemptId,graduateIds:p6QualifiedGraduates(world,adoption.data,order),availableDates});
}
export const pCareerHistory=world=>[...projectedPCareerState(world).draws.values()].map(visibleRecord);
export function pCareerSpringSummary(world){
 if(!pMode(world)||!adoptedAt(world))return null;
 const day=pDay(world.position.date);if(day.festivalDay!==5)return null;
 const rows=[...projectedPCareerState(world).draws.values()].filter(row=>row.completed&&row.date>=day.festivalStart&&row.date<=day.date);
 if(rows.length!==6)return null; // A legacy save may have joined after the holiday began; never invent earlier stories.
 const receipts=new Map([...world.numeric.receipts,...r(world).numericArchives.flatMap(a=>a.receipts)].map(value=>[value.id,value]));
 const days=rows.map(row=>{
  const receipt=receipts.get(row.settlement)?.pTeacherState,story=pCareerStoryMetadata(row.storyId);
  return {date:row.date,storyId:row.storyId,title:story.title,summary:story.summary,
   raw:structuredClone(row.teacherDelta),actual:Object.fromEntries(STATE_NAMES.map(k=>[k,receipt.after[k]-receipt.before[k]]))};
 });
 const total=field=>Object.fromEntries(STATE_NAMES.map(k=>[k,days.reduce((sum,d)=>sum+d[field][k],0)]));
 return {days,raw:total('raw'),actual:total('actual')};
}
export const shouldAdoptPCareer=world=>pMode(world)&&pDay(world.position.date).category!=='H4'&&!projectedPCareerState(world).adoption;
export function pAllowsTG(world){
 if(!pMode(world)||!adoptedAt(world))return true;
 return ['TG','H4'].includes(pDay(world.position.date).category);
}
export function pCareerConsumesSlot(world){
 const record=occurrence(world);
 return record?.completed&&!record.interlude&&record.date===world.position.date&&record.coveredSlots.includes(world.position.slotId)===true;
}
function shouldDraw(day){
 return day.category.startsWith('P')&&(day.category!=='P2'||day.date===day.window.first);
}
/** For the rescue-card end-of-day window, reuse the same occurrence policy
 * as the progression and history guards, including adopted legacy careers. */
export function pCareerDaySettled(world){
 if(!pMode(world))return true;
 const state=projectedPCareerState(world);
 if(!state.adoption)return false;
 if(!adoptedAt(world,state))return true;
 const day=pDay(world.position.date),draw=state.draws.get(day.occurrenceKey);
 return (!shouldDraw(day)||!!draw)&&
  (!draw||draw.date!==day.date||draw.status!=='selected'||draw.completed);
}
export function pCareerAction(world){
 const state=projectedPCareerState(world);
 const slotDone=progressionJournal(world)?.slots.has(r(world).plan.cursor)??r(world).history.some(h=>h.type==='slot-complete'&&h.cursor===r(world).plan.cursor);
 if(slotDone)return null;
 if(pMode(world)&&!state.adoption&&pDay(world.position.date).category!=='H4')return {type:'p-adopt'};
 if(!adoptedAt(world,state))return null;
 const day=pDay(world.position.date);
 return shouldDraw(day)&&world.position.slotId===day.firstSlot&&!state.draws.has(day.occurrenceKey)?{type:'p-draw'}:null;
}
export function guardPCareerTime(world){
 if(!pMode(world))return;
 const action=pCareerAction(world);
 const current=currentPCareerStory(world);
 need(action?.type!=='p-draw','請先抽定本日的 P 事件','P_DRAW_PENDING');
 need(!current||current.completed,'請先讀完本時段的 P 事件','P_STORY_PENDING');
}
function earlierToday(world){
 const {date}=world.position;
 return r(world).history.some(h=>h.at.date===date&&['event-selection','event-admission-rejection','story','campus','slot-complete'].includes(h.type));
}
export function pAdoptRecord(world){
 need(shouldAdoptPCareer(world),'P 事件存檔已啟用，或不屬正式三年校曆');
 const day=pDay(world.position.date);
 const cleanDay=world.position.slotId===day.firstSlot&&!earlierToday(world);
 return {version,eligibleFrom:cleanDay?day.date:addDays(day.date,1)};
}
const initialRng=(state,attemptId)=>state.attemptId===attemptId?state.random:seedFor(attemptId);
function drawData(state,date,rosterIds,attemptId,drawVersion){
 const day=pDay(date),randomBefore=initialRng(state,attemptId);
 const plan=planPDraw({date,storyRows:P_CAREER_STORIES,usedStoryIds:[...state.used],rosterIds,random:randomBefore,legacySaturday:drawVersion===version});
 need(plan.status!=='blocked',plan.message??'找不到合法 P 故事','P_CANDIDATE_UNAVAILABLE');
 need(plan.status==='selected'||plan.status==='zero','這個時段不可抽選 P 事件');
 const zero=plan.status==='zero'?selectPZeroLine({day,resources:P_ZERO_POOLS,state:state.zero}):null;
 return {version:drawVersion,rosterIds,randomBefore,plan,zero:zero?{poolId:zero.poolId,index:zero.index}:null};
}
export function pDrawRecord(world){
 need(pCareerAction(world)?.type==='p-draw','非合法 P 事件抽選時點，或本期已抽選');
 const {date}=world.position;
 return drawData(projectedPCareerState(world),date,pActiveStudents(world),world.identity.attemptId,pDay(date).interlude?saturdayDrawVersion:version);
}
function active(world,key){
 const current=currentPCareerStory(world);
 need(current&&current.occurrenceKey===key&&!current.completed,'P 事件不在本時段，或已完成');
 return current;
}
export function pPageRecord(world,op){
 assertShape(op,['type','direction','occurrenceKey']);
 const record=active(world,op.occurrenceKey);
 need(['next','previous'].includes(op.direction),'未知 P 翻頁方向');
 const page=record.page+(op.direction==='next'?1:-1);
 need(page>=0&&page<record.pageCount,'P 頁碼超出範圍');
 return {version,occurrenceKey:op.occurrenceKey,page};
}
export function pCompletion(world,op){
 assertShape(op,['type','occurrenceKey']);
 const record=active(world,op.occurrenceKey);
 need(record.page===record.pageCount-1,'只有最後一頁能完成 P 事件');
 const raw=record.teacherDelta;
 if(raw)validatePTeacherDelta(record.category,raw);
 const receiptId=raw?createId('effect',[world.identity.attemptId,'p-career',op.occurrenceKey,record.storyId]):null;
 return {data:{version,occurrenceKey:op.occurrenceKey,storyId:record.storyId,receiptId},numericOperation:raw?{type:'p-teacher-state',category:record.category,raw}:null};
}
export const pCareerReceiptKey=(attemptId,id)=>JSON.stringify([attemptId,id]);
/** Rebuild selected values and pages from their command and catalogue, and
 * link each numeric receipt to a single effective completion. */
export function validatePCareerHistory(world,commits,receipts){
 const state=historyFields(),owned=new Set(),registry=world.numeric.evolution.world.registry,school=world.numeric.evolution.world;
 const history=r(world).history;
 const optedWeek=h=>{
  const owner=commits.get(pCareerReceiptKey(h.attemptId,h.operationId));
  return !!owner&&JSON.parse(owner.request).operations[0]?.includeP6===true;
 };
 if(!history.some(h=>h.type.startsWith(prefix)||h.type==='tg-career-confirm'||h.type==='aftercare-week-start'&&optedWeek(h))){
  need(!school.pTeacherState&&![...receipts.values()].some(value=>value.pTeacherState),'P 數值收據沒有啟用及完成紀錄');
  return owned;
 }
 const original=registry?.cohorts.find(c=>c.startYear===r(world).plan.startYear);
 need(original&&registry.homeClassId===original.classId,'P 事件須屬於原本的三年制導師班');
 const active=new Map(original.initialStudentIds.map(id=>[id,original.classId]));
 const seenPeople=new Set(original.initialStudentIds),onlyHome=()=>[...active].filter(([,classId])=>classId===original.classId).map(([id])=>id).sort();
 let alreadyUsedDate=null,optedH4Task=null;
 const blockedBefore=new Set();
 for(const h of history){
  if(!h.type.startsWith(prefix)){
   if(h.type==='aftercare-week-start'&&optedWeek(h))optedH4Task=h.data;
   if(h.type==='aftercare-week-summary')optedH4Task=null;
   if(h.type==='slot-complete'){
    const key=p6OccurrenceKey(h.at.date),p6=state.draws.get(key);
    if(p6?.date===h.at.date&&p6.startSlot===h.at.slotId)need(p6.completed,'H4 moved beyond an unfinished P6 story');
    if(key&&!p6&&optedH4Task&&h.at.date>=optedH4Task.startDate&&h.at.date<=optedH4Task.endDate){
     const prefixWorld={...world,identity:{...world.identity,attemptId:h.attemptId},position:{...world.position,...h.at}};
     need(!pH4DrawRecord(prefixWorld,h.order),'H4 moved beyond a legal P6 selection without drawing');
    }
   }
   if(h.type==='effect'){
    const key=pCareerReceiptKey(h.attemptId,h.data.numericReceiptId),receipt=receipts.get(key);
    if(receipt?.tgTeacherState){
     const owner=commits.get(pCareerReceiptKey(h.attemptId,h.operationId));
     const request=owner&&JSON.parse(owner.request);
     need(request?.operations.length===1&&request.operations[0].type==='tg-career-confirm'&&
      owner.numericReceiptIds.includes(receipt.id)&&!owned.has(key)&&(receipt.tgTeacherState.version>=2||equal(receipt.tgTeacherState.previousOffset,state.offset)),'T/G 四狀態與已保存的共同收據順序不符');
     if(receipt.tgTeacherState.version===1){state.offset=receipt.tgTeacherState.offset;state.numericReceiptCount++;}owned.add(key);
    }
   }
   if(h.type==='school'){
    const c=h.data.change;
    if(c.type==='school-leave')active.delete(c.personId);
    if(c.type==='school-graduate')for(const id of c.personIds)active.delete(id);
    if(c.type==='school-enroll'||c.type==='school-transfer-complete'){
     const transfer=c.type==='school-transfer-complete'?registry.transfers.find(t=>t.id===c.id):null;
     const classId=transfer?.classId??c.classId;
     const personId=transfer?.personId??c.personId??registry.enrollments.find(e=>e.classId===classId&&e.from===h.at.date&&e.reason===c.source&&!seenPeople.has(e.personId))?.personId;
     need(personId,'校務紀錄缺少轉入或轉班的實際人物');
     active.set(personId,classId);seenPeople.add(personId);
    }
   }
   if(state.adoption&&h.at.date>=state.adoption.eligibleFrom&&h.type==='slot-complete'){
    const day=pDay(h.at.date),draw=state.draws.get(day.occurrenceKey);
    if(shouldDraw(day)&&h.at.slotId===day.firstSlot)need(draw,'已離開未抽選的 P 日期');
    if(draw?.status==='selected'&&draw.date===h.at.date&&entranceSlot(draw)===h.at.slotId)need(draw.completed,'已離開未完成的 P 事件');
   }
   if(['event-selection','event-admission-rejection','story','campus','slot-complete'].includes(h.type))blockedBefore.add(h.at.date);
   if(state.adoption&&h.at.date>=state.adoption.eligibleFrom&&h.type==='event-selection')
    need(pDay(h.at.date).category==='TG'||pDay(h.at.date).category==='H4','P 日期包含 T/G 抽選');
   continue;
  }
  need(pMode(world)&&h.eventId===null&&h.stageId===null&&h.factIds.length===0,'不合法的 P 歷史來源');
  const commit=commits.get(pCareerReceiptKey(h.attemptId,h.operationId));
  const request=JSON.parse(commit.request),[op]=request.operations??[];
  if(h.type===prefix+'h4-draw'){
   const task=history.slice(0,h.order-1).findLast(x=>x.type==='aftercare-week-start');
   need(request.operations.length===1&&op.type==='aftercare-week'&&request.calendarContext?.kind==='routine'&&
    request.actorId===world.identity.playerId&&task&&task.data.startDate<=h.at.date&&task.data.endDate>=h.at.date&&
    optedWeek(task)&&
    !history.slice(task.order,h.order-1).some(x=>x.type==='aftercare-week-summary'&&x.data.weekId===task.data.weekId),'P6 draw has no opted-in active H4 task');
   const prefixWorld={...world,identity:{...world.identity,attemptId:h.attemptId},position:{...world.position,...h.at}};
   need(equal(h.data,pH4DrawRecord(prefixWorld,h.order)),'P6 eligibility, RNG, bindings or scheduling differs from the formal journal');
   pEventData(state,h);continue;
  }
  need(request.operations?.length===1&&request.actorId===world.identity.playerId&&(!request.calendarContext||request.calendarContext.kind==='formal-event'),'P 事件歷史不屬於正式教師操作');
  const d=h.data,day=pDay(h.at.date);
  need(d?.version===version||h.type===prefix+'draw'&&d?.version===saturdayDrawVersion&&day.interlude,'未知 P 事件歷史版本');
  if(h.type===prefix+'adopt'){
   assertShape(d,['version','eligibleFrom']);assertShape(op,['type']);
   const clean=day.firstSlot===h.at.slotId&&!blockedBefore.has(h.at.date);
   need(!state.adoption&&op.type==='p-adopt'&&d.eligibleFrom===(clean?h.at.date:addDays(h.at.date,1)),'P 事件啟用日期不一致');
  }else if(h.type===prefix+'draw'){
   assertShape(d,['version','rosterIds','randomBefore','plan','zero']);assertShape(op,['type']);
   need(op.type==='p-draw'&&state.adoption&&h.at.date>=state.adoption.eligibleFrom&&shouldDraw(day)&&h.at.slotId===day.firstSlot&&!state.draws.has(day.occurrenceKey)&&alreadyUsedDate!==h.at.date,'P 事件抽選時段、日型或期別不一致');
   need(Array.isArray(d.rosterIds)&&new Set(d.rosterIds).size===d.rosterIds.length&&equal(d.rosterIds,[...d.rosterIds].sort()),'損壞的 P 班級見證');
   need(equal(d.rosterIds,onlyHome())&&d.rosterIds.every(id=>school.people[id]?.kind==='student'),'P 綁定見證與當時本班在籍學生不符');
   need(equal(d,drawData(state,h.at.date,d.rosterIds,h.attemptId,d.version)),'P 抽選、版本、人物綁定或旁白與見證不符');
   alreadyUsedDate=h.at.date;
  }else{
   const draw=state.draws.get(d.occurrenceKey);
   need(draw?.status==='selected'&&!draw.completed&&draw.date===h.at.date&&entranceSlot(draw)===h.at.slotId,'P 歷史沒有同場景的未完成選篇');
   if(h.type===prefix+'page'){
    assertShape(op,['type','direction','occurrenceKey']);assertShape(d,['version','occurrenceKey','page']);
    need(op.type==='p-page'&&op.occurrenceKey===d.occurrenceKey&&['next','previous'].includes(op.direction)&&d.page===draw.page+(op.direction==='next'?1:-1)&&d.page>=0&&d.page<draw.pageCount,'P 翻頁順序不符');
   }else{
    assertShape(op,['type','occurrenceKey']);assertShape(d,['version','occurrenceKey','storyId','receiptId']);
    need(h.type===prefix+'complete'&&op.type==='p-complete'&&op.occurrenceKey===d.occurrenceKey&&d.storyId===draw.storyId&&draw.page===draw.pageCount-1,'P 完成紀錄與鎖定最後一頁不符');
    const raw=draw.teacherDelta;
    if(raw){
     const id=createId('effect',[h.attemptId,'p-career',d.occurrenceKey,draw.storyId]),key=pCareerReceiptKey(h.attemptId,id),receipt=receipts.get(key);
     const transition=receipt?.pTeacherState;
     const operation={type:'p-teacher-state',category:draw.category,raw,
      ...(transition?.version===3&&isDirectCareer(world)?{abilityAverage:transition.abilityAverage,...(hasBalance21D(world)?{balance:BALANCE_21D}:{})}:{})};
     need(d.receiptId===id&&!owned.has(key)&&commit.numericReceiptIds.includes(id)&&receipt?.date===h.at.date&&transition&&
      equal(JSON.parse(receipt.request).operation,operation)&&(transition.version>=2||equal(transition.previousOffset,state.offset)),'P 數值結算重複、錯位或缺少合法收據');
     if(receipt.pTeacherState.version===1){state.offset=receipt.pTeacherState.offset;state.numericReceiptCount++;}owned.add(key);
    }else need(d.receiptId===null,'零數值 P 故事不得存入數值收據');
   }
  }
  pEventData(state,h);
 }
 for(const [key,receipt] of receipts)if(receipt.pTeacherState||receipt.tgTeacherState)need(owned.has(key),'P 數值收據沒有正式完成紀錄');
 const numeric=school.pTeacherState;
 need(school.teacherStates?!numeric:state.numericReceiptCount?numeric?.version===1&&equal(numeric.offset,state.offset):!numeric,'教師四狀態與有效生涯收據不一致');
 return owned;
}
