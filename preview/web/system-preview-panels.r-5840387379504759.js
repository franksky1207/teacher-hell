/** Studio-only contexts feed the real presentation components. No save, worker,
 * story branch, institution result, admissions receipt or teacher transition
 * is produced or replayed here. */
import {addDays} from '../src/calendar/civil.js';
import {SENIOR_CALENDAR_VERSION} from "../src/calendar/calendar.r-2e067b9b1711157f.js";
import {createCalendarView,calendarFacts} from "./calendar-view.r-2e067b9b1711157f.js";
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {pDay} from "../src/runtime/p-career.r-2e067b9b1711157f.js";
import {periodLabel} from "./presentation.r-2e067b9b1711157f.js";
import {slotDisplayName,routineNotice,renderScheduledNotice,ceremonyNarrativePages,renderCeremonyNarrative,renderAftercareSummary,renderVacationPlanner} from "./system-calendar-view.r-2e067b9b1711157f.js";
import {pFestivalRecap} from "./p-career-view.r-2e067b9b1711157f.js";
import {renderNotebookTasks} from "./notebook-tasks.r-5840387379504759.js";
import {renderAcademicIndividual} from "./phase20-academics.r-2e067b9b1711157f.js";
import {renderPhase20Career,renderCompletionSummary} from "./phase20-career-view.r-5840387379504759.js";
import {renderPlannedSummerCalendar} from "./summer-admissions-calendar-view.r-5dc4b494a07ab653.js";
import {renderSummerAdmissions} from "./summer-admissions-view.r-2e067b9b1711157f.js";
import {renderEndingDestinations} from "./phase22-ending-view.r-5840387379504759.js";
import {ENDING_RATING_PREVIEWS} from "./ending-preview-copy.r-5dc4b494a07ab653.js";
import {POST_GRADUATION_MILESTONES,AUGUST_RESULT_DAY,VACANCY_MILESTONES,FINAL_SCORE_MILESTONES,FINAL_SCORE_ONE_SEAT_MILESTONES,ORDINARY_FINAL_MILESTONES} from "../src/calendar/post-graduation.r-5dc4b494a07ab653.js";

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=items=>items.length?'<ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
const milestoneLabels={
 'ast-sitting-1':'分科測驗第一日','ast-sitting-2':'分科測驗第二日','ast-score-release':'分科成績公布',
 'distribution-preferences-close':'志願登記截止','distribution-result-release':'分發放榜','distribution-confirmation':'分發確認',
 'vacancy-preferences-close':'缺額補錄志願截止','vacancy-result-release':'缺額補錄放榜','vacancy-confirmation':'補錄確認',
 'final-score-release':'最後成績分發','final-score-confirmation':'最後分發確認',
 'final-score-one-seat-release':'單席補強放榜','final-score-one-seat-confirmation':'單席補強確認',
 'ordinary-final-preferences':'普通校系末段志願','ordinary-final-release':'普通校系末段放榜','ordinary-final-confirmation':'普通校系末段確認',
};
const milestones=[...POST_GRADUATION_MILESTONES,{id:'distribution-confirmation',kind:'confirmation',date:AUGUST_RESULT_DAY},...VACANCY_MILESTONES,...FINAL_SCORE_MILESTONES,...FINAL_SCORE_ONE_SEAT_MILESTONES,...ORDINARY_FINAL_MILESTONES];
const summerState=(next=null)=>({stage:'admissions-pending',next});
const datum='<p>未載入玩家紀錄；表格保留正式空狀態，不推定分數、錄取、確認或去向。</p>';
const stages=['高一上','高一下','高二上','高二下','高三上','高三下'].map(title=>({title:title+'學期',status:'無正式回顧'}));
const careerSurface='<p>完成畫面示範；資料只保留正式空狀態。三年總評可另看已保存的正式研究樣本，不建立試演通關存檔。</p>';

