import {careerDestinationLabel,readStudentCareerDestination} from "./summer-admissions-view.r-2e067b9b1711157f.js";
import {labelParts} from "./ui-label.r-2e067b9b1711157f.js";
import {seatNameMarkup} from './seat-label.js';
import {retrySemester} from "../src/runtime/retry-checkpoint.r-2e067b9b1711157f.js";
import {PHASE20_RATING_WEIGHTS} from "../src/runtime/phase20-rating.r-5dc4b494a07ab653.js";
import {readCareerCompletion} from "../src/runtime/career.r-2e067b9b1711157f.js";
import {readSemesterReviews,REVIEW_KEY} from "../src/runtime/reviews.r-2e067b9b1711157f.js";
import {readAdmissions,academicState} from "../src/runtime/academics.r-2e067b9b1711157f.js";
import {yearData} from "../src/calendar/calendar.r-2e067b9b1711157f.js";
import {seasonForDate} from '../src/calendar/season.js';
import {seatNumbers} from '../src/runtime/seats.js';
import {readHomeCompletionArchive} from "./notebook-roster.r-5840387379504759.js";
import {careerSlotStage} from "./phase20-menu.r-2e067b9b1711157f.js";
import {studentArtForActor} from "./story-scene.r-2e067b9b1711157f.js";
import {projectNotebookTeacher} from "./notebook-teacher.r-2e067b9b1711157f.js";
import {displayPlayerValue,playerValueComparison} from './phase20-panel-format.js';
import {STATE_NAMES} from '../src/player/panel.js';
const esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=n=>Number.isFinite(n)?n.toLocaleString('zh-TW',{maximumFractionDigits:2}):'—';
const k='teacher-hell/world';
const grades=['高一','高二','高三'];
const label=(i)=>grades[Math.floor(i/2)]+(i%2?'下':'上')+'學期';
export function projectPhase20CareerView(world,{summer=null,readAcademics=academicState}={}){
 const rt=world.extensions[k],now=world.position.date,r=world.numeric.evolution.world.registry;
 const reviews=readSemesterReviews(world),career=readCareerCompletion(world),teacher=projectNotebookTeacher(world);
 const academic=readAcademics(world),release=academic.entrance?readAdmissions(world,null,academic):null;
 const history=rt.history;
 const first=rt.plan.startYear;
 const active=retrySemester(world);
 const homeroomChanges=(r?.enrollments??[]).filter(e=>e.classId===r.homeClassId);
 const arrivals=homeroomChanges.filter(e=>e.reason!=='initial');
 const departures=homeroomChanges.filter(e=>e.until&&!['graduated','course-completed','incomplete','delayed'].includes(e.status));
 const receipts=new Map([...rt.numericArchives.flatMap(a=>a.receipts),...world.numeric.receipts].map(r=>[r.id,r]));
 const stages=Array.from({length:6},(_,i)=>{
  const y=first+Math.floor(i/2),period=i%2===0?y+':autumn':y+1+':spring';
  const start=i%2===0?yearData(y,rt.plan.calendarVersion).summerCamp:yearData(y+1,rt.plan.calendarVersion).winterFinal;
  const report=reviews.find(t=>t.periodId===period);
  if(!report)return {title:label(i),status:period===active?'進行中':now>start?'無正式回顧':'未開始'};
  const before=teacher.reports.find(x=>x.phase===period);
  const issuance=history.find(h=>h.type==='teacher-state-policy'&&h.data.kind==='semester'&&h.at.date===start);
  const baseline=i===0?teacher.opening:receipts.get(issuance?.data.receiptId)?.teacherStatePolicy?.after;
  const within=date=>date>=start&&date<=report.at.date;
  const t=academic.terms[period],published=t?.closed&&(t.assessmentPolicy?!!t.publishedAt:t.closedAt<now);
  return {title:label(i),status:'已完成',date:report.at.date,summary:report.summary,abilities:report.abilities,
   states:Object.fromEntries(STATE_NAMES.map(name=>[name,{start:baseline?.[name]??null,end:before?.states?.[name]??null}])),
   events:report.events.map(e=>e.summary),arrivals:arrivals.filter(row=>within(row.from)).length,
   departures:departures.filter(row=>within(row.until)).length,
   classGrades:published&&t.results?.length?t.results.filter(x=>x.classId===r?.homeClassId).length:null};
 });
 const markers=[];
 const started=world.extensions[REVIEW_KEY]?.at?.date;
 if(started)markers.push({date:started,title:'導師生涯開始'});
 for(const h of history){
  if(h.type==='academic-opening')markers.push({date:h.at.date,title:'升學年・班級進入下一階段'});
 }
 for(const row of departures)markers.push({date:row.until,title:'本班學生離班'});
 for(const row of arrivals)markers.push({date:row.from,title:'本班學生入班'});
 for(const t of Object.values(academic.terms))for(const a of t.assessments.filter(x=>x.round!==0)){
  const journal=history.find(h=>h.type==='academic'&&h.data.input?.termId===t.termId&&h.data.input?.action==='assess'&&h.data.input?.round===a.round);
  if(journal)markers.push({date:journal.at.date,title:t.grade===3&&t.assessmentPolicy&&a.round===2?'畢業考':'完成正式段考'});
 }
 if(career)markers.push({date:career.at?.date??now,title:'三年導師任期結束'});
 const archive=readHomeCompletionArchive(world);
 const album=projectCompletionAlbum(archive,r,release,career,summer,now);
 return {stages,markers:markers.sort((a,b)=>a.date.localeCompare(b.date)),date:now,season:seasonForDate(now),album,
  stage:careerSlotStage({completed:!!career,graduationStage:summer?.stage,summerNextId:summer?.next?.id}),
  terminal:projectCompletionRating(career)};
}
/** Join the frozen class membership and public receipts by durable student ID. */
export function projectCompletionAlbum(archive,registry,release,career,summer,at){
 if(!archive)return null;
 const seats=seatNumbers(registry,archive.data.classId);
 return archive.data.outcomes.map(o=>{
  const id=o.personId,student=release?.students[id],validOffers=student?.offers.filter(x=>x.publishedAt&&x.publishedAt<=at)??[];
  const accepted=student?.confirmed&&validOffers.find(x=>x.id===student.confirmed.offerId);
  const destination=readStudentCareerDestination(career,summer,id)??(accepted?{...accepted,status:'confirmed'}:null);
  return {id,name:registry.profiles[id]?.displayName??'班級成員',seat:seats.get(id)??null,art:studentArtForActor(registry,id),
   graduate:o.qualification.eligible?'符合畢業資格':o.qualification.certificateEligible?'符合修業證明條件':'尚未符合畢業資格',
   admissions:destination?careerDestinationLabel(destination):(validOffers.length?'已有公開結果，未顯示為確認錄取':null)};
 }).sort((a,b)=>(a.seat??Infinity)-(b.seat??Infinity));
}
/** Both the archived notebook and formal ending project the same frozen receipt. */
export function projectCompletionRating(career,{withEnding=true}={}){
 if(!career)return null;
 return {date:career.at?.date,status:career.rating.status,score:career.rating.score,grade:career.rating.grade,
  breakdown:career.ratingBreakdown?Object.entries(PHASE20_RATING_WEIGHTS).map(([key,w],i)=>({
   label:['教師專業能力','教師身心狀態','班級經營成果','師生與親師關係'][i],
   score:career.ratingBreakdown.components[key],weight:Math.round(w*100)})):null,
  ending:withEnding?career.ending?.text??'':''};
}
export function renderCompletionSummary(completion,{graduationStage,summerNextId}={}){
 const status=careerSlotStage({completed:true,graduationStage,summerNextId});
 const years=completion?.years&&completion.years!==3?completion.years+'年':'三年';
 const grade=completion?.rating,statusLine=completion?.at?.date?'完成於 '+completion.at.date+'。':'';
 const result=status.readOnly&&grade?'<p>'+esc(grade.status==='pending'?'三年總評尚未開放':grade.grade??'證據不足，未評等')+
  (grade.score===null?'':'・'+esc(displayPlayerValue(grade.score)))+'</p>':'';
 return '<h3>'+esc(years)+'任期完成</h3>'+result+'<p>'+esc(statusLine+status.status)+'。</p>';
}
const btn=(title,action,pressed)=>'<button type="button" data-action="'+esc(action)+'"'+(pressed===undefined?'':' aria-pressed="'+String(pressed)+'"')+'>'+esc(title)+'</button>';
const changeRows=table=>Object.entries(table??{}).map(([name,{start,end}])=>{
 const p=playerValueComparison(name,start,end);
 return '<li>'+esc(name)+'：'+esc(p.start)+' → '+esc(p.end)+'（'+esc(p.delta)+'）</li>';
}).join('');
export function renderPhase20RatingCard(t){
 return !t?'<p>三年任期尚未結束。正式總評於終局後提供。</p>':
   '<article class="phase20-rating"><p>三年導師任期・'+esc(t.date)+'</p><h4>三年總評</h4>'+
   '<p>總分：'+score(t.score)+'　等第：'+esc(t.grade)+'</p>'+
   (t.status==='pending'?'<p>部分分項及等第尚未校準，不顯示虛構評分。</p>':'')+
   (t.breakdown?'<dl>'+t.breakdown.map(p=>'<dt>'+esc(p.label)+(Number.isFinite(p.weight)?'（'+score(p.weight)+'%）':'')+'</dt><dd>'+score(p.score)+'</dd>').join('')+'</dl>':'')+
   '<p class="phase20-ending">'+esc(t.ending)+'</p></article>';
}
export function renderPhase20Career(data,{stageIndex=null,mode='timeline',albumId=null}={}){
 if(!data)return '<p>正在查閱正式生涯歷程。</p>';
 const lastCompleted=data.stages.findLastIndex(s=>s.status==='已完成');
 const current=data.stages.findIndex(s=>s.status==='進行中');
 const index=stageIndex??(lastCompleted>=0?lastCompleted:current>=0?current:0);
 const stage=data.stages[index];
 const header='<h3>生涯回顧</h3>'+(data.stage?'<p>'+esc(data.stage.status)+'</p>':'')+'<div class="roster-controls">'+
  btn('六學期歷程','notebook-career-mode:timeline',mode==='timeline')+
  btn('畢業紀念冊','notebook-career-mode:album',mode==='album')+
  btn('三年總評','notebook-career-mode:rating',mode==='rating')+'</div>';
 let body='';
 if(mode==='album'){
  const selected=data.album?.find(row=>row.id===albumId);
  const enlarged=selected?.art?'<figure class="notebook-student-portrait phase20-album-preview"><figcaption>'+esc(selected.name)+'</figcaption><canvas data-story-portrait="'+esc(selected.art)+'" data-expression="calm" data-story-wear="uniform-'+data.season+'" width="800" height="800" role="img" aria-label="'+esc(selected.name)+'的立繪"></canvas></figure>':'';
  body=!data.album?'<p>正式任期結束並封存班級後，才可打開畢業紀念冊。</p>':
   '<div class="notebook-album-spread"><header><p class="notebook-eyebrow">留在這一屆的名字</p><h4>畢業紀念冊</h4><p>'+data.album.length+' 位結屆學生的正式紀錄</p></header>'+enlarged+'<ul class="roster-list roster-list--cards phase20-album">'+data.album.map(p=>'<li>'+
    (p.art?'<canvas data-phase20-lazy-portrait data-story-portrait="'+esc(p.art)+'" data-story-wear="uniform-'+data.season+'" data-expression="calm" width="240" height="240" aria-hidden="true"></canvas>':'')+
    '<button type="button" class="roster-card-person" data-action="notebook-album-person:'+esc(p.id)+'">'+seatNameMarkup(p.seat,p.name,{stacked:true})+'</button>'+'<span>'+esc(p.graduate)+'</span><small>'+esc(p.admissions??'未載有確認升學結果')+'</small></li>').join('')+'</ul></div>';
 }else if(mode==='rating'){
  const t=data.terminal;
  body=renderPhase20RatingCard(t);
 }else{
  body='<nav class="phase20-career__terms notebook-journey" aria-label="六學期時間軸">'+data.stages.map((s,i)=>{
   const state=s.status==='已完成'?'completed':s.status==='進行中'?'current':s.status==='未開始'?'pending':'unavailable';
   return '<button type="button" class="notebook-journey__step" data-stage-state="'+state+'" data-action="notebook-career-stage:'+i+'" aria-pressed="'+(index===i)+'"><span class="notebook-journey__number" aria-hidden="true">'+(i+1)+'</span>'+labelParts(s.title,s.status)+'</button>';
  }).join('')+'</nav>'+
   (stage?.status==='已完成'?'<article class="notebook-term-hero"><p class="notebook-eyebrow">這一學期的足跡</p><h4>'+esc(stage.title)+'</h4><time datetime="'+esc(stage.date)+'">'+esc(stage.date)+'</time><p class="notebook-term-summary">'+esc(stage.summary)+'</p>'+
    '<section class="notebook-term-events"><h5>已知重要事件</h5>'+(stage.events.length?'<ul>'+stage.events.map(label=>'<li>'+esc(label)+'</li>').join('')+'</ul>':'<p>本學期未保存代表事件。</p>')+'</section>'+
    '<details class="notebook-original-detail"><summary>查看完整學期比較</summary><div class="phase20-split"><div><h5>六能力</h5><ul>'+changeRows(stage.abilities)+'</ul></div><div><h5>四狀態</h5><ul>'+changeRows(stage.states)+'</ul></div></div>'+
    '<p>正式學業紀錄：'+(stage.classGrades===null?'尚無已公布結果':stage.classGrades+' 位學生')+
    '；轉入 '+stage.arrivals+' 人、轉出 '+stage.departures+' 人。</p></details></article>':
    '<article class="notebook-term-hero notebook-empty-state"><h4>'+esc(stage?.title??'六學期歷程')+'</h4><p>'+esc(stage?.status==='進行中'?'這一學期正在進行，正式回顧尚未結算。':stage?.status==='無正式回顧'?'這一學期沒有已保存的正式回顧。':'本學期尚未完成，沒有已結算回顧可查閱。')+'</p></article>')+
   '<section class="notebook-milestones"><h4>重要里程碑</h4>'+(data.markers.length?'<ol>'+data.markers.map(x=>'<li><time datetime="'+esc(x.date)+'">'+esc(x.date)+'</time><span>'+esc(x.title)+'</span></li>').join('')+'</ol>':'<p>尚無已保存的里程碑。</p>')+'</section>';
 }
 return '<section class="phase20-career">'+header+body+'</section>';
}
