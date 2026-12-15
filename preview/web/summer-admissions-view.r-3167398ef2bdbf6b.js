import {EIGHT_CAMPUS_POLICY,competitionLabel} from "../src/runtime/academics.r-3167398ef2bdbf6b.js";
import {admissionProgrammeLabel,earlierAdmissionLabel,fictionalProgrammeLabel} from "../src/runtime/academics.r-3167398ef2bdbf6b.js";
/** Only published institutional information. No student decisions are
 * rendered as player choices and no outcome is inferred from the calendar. */
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nextLabels={
 'ast-sitting-1':'處理分科測驗第一日',
 'ast-sitting-2':'處理分科測驗第二日',
 'ast-score-release':'查看分科成績公布',
 'distribution-preferences-close':'查閱志願登記結果',
 'distribution-result-release':'查看分發放榜',
 'distribution-confirmation':'查看確認錄取紀錄',
 'vacancy-preferences-close':'查閱缺額補錄志願',
 'vacancy-result-release':'查看缺額補錄放榜',
 'vacancy-confirmation':'查看補錄確認結果',
 'final-score-release':'查看最後成績分發',
 'final-score-confirmation':'查看最後分發確認紀錄',
 'ordinary-final-preferences':'查看普通校系末段志願',
 'ordinary-final-release':'查看普通校系末段放榜',
 'ordinary-final-confirmation':'查看普通校系末段確認',
 'final-score-one-seat-release':'查看單席補強結果',
 'final-score-one-seat-confirmation':'查看單席補強確認',
};
const statusLabels={offered:'已放榜，待確認',confirmed:'已確認錄取',declined:'已記錄放棄此席位，仍待其他合法管道',
 'not-placed':'未獲分發，仍待其他合法管道','not-submitted':'無有效志願收據',
 'no-eligible-vacancy':'沒有符合原資格及志願的缺額，去向仍待處理',
 'no-eligible-programme':'已檢核志願，暫無符合採計條件的校系'};
const finalStatusLabels={
 offered:'已分發，待確認',confirmed:'已確認錄取',
 'no-seat':'符合資格，但本輪席次不足；不列為就業',
 'no-compatible-reserve-model':'符合既有校系資格，但本輪未開相容名額；不列為就業',
 'credential-ineligible':'已核對學力資格，無法分發',
 'no-compatible-programme':'按正式採科及志願核對，無可分發校系',
 'no-verified-compatible-route':'沒有可核對的相容校系及志願，不是席次用盡',
 'missing-record':'缺正式紀錄，不能判定去向',
 'missing-direction':'缺正式學群或志願方向，不能判定去向',
 'missing-catalogue':'缺可核對的校系資料，不能判定去向',
};
const barriers={'no-entrance-profile':'缺升學紀錄','no-valid-registration':'沒有有效分科報名，仍待合法升學程序','credential-not-established':'學力資格尚未建立',
 'june-subject-choice-unverified':'缺分科報名收據','prior-confirmation-not-cleared':'先前確認尚未釐清',
 'student-declined-subject-exam':'本人未選填分科，保留其他本人志願',
 'no-eligible-programme':'暫無合格校系','no-eligible-subject-route':'已送件檢核，暫無合格考科管道','missing-official-gsat':'已檢核送件，但缺正式學測成績'};
const finite=n=>Number.isFinite(n)?String(n):'—';
const routes={stars:'繁星推薦',stars8:'繁星推薦第八學群',application:'一般申請',technical:'四技申請',
 special:'特殊選才',distribution:'分發入學',vacancy:'缺額補錄','final-score':'最後成績分發',
 'final-score-one-seat':'單席補強','ordinary-final':'普通校系末段管道'};
const examPending=new Set(['july-subject-exam','subject-registration','verified-subject-choice']);
const resolvedPathPending=new Set(['no-eligible-subject-route','alternative-route-counselling','next-year-exam-planning']);
/** Display chronology only. A published exam is not an admission result. */
export function currentCareerPending(pending=[],destination=null,ast=null){
 const terminal=['confirmed','employment','not-enrolled'].includes(destination?.status);
 const announced=terminal||destination?.status==='published';
 return pending.filter(x=>!((announced||ast)&&examPending.has(x))&&
  !(announced&&x==='august-distribution')&&!(terminal&&resolvedPathPending.has(x)));
}
export function careerDestinationLabel(row,programmeName=careerProgrammeLabel){
 if(row?.status==='confirmed'||row?.status==='published')return [
  routes[row.route]??'正式升學管道',
  row.programmeDisplayLabel??programmeName(row.programmeId,row.programmeBinding,row.route),
 ].join('・')+(row.status==='confirmed'?'（已確認）':'（已放榜，待確認）');
 if(row?.status==='employment')return '畢業後直接就業';
 if(row?.status==='not-enrolled')return '就業流向（未取得合法升學結果，非自主就業）';
 if(row?.status==='outside-class')return '未列於本班結屆紀錄';
 return '尚待正式升學結果';
}
/** Count exactly one public destination per original roster identity. The
 * employment flow includes a verified non-enrollment, not a pending offer.
 * Keep direct employment and non-enrollment separate for the displayed detail. */
