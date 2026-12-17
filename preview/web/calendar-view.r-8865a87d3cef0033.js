import {labelParts,studySlotLabel} from "./ui-label.r-2e067b9b1711157f.js";
/** Read-only view over the fixed civil school calendar. No career/session access. */
import { calendarDay,careerRange,gradeAt,yearData,semester,examSchedule,assessmentCalendar,teachingTerm,requireCalendarVersion } from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import { addDays,dayNumber,datesBetween,weekMonday,weekday } from '../src/calendar/civil.js';

const number=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
const monthKey=n=>`${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}`;
const monthOf=d=>d.slice(0,7);
const DAYS=['一','二','三','四','五','六','日'];
const GRADE=['','高一','高二','高三'];
const KINDS={school:'上課日',weekend:'週末',holiday:'假日','grade3-saturday':'高三週六自習','summer-camp':'暑輔','winter-camp':'寒輔','long-vacation':'長假','spring-festival':'春節',aftercare:'六月教師善後'};
const ACTIVITIES={parents:'家長日','teachers-day':'教師節活動',halloween:'萬聖節', 'japan-visit':'國際交流','field-trip':'校外教學',sports:'運動會',anniversary:'校慶',christmas:'聖誕晚會',clubs:'社團活動','university-fair':'大學博覽會','class-song':'班際合唱','fair':'春季園遊會','english-song':'英語歌唱','graduation-trip-1':'畢旅第 1 日','graduation-trip-2':'畢旅第 2 日','graduation-trip-3':'畢旅第 3 日','mock-gsat':'學測模考','formal-gsat':'正式學測','mock-subject':'分科模考',graduation:'畢業典禮'};
const ENTRANCE={'gsat-score':'學測成績公布','stars-rank':'繁星校內排名','stars-school-selection':'繁星選填','stars-registration':'繁星報名','stars-results':'繁星結果','application-registration':'申請入學報名','application-first-stage-results':'申請一階結果','application-document-upload':'申請備審上傳','application-interview-window':'申請面試','application-second-stage-results':'申請二階結果','subject-registration':'分科測驗報名','application-preference-registration':'申請志願登記','application-distribution-results':'申請統一分發','application-waiver':'申請放棄資格窗口'};
const SLOTS={early:'早自習',morning:'上午',afternoon:'下午',lunch:'午餐',noon:'午休',dinner:'晚餐',private:'私人時間',evening:'晚間',all:'全天','travel-day':'全天'};
const slotLabel=id=>SLOTS[id]??studySlotLabel(id)??(/^p[1-8]$/.test(id)?'第 '+id.slice(1)+' 節':id);
const escape=value=>String(value).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));

/** Only dates from the already-revealed journal can link out of this read-only view. */
export function createCalendarView({today,startYear,calendarVersion,journalDates=[],seenSlotsByDate={}}){
 const {start,end}=careerRange(startYear);
 requireCalendarVersion(calendarVersion);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||today<start||today>end)throw new RangeError('Calendar today is outside the career');
 dayNumber(today);
 const eligibleDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=start&&d<=today;
 return {today,start,end,startYear,calendarVersion,month:monthOf(today),selected:today,
  journalDates:[...new Set(journalDates.filter(eligibleDate))],
  seenSlotsByDate:Object.fromEntries(Object.entries(seenSlotsByDate).filter(([d,slots])=>eligibleDate(d)&&Array.isArray(slots)).map(([d,slots])=>[d,[...new Set(slots)]]))};
}

