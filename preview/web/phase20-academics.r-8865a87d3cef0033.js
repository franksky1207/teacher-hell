import {summarizeCareerDestinations} from "./summer-admissions-view.r-8865a87d3cef0033.js";
import {seatLabel} from './seat-label.js';
import {lineChart,radarChart} from './phase20-charts.js';
const esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=n=>Number.isFinite(n)?n.toFixed(1):'—';
const qualification={graduation:'符合畢業條件','completion-certificate':'符合修業證明條件',incomplete:'尚未符合畢業條件'};
const requirements={'study-period':'修業期間尚未完成','required-study-load':'修課學分不足','unattended-compulsory':'尚有未修必修課程','total-credits':'取得學分不足','required-credits':'必修學分不足','elective-credits':'選修學分不足',conduct:'獎懲條件未符合','chinese-study-load':'國文修課時數不足','foreign-language-study-load':'外語修課時數不足','practical-study-load':'實作課程時數不足'};
function renderPublicAcademicSummary(d,individual=false){
 if(!d)return '';
 const mocks=d.mocks??[];
 const families=[...new Set(mocks.map(x=>x.family))];
 const chart=families.map(family=>lineChart({title:(individual?'個人':'班級平均')+(family==='gsat'?'學測模考趨勢':'分科模考趨勢'),
  points:mocks.filter(x=>x.family===family).map(x=>({label:x.date,value:individual?x.marks[0]?.score:x.average})),precision:1})).join('')||'<p>尚無已公布模考紀錄。</p>';
 const tables=mocks.map(x=>'<details><summary>'+esc(x.date)+' '+(x.family==='gsat'?'學測模考':'分科模考')+'・班級平均 '+score(x.average)+'</summary>'+
  '<ul>'+x.marks.map(r=>'<li>'+esc(r.name)+'：'+score(r.score)+'</li>').join('')+'</ul></details>').join('');
 const grad=d.graduation?'<h4>正式畢業資格</h4><ul>'+d.graduation.map(x=>'<li>'+esc(x.name)+'：'+esc(qualification[x.status]??'尚無正式紀錄')+
  (x.reasons.length?'（'+x.reasons.map(k=>esc(requirements[k]??'其他正式審查條件')).join('、')+'）':'')+'</li>').join('')+'</ul>':'';
 // Counts of confirmed offers belong to the same-slot admissions overview, including summer.
 return '<section><h4>'+(individual?'高三模考與升學':'高三模考與畢業資格')+'</h4>'+chart+tables+(individual?'':grad)+'</section>';
}
export function renderAcademicIndividual(data){
 const samples=data.published?.individual??[];
 if(!samples.length)return '<section class="academic-visual-overview"><h3>已公布的學業趨勢</h3><p>尚無已公布的個人成績或排名趨勢。</p></section>'+renderPublicAcademicSummary(data.publicSummary,true);
 const recent=samples.filter(row=>row.termId===data.selectedTerm).at(-1)??samples.at(-1);
 const exam=data.published.exams.find(x=>x.key===recent.key);
 const subjects=Object.keys(recent.marks).filter(s=>Number.isFinite(exam?.subjects[s]?.classAverage));
 const graph=(field,label,pop)=>lineChart({title:label,points:samples.map(x=>({label:x.date,value:x[field]})),lo:1,
  hi:Math.max(2,...samples.map(x=>x[pop])),reverse:true});
 const radar=subjects.length>=3?radarChart({title:'個人各科與班級平均',axes:subjects,series:[{label:'個人',values:subjects.map(n=>recent.marks[n])},{label:'班級平均',values:subjects.map(n=>exam.subjects[n].classAverage)}],precision:1}):'';
 return '<section class="academic-visual-overview"><p class="notebook-visual-eyebrow">已公布學業・個人趨勢</p><h4>正式排名｜'+esc(recent.date)+' '+esc(recent.label)+'</h4><p>班排名 '+recent.classRank+'／'+recent.classPopulation+'・校排名（同年級） '+recent.gradeRank+'／'+recent.gradePopulation+'</p>'+
  '<div class="phase20-split academic-visual-charts">'+graph('classRank','班排名歷程','classPopulation')+graph('gradeRank','校排名歷程','gradePopulation')+'</div>'+radar+renderPublicAcademicSummary(data.publicSummary,true)+'</section>';
}

const whole=n=>Number.isFinite(n)?String(Math.round(n)):'—';
const weightedAverage=n=>Number.isFinite(n)?n.toFixed(2):'—';
const navigation=(values,active,action,label,style='')=>'<div role="group" aria-label="'+esc(label)+'" class="roster-controls '+style+'">'+
 values.map(([id,name])=>'<button type="button" data-action="notebook-summary-'+action+':'+esc(id)+'" aria-pressed="'+(id===active)+'">'+esc(name)+'</button>').join('')+'</div>';
