import {renderPhase20Career} from "./phase20-career-view.r-7d1563d9b090e183.js";
import {renderPhase20Journal} from "./phase20-journal.r-5dc4b494a07ab653.js";
import {renderPhase20People} from "./phase20-people.r-7d1563d9b090e183.js";
import {renderNotebookReviews,renderNotebookCareer} from "./notebook-reviews.r-5dc4b494a07ab653.js";
import {renderNotebookAcademics} from "./notebook-academics.r-7d1563d9b090e183.js";
import {renderNotebookEvents} from "./notebook-events.r-7d1563d9b090e183.js";
import {renderNotebookPeople} from "./notebook-people.r-7d1563d9b090e183.js";
import {renderNotebookTasks} from "./notebook-tasks.r-5dc4b494a07ab653.js";
/** Read-only notebook composition; only prevalidated public projections enter this view. */
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const NOTEBOOK_TABS=Object.freeze([
 {id:'people',label:'人物',description:'人物與已知關係'},
 {id:'events',label:'歷史紀錄',description:'時間及事件回顧'},
 {id:'tasks',label:'待辦事項',description:'尚未完成的正式責任'}
]);
const HISTORY_SECTIONS=Object.freeze([{id:'events',label:'時間／事件'},{id:'academics',label:'學業成績'},{id:'semesters',label:'學期與學年'},{id:'career',label:'生涯結局'}]);
export function renderNotebookView({date,grade,readonly=false,tab='people',people=null,selectedPersonId=null,personCategory='student',personSearch='',events=null,eventYear='all',eventKind='all',eventPage=1,eventSearch='',eventView='time',eventTerm=null,academics=null,reviews=null,selectedReview=null,career=null,tasks=null,portrait=null,rosterMode='list',relationMetric,relationSort=false,academicOptions,journalOptions,careerOptions}){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||![1,2,3].includes(grade))throw new TypeError('Invalid notebook public context');
 const chosen=NOTEBOOK_TABS.find(x=>x.id===tab)||HISTORY_SECTIONS.find(x=>x.id===tab);
 if(!chosen)throw new RangeError('Unknown notebook tab');
 const section=tab==='people'?'people':tab==='tasks'?'tasks':'events';
 const tabs=NOTEBOOK_TABS.map(item=>`<button type="button" role="tab" id="notebook-tab-${item.id}" aria-controls="notebook-content" aria-selected="${item.id===section}" data-action="notebook-tab:${item.id}" class="notebook-tab${item.id===section?' notebook-tab--active':''}">${esc(item.label)}</button>`).join('');
 const innerTabs=section==='events'?'<nav class="notebook-subtabs" aria-label="歷史分類">'+HISTORY_SECTIONS.map(t=>`<button type="button" data-action="notebook-tab:${t.id}" aria-pressed="${tab===t.id}">${esc(t.label)}</button>`).join('')+'</nav>':'';
 const body=tab==='people'&&people?(Object.hasOwn(people,'vacancies')?renderPhase20People(people,{selectedId:selectedPersonId,search:personSearch,category:personCategory,portrait,mode:rosterMode,metric:relationMetric,sort:relationSort}):renderNotebookPeople(people,selectedPersonId,personSearch,personCategory,portrait))
  :tab==='tasks'&&tasks?renderNotebookTasks(tasks)
  :tab==='events'&&events?(events.today?renderPhase20Journal(events,journalOptions):renderNotebookEvents(events,{year:eventYear,kind:eventKind,page:eventPage,search:eventSearch,mode:eventView,term:eventTerm}))
  :tab==='academics'&&academics?renderNotebookAcademics(academics,academicOptions)
  :tab==='semesters'&&reviews?renderNotebookReviews(reviews,selectedReview)
  :tab==='career'&&career?(career.stages?renderPhase20Career(career,careerOptions):renderNotebookCareer(career))
  :`<div class="notebook-empty"><h3>${esc(chosen.label)}</h3><p>${esc(chosen.description)}</p><p>正在查閱正式保存紀錄。</p></div>`;

 return `<div class="notebook" aria-label="筆記本"><nav class="notebook-tabs" role="tablist" aria-label="筆記本分類">${tabs}</nav><section class="notebook-content" id="notebook-content" role="tabpanel" aria-labelledby="notebook-tab-${section}">${innerTabs}${body}</section></div>`;
}
