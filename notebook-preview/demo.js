import {renderPhase20Notebook,PHASE20_TABS,handleNotebookTabKey} from './web/phase20-notebook.js';
import {mountStoryPortraits} from './web/story-portraits.js';
import {sampleViews} from './demo-data.js';

const host=document.querySelector('#notebook-preview');
const scenario=document.querySelector('#preview-scenario');
let observer,sequence=0,busy=0,jobs=[];
const scroll=new Map();
const defaults=()=>({
 tab:'people',teacherMetric:'教學能力',teacherRange:'career',selectedPersonId:'sample-1',personCategory:'student',personSearch:'',
 rosterMode:'cards',relationMetric:'5-1',relationSort:false,selectedAcademic:'sample-1',academicTerm:null,
 classSummaryOptions:{kind:'exams',termId:'2027:autumn',examKey:null},
 journalOptions:{mode:'time',page:1},careerOptions:{mode:'timeline',stageIndex:null,albumId:null}
});
let state=defaults(),data=sampleViews(scenario.value);
const people=id=>data.people.people.find(p=>p.id===id);

function drain(){
 while(busy<2&&jobs.length){
  const {tile,revision}=jobs.shift();
  if(!tile.isConnected||revision!==sequence)continue;
  busy++;
  void mountStoryPortraits(tile).catch(console.error).finally(()=>{busy--;drain();});
 }
}
function mount(reading){
 observer?.disconnect();jobs=[];const revision=++sequence;
 for(const figure of reading.querySelectorAll('.notebook-student-portrait:not([hidden]), .phase20-album-preview')){
  jobs.push({tile:figure,revision});
 }
 observer=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);jobs.push({tile:e.target,revision});}
  drain();
 },{root:reading,rootMargin:'25px'});
 for(const canvas of reading.querySelectorAll('canvas[data-phase20-lazy-portrait]')){const tile=canvas.closest('li');if(tile)observer.observe(tile);}
 drain();
}
function paint({focusAction=null,resetScroll=false}={}){
 const prior=host.querySelector('.phase20-notebook__content');
 const priorTopic=host.querySelector('.phase20-notebook')?.dataset.notebookTopic;
 if(!resetScroll&&prior&&priorTopic)scroll.set(priorTopic,prior.scrollTop);
 const heat=priorTopic==='people'&&host.querySelector('.roster-heat')?.open;
 const relationships=state.tab===priorTopic&&host.querySelector('.notebook-person-relations')?.open;
 const academic=data.academic(state.selectedAcademic,state.academicTerm);
 host.innerHTML=renderPhase20Notebook({...state,date:data.date,readonly:data.readonly,teacher:data.teacher,people:data.people,
  academics:academic,classSummary:data.classSummary,events:data.events,career:data.career});
 const panel=host.querySelector('.phase20-notebook__content');
 panel.scrollTop=resetScroll?0:scroll.get(state.tab)??0;
 if(heat&&host.querySelector('.roster-heat'))host.querySelector('.roster-heat').open=true;
 if(relationships&&host.querySelector('.notebook-person-relations'))host.querySelector('.notebook-person-relations').open=true;
 if(focusAction){
  const node=[...host.querySelectorAll('[data-action]')].find(el=>el.dataset.action===focusAction)??host.querySelector('[role=tab][aria-selected=true]');
  node?.focus({preventScroll:true});
 }
 mount(panel);
}
function act(action){
 const at=action.indexOf(':'),cmd=at<0?action:action.slice(0,at),arg=at<0?'':action.slice(at+1);
 const j=state.journalOptions, c=state.careerOptions, s=state.classSummaryOptions;
 if(cmd==='notebook-tab'&&PHASE20_TABS.some(([id])=>id===arg))state.tab=arg;
 else if(cmd==='teacher-metric')state.teacherMetric=arg;
 else if(cmd==='teacher-range')state.teacherRange=arg;
 else if(cmd==='notebook-person-category'){state.personCategory=arg;state.selectedPersonId=null;state.personSearch='';}
 else if(cmd==='notebook-person'||cmd==='notebook-known-person'){
  const p=people(arg);if(!p)return;
  state.tab='people';state.selectedPersonId=arg;state.personCategory=p.kind;state.personSearch='';
 }
 else if(cmd==='notebook-roster-mode')state.rosterMode=arg;
 else if(cmd==='notebook-portrait-toggle'){
  const figure=host.querySelector('.notebook-student-portrait'),toggle=host.querySelector('.notebook-portrait-toggle');
  if(!figure||!toggle)return;
  figure.hidden=!figure.hidden;toggle.setAttribute('aria-expanded',String(!figure.hidden));
  toggle.textContent=figure.hidden?'顯示人物立繪':'收起人物立繪';if(!figure.hidden)void mountStoryPortraits(figure);return;
 }
 else if(cmd==='notebook-relation-metric')state.relationMetric=arg;
 else if(cmd==='notebook-relation-sort')state.relationSort=!state.relationSort;
 else if(cmd==='notebook-events-from-person'){
  const p=people(arg);if(!p)return;state.tab='events';state.journalOptions={mode:'time',page:1,person:p.name};
 }
 else if(cmd==='notebook-academic-from-person'||cmd==='notebook-academic-student'){
  if(!data.classSummary.students.some(p=>p.id===arg))return;
  state.tab='academics';state.selectedAcademic=arg;state.academicTerm=null;
 }
 else if(cmd==='notebook-academic-term')state.academicTerm=arg;
 else if(cmd==='notebook-summary-kind'){s.kind=arg;s.examKey=null;}
 else if(cmd==='notebook-summary-term'){s.termId=arg;s.examKey=null;}
 else if(cmd==='notebook-summary-exam')s.examKey=arg;
 else if(cmd==='notebook-log-mode')j.mode=arg;
 else if(cmd==='notebook-log-date'){j.date=arg;j.month=arg.slice(0,7);j.page=1;}
 else if(cmd==='notebook-log-month'){j.date='';j.month=arg;j.page=1;}
 else if(cmd==='notebook-log-page')j.page=Number(arg);
 else if(cmd==='notebook-career-mode')c.mode=arg;
 else if(cmd==='notebook-career-stage')c.stageIndex=Number(arg);
 else if(cmd==='notebook-album-person')c.albumId=c.albumId===arg?null:arg;
 else return;
 paint({focusAction:action});
 if(cmd==='notebook-person')host.querySelector('.notebook-person-hero')?.scrollIntoView({block:'nearest'});
 if(cmd==='notebook-album-person')host.querySelector('.phase20-album-preview')?.scrollIntoView({block:'nearest'});
}
host.addEventListener('keydown',ev=>handleNotebookTabKey(ev,host));
host.addEventListener('click',ev=>{
 const point=ev.target.closest('[data-chart-point]');
 if(point){
  const caption=point.closest('figure')?.querySelector('.phase20-chart__point');
  if(caption){caption.textContent=point.dataset.chartPoint;caption.hidden=false;}
 }
 const action=ev.target.closest('button[data-action]');if(action)act(action.dataset.action);
});
host.addEventListener('change',ev=>{
 const field=ev.target;
 if(field.dataset.notebookSearch==='people')state.personSearch=field.value;
 else if(field.dataset.journalFilter){
  const k=field.dataset.journalFilter==='term'?'termFilter':field.dataset.journalFilter;
  if(!['date','termFilter','person','search'].includes(k))return;
  state.journalOptions[k]=field.value;state.journalOptions.page=1;
  if(k==='date'&&field.value)state.journalOptions.month=field.value.slice(0,7);
 }else return;
 const focus=field.dataset.notebookSearch?'[data-notebook-search="people"]':'[data-journal-filter="'+field.dataset.journalFilter+'"]';
 paint();host.querySelector(focus)?.focus({preventScroll:true});
});
scenario.addEventListener('change',()=>{
 state=defaults();scroll.clear();data=sampleViews(scenario.value);paint({resetScroll:true});
});
paint();