const kinds=[['exams','段考總表'],['semester','學期成績總表'],['gsat','學測總表'],['ast','分科總表'],['admissions','升學總表']];
const routeLabels={special:'特殊選才',stars:'繁星推薦',stars8:'繁星第八學群',application:'申請入學',technical:'四技申請',distribution:'分科分發',vacancy:'缺額補錄','final-score':'最後成績分發','final-score-one-seat':'最後成績分發','ordinary-final':'普通校系末段管道'};
const resultLabels={regular:'正取，待確認',waitlist:'備取',allocated:'已分發，待確認',published:'已放榜，待確認',confirmed:'已確認',declined:'已放棄',withdrawn:'已撤回',employment:'畢業後直接就業','not-enrolled':'未取得合法升學結果（非自主就業）'};
const headings=cols=>'<thead><tr>'+cols.map(col=>'<th scope="col">'+esc(col)+'</th>').join('')+'</tr></thead>';
function classOverview(selected,kind,allExams,admissions){
 if(kind==='admissions'){
  if(!admissions?.length)return '<section class="class-summary-overview"><h3>已公開升學概況</h3><p>尚無可查閱的正式學生去向。</p></section>';
  const totals=summarizeCareerDestinations(admissions.flatMap(({id,results})=>
   results?.length?results.map(({status})=>({id,status})):[{id,status:'pending'}]));
  const employmentDetail=totals.notEnrolled?'就業去向包含直接就業 '+totals.directEmployment+' 人及未取得合法升學結果 '+totals.notEnrolled+' 人。':'';
  return '<section class="class-summary-overview"><h3>已公開升學概況</h3><div class="notebook-visual-stat-grid">'+
   [['已確認錄取',totals.confirmed],['已公布就業去向',totals.employment],['名冊人數',totals.roster]].map(([label,value])=>'<p class="notebook-visual-stat"><span>'+esc(label)+'</span><strong>'+value+' 人</strong></p>').join('')+
   '</div><p class="notebook-hint">'+employmentDetail+'僅依正式已公開結果統計，不推定其餘學生去向。</p></section>';
 }
 if(!selected?.published)return '<section class="class-summary-overview"><h3>班級學業概況</h3><p>尚未公布；公布前不提供平均、分布或排名。</p></section>';
 if(!['exams','semester'].includes(kind))return '<section class="class-summary-overview"><h3>'+esc(kind==='gsat'?'六科學測級分':'正式分科選考成績')+'</h3><p>'+esc(kind==='gsat'?'六科各採 0～15 級分，不與校內成績混算。':'各科依實際選考記錄顯示原始分數及 60 級分，不跨科混算平均。')+'</p></section>';
 const valid=selected.rows.map(r=>r.average).filter(Number.isFinite);
 if(!valid.length)return '<section class="class-summary-overview"><h3>班級學業概況</h3><p>本次尚無可查閱的加權平均。</p></section>';
 const average=valid.reduce((a,b)=>a+b,0)/valid.length;
 const bins=[{label:'0～59',min:0,max:60},{label:'60～69',min:60,max:70},{label:'70～79',min:70,max:80},{label:'80～89',min:80,max:90},{label:'90～100',min:90,max:101}];
 const counts=bins.map(b=>valid.filter(v=>v>=b.min&&v<b.max).length);
 const peak=Math.max(1,...counts);
 const bars=bins.map((b,i)=>{const height=90*counts[i]/peak,x=40+i*68;return '<rect class="chart-series" fill="currentColor" x="'+x+'" y="'+(112-height)+'" width="38" height="'+height+'"/><text fill="currentColor" text-anchor="middle" x="'+(x+19)+'" y="'+(106-height)+'">'+counts[i]+'</text><text class="chart-guide" fill="currentColor" text-anchor="middle" x="'+(x+19)+'" y="138">'+b.label+'</text>';}).join('');
 const chart='<figure class="phase20-chart class-summary-distribution"><figcaption>本次加權平均分布・人數</figcaption><svg viewBox="0 0 400 155" aria-hidden="true">'+bars+'</svg><details><summary>查看分布精確人數</summary><ul>'+bins.map((b,i)=>'<li>'+b.label+' 分：'+counts[i]+' 人</li>').join('')+'</ul></details></figure>';
 const trend=allExams.filter(e=>e.published&&(kind==='semester'?e.round==='semester':Number.isInteger(e.round))).map(e=>{const nums=e.rows.map(r=>r.average).filter(Number.isFinite);return {label:e.date??e.examLabel??e.termId,value:nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:null};});
 return '<section class="class-summary-overview"><p class="notebook-visual-eyebrow">正式已公布・校內百分制</p><h3>班級學業概況</h3><div class="notebook-visual-stat-grid"><p class="notebook-visual-stat"><span>本次平均</span><strong>'+average.toFixed(2)+'</strong></p><p class="notebook-visual-stat"><span>有效成績</span><strong>'+valid.length+' 人</strong></p></div><p class="notebook-hint">只統計本次表內已有正式加權平均的學生；不是學測級分。</p><div class="academic-visual-charts">'+chart+lineChart({title:kind==='semester'?'已公布學期平均趨勢':'已公布段考平均趨勢',points:trend,precision:2})+'</div></section>';
}
export function renderClassSummary(data,{kind='exams',termId=null,examKey=null}={}){
 const {exams,students,admissions=[]}=data;
 const names=new Set(students.map(x=>x.id));
 const identity=(r,span=1)=>'<td rowspan="'+span+'">'+esc(seatLabel(r.seatNo)||'—')+'</td><th scope="row" rowspan="'+span+'">'+(names.has(r.id)?
  '<button type="button" data-action="notebook-academic-student:'+esc(r.id)+'">'+esc(r.name)+'</button>':esc(r.name))+'</th>';
 const table=(cols,lines,style='')=>'<div class="phase20-scroll-x" tabindex="0" aria-label="可橫向捲動的班級總表"><table class="notebook-academic-table '+style+'">'+
  headings(['座號','姓名',...cols])+'<tbody>'+lines.join('')+'</tbody></table></div>';
 const title=kinds.find(([id])=>id===kind)?.[1]??kinds[0][1];
 let body='<p>尚未公布</p>',filters='',overview='';
 if(kind==='admissions'){
  overview=classOverview(null,kind,exams,admissions);
  const cols=['大學','科系','招生管道','錄取／確認狀態','校級','系級'];
  if(admissions.length)body=table(cols,admissions.map(r=>{
   const values=r.results.length?r.results.map(o=>[o.university,o.department,routeLabels[o.route],resultLabels[o.status],o.schoolLevel,o.departmentLevel]):
    [[null,null,null,r.waiting,null,null]];
   return values.map((entry,i)=>'<tr>'+(i===0?identity(r,values.length):'')+entry.map(v=>'<td>'+esc(v??'—')+'</td>').join('')+'</tr>').join('');
  }),'class-summary-result');
  body+=renderPublicAcademicSummary(data.publicSummary);
 }else{
  const semester=kind==='semester',school=semester||kind==='exams';
  // projectClassSummary returns publication dates in order. Spring precedes autumn in each civil year.
  const termIds=[...new Set(exams.filter(x=>x.termId).map(x=>x.termId))];
  const selectedTerm=termIds.includes(termId)?termId:termIds[0];
  const scheduled=school?exams.filter(e=>e.termId===selectedTerm&&(semester?e.round==='semester':Number.isInteger(e.round))).sort((a,b)=>a.round-b.round):[];
  const selected=school?(scheduled.find(e=>e.key===examKey)??scheduled[0]):exams.find(e=>e.key===kind);
  if(school){
   filters=navigation(termIds.map((id,i)=>[id,['高一上','高一下','高二上','高二下','高三上','高三下'][i]]),selectedTerm,'term','選擇學期','class-summary-semesters');
   if(!semester)filters+=navigation(scheduled.map(e=>[e.key,e.examLabel]),selected?.key,'exam','選擇考試');
  }
  overview=classOverview(selected,kind,exams,admissions);
  if(selected?.published){
   const mark=(value,has)=>{
    if(!has)return '不適用';
    if(value?.status==='absent')return '舊制：缺考';
    if(kind==='gsat')return whole(Number.isFinite(value)?value:value?.grade15);
    if(kind==='ast')return Number.isFinite(value?.raw)?String(value.raw)+' 分／'+whole(value.grade)+' 級分':'—';
    // Keep the published subject mark, including fractional and zero scores.
    return Number.isFinite(value)?String(value):'—';
   };
   const cols=selected.subjects.map(subject=>subject.replace(/^數學([AB])$/,'數學 $1'));
   const values=selected.rows.map(r=>'<tr>'+identity(r)+selected.subjects.map(subject=>'<td>'+esc(mark(r.marks[subject],Object.hasOwn(r.marks,subject)))+'</td>').join('')+
    (school?'<td>'+weightedAverage(r.average)+'</td><td>'+whole(r.classRank)+'</td><td>'+whole(r.gradeRank)+'</td>':'')+'</tr>');
   body=values.length?(kind==='gsat'?'<p>六科 15 級分；原始分數請點姓名查看。</p>':kind==='ast'?'<p>只列實際選考者。各科顯示原始分數／60 級分。</p>':'')+
    table(school?[...cols,'加權平均','班級排名','年級排名']:cols,values):'<p>本次無可查閱的正式成績。</p>';
  }
 }
 return '<section class="phase20-academic phase20-class-summary" aria-label="班級總表">'+navigation(kinds,kind,'kind','總表類別')+
  '<h4>'+esc(title)+'</h4>'+filters+overview+body+'</section>';
}
