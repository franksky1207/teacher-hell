import {renderClassSummary} from "./phase20-academics.r-7d1563d9b090e183.js";
import {renderNotebookTeacher} from "./notebook-teacher.r-5dc4b494a07ab653.js";
import {renderPhase20People} from "./phase20-people.r-7d1563d9b090e183.js";
import {renderNotebookAcademics} from "./notebook-academics.r-7d1563d9b090e183.js";
import {renderPhase20Journal} from "./phase20-journal.r-5dc4b494a07ab653.js";
import {renderPhase20Career} from "./phase20-career-view.r-7d1563d9b090e183.js";
export const PHASE20_TABS=Object.freeze([
 ['teacher','教師紀錄','基本資料與能力歷程'],['people','班級人物','名冊、家庭與已知關係'],
 ['academics','學業成績','公布成績與修業紀錄'],['classSummary','班級總表','全班成績及升學結果'],['events','事件日誌','教師已知的故事與校務'],
 ['career','生涯回顧','六學期歷程及結屆成果'],
]);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderPhase20Notebook({
 date,readonly=false,careerStatus=null,tab='teacher',teacher=null,teacherMetric,teacherRange,
 people=null,selectedPersonId=null,personCategory='student',personSearch='',portrait=null,rosterMode='list',relationMetric,relationSort=false,
 academics=null,classSummary=null,classSummaryOptions,events=null,journalOptions,career=null,careerOptions
}){
 const active=PHASE20_TABS.find(([id])=>id===tab)??PHASE20_TABS[0];
 const nav=PHASE20_TABS.map(([id,label,subtitle])=>'<button type="button" id="phase20-notebook-'+id+'" role="tab" data-action="notebook-tab:'+id+
  '" aria-selected="'+String(id===active[0])+'" aria-controls="phase20-notebook-content">'+label+'<small>'+subtitle+'</small></button>').join('');
 const body=active[0]==='teacher'?renderNotebookTeacher(teacher,teacherMetric,teacherRange):
  active[0]==='people'?renderPhase20People(people,{selectedId:selectedPersonId,search:personSearch,category:personCategory,portrait,mode:rosterMode,metric:relationMetric,sort:relationSort}):
  active[0]==='academics'&&academics?renderNotebookAcademics(academics):
  active[0]==='classSummary'&&classSummary?renderClassSummary(classSummary,classSummaryOptions):
  active[0]==='events'?renderPhase20Journal(events,journalOptions):active[0]==='career'?renderPhase20Career(career,careerOptions):
  '<p>等待正式成績紀錄。</p>';
 return '<div class="notebook phase20-notebook" data-notebook-topic="'+active[0]+'">'+
  '<nav class="phase20-notebook__tabs" role="tablist" aria-label="筆記本主題">'+nav+'</nav>'+
  '<section class="phase20-notebook__content" id="phase20-notebook-content" role="tabpanel" aria-labelledby="phase20-notebook-'+active[0]+'">'+
  '<header class="phase20-notebook__page"><h3>'+active[1]+'</h3><p>'+esc(date)+(readonly?'・完成槽唯讀':careerStatus?'・'+esc(careerStatus):'')+'</p></header>'+body+'</section></div>';
}
