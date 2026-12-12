import {pendingPhase20Avg} from './phase20-avg-state.js';
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {tgCareerProgress} from "./tg-career-state.r-5dc4b494a07ab653.js";
import {currentPCareerStory,pCareerAction,pCareerConsumesSlot,progressionJournal,progressionSlotSelections} from "./p-career-state.r-5dc4b494a07ab653.js";
import {rejectedIssueReservation} from "./issue-candidates.r-5dc4b494a07ab653.js";
import {isCampOpeningPosition} from "./schedule.r-5dc4b494a07ab653.js";
/** One read-only controller over existing transactions; no clock, scores or results. */
import { createId } from "../contracts/foundation.r-5dc4b494a07ab653.js";
import { calendarDay,gradeAt,nextPosition,yearData,planMode } from '../calendar/calendar.js';
import { schoolActions,schoolEnabled } from "./campus.r-5dc4b494a07ab653.js";
import { pendingSemesterReview } from "./reviews.r-5dc4b494a07ab653.js";
import { annualResult } from "./annual.r-5dc4b494a07ab653.js";
import { failureResult } from "./homeroom.r-5dc4b494a07ab653.js";
import { careerResult } from "./career.r-5dc4b494a07ab653.js";
import { readStory,storyContent } from "./story.r-5dc4b494a07ab653.js";
import { nextAftercareOperation,activeAftercareWeek } from "./aftercare.r-5dc4b494a07ab653.js";
import { aftercareWindow,aftercareAdoption,retiredAftercareReservation } from './aftercare-calendar.js';
import { aftercareCatalogue } from "./story-content.r-5dc4b494a07ab653.js";
export function progressionContext(w,{enablePCareer=false,enableTGCareer=false,enableP6=false}={}){
 const r=w.extensions['teacher-hell/world'],n=w.numeric.evolution.world,journal=progressionJournal(w);
 const has=type=>journal?.types.has(type)!==false;
 const selected=journal?progressionSlotSelections(journal,w.position):r.history.filter(h=>h.type==='event-selection').flatMap(h=>h.data.selected);
 const selectedIds=journal?.selectedIds??new Set(selected.map(s=>s.eventId)),states=journal?.states??new Map(r.history.filter(h=>h.type==='story').map(h=>[h.eventId,h.data.state]));
 return {specialAvg:((a)=>a?{id:a.id,kind:a.kind,page:a.page}:null)(has('annual-failure')||has('school-movement-check')?pendingPhase20Avg(w):null),integratedDirect:isIntegratedDirectCareer(w),identity:{...w.identity},position:{...w.position},revision:r.revision,plan:structuredClone(r.plan),actions:schoolActions(w),pendingReview:(has('semester-review')?pendingSemesterReview(w)?.id:null)??null,failed:has('annual-failure')&&!!failureResult(w),completed:has('career-completion')&&!!careerResult(w),annualSettled:has('annual-success')&&!!annualResult(w),schoolEnabled:schoolEnabled(w),academicYear:n.registry?.academicYear??null,homeClassId:n.registry?.homeClassId??null,catalogueIds:journal?.catalogueIds.slice()??r.history.filter(h=>h.type==='event-catalogue').map(h=>h.data.catalogueId),
 tg:tgCareerProgress(w,enableTGCareer),pStory:currentPCareerStory(w),pAction:((a)=>a?.type==='p-adopt'&&!enablePCareer?null:a)(pCareerAction(w)),pConsumes:pCareerConsumesSlot(w),dayDrawn:journal?.days.has(w.position.date)??r.history.some(h=>h.type==='event-selection'&&h.at.date===w.position.date),slotComplete:journal?.slots.has(r.plan.cursor)??r.history.some(h=>h.type==='slot-complete'&&h.cursor===r.plan.cursor),reserved:selected.filter(s=>s.date===w.position.date&&s.slotId===w.position.slotId&&(!has('aftercare-adoption')||!retiredAftercareReservation(w,s.eventId))&&(!has('event-admission-rejection')||!rejectedIssueReservation(w,s.eventId))&&!w.events.some(e=>e.id===s.eventId)).map(s=>structuredClone(s)),stories:w.events.filter(e=>selectedIds.has(e.id)&&storyContent(w,e.id)&&states.get(e.id)?.mode!=='ended').map(e=>structuredClone(readStory(w,e.id))),aftercare:aftercareWindow(w)&&w.position.date>=aftercareWindow(w).startDate?{...nextAftercareOperation(w,{enableP6}),activeWeek:!!activeAftercareWeek(w),adopted:!!aftercareAdoption(w)}:null};
}
export function planProgression(c,{activity=null}={}){
 const request=(operations,kind='routine')=>({status:'action',request:{id:createId('operation',[c.identity.attemptId,'progression',String(c.revision)]),attemptId:c.identity.attemptId,expectedRevision:c.revision,actorId:c.identity.playerId,preconditions:[],calendarContext:{kind},operations}});
 if(c.specialAvg)return {status:'phase20-avg-required',record:c.specialAvg};
 if(c.completed)return {status:'completed'};
 if(c.failed)return {status:'failed'};
 if(c.pendingReview)return {status:'review-required',reviewId:c.pendingReview};
 const day=calendarDay(c.position.date,gradeAt(c.position.date,c.plan.startYear),c.plan.calendarVersion);
 const story=c.stories.find(s=>!s.waiting||s.canResume);if(story)return {status:'attention-required',eventId:story.eventId};
 // Adopt through a legal timeless catalogue transaction before admitting an old
 // classroom reservation that H4 must retire. A completed slot uses the week.
 if(c.aftercare&&!c.aftercare.adopted&&c.aftercare.status!=='boundary'&&!c.slotComplete&&!c.catalogueIds.includes('aftercare:representatives-v1'))return {...request([aftercareCatalogue({direct:c.integratedDirect})]),label:'接續六月善後'};
 if(c.aftercare&&c.reserved.length)return {...request([{type:'admit-event',eventId:c.reserved[0].eventId}],'formal-event'),label:'處理待辦事件'};
 if(c.pStory&&!c.pStory.completed)return {status:'p-story-required',storyId:c.pStory.storyId,occurrenceKey:c.pStory.occurrenceKey,label:'繼續 P 事件'};
 if(c.pAction)return {...request([c.pAction],'formal-event'),automaticP:true,label:c.pAction.type==='p-adopt'?'啟用 P 事件':'抽定 P 事件'};
 if(c.reserved.length)return {...request([{type:'admit-event',eventId:c.reserved[0].eventId}],'formal-event'),label:'處理待辦事件'};
 if(!c.annualSettled&&day.annualBoundary&&day.slots.at(-1).id===c.position.slotId&&c.slotComplete)return {...request([{type:'settle-school-year'}]),label:planMode(c.plan)==='three-year'&&c.position.serviceYear===3?'完成三年任期結算':'完成本學年結算',settlement:true};
 if(!c.schoolEnabled)return {...request([{type:'academic',action:'open'}]),label:'開始今日校務'};
 if(c.aftercare){
  if(c.aftercare.status==='boundary')return {status:'boundary',label:'等待六月結算'};
  if(!c.slotComplete&&!c.catalogueIds.includes('aftercare:representatives-v1'))return {...request([aftercareCatalogue({direct:c.integratedDirect})]),label:'接續六月善後'};
  if(c.aftercare.status==='advance')return {status:'action',request:c.aftercare.request,label:c.aftercare.activeWeek?'繼續本週善後':'推進一週善後',weekly:true};
  return {status:'attention-required',label:'請先處理待辦事件'};
 }
 const next=nextPosition(c.position,c.plan.startYear,planMode(c.plan),c.plan.calendarVersion);
 if(next.date===yearData(Number(next.date.slice(0,4))).summerCamp&&isCampOpeningPosition(c.plan,next)&&c.academicYear<Number(next.date.slice(0,4))){
  if(!c.slotComplete)return {...request([{type:'campus',activity:'rest'},{type:'finish-slot',completedActivityIds:[]}]),label:'完成今日活動'};
  return {...request([{type:'transition-school-year'}]),label:'接續下一學年'};
 }
 if(c.slotComplete)return {...request([{type:'advance-time',planId:c.plan.id,steps:1}]),label:'繼續日程'};
 const slot=day.slots.find(s=>s.id===c.position.slotId);
 if(c.pConsumes&&!slot.protected&&!['exam','assembly','class-meeting'].includes(slot.kind)&&!['lunch','noon','dinner'].includes(c.position.slotId))return {...request([{type:'finish-slot',completedActivityIds:slot.activityIds}]),label:'結束本時段'};
 if(c.tg?.action)return {...request([c.tg.action],'formal-event'),automaticTG:true,label:'準備今日課程與校務'};
 if(c.tg?.consumed&&!slot.protected)return {...request([{type:'finish-slot',completedActivityIds:slot.activityIds}]),label:'結束本時段'};
 if(c.tg?.blocked)return {status:'tg-presentation-pending',label:'這個時段有已保存的正式事件，請先讀完並結束劇情。'};
 if(activity!==null&&!c.actions.includes(activity))throw new RangeError('Unavailable routine activity');
 const chosen=activity??['automatic','rest','routine','supervise','class-talk','prepare','private-life'].find(a=>c.actions.includes(a));
 if(!chosen)return {status:'attention-required',label:'請先處理待辦'};
 return {...request([{type:'school-action',activity:chosen}]),label:chosen==='automatic'?'繼續活動／課程':'完成日常活動',activities:c.actions};
}
export const nextProgression=(w,options)=>planProgression(progressionContext(w,options),options);