export function summarizeCareerDestinations(rows){
 const priority={pending:0,'not-enrolled':1,employment:2,confirmed:3};
 const byId=new Map(),outside=new Set();
 for(const {id,status} of rows){
  if(typeof id!=='string'||!id)continue;
  if(status==='outside-class'){outside.add(id);continue;}
  const resolved=Object.hasOwn(priority,status)?status:'pending';
  if(!byId.has(id)||priority[resolved]>priority[byId.get(id)])byId.set(id,resolved);
 }
 const result={roster:0,confirmed:0,employment:0,directEmployment:0,notEnrolled:0,pending:0};
 for(const [id,status] of byId){
  if(outside.has(id))continue;
  result.roster++;
  if(status==='employment')result.directEmployment++;
  else if(status==='not-enrolled')result.notEnrolled++;
  else result[status]++;
 }
 result.employment=result.directEmployment+result.notEnrolled;
 return result;
}
export function careerProgrammeLabel(id,binding,route){
 return fictionalProgrammeLabel(binding)??(['stars','stars8','application','special','technical'].includes(route)
  ?earlierAdmissionLabel(id,route):admissionProgrammeLabel(id));
}
/** Prefer frozen June confirmation over later lanes. Only public receipt projections are accepted. */
export function readStudentCareerDestination(completion,state,id){
 const prior=completion?.postCareerPlacements?.find(x=>x.personId===id);
 const p=prior?.placement;
 if(prior?.flow==='education'&&p?.source==='confirmed-offer'&&p.programmeId){
  const programmeDisplayLabel=state?.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?competitionLabel(p.programmeBinding):null;
  return {status:'confirmed',programmeId:p.programmeId,programmeBinding:p.programmeBinding,route:p.route,
   ...(programmeDisplayLabel?{programmeDisplayLabel}:{})};
 }
 if(prior?.flow==='employment')return {status:'employment'};
 return readStudentSummerDestination(state,id);
}
export function readPublishedSubjectResult(state,id){
 const row=state?.publication?.[id];
 return row?.published===true&&row.date<=state.date?row:null;
}
export function renderSummerAdmissions(state,{studentName=()=>null,programmeName=id=>id,readOnly=false,completion=null,students=[]}={}){
 if(!state)return '';
 const namedLabel=b=>(state.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?competitionLabel(b):null)??fictionalProgrammeLabel(b);
 const name=id=>esc(studentName(id)??'學生');
 const section='<section class="summer-admissions" aria-label="暑期升學紀錄"><h4>暑期升學紀錄</h4>'+
  '<p>教師任期於 2029-06-29 結束。學生自行提交；導師只查看正式紀錄。</p>';
 const published=state.publication?Object.entries(state.publication).flatMap(([id,row])=>readPublishedSubjectResult(state,id)?
  ['<li>'+name(id)+'<ul>'+Object.entries(row.subjects).map(([subject,mark])=>
   '<li>'+esc(subject)+'：'+finite(mark.raw)+' 分／'+finite(mark.grade)+' 級分'+(mark.status==='absent'?'（缺考）':'')+'</li>').join('')+'</ul></li>']:[]):[];
 const scores=published.length?'<details><summary>已公布分科成績</summary><ul>'+published.join('')+'</ul></details>':'';
 const confirmations=new Map((state.confirmation??[]).map(row=>[row.personId,row]));
 const preferences=state.preferences?.length?'<details><summary>已登記的學生志願</summary><ul>'+state.preferences.map(row=>
  '<li>'+name(row.personId)+'：'+row.preferences.map(id=>esc(namedLabel(row.programmeBindings?.[id])??programmeName(id))).join('、')+'</li>'
 ).join('')+'</ul></details>':'';
 const outcomes=state.outcomes?.length?'<details open><summary>分發與確認結果</summary><ul>'+state.outcomes.map(row=>{
  const confirm=confirmations.get(row.personId);
  return '<li>'+name(row.personId)+'：'+(row.programmeId?esc(namedLabel(row.programmeBinding)??programmeName(row.programmeId))+'・':'')+
   esc(statusLabels[confirm?.status??row.status]??'尚待正式紀錄')+'</li>';
 }).join('')+'</ul></details>':'';
 const vacancy=state.vacancy;
 const vacancyChoices=vacancy?.preferences?.length?'<ul>'+vacancy.preferences.map(row=>
  '<li>'+name(row.personId)+'：'+row.preferences.map(id=>esc(namedLabel(row.programmeBindings?.[id])??programmeName(id))).join('、')+'</li>').join('')+'</ul>':'';
 const vacancyOutcomes=vacancy?.outcomes?.length?'<ul>'+vacancy.outcomes.map(row=>{
  const confirmed=vacancy.confirmation?.find(x=>x.personId===row.personId);
  return '<li>'+name(row.personId)+'：'+(row.programmeId?esc(namedLabel(row.programmeBinding)??programmeName(row.programmeId))+'・':'')+
   esc(statusLabels[confirmed?.status??row.status]??'尚待正式紀錄')+'</li>';
 }).join('')+'</ul>':'';
 const vacancyDetails=vacancy?'<details open><summary>缺額補錄</summary><p>8/16～18 收件、8/20 放榜、8/22 確認。</p>'+
  (vacancyChoices||'<p>沒有符合條件的缺額志願。</p>')+vacancyOutcomes+
  (vacancy.closed?'<p>缺額補錄已結束；結果以本輪及後續確認紀錄為準。</p>':'')+'</details>':'';
 const finalRound=state.finalScore,extra=state.oneSeat,ordinary=state.ordinary;
 const finalResults=finalRound?'<details open><summary>最後成績分發</summary>'+
  (finalRound.outcomes.length?'<ul>'+finalRound.outcomes.map(row=>{
   const disposition=finalRound.dispositions?.find(d=>d.personId===row.personId);
   const confirmedOrdinary=ordinary?.confirmation?.some(x=>x.personId===row.personId);
   const label=confirmedOrdinary?'已由普通校系末段管道確認':extra?.personId===row.personId?
    (extra.confirmation?'原輪席次不足；已由單席補強確認':'原輪席次不足；已有單席補強結果，待確認'):
    finalStatusLabels[disposition?.status==='confirmed'?'confirmed':disposition?.reason??row.status];
   return '<li>'+name(row.personId)+'：'+(row.programmeId?esc(namedLabel(row.programmeBinding)??programmeName(row.programmeId))+'・':'')+
    esc(label??'尚缺正式結果')+'</li>';
  }).join('')+'</ul>':'<p>本輪無須分發學生。</p>')+
  (finalRound.dispositions?.some(r=>r.status==='requires-resolution'&&!(extra?.confirmation&&extra.personId===r.personId)&&!ordinary?.confirmation?.some(x=>x.personId===r.personId))?'<p>本輪已完成。名額不足或缺正式資料的去向尚未封存，不會自動轉成就業。</p>':'')+'</details>':'';
 const extraSummary=extra?'<p>單席補強：'+name(extra.personId)+'・'+
  esc(namedLabel(extra.programmeBinding)??programmeName(extra.programmeId))+
  (extra.confirmation?'（已確認錄取）':'（待確認）')+'</p>':'';
 const ordinaryName=id=>{
  const [universityId,departmentId]=id.split('/');
  return namedLabel({universityId,departmentId})??programmeName(id);
 };
 const ordinaryChoices=ordinary?.submissions?.length?'<details><summary>本人送出的相容校系志願</summary><ul>'+
  ordinary.submissions.map(r=>'<li>'+name(r.personId)+'：'+r.choices.map(id=>esc(ordinaryName(id))).join('、')+'</li>').join('')+'</ul></details>':'';
 const ordinaryDetails=ordinary?'<details open><summary>普通校系末段管道</summary>'+ordinaryChoices+
  (ordinary.offers?'<ul>'+ordinary.offers.map(o=>'<li>'+name(o.personId)+'：'+esc(namedLabel(o.programmeBinding)??programmeName(o.programmeId))+
   (ordinary.confirmation?.some(c=>c.personId===o.personId)?'（已確認錄取）':'（待確認）')+'</li>').join('')+'</ul>':
   '<p>已核對學生本人志願，等候放榜。</p>')+'</details>':'';
 const stillUnresolved=state.unresolved?.filter(row=>!finalRound?.dispositions?.some(r=>r.personId===row.personId))??[];
 const pending=stillUnresolved.length?'<details><summary>待補正式紀錄（'+stillUnresolved.length+' 人）</summary><ul>'+
  stillUnresolved.map(row=>'<li>'+name(row.personId)+'：'+esc(barriers[row.reason]??'尚待合法升學程序')+'</li>').join('')+'</ul></details>':'';
 const next=state.stage==='sealed'?'<p>完整生涯已封存，這個存檔槽為唯讀。</p>':state.next?.id==='seal'?'<p>正式升學程序已完成。請接續閱讀結局，最後在三年總評封存生涯。</p>':state.next&&Object.hasOwn(nextLabels,state.next.id)&&!readOnly?
  '<p><time datetime="'+esc(state.next.date)+'">'+esc(state.next.date)+'</time> '+
   '<button type="button" data-action="summer-advance:'+esc(state.next.id)+'">'+nextLabels[state.next.id]+'</button></p>':
   '<p>升學後續尚未封存。未取得合法錄取或確認者保持待處理。</p>';
 const destinations=students.flatMap(id=>{
  const row=readStudentCareerDestination(completion,state,id);
  return row?['<li>'+name(id)+'：'+esc(careerDestinationLabel(row))+'</li>']:[];
 });
 const destinationsView=destinations.length?'<details><summary>目前正式去向</summary><ul>'+destinations.join('')+'</ul></details>':'';
 return section+destinationsView+scores+preferences+outcomes+vacancyDetails+finalResults+extraSummary+ordinaryDetails+pending+next+'</section>';
}