export function renderSystemCalendarPanel(id,moment,s){
 if(id==='student-procedures')return renderNotebookTasks({items:[]});
 const {date,day,slotId}=moment;
 const slot=day.slots.find(x=>x.id===slotId);
 const facts=calendarFacts(createCalendarView({today:date,startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION}),date);
 const activityNames=facts.items.map(a=>a.name);
 const contextLine='<p><time datetime="'+esc(date)+'">'+esc(date)+'</time>・高'+('一二三'[moment.context.grade-1])+'・'+esc(periodLabel(date,day))+'・'+esc(slotDisplayName(slotId))+'</p>';
 if(id==='daily-context'){
  const periods=day.slots.map(p=>slotDisplayName(p.id)+(p.id===slotId?'（目前）':''));
  const note=slot.kind==='assembly'?'週會':slot.kind==='class-meeting'?'班會':'';
  return contextLine+'<p>'+esc(routineNotice(null))+'</p>'+renderScheduledNotice(day,slotId)+
   (note?'<p>'+esc(note)+'</p>':'')+list(activityNames)+
   '<details><summary>當日正式校曆時段</summary>'+list(periods)+'</details>'+
   '<p>實際任教科目與授課／空堂依各生涯課表；此處沒有玩家課表，不推定課程。</p>';
 }
 if(id==='vacation-progress'){
  const week=day.segment;
  return contextLine+(week?'<p>現行正式假期區段：'+esc(week.start)+'～'+esc(week.end)+'</p>'+renderVacationPlanner({readOnly:true})+
   '<p>沒有已完成的假期週紀錄；只顯示合法區段與快轉介面。</p>':
   '<p>'+esc(routineNotice(null))+'</p><p>按當日正式時段呈現，不將週末、國定假日當作長假週。</p>'+list(day.slots.map(x=>slotDisplayName(x.id))));
 }
 if(id==='festival-recap'){
  const first=pDay(date).festivalStart;
  const days=Array.from({length:6},(_,i)=>{
   const dayDate=addDays(first,i);
   const story=P_CAREER_STORIES.find(r=>r.category==='P3'&&r.trigger.poolRef==='spring-festival'&&r.trigger.festivalDays?.includes(i)&&r.trigger.slots.includes('festival-day'));
   if(!story)throw new RangeError('找不到正式春節來源：'+dayDate);
   return {date:dayDate,title:story.title,summary:story.summary};
  });
  return contextLine+'<p>隔離試演：六日僅列正式候選，不代表已選或已讀。</p>'+pFestivalRecap({days},{readOnlySample:true});
 }
 if(id==='graduation-live')return contextLine+'<p>'+esc(routineNotice('graduation'))+'</p>'+
  renderCeremonyNarrative(ceremonyNarrativePages(null,()=>null),0,{readOnly:true})+'<p>未載入正式畢典收據，不顯示代表學生及待確認結果。</p>';
 if(id==='aftercare')return contextLine+'<p>'+esc(routineNotice('aftercare'))+'</p>'+
  renderAftercareSummary({adoption:null,weeks:[],next:{status:date==='2029-06-29'?'boundary':'idle'}})+
  '<p>尚無可展示的正式善後週摘要；不重算週資料。</p>';
 if(id==='senior-results'){
  const seniorDay=moment.context.completed?'<p>下列為遊戲內程序示例，日期不等於已執行或已公布。</p>':contextLine+renderScheduledNotice(day,slotId)+list(activityNames);
  const milestone=milestones[s.milestone??0]??milestones[0];
  const activeCase=moment.context.completed?'<label>暑期程序 <select data-system-field="milestone">'+milestones.map((n,i)=>'<option value="'+i+'"'+(n===milestone?' selected':'')+'>'+esc(n.date+'｜'+milestoneLabels[n.id])+'</option>').join('')+'</select></label>'+
   list(milestone.subjects??[])+renderPlannedSummerCalendar('admissions-pending')+renderSummerAdmissions(summerState(milestone),{readOnly:true}):'';
  return seniorDay+activeCase+datum+renderAcademicIndividual({published:{individual:[]},publicSummary:null});
 }
 if(id==='completion'){
  const mode=s.reviewMode??'timeline';
  const career={stages,markers:[],album:null,terminal:ENDING_RATING_PREVIEWS[0].terminal};
  return renderCompletionSummary(null,{graduationStage:'sealed'})+careerSurface+
   (mode==='destinations'?renderEndingDestinations([],()=>null)+datum:
    renderPhase20Career(career,{mode,stageIndex:s.stageIndex??0}))+
   '<p><button type="button" data-action="system-completion-destinations">學生去向紀錄</button></p>';
 }
 return '';
}
