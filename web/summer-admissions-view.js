import {fictionalProgrammeLabel} from '../src/runtime/academics.js';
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
};
const statusLabels={offered:'已放榜，待確認',confirmed:'已確認錄取',declined:'已記錄放棄此席位，仍待其他合法管道',
 'not-placed':'未獲分發，仍待其他合法管道','not-submitted':'無有效志願收據',
 'no-eligible-vacancy':'沒有符合原資格及志願的缺額，去向仍待處理',
 'no-eligible-programme':'已檢核志願，暫無符合採計條件的校系'};
const barriers={'no-entrance-profile':'缺升學紀錄','no-valid-registration':'沒有有效分科報名，仍待合法升學程序','credential-not-established':'學力資格尚未建立',
 'june-subject-choice-unverified':'缺分科報名收據','prior-confirmation-not-cleared':'先前確認尚未釐清',
 'no-eligible-programme':'暫無合格校系','no-eligible-subject-route':'已送件檢核，暫無合格考科管道','missing-official-gsat':'已檢核送件，但缺正式學測成績'};
const finite=n=>Number.isFinite(n)?String(n):'—';
export function renderSummerAdmissions(state,{studentName=()=>null,programmeName=id=>id}={}){
 if(!state)return '';
 const name=id=>esc(studentName(id)??'學生');
 const section='<section class="summer-admissions" aria-label="暑期升學紀錄"><h4>暑期升學紀錄</h4>'+
  '<p>教師任期於 2029-06-29 結束。學生自行提交；導師只查看正式紀錄。</p>';
 const published=state.publication?Object.entries(state.publication).flatMap(([id,row])=>row.published===true?
  ['<li>'+name(id)+'<ul>'+Object.entries(row.subjects).map(([subject,mark])=>
   '<li>'+esc(subject)+'：'+finite(mark.raw)+' 分／'+finite(mark.grade)+' 級分'+(mark.status==='absent'?'（缺考）':'')+'</li>').join('')+'</ul></li>']:[]):[];
 const scores=published.length?'<details><summary>已公布分科成績</summary><ul>'+published.join('')+'</ul></details>':'';
 const confirmations=new Map((state.confirmation??[]).map(row=>[row.personId,row]));
 const preferences=state.preferences?.length?'<details><summary>已登記的學生志願</summary><ul>'+state.preferences.map(row=>
  '<li>'+name(row.personId)+'：'+row.preferences.map(id=>esc(fictionalProgrammeLabel(row.programmeBindings?.[id])??programmeName(id))).join('、')+'</li>'
 ).join('')+'</ul></details>':'';
 const outcomes=state.outcomes?.length?'<details open><summary>分發與確認結果</summary><ul>'+state.outcomes.map(row=>{
  const confirm=confirmations.get(row.personId);
  return '<li>'+name(row.personId)+'：'+(row.programmeId?esc(fictionalProgrammeLabel(row.programmeBinding)??programmeName(row.programmeId))+'・':'')+
   esc(statusLabels[confirm?.status??row.status]??'尚待正式紀錄')+'</li>';
 }).join('')+'</ul></details>':'';
 const vacancy=state.vacancy;
 const vacancyChoices=vacancy?.preferences?.length?'<ul>'+vacancy.preferences.map(row=>
  '<li>'+name(row.personId)+'：'+row.preferences.map(id=>esc(fictionalProgrammeLabel(row.programmeBindings?.[id])??programmeName(id))).join('、')+'</li>').join('')+'</ul>':'';
 const vacancyOutcomes=vacancy?.outcomes?.length?'<ul>'+vacancy.outcomes.map(row=>{
  const confirmed=vacancy.confirmation?.find(x=>x.personId===row.personId);
  return '<li>'+name(row.personId)+'：'+(row.programmeId?esc(fictionalProgrammeLabel(row.programmeBinding)??programmeName(row.programmeId))+'・':'')+
   esc(statusLabels[confirmed?.status??row.status]??'尚待正式紀錄')+'</li>';
 }).join('')+'</ul>':'';
 const vacancyDetails=vacancy?'<details open><summary>缺額補錄</summary><p>8/16～18 收件、8/20 放榜、8/22 確認。</p>'+
  (vacancyChoices||'<p>沒有符合條件的缺額志願。</p>')+vacancyOutcomes+
  (vacancy.closed?'<p>本輪已結束；尚未取得有效結果者仍待處理。</p>':'')+'</details>':'';
 const pending=state.unresolved?.length?'<details><summary>待補正式紀錄（'+state.unresolved.length+' 人）</summary><ul>'+
  state.unresolved.map(row=>'<li>'+name(row.personId)+'：'+esc(barriers[row.reason]??'尚待合法升學程序')+'</li>').join('')+'</ul></details>':'';
 const next=state.stage==='sealed'?'<p>完整生涯已封存，這個存檔槽為唯讀。</p>':state.next?.id==='seal'?'<p>正式升學程序已完成。請接續閱讀結局，最後在三年總評封存生涯。</p>':state.next&&Object.hasOwn(nextLabels,state.next.id)?
  '<p><time datetime="'+esc(state.next.date)+'">'+esc(state.next.date)+'</time> '+
   '<button type="button" data-action="summer-advance:'+esc(state.next.id)+'">'+nextLabels[state.next.id]+'</button></p>':
   '<p>升學後續尚未封存。未取得合法錄取或確認者保持待處理。</p>';
 return section+scores+preferences+outcomes+vacancyDetails+pending+next+'</section>';
}

/** Shared projection of the same verified v3 lane for all player surfaces. */
export function readStudentSummerDestination(state,id){
 const backupOffer=state?.vacancy?.outcomes?.find(x=>x.personId===id&&x.status==='offered');
 const offered=backupOffer??state?.outcomes?.find(x=>x.personId===id&&x.status==='offered');
 const disposition=(backupOffer?state?.vacancy?.confirmation:state?.confirmation)?.find(x=>x.personId===id);
 if(offered?.programmeId){
  const choice={programmeId:offered.programmeId,programmeBinding:offered.programmeBinding,...(backupOffer?{route:'vacancy'}:{})};
  if(disposition?.status==='confirmed'&&disposition.programmeId===offered.programmeId&&disposition.evidenceId)
   return {status:'confirmed',...choice};
  if(!disposition)return {status:'published',...choice};
 }
 if(state?.excluded?.some(x=>x.personId===id&&x.reason==='employment'))return {status:'employment'};
 return null;
}