/** Shared projection of the same verified v3 lane for all player surfaces. */
export function readStudentSummerDestination(state,id){
 const labelled=b=>state?.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?{programmeDisplayLabel:competitionLabel(b)}:{};
 const ordinaryOffer=state?.ordinary?.offers?.find(x=>x.personId===id);
 if(ordinaryOffer){
  const choice={programmeId:ordinaryOffer.programmeId,programmeBinding:ordinaryOffer.programmeBinding,...labelled(ordinaryOffer.programmeBinding),route:'ordinary-final'};
  const confirmation=state.ordinary.confirmation?.find(x=>x.personId===id);
  if(confirmation?.status==='confirmed'&&confirmation.evidenceId)return {status:'confirmed',...choice};
  if(!confirmation)return {status:'published',...choice};
 }
 const extra=state?.oneSeat;
 if(extra?.personId===id){
  const choice={programmeId:extra.programmeId,programmeBinding:extra.programmeBinding,...labelled(extra.programmeBinding),route:'final-score-one-seat'};
  if(!extra.confirmation)return {status:'published',...choice};
  if(extra.confirmation.status==='confirmed'&&extra.confirmation.evidenceId)return {status:'confirmed',...choice};
 }
 const finalDisposition=state?.finalScore?.dispositions?.find(x=>x.personId===id);
 if(finalDisposition?.status==='not-enrolled'&&finalDisposition.evidenceId)
  return {status:'not-enrolled',reason:finalDisposition.reason};
 if(finalDisposition?.status==='requires-resolution')return null;
 const finalOffer=state?.finalScore?.outcomes?.find(x=>x.personId===id&&x.status==='offered');
 if(finalOffer){
  const choice={programmeId:finalOffer.programmeId,programmeBinding:finalOffer.programmeBinding,...labelled(finalOffer.programmeBinding),route:'final-score'};
  if(finalDisposition?.status==='confirmed'&&finalDisposition.programmeId===finalOffer.programmeId&&finalDisposition.evidenceId)return {status:'confirmed',...choice};
  if(!finalDisposition)return {status:'published',...choice};
 }
 const backupOffer=state?.vacancy?.outcomes?.find(x=>x.personId===id&&x.status==='offered');
 const offered=backupOffer??state?.outcomes?.find(x=>x.personId===id&&x.status==='offered');
 const disposition=(backupOffer?state?.vacancy?.confirmation:state?.confirmation)?.find(x=>x.personId===id);
 if(offered?.programmeId){
  const choice={programmeId:offered.programmeId,programmeBinding:offered.programmeBinding,...labelled(offered.programmeBinding),route:backupOffer?'vacancy':'distribution'};
  if(disposition?.status==='confirmed'&&disposition.programmeId===offered.programmeId&&disposition.evidenceId)
   return {status:'confirmed',...choice};
  if(!disposition)return {status:'published',...choice};
 }
 if(state?.excluded?.some(x=>x.personId===id&&x.reason==='employment'))return {status:'employment'};
 return null;
}
