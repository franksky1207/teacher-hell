import {renderClassSummary} from "./phase20-academics.r-aeb9187944b9c4de.js";
import {renderNotebookTeacher} from "./notebook-teacher.r-aeb9187944b9c4de.js";
import {renderPhase20People} from "./phase20-people.r-46636d3fc51078bd.js";
import {renderNotebookAcademics} from "./notebook-academics.r-46636d3fc51078bd.js";
import {renderPhase20Journal} from "./phase20-journal.r-46636d3fc51078bd.js";
import {renderPhase20Career} from "./phase20-career-view.r-46636d3fc51078bd.js";
export const PHASE20_TABS=Object.freeze([
 ['teacher','教師紀錄','基本資料與能力歷程'],['people','班級人物','名冊、家庭與已知關係'],
 ['academics','學業成績','公布成績與修業紀錄'],['classSummary','班級總表','全班成績及升學結果'],['events','事件日誌','教師已知的故事與校務'],
 ['career','生涯回顧','六學期歷程及結屆成果'],
]);
const marks={
 teacher:'<path d="M4 19V5m0 14h16M7 15l4-5 4 2 5-6"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M3 19v-2a6 6 0 0 1 12 0v2m2-13a3 3 0 0 1 0 6m0 2a5 5 0 0 1 4 5"/>',
 academics:'<path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2zm3 5h8m-8 4h8m-8 4h5"/>',
 classSummary:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M9 10v9m6-9v9"/>',
 events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 11h18m-13 5h2m4 0h2"/>',
 career:'<path d="M5 19l5-8 5 3 4-9"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
};
const icon=id=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+marks[id]+'</svg>';
/** Same keyboard behavior in the live dialog and isolated presentation preview. */
export function handleNotebookTabKey(event,root){
 const tab=event.target?.closest?.('[role="tab"][data-action^="notebook-tab:"]');
 const tabs=tab&&root?.contains(tab)?[...root.querySelectorAll('[role="tab"]')]:[];
 if(!tabs.length)return false;
 const at=tabs.indexOf(tab);
 const to=({Home:0,End:tabs.length-1,ArrowLeft:(at+tabs.length-1)%tabs.length,ArrowUp:(at+tabs.length-1)%tabs.length,ArrowRight:(at+1)%tabs.length,ArrowDown:(at+1)%tabs.length})[event.key];
 if(!Number.isInteger(to))return false;
 event.preventDefault();
 tabs[to].click();
 return true;
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderPhase20Notebook({
 date,readonly=false,careerStatus=null,tab='teacher',teacher=null,teacherMetric,teacherRange,
 people=null,selectedPersonId=null,personCategory='student',personSearch='',portrait=null,rosterMode='cards',rosterOpen=false,relationMetric,relationSort=false,
 academics=null,classSummary=null,classSummaryOptions,events=null,journalOptions,career=null,careerOptions
}){
 const active=PHASE20_TABS.find(([id])=>id===tab)??PHASE20_TABS[0];
 const nav=PHASE20_TABS.map(([id,label,subtitle])=>'<button type="button" id="phase20-notebook-'+id+'" role="tab" data-action="notebook-tab:'+id+
  '" aria-selected="'+String(id===active[0])+'" tabindex="'+(id===active[0]?'0':'-1')+'" aria-controls="phase20-notebook-content">'+icon(id)+'<span class="notebook-tab-label">'+label+'<small>'+subtitle+'</small></span></button>').join('');
 const body=active[0]==='teacher'?renderNotebookTeacher(teacher,teacherMetric,teacherRange):
  active[0]==='people'?renderPhase20People(people,{selectedId:selectedPersonId,search:personSearch,category:personCategory,portrait,mode:rosterMode,metric:relationMetric,sort:relationSort,open:rosterOpen}):
  active[0]==='academics'&&academics?renderNotebookAcademics(academics):
  active[0]==='classSummary'&&classSummary?renderClassSummary(classSummary,classSummaryOptions):
  active[0]==='events'?renderPhase20Journal(events,journalOptions):active[0]==='career'?renderPhase20Career(career,careerOptions):
  '<p>等待正式成績紀錄。</p>';
 return '<div class="notebook phase20-notebook notebook--v1" data-notebook-topic="'+active[0]+'">'+
  '<nav class="phase20-notebook__tabs" role="tablist" aria-label="筆記本主題">'+nav+'</nav>'+
  '<section class="phase20-notebook__content" id="phase20-notebook-content" role="tabpanel" aria-labelledby="phase20-notebook-'+active[0]+'">'+
  '<header class="phase20-notebook__page"><div><span class="notebook-eyebrow">班級手帳 <span aria-hidden="true">／</span> '+String(PHASE20_TABS.indexOf(active)+1).padStart(2,'0')+'</span><h3>'+active[1]+'</h3></div><p><time datetime="'+esc(date)+'">'+esc(date)+'</time>'+(readonly?' <span class="notebook-readonly-badge">完成槽唯讀</span>':careerStatus?'・'+esc(careerStatus):'')+'</p></header>'+body+'</section></div>';
}