export function updateCalendarView(state,{type,value}){
 const low=number(monthOf(state.start)),high=number(monthOf(state.end));
 if(type==='semester'&&Number.isInteger(value)&&value>=0&&value<6){
  const date=semesterStarts(state)[value];
  return {...state,selected:date,month:monthOf(date)};
 }
 if(type==='today')return {...state,month:monthOf(state.today),selected:state.today};
 if(type==='date'){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<state.start||value>state.end||monthOf(value)!==state.month)return state;
  try {dayNumber(value);calendarDay(value,gradeAt(value,state.startYear),state.calendarVersion);} catch {return state;}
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

function fixedItems(state,date,day,term,aftercare){
 const grade=day.grade,items=[];
 const seen=new Set(Object.hasOwn(state.seenSlotsByDate??{},date)?state.seenSlotsByDate[date]:[]);
 const pastOrToday=date<=state.today;
 const witnessedSlots=pastOrToday?day.slots.filter(slot=>seen.has(slot.id)):[];
 const add=(id,kind,name,detail='')=>items.push({id,kind,name,...(detail?{detail}:{})});
 for(const h of day.holiday)add('holiday:'+h.name,'holiday',h.name,witnessedSlots.length&&h.observedFor?'補假：'+h.observedFor:'');
 const exam=day.exam&&term?examSchedule(term.id,grade,state.calendarVersion).find(r=>r.dates.includes(date)):null;
 if(exam)add('exam:'+term.id+':'+exam.round,'exam',exam.kind==='graduation-exam'?'畢業考':'第 '+exam.round+' 次段考',
  witnessedSlots.some(slot=>slot.kind==='exam')?'校內評量':'');
 for(const a of day.activities){
  const witnessed=witnessedSlots.filter(slot=>slot.activityIds.includes(a.id));
  // No later block of the activity is exposed just because one block ran.
  const slots=(a.slots??[]).filter(id=>witnessed.some(slot=>slot.id===id||id==='morning'&&['early','p1','p2','p3','p4'].includes(slot.id)||id==='afternoon'&&['p5','p6','p7','p8'].includes(slot.id)));
  const all=a.slots?.includes('all')&&date<state.today&&witnessed.length&&day.slots.filter(slot=>slot.activityIds.includes(a.id)).every(slot=>seen.has(slot.id));
  add('activity:'+a.id,a.kind.startsWith('mock-')||a.kind==='formal-gsat'?'exam':'activity',ACTIVITIES[a.kind]??a.kind,
   all?'全天':slots.map(slotLabel).join('、'));
 }
 if(!aftercare)for(const slot of day.slots)if(slot.kind==='assembly'||slot.kind==='class-meeting'){
  add('recurring:'+slot.kind+':'+date,'activity',slot.kind==='assembly'?'週會':'班會',pastOrToday&&seen.has(slot.id)?slotLabel(slot.id):'');
 }
 // Admission titles are fixed; specific intervals need disclosure evidence that
 // is not inferred from calendar slots or from the passage of time.
 for(const a of day.admissions??[])add('admission:'+a.id,'admission',ENTRANCE[a.kind]??a.kind);
 if(day.annualBoundary)add('boundary:'+date,'activity',date===state.end?'教師三年生涯結算日':'教師學年結算日',
  pastOrToday&&witnessedSlots.length&&day.slots.every(slot=>seen.has(slot.id))?'既定校曆邊界':'');
 return items;
}
function calendarDayProjection(state,date){
 const day=calendarDay(date,gradeAt(date,state.startYear),state.calendarVersion);
 const term=teachingTerm(date,state.calendarVersion);
 const policy=day.grade===3&&term&&!term.camp&&term.id.endsWith(':spring')?assessmentCalendar(term.id,day.grade,state.calendarVersion):null;
 const aftercare=policy?.ceremonyDate&&date>policy.ceremonyDate&&date<=policy.teacherTermEnd;
 const {year,summerCamp,summerCampEnd,winterFinal,springFinal,autumnStart}=yearData(Number(date.slice(0,4)),state.calendarVersion);
 const band=day.term?.camp?day.term.camp+'-camp':
  aftercare?'':date>=summerCamp&&date<=summerCampEnd?'summer-camp':
  date===state.end?'':date>springFinal&&date<autumnStart?'summer-break':
  date>winterFinal&&date<summerCamp&&date<semester(year+':spring',state.calendarVersion).start?'winter-break':'';
 return {date,grade:day.grade,kind:aftercare?'aftercare':day.kind,band,items:fixedItems(state,date,day,term,aftercare)};
}
export function calendarFacts(state,date){
 const projection=calendarDayProjection(state,date);
 return {...projection,items:projection.items.map(({id,...item})=>item)};
}
function semesterStarts(state){
 return Array.from({length:6},(_,i)=>{
  const y=state.startYear+Math.floor(i/2),spring=i%2===1;
  const year=yearData(y+Number(spring),state.calendarVersion);
  const candidate=spring?year.winterCamp:year.summerCamp;
  return calendarDay(candidate,Math.floor(i/2)+1,state.calendarVersion).term?.camp?candidate:semester((y+Number(spring))+':'+(spring?'spring':'autumn'),state.calendarVersion).start;
 });
}
const routine=/^recurring:/;
export function upcomingCalendarItems(state){
 const already=new Set();
 if(state.today===state.end)return [];
 const next=[];
 // Do not count a multi-day event again once it is already underway.
 for(const item of calendarDayProjection(state,state.today).items)already.add(item.id);
 for(let date=addDays(state.today,1);date<=state.end&&next.length<3;date=addDays(date,1)){
  for(const item of calendarDayProjection(state,date).items){
   if(routine.test(item.id)||item.name==='社團活動'||already.has(item.id))continue;
   already.add(item.id);next.push({name:item.name,date,days:dayNumber(date)-dayNumber(state.today)});
   if(next.length===3)break;
  }
 }
 return next;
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
 const category={exam:'考試',activity:'活動',admission:'升學',holiday:'假日'};
 const cells=monthCells(state).map(({date,facts})=>{
  const day=Number(date.slice(8));
  if(!facts)return `<span class="career-calendar__outside" aria-hidden="true">${day}</span>`;
  const tags=[...new Set(facts.items.map(x=>x.kind))];
  const desc=[date,...(date<=state.today?[GRADE[facts.grade],KINDS[facts.kind]]:[]),...facts.items.map(x=>x.name)].join('，');
  return `<button type="button" data-calendar-date="${date}" data-calendar-band="${facts.band}" data-calendar-kind="${facts.kind}" data-calendar-time="${date<state.today?'past':date===state.today?'today':'future'}" aria-label="${escape(desc)}" aria-pressed="${date===state.selected}"${date===state.today?' aria-current="date"':''}><span class="career-calendar__day">${day}</span><span class="career-calendar__tags" aria-hidden="true">${tags.map(t=>`<small data-tag="${t}">${category[t]}</small>`).join('')}</span><span class="career-calendar__names" aria-hidden="true">${facts.items.map(({name})=>'<span>'+escape(name)+'</span>').join('')}</span></button>`;
 }).join('');
 const selected=calendarFacts(state,state.selected);
 const starts=semesterStarts(state);
 const terms=starts.map((d,i)=>`<option value="${i}"${d===state.selected?' selected':''}>${GRADE[Math.floor(i/2)+1]}${i%2?'下':'上'}</option>`).join('');
 const overview=upcomingCalendarItems(state);
 const link=state.selected<=state.today&&state.journalDates.includes(state.selected)?
  `<button class="career-calendar__journal" type="button" data-action="calendar-journal:${state.selected}">查閱當日事件日誌</button>`:'';
 const details=selected.items.map(it=>`<li><small data-tag="${it.kind}">${category[it.kind]}</small> <strong>${escape(it.name)}</strong>${it.detail?'：'+escape(it.detail):''}</li>`).join('');
 const selectedCaption=(selected.date>state.today?'未來・僅列固定事項名稱':GRADE[selected.grade]+'・'+KINDS[selected.kind])+(selected.date===state.today?'・遊戲今天':'');
 return `<div class="career-calendar__content"><div class="career-calendar__tools">
 <div class="career-calendar__month-nav"><button type="button" data-calendar-step="-1" aria-label="上一個月"${state.month===lo?' disabled':''}>‹</button>
 <label>年份 <select data-calendar-select="year">${years}</select></label>
 <label>月份 <select data-calendar-select="month">${months}</select></label>
 <button type="button" data-calendar-step="1" aria-label="下一個月"${state.month===hi?' disabled':''}>›</button></div>
 <div class="career-calendar__jump"><label>學期 <select data-calendar-select="semester"><option value=""${starts.includes(state.selected)?'':' selected'}>快速跳轉</option>${terms}</select></label><button type="button" data-calendar-today>回到今天</button></div></div>
 <div class="career-calendar__board"><div class="career-calendar__legend" aria-label="日期標示">
 <span data-calendar-band="winter-break">寒假</span><span data-calendar-band="summer-break">暑假</span><span data-calendar-band="winter-camp">寒輔</span><span data-calendar-band="summer-camp">暑輔</span>
 ${Object.entries(category).map(([kind,label])=>`<small data-tag="${kind}">${label}</small>`).join('')}</div>
 <div class="career-calendar__grid" aria-label="${y} 年 ${m} 月">
 ${DAYS.map(w=>`<span class="career-calendar__weekday">週${w}</span>`).join('')}${cells}</div></div>
 <div class="career-calendar__side"><section class="career-calendar__details" aria-live="polite"><p class="career-calendar__eyebrow">日期詳情</p><h3>${labelParts(selected.date,'星期'+DAYS[weekday(selected.date)-1])}</h3>
 <p>${selectedCaption}</p>${details?`<ul>${details}</ul>`:'<p>沒有另列的固定事項。</p>'}${link}</section>
 <section class="career-calendar__upcoming" aria-label="接下來的固定行程"><h3>接下來的固定行程</h3>${overview.length?
 '<ol>'+overview.map(a=>'<li><time datetime="'+a.date+'">'+a.date+'</time><strong>'+escape(a.name)+'</strong> <span>'+a.days+' 天後</span></li>').join('')+'</ol>':'<p>目前沒有其他已排定的重要行程。</p>'}</section></div></div>`;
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
  if(!['year','month','semester'].includes(type)||event.target.value==='')return;
  state=updateCalendarView(state,{type,value:Number(event.target.value)});
  draw(`[data-calendar-select="${type}"]`);
 });
 draw('[aria-pressed="true"]');
}
