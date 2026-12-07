/** Read-only view over the fixed civil school calendar. No career/session access. */
import { calendarDay,careerRange,gradeAt,examSchedule,assessmentCalendar,teachingTerm,requireCalendarVersion } from '../src/calendar/calendar.js';
import { addDays,datesBetween,weekMonday,weekday } from '../src/calendar/civil.js';

const number=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
const monthKey=n=>`${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}`;
const monthOf=d=>d.slice(0,7);
const DAYS=['一','二','三','四','五','六','日'];
const GRADE=['','高一','高二','高三'];
const KINDS={school:'上課日',weekend:'週末',holiday:'假日','grade3-saturday':'高三週六自習','summer-camp':'暑輔','winter-camp':'寒輔','long-vacation':'長假','spring-festival':'春節',aftercare:'六月教師善後'};
const ACTIVITIES={parents:'家長日','teachers-day':'教師節活動',halloween:'萬聖節', 'japan-visit':'國際交流','field-trip':'校外教學',sports:'運動會',anniversary:'校慶',christmas:'聖誕晚會',clubs:'社團活動','university-fair':'大學博覽會','class-song':'班際合唱','fair':'春季園遊會','english-song':'英語歌唱','graduation-trip-1':'畢旅第 1 日','graduation-trip-2':'畢旅第 2 日','graduation-trip-3':'畢旅第 3 日','mock-gsat':'學測模考','formal-gsat':'正式學測','mock-subject':'分科模考',graduation:'畢業典禮'};
const ENTRANCE={'gsat-score':'學測成績公布','stars-rank':'繁星校內排名','stars-school-selection':'繁星選填','stars-registration':'繁星報名','stars-results':'繁星結果','application-registration':'申請入學報名','application-first-stage-results':'申請一階結果','application-document-upload':'申請備審上傳','application-interview-window':'申請面試','application-second-stage-results':'申請二階結果','subject-registration':'分科測驗報名','application-preference-registration':'申請志願登記','application-distribution-results':'申請統一分發','application-waiver':'申請放棄資格窗口'};
const SLOTS={early:'早自習',morning:'上午',afternoon:'下午',lunch:'午餐',noon:'午休',dinner:'晚餐',private:'私人時間',evening:'晚間',all:'全天','travel-day':'全天'};
const slotLabel=id=>SLOTS[id]??(/^p[1-8]$/.test(id)?'第 '+id.slice(1)+' 節':id);
const escape=value=>String(value).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));

export function createCalendarView({today,startYear,calendarVersion}){
 const {start,end}=careerRange(startYear);
 requireCalendarVersion(calendarVersion);
 if(today<start||today>end)throw new RangeError('Calendar today is outside the career');
 return {today,start,end,startYear,calendarVersion,month:monthOf(today),selected:today};
}

export function updateCalendarView(state,{type,value}){
 const low=number(monthOf(state.start)),high=number(monthOf(state.end));
 if(type==='today')return {...state,month:monthOf(state.today),selected:state.today};
 if(type==='date'){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<state.start||value>state.end||monthOf(value)!==state.month)return state;
  calendarDay(value,gradeAt(value,state.startYear),state.calendarVersion);
  return {...state,selected:value};
 }
 let n=number(state.month);
 if(type==='step'&&[-1,1].includes(value))n+=value;
 else if(type==='year'&&Number.isInteger(value))n+=12*(value-Number(state.month.slice(0,4)));
 else if(type==='month'&&Number.isInteger(value)&&value>=1&&value<=12)n+=value-Number(state.month.slice(5));
 else return state;
 const month=monthKey(Math.max(low,Math.min(high,n))),first=month+'-01';
 return {...state,month,selected:month===state.month?state.selected:first<state.start?state.start:first};
}

export function calendarFacts(state,date){
 const grade=gradeAt(date,state.startYear),day=calendarDay(date,grade,state.calendarVersion);
 const term=teachingTerm(date,state.calendarVersion);
 const policy=grade===3&&term&&!term.camp&&term.id.endsWith(':spring')?assessmentCalendar(term.id,grade,state.calendarVersion):null;
 const aftercare=policy?.ceremonyDate&&date>policy.ceremonyDate&&date<=policy.teacherTermEnd;
 const items=[];
 for(const h of day.holiday)items.push({kind:'holiday',name:h.name,detail:h.observedFor?'補假：'+h.observedFor:''});
 const exam=day.exam&&term?examSchedule(term.id,grade,state.calendarVersion).find(r=>r.dates.includes(date)):null;
 if(exam)items.push({kind:'exam',name:exam.kind==='graduation-exam'?'畢業考':'第 '+exam.round+' 次段考',detail:'校內評量'});
 for(const a of day.activities)items.push({
  kind:a.kind.startsWith('mock-')||a.kind==='formal-gsat'?'exam':'activity',name:ACTIVITIES[a.kind]??a.kind,
  detail:(a.slots??[]).map(slotLabel).join('、')
 });
 if(!aftercare)for(const slot of day.slots)if(slot.kind==='assembly'||slot.kind==='class-meeting')items.push({kind:'activity',name:slot.kind==='assembly'?'週會':'班會',detail:slotLabel(slot.id)});
 for(const a of day.admissions??[])items.push({kind:'admission',name:ENTRANCE[a.kind]??a.kind,detail:a.start===a.end?a.start:a.start+' 至 '+a.end});
 if(day.annualBoundary)items.push({kind:'activity',name:date===state.end?'教師三年生涯結算日':'教師學年結算日',detail:'既定校曆邊界'});
 return {date,grade,kind:aftercare?'aftercare':day.kind,items};
}

