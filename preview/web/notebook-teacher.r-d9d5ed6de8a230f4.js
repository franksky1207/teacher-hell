import {projectRescueHistory} from "./notebook-rescue.r-d9d5ed6de8a230f4.js";
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {deriveWorldPanel} from "../src/social/reputation.r-5dc4b494a07ab653.js";
import {teacherDisplayName} from '../src/runtime/teacher-profile.js';
import {teacherTenure} from "../src/runtime/schedule.r-d9d5ed6de8a230f4.js";
import {isDirectCareer} from '../src/runtime/phase20-rules.js';
import {readSemesterReviews,REVIEW_KEY} from "../src/runtime/reviews.r-d9d5ed6de8a230f4.js";
import {addDays} from '../src/calendar/civil.js';
import {displayPlayerValue,panelPrecision} from './phase20-panel-format.js';
import {lineChart,radarChart} from './phase20-charts.js';

const esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names=[...ABILITY_NAMES,...STATE_NAMES];
const pick=panel=>Object.fromEntries(names.map(n=>[n,Number.isFinite(panel?.[n])?panel[n]:null]));
const difficulty={easy:'簡單',normal:'普通',hard:'困難'};
const rid=(attempt,id)=>JSON.stringify([attempt,id]);
const viewKey='teacher-hell/world';
export const TEACHER_RANGES=Object.freeze({week:'近七天',month:'本月',semester:'本學期',career:'三年'});
export function projectNotebookTeacher(world){
 const run=world.extensions[viewKey], date=world.position.date;
 const n=world.numeric.evolution.world, formal=isDirectCareer(world);
 const current=pick(deriveWorldPanel(n)), origin=world.extensions[REVIEW_KEY];
 const opening=pick(origin?.abilities);
 const directReceipts=[...run.numericArchives.flatMap(a=>a.receipts.map(r=>[rid(a.attemptId,r.id),r])),
  ...world.numeric.receipts.map(r=>[rid(world.numeric.attemptId,r.id),r])];
 const byId=new Map(directReceipts);
 let openingStates=null;
 if(formal&&origin) {
  const adoption=run.history.find(h=>h.type==='teacher-state-policy'&&h.data.kind==='adopt');
  const record=adoption&&byId.get(rid(adoption.attemptId,adoption.data.receiptId));
  const states=record?.teacherStatePolicy?.after??(run.history.length===1?n.teacherStates:null);
  for(const k of STATE_NAMES)opening[k]=states?.[k]??null;
  openingStates=states;
 }
 let head=opening,day=origin?.at.date??null;
 const closingDates=new Set(run.history.filter(h=>h.type==='time').map(h=>h.at.date));
 const semesterStates=new Map();
 const daily=[], extrema=Object.fromEntries(names.map(k=>[k,{min:null,max:null}]));
 const observed=(d,values)=>{
  if(!d||d>date)return;
  for(const k of names){
    const value=values[k];if(!Number.isFinite(value))continue;
    if(!extrema[k].min||value<extrema[k].min.value)extrema[k].min={date:d,value};
    if(!extrema[k].max||value>extrema[k].max.value)extrema[k].max={date:d,value};
  }
 };
 if(formal&&origin){
  observed(day,opening);
  for(const h of run.history){
   if(h.at.date<day||h.at.date>date)continue;
   if(h.at.date!==day){
    if(closingDates.has(h.at.date))daily.push({date:day,values:{...head}});
    day=h.at.date;
   }
   if(h.type==='tg-career-confirm'){
    head=pick(h.data.panelAfter);observed(day,head);
   }else if(h.type==='teacher-state-policy'||h.type==='p-career-complete'||h.type==='rescue-card-use'){
    const receipt=byId.get(rid(h.attemptId,h.data.receiptId));
    const states=receipt?.teacherStatePolicy?.after??receipt?.pTeacherState?.after??receipt?.rescueCardState?.after??null;
    if(states){head={...head,...Object.fromEntries(STATE_NAMES.map(k=>[k,states[k]]))};observed(day,head);}
   }
   if(h.type==='semester-review')semesterStates.set(h.id,Object.fromEntries(STATE_NAMES.map(k=>[k,head[k]])));
  }
  if(run.history.some(h=>h.type==='career-completion'&&h.at.date===date))
   daily.push({date,values:current});
 }
 observed(date,current);
 const reports=readSemesterReviews(world).map(r=>({date:r.at.date,phase:r.periodId,
  values:Object.fromEntries(ABILITY_NAMES.map(k=>[k,r.abilities[k]?.end??null])),
  // State history, where available, comes from daily closing records, not the current state.
  states:semesterStates.get(r.id)??null}));
 return {date,subject:run.plan.subject??null,name:teacherDisplayName(world),tenure:teacherTenure(world),
  difficulty:difficulty[run.plan.career?.difficulty]??null,className:n.registry?.classes[n.registry.homeClassId]?.name??null,
  year:world.position.serviceYear,semester:world.position.statisticsPeriodId??null,current,opening,
  openingDate:origin?.at.date??null,hasOpeningStates:!!openingStates,daily,extrema,reports,rescue:projectRescueHistory(world)};
}
const termLabel=id=>{
 const m=/^(\d{4}):(autumn|spring)$/.exec(id??'');
 return m?(Number(m[1])-(m[2]==='spring'?1:0))+'學年度'+(m[2]==='autumn'?'上':'下')+'學期':'—';
};
function historyChart(d,name,range){
 const since=range==='week'?addDays(d.date,-6):range==='month'?d.date.slice(0,7)+'-01':
  range==='semester'?(d.reports.at(-1)?.date??d.openingDate):null;
 const points=d.daily.filter(x=>!since||x.date>=since).map(x=>({label:x.date,value:x.values[name]}));
 return lineChart({title:name+'｜每日結算',points,precision:panelPrecision(name)});
}
function rescueHistory(cards){
 if(!cards)return '';
 const rows=cards.entries.map(e=>'<li><time>'+esc(e.date)+'</time>　'+esc(e.title)+'・'+esc(e.result)+'</li>');
 return '<details class="teacher-record__exact"><summary>救命卡紀錄</summary><p>持有 '+esc(cards.count)+
  ' 張・累計使用 '+esc(cards.used)+' 張・累計補給（含年度獎勵） '+esc(cards.received)+' 張</p>'+
  (rows.length?'<ol>'+rows.join('')+'</ol>':'<p>尚無使用或補給紀錄。</p>')+'</details>';
}
export function renderNotebookTeacher(d,metric='教學能力',range='semester'){
 if(!d)return '<p>正在讀取正式教師紀錄。</p>';
 if(!names.includes(metric))metric=names[0];
 if(!Object.hasOwn(TEACHER_RANGES,range))range='semester';
 const meter=n=>'<div class="teacher-record__meter"><span>'+esc(n)+'</span><strong>'+displayPlayerValue(d.current[n],n)+'</strong>'+
  (Number.isFinite(d.current[n])?'<progress max="100" value="'+d.current[n]+'" aria-label="'+esc(n)+'"></progress>':'')+'</div>';
 const controls=(items,key,value)=>items.map(([k,label])=>'<button type="button" data-action="teacher-'+key+':'+esc(k)+'" aria-pressed="'+(value===k)+'">'+esc(label)+'</button>').join('');
 const extreme=(value,n)=>value?displayPlayerValue(value.value,n)+'（'+esc(value.date)+'）':'—';
 return `<section class="teacher-record"><div class="teacher-record__intro"><p class="teacher-record__eyebrow">導師生涯・個人紀錄</p><h3>${esc(d.name)}</h3><p>${esc(d.date)}・第 ${esc(d.year)} 年／共三年・${esc(termLabel(d.semester))}</p></div>
 <div class="teacher-record__hero"><div class="teacher-record__radar">${radarChart({title:'開局與目前六能力',axes:ABILITY_NAMES,series:[{label:'目前',values:ABILITY_NAMES.map(k=>d.current[k])},{label:'開局',values:ABILITY_NAMES.map(k=>d.opening[k])}],precision:2})}</div><div class="teacher-record__states"><h4>當前四狀態</h4>${STATE_NAMES.map(meter).join('')}<p class="notebook-hint">狀態為目前已保存數值；不同於長期能力。</p></div></div>
 <details class="teacher-record__exact"><summary>教師資料與六能力精確值</summary><dl class="teacher-record__identity"><dt>任教科目</dt><dd>${esc(d.subject)}</dd><dt>年資</dt><dd>${esc(d.tenure)} 年</dd><dt>難度</dt><dd>${esc(d.difficulty)}</dd><dt>導師班級</dt><dd>${esc(d.className)}</dd></dl>
 <div class="teacher-record__ability-values"><h4>長期能力</h4>${ABILITY_NAMES.map(meter).join('')}</div></details>
 ${rescueHistory(d.rescue)}
 <section class="teacher-record__history"><h4>數值歷程</h4><p>僅列實際保存的結算日；尚未結算及快轉略過的日期不補值。</p>
 <div class="teacher-record__controls" aria-label="選擇數值">${controls(names.map(n=>[n,n]),'metric',metric)}</div>
 <div class="teacher-record__controls" aria-label="選擇範圍">${controls(Object.entries(TEACHER_RANGES),'range',range)}</div>
 ${historyChart(d,metric,range)}<p>最低：${extreme(d.extrema[metric].min,metric)}　最高：${extreme(d.extrema[metric].max,metric)}</p>
 <details><summary>開局與已結算學期比較</summary><ul><li>開局：${displayPlayerValue(d.opening[metric],metric)}</li>${d.reports.map(r=>'<li>'+esc(termLabel(r.phase))+'：'+displayPlayerValue((r.values[metric]??r.states?.[metric]),metric)+'</li>').join('')}</ul></details></section></section>`;
}
