import {careerDestinationLabel,currentCareerPending,readPublishedSubjectResult,readStudentCareerDestination} from "./summer-admissions-view.r-aeb9187944b9c4de.js";
import {careerResult} from "../src/runtime/career.r-aeb9187944b9c4de.js";
import {labelParts} from "./ui-label.r-2e067b9b1711157f.js";
import {seatNameMarkup} from './seat-label.js';
import {projectClassAdmissions,projectClassSummary} from "../src/runtime/notebook-class-summary.r-aeb9187944b9c4de.js";
import {projectPublishedAssessments} from "../src/runtime/notebook-assessment.r-aeb9187944b9c4de.js";
import {renderAcademicIndividual} from "./phase20-academics.r-aeb9187944b9c4de.js";
import {readAssessmentWeights} from "../src/runtime/academics.r-aeb9187944b9c4de.js";
/** Phase 14-D: display-only projection of official homeroom transcripts and qualification. */
import {notebookRoster,notebookRosterFromStoredWorld} from "./notebook-roster.r-aeb9187944b9c4de.js";
import {requireDurablyValidatedWorld} from "../src/storage/indexeddb.r-aeb9187944b9c4de.js";
import {academicState,readGradesFromProjection,readAcademicQualification,readAdmissions,retainedCheckedAcademicProjection} from "../src/runtime/academics.r-aeb9187944b9c4de.js";
import {semester,assessmentCalendar,examSchedule} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {addDays} from '../src/calendar/civil.js';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=value=>typeof value==='number'&&Number.isFinite(value)?String(value):'—';
const semesterLabel=id=>{const match=/^(\d{4}):(autumn|spring)$/.exec(id);return match?`${Number(match[1])-(match[2]==='spring'?1:0)}學年度${match[2]==='autumn'?'上':'下'}學期`:id;};
const statusLabel={graduation:'符合畢業條件','completion-certificate':'符合修業證明條件',incomplete:'尚未符合畢業條件'};
const reasonLabel={'study-period':'修業期間尚未完成','required-study-load':'修課學分不足','unattended-compulsory':'尚有未修必修課程','total-credits':'取得學分不足','required-credits':'必修學分不足','elective-credits':'選修學分不足',conduct:'獎懲條件未符合','chinese-study-load':'國文修課時數不足','foreign-language-study-load':'外語修課時數不足','practical-study-load':'實作課程時數不足'};
/** Use the publication date assigned to each exam by the calendar. */
export function isExamScorePublished(termId,grade,round,viewDate,version){
 if(![1,2,3].includes(round))throw new RangeError('Invalid exam round');
 const publication=assessmentCalendar(termId,grade,version).examPublications.find(e=>e.round===round);
 if(!publication)throw new RangeError('Invalid exam round for term policy');
 return viewDate>=publication.date;
}
export function isSemesterResultPublished(termId,viewDate,grade=1,version){
 return viewDate>=addDays(assessmentCalendar(termId,grade,version).ordinaryAssessmentDates.at(-1),1);
}
export function projectNotebookAcademics(world,studentId=null,termId=null,options={}){
 return projectAcademics(world,notebookRoster(world),academicState(world),studentId,termId,options);
}
// The Worker holds only one read owner and drops it on slot/token change or idle
// expiry. A weak key ties this detached, lazy replay to the exact owner lifetime.
const academicsByOwner=new WeakMap();
// Only formal Worker projection consumers use this exact, read-only replay.
// Its weak owner is the already validated world; nothing survives its release
// except the explicitly bounded presentation context built below.
export function academicReplayForStoredNotebook(world){
 requireDurablyValidatedWorld(world);
 let academic=academicsByOwner.get(world);
 if(!academic){academic=retainedCheckedAcademicProjection(world)??academicState(world);academicsByOwner.set(world,academic);}
 return academic;
}
export function projectNotebookAcademicsFromStoredWorld(world,studentId=null,termId=null,options={}){
 const academic=academicReplayForStoredNotebook(world);
 return structuredClone(projectAcademics(world,notebookRosterFromStoredWorld(world),academic,studentId,termId,options));
}
// Build an isolated read context from the strict storage reader, not a
// reduced world that could ever enter the validator or transaction engine.
// See projectAcademics and its published ranking/qualification helpers.
export function storedAcademicReadingContext(world,summer){
 const academic=academicReplayForStoredNotebook(world);
 const registry=world.numeric.evolution.world.registry;
 const plan=world.extensions['teacher-hell/world'].plan;
 const terms=Object.fromEntries(Object.entries(academic.terms).map(([id,t])=>[id,{
  termId:t.termId,year:t.year,grade:t.grade,closed:t.closed,assessmentPolicy:t.assessmentPolicy,
  completeRecords:t.completeRecords,publishedAt:t.publishedAt,studyCompletedAt:t.studyCompletedAt,
  assessments:t.assessments,results:t.results,review:t.review?{outcomes:t.review.outcomes}:t.review,
  rows:t.rows.map(({id,classId,courses})=>({id,classId,courses}))
 }]));
 return JSON.stringify({
  // Narrow registry/date input for the existing qualification, rankings and
  // roster helpers. No journal, opening, RNG, operation or mutable play state.
  context:{position:{date:world.position.date},extensions:{'teacher-hell/world':{plan:{startYear:plan.startYear,calendarVersion:plan.calendarVersion}}},
   numeric:{evolution:{world:{registry}}}},
  roster:notebookRosterFromStoredWorld(world),
  academic:{terms,version:academic.version,entrance:academic.entrance,admissions:academic.admissions,
   recognized:academic.recognized,supplements:academic.supplements,conduct:academic.conduct},
  completion:careerResult(world)?.data?.postCareerPlacements?{postCareerPlacements:careerResult(world).data.postCareerPlacements}:null,
  summer
 });
}
export function projectStoredAcademicReading(encoded,studentId=null,termId=null,summary=false){
 // Thousands of anonymous assessment rows inflate the retained object graph.
 // Decode this bounded, in-process projection only, never the v3 envelope.
 const context=JSON.parse(encoded);
 return projectAcademics(context.context,context.roster,context.academic,studentId,termId,
  {player:!summary,summary,summer:context.summer},context.completion);
}
function projectAcademics(world,roster,academic,studentId,termId,{player=false,summer=null,summary=false}={},completion=careerResult(world)?.data){
 const destinationFor=(state,id)=>readStudentCareerDestination(completion,state,id);
 const students=(roster?.students??[]).map(({id,name,seatNo})=>({id,name,seatNo:seatNo??null})).sort((a,b)=>(a.seatNo??Infinity)-(b.seatNo??Infinity));
 const calendarVersion=world.extensions['teacher-hell/world'].plan.calendarVersion;
 const released=t=>!t.closed||(t.assessmentPolicy?!!t.publishedAt:isSemesterResultPublished(t.termId,world.position.date,t.grade,calendarVersion));
 if(summary){
  const exams=projectClassSummary({world,academic,students,summer});
  const studentsWithHistory=[...new Map([...students,...exams.flatMap(exam=>exam.rows.map(({id,name,seatNo})=>({id,name,seatNo})))].map(s=>[s.id,s])).values()];
  return {exams,students:studentsWithHistory,publicSummary:publicSummary(null),admissions:projectClassAdmissions({academic,students,now:world.position.date,summer,readSummerDestination:destinationFor})};
 }
 const registry=world.numeric.evolution.world.registry;
 if(studentId&&!students.some(s=>s.id===studentId)&&registry?.profiles?.[studentId]&&
  Object.values(academic.terms).some(t=>t.rows.some(r=>r.id===studentId&&r.classId===registry.homeClassId))){
  const historical=projectClassSummary({world,academic,students,summer}).flatMap(exam=>exam.rows).find(r=>r.id===studentId);
  if(historical)students.push({id:historical.id,name:historical.name,seatNo:historical.seatNo});
 }
 const selected=studentId===null?null:students.find(s=>s.id===studentId);
 if(studentId!==null&&!selected)throw new RangeError('Unknown homeroom student');
 const terms=Object.values(academic.terms).filter(t=>t.rows.some(r=>r.id===studentId)||studentId===null)
  .map(t=>({id:t.termId,label:semesterLabel(t.termId),closed:!!t.closed,assessments:t.assessments.length}))
  .sort((a,b)=>semester(a.id).start.localeCompare(semester(b.id).start));
 const chosen=selected?(termId===null?terms.at(-1)?.id??null:termId):null;
 if(selected&&termId!==null&&!terms.some(t=>t.id===termId))throw new RangeError('Unknown student term');
 const term=terms.find(t=>t.id===chosen)??null;
 const transcript=selected&&term?readGradesFromProjection(world,selected.id,term.id,academic):null;
 const actual=term&&academic.terms[term.id],finalReleased=!actual||released(actual);
 const pendingAny=Object.values(academic.terms).some(t=>t.rows.some(r=>r.id===studentId)&&!released(t));
 const visibleRound=round=>round===0?finalReleased:isExamScorePublished(term.id,academic.terms[term.id].grade,round,world.position.date,calendarVersion);
 // The official graduation query is a projection, never a student status write.
 const qualification=selected?readAcademicQualification(world,selected.id,academic):null,reviewed=selected?Object.values(academic.terms).flatMap(t=>t.review?.outcomes??[]).find(o=>o.personId===selected.id):null;
 function publicSummary(selected){
  const incoming=readAdmissions(world,null,academic),ids=new Set(students.map(x=>x.id));
  const mockMap=new Map();
  for(const person of Object.values(incoming?.students??{})){
   if(!ids.has(person.personId))continue;
   for(const mock of person.mocks??[]){
    if(mock.date>world.position.date||!Number.isFinite(mock.score))continue;
    const k=mock.date+':'+mock.family,rows=mockMap.get(k)??[];
    rows.push({id:person.personId,score:mock.score});mockMap.set(k,rows);
   }
  }
  const final=Object.values(academic.terms).find(t=>t.grade===3&&t.termId.endsWith(':spring')&&t.closed&&released(t)&&t.review?.outcomes);
  const StudentStatuses=new Map((final?.review?.outcomes??[]).map(o=>[o.personId,o.qualification]));
  return {mocks:[...mockMap].sort(([a],[b])=>a.localeCompare(b)).map(([key,marks])=>{
   const [date,family]=key.split(':');
   const names=new Map(students.map(x=>[x.id,x.name]));
   return {key,date,family,average:marks.reduce((sum,x)=>sum+x.score,0)/marks.length,
    marks:selected?marks.filter(m=>m.id===selected.id).map(m=>({...m,name:selected.name})):marks.map(m=>({...m,name:names.get(m.id)}))};
  }),
  graduation:final?students.map(s=>({name:s.name,
   status:StudentStatuses.get(s.id)?.status??null,reasons:StudentStatuses.get(s.id)?.reasons??[]})):null};
 }
 const finalPath=selected?completion?.postCareerPlacements?.find(x=>x.personId===selected.id)??null:null;
 const summerDestination=selected?destinationFor(summer,selected.id):null;
 return {students,finalPath,ast:selected?readPublishedSubjectResult(summer,selected.id):null,...(summerDestination?{summerDestination}:{}),...(player?{published:projectPublishedAssessments(world,academic,students,studentId),publicSummary:publicSummary(selected)}:{}),legacyEntrance:selected?(academic.admissions??[]).filter(a=>a.personId===selected.id&&a.date<=world.position.date).map(a=>({date:a.date,node:a.node,accepted:a.accepted})):[],entrance:selected?readAdmissions(world,selected.id,academic):null,selectedId:selected?.id??null,terms,selectedTerm:term?.id??null,
  pendingPublication:!!term&&!!term.closed&&!finalReleased,
  transcript:transcript?{
   closed:!!term.closed&&finalReleased,
   weights:!actual.assessmentPolicy&&assessmentCalendar(term.id,actual.grade,calendarVersion).assessmentPolicy?null:readAssessmentWeights(actual.assessmentPolicy),
   examColumns:examSchedule(term.id,actual.grade,calendarVersion).map(e=>({round:e.round,label:e.kind==='graduation-exam'?'畢業考':({1:'一段',2:'二段',3:'三段'})[e.round]})),
   studyComplete:actual.assessmentPolicy?!!actual.studyCompletedAt:null,
   assessments:transcript.assessments.map(a=>({round:a.round,marks:visibleRound(a.round)&&a.marks?{...a.marks}:null})),
   courses:(finalReleased?transcript.semester?.courses??[]:[]).map(c=>({subject:c.subject,mark:c.mark,credits:c.credits,earned:c.completed===false?null:c.earned,required:c.required,creditPending:c.completed===false})),
   planned:transcript.courses.map(c=>({subject:c.subject,credits:c.credits,required:c.required}))
  }:null,
  // Final-day credits and derived qualification may reveal a hidden third exam result.
  pendingRemedies:selected&&finalReleased&&!pendingAny?reviewed?.pendingRemedies??[]:[],
  qualification:qualification&&finalReleased&&!pendingAny?{
   earned:qualification.earned,requiredEarned:qualification.requiredEarned,electiveEarned:qualification.electiveEarned,
   complete:qualification.complete,eligible:qualification.eligible,status:qualification.status,reviewed:!!reviewed||!!roster?.archived,
   reasons:qualification.reasons??[],repeatEligible:qualification.repeatEligible,extensionEligible:qualification.extensionEligible
  }:null};
}
export function renderNotebookAcademics(data){
 if(!data||!Array.isArray(data.students)||!Array.isArray(data.terms))throw new TypeError('Invalid academic notebook data');
 const roster=data.students.map(s=>`<button type="button" data-action="notebook-academic-student:${esc(s.id)}" class="notebook-academic-student roster-card-person${data.selectedId===s.id?' notebook-academic-active':''}" aria-pressed="${data.selectedId===s.id}">${seatNameMarkup(s.seatNo,s.name,{stacked:true})}</button>`).join('');
 const termButtons=data.selectedId?data.terms.map(t=>`<button type="button" data-action="notebook-academic-term:${esc(t.id)}" class="notebook-academic-term${data.selectedTerm===t.id?' notebook-academic-active':''}" aria-pressed="${data.selectedTerm===t.id}">${labelParts(t.label,t.closed?null:'未結算')}</button>`).join(''):'';
 let content='<p>請選擇學生查閱個人成績與學分。</p>';
 if(data.selectedId){
  const student=data.students.find(s=>s.id===data.selectedId);
  const q=data.qualification;
  const credit=q?`<section class="notebook-academic-credits" aria-label="學分與資格"><h4>累積學分及修業狀態</h4><p>已取得學分：${finite(q.earned)}・必修：${finite(q.requiredEarned)}・選修：${finite(q.electiveEarned)}</p><p>${q.reviewed||q.complete?esc(statusLabel[q.status]??(q.eligible?'符合畢業條件':'尚未符合畢業條件')):'尚在學或修業程序未完成，非最終畢業判定'}</p>${(q.reviewed||q.complete)&&!q.eligible&&q.reasons.length?`<p>待完成條件：${q.reasons.map(r=>esc(reasonLabel[r]??'其他正式審查條件')).join('、')}</p>`:''}</section>`:'';
  const p=data.entrance,destination=data.summerDestination;
  const activePending=currentCareerPending(p?.pending,destination,data.ast);
  const routeLabels={special:'特殊選才',stars:'繁星推薦',stars8:'繁星第八類',application:'申請入學',technical:'四技申請','technical-application':'四技申請準備','subject-preparing':'分科準備',work:'就業',exploring:'探索中',planning:'規劃中','vocational-or-other':'技職或其他',other:'其他出路',allocated:'待確認',reconsidering:'重新規劃','retake-planning':'重考規劃'};
  const entranceStatus={registered:'已報名',screened:'通過一階',reviewed:'二階已完成',regular:'正取',waitlist:'備取',rejected:'未錄取',allocated:'分發待確認',confirmed:'已確認',declined:'放棄或不列入志願',withdrawn:'已依法放棄'};
  const exam=p?.gsat;
  const recorded=exam?.registration;
  const registrationLabel=exam?.originalSchool?.resultReceiptId?'原校六科報名及應試已核驗。':'六科已報名。';
  const examSummary=recorded?'<p>學測：'+registrationLabel+(exam.published?'成績已公布。':exam.examEvidenceIncomplete?'舊制考試紀錄未完整，未公布成績。':'尚未公布。')+'</p>'+
   (exam.published&&exam.results?'<div class="notebook-academic-table-wrap"><table class="notebook-academic-table"><caption>正式學測成績</caption><thead><tr><th scope="col">考科</th><th scope="col">原始分數</th><th scope="col">級分</th></tr></thead><tbody>'+
    Object.entries(exam.results).map(([name,mark])=>'<tr><th scope="row">'+esc(name)+'</th><td>'+finite(mark.raw)+'／'+finite(mark.rawMax)+(mark.status==='absent'?'（缺考）':'')+'</td><td>'+finite(mark.grade15)+'</td></tr>').join('')+'</tbody></table></div>':''):
   '<p>學測表現指標（0–100）：'+(exam?.published?finite(exam.score):'尚無已公布成績')+'</p>';
  const ast=data.ast?.published?'<h4>分科測驗</h4><ul>'+Object.entries(data.ast.subjects).map(([name,mark])=>
   '<li>'+esc(name)+'：'+(mark.status==='absent'?'舊制：缺考':finite(mark.raw)+' 分・'+finite(mark.grade)+' 級分')+'</li>').join('')+'</ul>':
   (p?.subject?.registered===true?'<p>分科測驗：尚未公布</p>':'');
  const entrance=p?`<section aria-label="升學已知狀態"><h4>升學進度</h4><p>${esc(destination?careerDestinationLabel(destination):(routeLabels[p.route]??p.route))}${!destination&&p.confirmed?'・已有確認錄取；高中畢業資格另行判定':''}</p>${examSummary}${ast}${p.planningProgrammes?.length?'<p>升學探索：'+p.planningProgrammes.map(c=>esc(c.programmeLabel)).join('；')+'</p>':''}${p.special?.programmeLabel?'<p>特殊選才：'+esc(p.special.programmeLabel)+'</p>':''}${p.stars?.programmeLabel?'<p>繁星推薦：'+esc(p.stars.programmeLabel)+'</p>':''}<p>英聽採計：${esc(p.bestListeningLevel??(p.listening?.published?p.listening.level:'尚無已公布成績'))}</p><p>第一次：${esc(p.listening?.published?p.listening.level:(p.listening?'尚未公布':'無應試紀錄'))}・第二次：${esc(p.listeningSecond?.published?p.listeningSecond.level:(p.listeningSecond?'尚未公布':'無應試紀錄'))}</p><p>模考紀錄：${p.mocks.map(m=>`${esc(m.date)} ${m.family==='gsat'?'學測':'分科'} ${finite(m.score)}`).join('、')||'無'}（不計入學期成績）</p>${p.applications.length?'<p>申請：'+p.applications.map(a=>esc(a.programmeLabel)+'・'+esc(entranceStatus[a.status]??a.status)).join('；')+'</p>':''}${p.offers.length?'<p>'+(destination?'六月前已公布的各管道紀錄：':'已公布結果：')+p.offers.map(o=>esc(o.programmeLabel)+'・'+esc(entranceStatus[o.publishedStatus])+'（'+esc(entranceStatus[o.status])+'）').join('；')+'</p>':''}${activePending.length?'<p>待辦：'+activePending.map(x=>esc(({'july-subject-exam':'七月分科測驗，尚未應試','august-distribution':'八月分發，結果未知','employment-counselling':'就業輔導','next-year-exam-planning':'明年度考試規劃，尚無結果','alternative-route-counselling':'其他出路輔導','subject-registration':'分科報名','verified-subject-choice':'等待學生的正式分科報名紀錄','no-eligible-subject-route':'已檢核送件，暫無合格分科管道'})[x]??x)).join('、')+'</p>':''}</section>`:'';
  const panel=destination?'<section aria-label="結屆後續去向"><h4>結屆後續去向</h4><p>'+esc(careerDestinationLabel(destination))+'</p></section>':
   data.finalPath?.placement?.source==='guaranteed-continuation'?'<p>舊版結局有後續規劃，未記為正式確認錄取。</p>':'';
  const t=data.transcript;
  const examColumns=t?.examColumns??[1,2,3].map(round=>({round,label:({1:'一段',2:'二段',3:'三段'})[round]}));
  const rounds=examColumns.map(e=>t?.assessments.find(a=>a.round===e.round)?.marks??null);
  const regular=t?.assessments.find(a=>a.round===0)?.marks??null;
  const courses=t?.closed?t.courses:t?.planned??[];
  const rows=courses.map(c=>`<tr><th scope="row">${esc(c.subject)}</th><td>${finite(regular?.[c.subject])}</td>${rounds.map(r=>`<td>${r?finite(r[c.subject]):'尚未公布'}</td>`).join('')}<td>${t?.closed?finite(c.mark):'尚未公布'}</td><td>${t?.closed?(c.creditPending?'待修習完成':finite(c.earned)):'—'}／${finite(c.credits)}</td></tr>`).join('');
  content=`<h3>${seatNameMarkup(student?.seatNo,student?.name??'學生')}</h3>${data.pendingPublication?'<p class="notebook-hint">本期成績已計算，尚未完成正式公布。</p>':''}${credit}${data.pendingRemedies?.length?'<p>學業後續：'+data.pendingRemedies.map(r=>esc(r.subject)+'・'+esc(({retake:'重修',makeup:'補考',supplement:'補修'})[r.kind]??r.kind)+' '+finite(r.studiedPeriods)+'／'+finite(r.requiredPeriods)+' 節').join('、')+'</p>':''}${entrance}${panel}${data.legacyEntrance?.length?'<section aria-label="原保存升學階段"><h4>原保存政策的升學階段紀錄</h4>'+data.legacyEntrance.map(a=>'<p>'+esc(a.date)+'・'+esc(({gsat:'學測',stars:'繁星',application:'申請',subject:'分科',other:'其他出路'})[a.node]??'其他階段')+'：原階段判定'+(a.accepted?'達成':'未達成')+'</p>').join('')+'<p>不推定新制錄取或確認。</p></section>':''}<div class="notebook-academic-terms" aria-label="選擇學期">${termButtons}</div>${t?`<p>${t.weights===null?'評量政策待正式校務接續':'正式權重：'+(t.weights??[40,20,20,20]).map(n=>n+'％').join('／')+'（平時／正式考試依序）'}</p><p class="notebook-hint">${t.closed?(t.studyComplete===false?'學期成績已確認；學分仍待實際修習完成及資格審查。':'正式學期成績與已取得學分'):'本學期尚未結算，未提供最終成績或學分判定。'}</p><div class="notebook-academic-table-wrap"><table class="notebook-academic-table"><thead><tr><th>科目</th><th>平時</th>${examColumns.map(e=>`<th>${esc(e.label)}</th>`).join('')}<th>學期</th><th>學分</th></tr></thead><tbody>${rows||'<tr><td colspan="${examColumns.length+4}">尚無已建立課程</td></tr>'}</tbody></table></div>`:'<p>目前尚無正式學期成績紀錄。</p>'}`;
 }
 if(data.published)return '<section class="notebook-academics phase20-academic" aria-label="學業成績與學分">'+
   '<div class="notebook-academic-layout"><div class="notebook-academic-list" aria-label="導師班學生名單">'+roster+
   '</div><div class="notebook-academic-details">'+(data.selectedId?renderAcademicIndividual(data):'')+'<div class="academic-exact-records">'+content+'</div></div></div></section>';
 return `<section class="notebook-academics" aria-label="學業成績與學分"><p class="notebook-hint">資料來源為學校正式學業紀錄；查閱不產生段考、學分或畢業結算。</p><div class="notebook-academic-layout"><div class="notebook-academic-list" aria-label="導師班學生名單">${roster||'<p>尚無可查閱學生。</p>'}</div><div class="notebook-academic-details">${content}</div></div></section>`;
}