export function monthCells(state){
 const first=state.month+'-01',last=addDays(monthKey(number(state.month)+1)+'-01',-1);
 const tail=addDays(last,7-weekday(last));
 return datesBetween(weekMonday(first),tail).map(date=>({date,facts:date>=state.start&&date<=state.end&&monthOf(date)===state.month?calendarFacts(state,date):null}));
}

export function renderCalendarView(state){
 const y=Number(state.month.slice(0,4)),m=Number(state.month.slice(5));
 const lo=monthOf(state.start),hi=monthOf(state.end),yearMin=Number(lo.slice(0,4)),yearMax=Number(hi.slice(0,4));
 const years=Array.from({length:yearMax-yearMin+1},(_,i)=>yearMin+i).map(v=>`<option value="${v}"${v===y?' selected':''}>${v} 年</option>`).join('');
 const months=Array.from({length:12},(_,i)=>i+1).filter(v=>{
  const key=`${y}-${String(v).padStart(2,'0')}`;return key>=lo&&key<=hi;
 }).map(v=>`<option value="${v}"${v===m?' selected':''}>${v} 月</option>`).join('');
 const cells=monthCells(state).map(({date,facts})=>{
  const day=Number(date.slice(8));
  if(!facts)return `<span class="career-calendar__outside" aria-hidden="true">${day}</span>`;
  const tag=facts.items.some(x=>x.kind==='exam')?'考':facts.items.some(x=>x.kind==='activity')?'活動':facts.items.some(x=>x.kind==='admission')?'升學':facts.kind==='school'?'':({weekend:'休','summer-camp':'暑輔','winter-camp':'寒輔','spring-festival':'春節',aftercare:'善後'})[facts.kind]??'假';
  const desc=[date,GRADE[facts.grade],KINDS[facts.kind],...facts.items.map(x=>x.name)].join('，');
  return `<button type="button" data-calendar-date="${date}" aria-label="${escape(desc)}" aria-pressed="${date===state.selected}"${date===state.today?' aria-current="date"':''}>${day}${tag?`<small aria-hidden="true">${tag}</small>`:''}</button>`;
 }).join('');
 const selected=calendarFacts(state,state.selected);
 const details=selected.items.map(it=>`<li>${escape(it.name)}${it.detail?'：'+escape(it.detail):''}</li>`).join('');
 return `<div class="career-calendar__content"><div class="career-calendar__tools">
 <button type="button" data-calendar-step="-1" aria-label="上一個月"${state.month===lo?' disabled':''}>‹</button>
 <label>年份 <select data-calendar-select="year">${years}</select></label>
 <label>月份 <select data-calendar-select="month">${months}</select></label>
 <button type="button" data-calendar-step="1" aria-label="下一個月"${state.month===hi?' disabled':''}>›</button>
 <button type="button" data-calendar-today>回到今天</button></div>
 <div class="career-calendar__grid" aria-label="${y} 年 ${m} 月">
 ${DAYS.map(w=>`<span class="career-calendar__weekday">週${w}</span>`).join('')}${cells}</div>
 <section class="career-calendar__details" aria-live="polite"><h3>${selected.date}　星期${DAYS[weekday(selected.date)-1]}</h3>
 <p>${GRADE[selected.grade]}・${KINDS[selected.kind]}${selected.date===state.today?'・遊戲今天':''}</p>
 ${details?`<ul>${details}</ul>`:'<p>沒有另列的固定事項。</p>'}</section></div>`;
}

export function mountCalendarView(root,initial){
 let state=initial;
 function draw(selector){
  root.innerHTML=renderCalendarView(state);
  if(selector)(root.querySelector(selector+':not(:disabled)')??root.querySelector('[aria-pressed="true"]'))?.focus();
 }
 root.addEventListener('click',event=>{
  const target=event.target.closest('button');
  if(!target||!root.contains(target))return;
  if(target.hasAttribute('data-calendar-date')){
   state=updateCalendarView(state,{type:'date',value:target.dataset.calendarDate});draw('[aria-pressed="true"]');
  }else if(target.hasAttribute('data-calendar-step')){
   state=updateCalendarView(state,{type:'step',value:Number(target.dataset.calendarStep)});draw(`[data-calendar-step="${target.dataset.calendarStep}"]`);
  }else if(target.hasAttribute('data-calendar-today')){
   state=updateCalendarView(state,{type:'today'});draw('[data-calendar-today]');
  }
 });
 root.addEventListener('change',event=>{
  const type=event.target.dataset.calendarSelect;
  if(type!=='year'&&type!=='month')return;
  state=updateCalendarView(state,{type,value:Number(event.target.value)});
  draw(`[data-calendar-select="${type}"]`);
 });
 draw('[aria-pressed="true"]');
}
