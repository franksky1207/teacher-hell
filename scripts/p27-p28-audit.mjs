/** Read-only audit; no save writes, simulations, edits, or runtime paths. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {addDays} from '../src/calendar/civil.js';
import {calendarDay,careerRange,gradeAt,examSchedule,assessmentCalendar,SENIOR_CALENDAR_VERSION,THREE_YEAR} from '../src/calendar/calendar.js';
import {pDay,pCareerWindows} from '../src/runtime/p-career.js';
import {scheduledPhase} from '../web/presentation.js';
import {slotDisplayName} from '../web/system-calendar-view.js';
import {ordinaryCalendarAdmission} from '../web/ordinary-progression.js';
import {curriculum} from '../src/academics/rules.js';

const main=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const {start,end}=careerRange(2026,THREE_YEAR);
const count=(o,k,n=1)=>o[k]=(o[k]??0)+n;
const cells=[],summary={range:[start,end],days:0,slots:0,kindDays:{},categoryDays:{},slotKinds:{},reasons:{},grade:{},examLabel:{},possibleByDay:{},possibleByCategory:{},possibleByReason:{},formalActivities:{},representatives:{},receiptConditional:0};
const bad=/undefined|null|NaN|^study[123]$|^p[1-8]$|^travel-day$/;
const labelProblems=[],examDays=[],specialEdges=[];
for(let date=start;date<=end;date=addDays(date,1)){
 const grade=gradeAt(date,2026),day=calendarDay(date,grade),p=pDay(date);
 const term=day.courseSemesterId??null;
 const policy=term?assessmentCalendar(term,grade):null;
 const actualExam=policy?.exams.find(e=>e.dates.includes(date));
 const publishes=policy?.examPublications.filter(e=>e.date===date).map(e=>e.round)??[];
 // Publication may fall on a holiday after the last school day, so compare
 // the independent full semester list below, not only courseSemesterId.
 const gradeTally=summary.grade[grade]??={days:0,slots:0,blocked:0,possible:0,examSlots:0,invalidExamLabels:0};
 count(summary,'days');count(summary,'slots',day.slots.length);count(gradeTally,'days');count(gradeTally,'slots',day.slots.length);
 count(summary.kindDays,day.kind);count(summary.categoryDays,p.category);
 const activities=day.activities.map(a=>[a.id,a.kind]);
 const slots=[];
 if(actualExam)examDays.push({date,grade,term,round:actualExam.round,kind:actualExam.kind,examSlotCount:day.slots.filter(s=>s.kind==='exam').length});
 for(const [i,s] of day.slots.entries()){
  const raw=ordinaryCalendarAdmission({day,slotId:s.id,category:p.category,dayRows:[],attemptId:'audit-synthetic-state'});
  // A preceding fixed activity's authoritative receipt normally exists by
  // the time this slot is reached. Probe both conditions, not fake a V3.
  const witnessed=day.slots.slice(0,i).filter(s=>s.activityIds.length).map(s=>({type:'slot-complete',at:{date,slotId:s.id},attemptId:'audit-synthetic-state',data:{activityIds:s.activityIds}}));
  const observed=ordinaryCalendarAdmission({day,slotId:s.id,category:p.category,dayRows:witnessed,attemptId:'audit-synthetic-state'});
  if(raw==='activity-receipt'&&observed===null)count(summary,'receiptConditional');
  const a=s.activityIds.map(id=>day.activities.find(x=>x.id===id)?.kind??id);
  const boundary=i===day.slots.length-1;
  const expected=s.kind==='exam'?(actualExam?.kind==='graduation-exam'?'畢業考':actualExam?'第'+['一','二','三'][actualExam.round-1]+'次段考':'段考'):null;
  const label=scheduledPhase(day,s.id)??null;
  const display=slotDisplayName(s.id);
  if(s.kind==='exam'){assert.ok(actualExam);count(gradeTally,'examSlots');count(summary.examLabel,label??'absent');}
  if(bad.test(display)||label&&bad.test(label)||expected&&label!==expected){
   labelProblems.push([date,grade,s.id,label,expected,display]);
   if(s.kind==='exam')count(gradeTally,'invalidExamLabels');
  }
  const reserved=p.category==='TG'?'TG依當日日鎖':p.category==='H4'?'H4／P6週流程':p.category==='P4'&&p.interlude?.beforeSlot===s.id?'P4午餐插段可能':p.category==='P4'||p.category==='P5'?p.activitySlots.includes(s.id)?'P候選／依抽選':'非直接承載格':'P依日型或假期';
  const pending='動態未知';
  const candidate=observed==='formal-slot'&&!boundary&&(!s.activityIds.length||['P4','P5'].includes(p.category));
  // Includes real activities only as CONDITIONAL candidates; not counted as
  // confirmed redundant UI until protected content and legal planner observed.
  const reason=observed??'calendar-admitted';
  const normal=boundary?'保留日／週確認':reason==='owned-week'?'週流程接管':candidate?'正式停點清空並逐筆保存後才可續行':reason==='calendar-admitted'?'仍須動態檢查':reason==='annual-boundary'?'保留年度結算':'人工查核';
  const buttonStatic=reason==='formal-slot'?'若 planner 僅有 automatic，可能顯示繼續活動／課程':'不推定按鈕';
  const meaningful=boundary?'跨日／跨週確認':reason==='owned-week'?'週制選擇或驗收':candidate?'取決於合法停點／收據':'動態未知';
  count(summary.slotKinds,s.kind);count(summary.reasons,reason);
  if(observed)count(gradeTally,'blocked');
  for(const k of a)count(summary.formalActivities,k);
  if(candidate){
   count(summary.possibleByDay,date);count(summary.possibleByCategory,p.category);count(summary.possibleByReason,s.kind);count(gradeTally,'possible');
  }
  summary.representatives[p.category+'|'+s.kind]??=[date,s.id,grade];
  slots.push([s.id,s.kind,s.period,s.activityIds,!!s.protected,raw,observed,reserved,pending,buttonStatic,meaningful,normal,candidate,label,display]);
 }
 if(p.category==='H4'||publishes.length||day.finalReview||day.annualBoundary||day.activities.some(a=>a.kind.startsWith('mock-'))||day.admissions?.length)
  specialEdges.push({date,grade,category:p.category,publications:publishes,reviewCalendar:day.finalReview,annual:day.annualBoundary,admissions:day.admissions?.map(a=>a.id)??[],activities});
 cells.push([date,grade,term,day.kind,p.category,p.poolRef??null,activities,slots]);
}
assert.equal(summary.days,cells.length);
assert.equal(summary.slots,cells.reduce((n,c)=>n+c[7].length,0));
assert.equal(summary.slots,Object.values(summary.slotKinds).reduce((a,b)=>a+b,0));
const primary=new Set(['國文','英文','數學','數學A','數學B','地理','歷史','公民','物理','化學','生物','地球科學']);
const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const curricula=terms.map((term,i)=>{
 const grade=1+Math.floor(i/2),half=term.split(':')[1],exams=examSchedule(term,grade),p=assessmentCalendar(term,grade);
 const tracks=['undecided','humanities','science','vocational'];
 function courses(track,teaching=null){
  const all=curriculum(grade,track,null,teaching,2,half);
  return {open:all,paperEligible:all.filter(c=>primary.has(c.subject)).map(({subject,credits})=>[subject,credits]),
   excluded:all.filter(c=>!primary.has(c.subject)).map(({subject,credits})=>[subject,credits])};
 }
 const byTrack=Object.fromEntries(tracks.map(t=>[t,courses(t)]));
 const overrides=Object.fromEntries(['國文','英文','數學','地理','歷史','公民','物理','化學','生物','地球科學'].map(subject=>
  [subject,Object.fromEntries(tracks.map(track=>[track,courses(track,{subject,periods:['國文','英文','數學'].includes(subject)?6:2}).paperEligible]))]));
 return {term,grade,exams,publications:p.examPublications,assessmentPolicy:p.assessmentPolicy??'legacy-40-20-20-20',
  studyCompletion:p.studyCompletionDate??null,ceremony:p.ceremonyDate??null,byTrack,teachingSensitivity:overrides,
  perRoundCaveat:'沒有現行逐回列考清冊；paperEligible 是明確科名與開課交集，不是已批准的新考科。教師增開者與選修另由首版政策釘選。'};
});
const out={schema:'teacher-hell/p27-p28-research/1',baseline:{main,calendar:SENIOR_CALENDAR_VERSION,
  pages:'6c6eb4511445fd00068ade0d8a81ae3d6dc84822',release:'8865a87d3cef0033673def25f7b67237ecddf217ecd2b1dd481e996775007451',sealSha256:'8ec2340e6d4c7a123136b3fb6823deb7f27748a037847890dd29d0409f55c213'},
 mockLabels:cells.flatMap(c=>c[7].filter(s=>s[13]?.includes('模考')).map(s=>[c[0],c[1],s[0],s[13]])), publicationMatrix:curricula.flatMap(t=>t.publications.map(r=>[t.term,t.grade,r.round,r.date])),
 classification:'Baseline current production calendar projection; each row is one legal static cursor. H4 may re-own those slots after actual adoption. Active reservations, special animations and pending transactions are not inferable from the calendar. Trope counters are possible-only.',
 summary,examDays,labelProblems,curricula,specialEdges,p2Windows:pCareerWindows(),
 columns:{cell:['date','grade','term','dayKind','P/T/G','pool','activities(id,kind)','slots'],
 slot:['id','kind','period','activityIds','protected','admissionWithoutEarlierReceipts','admissionWithEarlierReceipts','reservationPotential','runtimePending','possibleButton','meaningfulDecision','recommendation','potentialRedundant','noticeLabel','slotLabel']},cells};
// Codebook preserves every slot field while avoiding repeating long labels
// thousands of times. Only columns 5,6,7,8,9,10,11,13,14 are interned.
const encCols=[5,6,7,8,9,10,11,13,14],wordMap=new Map(),wordList=[];
const intern=s=>{if(!wordMap.has(s)){wordMap.set(s,wordList.length);wordList.push(s);}return wordMap.get(s);};
for(const day of out.cells)for(const row of day[7])for(const col of encCols)row[col]=intern(row[col]);
out.slotTextEncoding={columns:encCols,dictionary:wordList,indexBase:0};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out)+'\n');
console.log(JSON.stringify({summary:{...summary,possibleByDay:undefined,representatives:undefined},
 examDays:examDays.length,badLabels:labelProblems.length,gradeExams:curricula.map(x=>[x.grade,x.term,x.exams.length]),
 possibleTotal:Object.values(summary.possibleByDay).reduce((a,b)=>a+b,0),maxPotentialPerDay:Math.max(...Object.values(summary.possibleByDay))}));
