/** Presentation only. A strictly read V3 is projected in the save worker;
 * none of these values is a transaction source or an importable world. */
import {gradeAt} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {runtimeCalendarDay,aftercareWindow} from "../src/runtime/aftercare-calendar.r-8865a87d3cef0033.js";
import {readCareerCompletion} from "../src/runtime/career.r-aeb9187944b9c4de.js";
import {isIntegratedDirectCareer} from '../src/runtime/phase20-rules.js';
import {teacherTenure} from "../src/runtime/schedule.r-aeb9187944b9c4de.js";
import {teacherDisplayName} from '../src/runtime/teacher-profile.js';
import {deriveWorldPanel} from "../src/social/reputation.r-5dc4b494a07ab653.js";
import {periodLabel} from "./presentation.r-aeb9187944b9c4de.js";
import {slotDisplayName,systemSceneContext} from "./system-calendar-view.r-aeb9187944b9c4de.js";
import {studentArtForActor} from "./story-scene.r-8865a87d3cef0033.js";
import {storyCostume} from "./story-art-context.r-8865a87d3cef0033.js";

const archiveControls=new Set(['outside','close','home','slots','help','settings','calendar','calendar-journal',
 'panel','notebook','ending-open','ending-close','menu','menu-choose-slot','menu-return-title',
 'teacher-metric','teacher-range','notebook-portrait-toggle','notebook-career-mode','notebook-career-stage',
 'notebook-album-person','notebook-log-mode','notebook-log-date','notebook-log-month','notebook-log-page',
 'notebook-known-person','notebook-roster-mode','notebook-relation-metric','notebook-relation-sort',
 'notebook-academic-from-person','notebook-summary-kind','notebook-summary-term','notebook-summary-exam',
 'notebook-events-from-person','notebook-tab','notebook-person','notebook-person-category',
 'notebook-academic-student','notebook-academic-term']);
export const allowsArchivedSlotAction=action=>archiveControls.has(action.split(':')[0]);

export function projectArchivedSlot(w){
 const completion=readCareerCompletion(w);
 if(!completion)return null;
 const {plan,history}=w.extensions['teacher-hell/world'];
 const position=w.position,day=runtimeCalendarDay(w),grade=gradeAt(position.date,plan.startYear);
 const aftercare=!!aftercareWindow(w)&&position.date>=aftercareWindow(w).startDate;
 const {registry}=w.numeric.evolution.world;
 const names={},portraits={},seenSlotsByDate={};
 for(const [id,profile] of Object.entries(registry.profiles)){
  const art=studentArtForActor(registry,id);
  if(art)portraits[id]=art;
  names[id]=profile.displayName;
 }
 for(const h of history)
  if(h.type==='slot-complete'&&h.at.date<=position.date)(seenSlotsByDate[h.at.date]??=[]).push(h.at.slotId);
 return {position,completion,grade,tenure:teacherTenure(w),teacherName:teacherDisplayName(w),
  panel:deriveWorldPanel(w.numeric.evolution.world),names,portraits,costume:storyCostume(w),
  calendar:{startYear:plan.startYear,calendarVersion:plan.calendarVersion,seenSlotsByDate},
  scene:systemSceneContext(day,position.slotId,{completed:true,aftercare,grade}),
  period:aftercare?'六月教師善後':periodLabel(position.date,day),
  slotText:aftercare?'週進度':slotDisplayName(position.slotId,day),
  canReplayEnding:isIntegratedDirectCareer(w)&&completion.years===3&&position.date==='2029-06-29'};
}
