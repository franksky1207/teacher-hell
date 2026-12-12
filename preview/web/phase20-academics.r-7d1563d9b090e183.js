import {seatLabel} from './seat-label.js';
import {lineChart,radarChart} from './phase20-charts.js';
const esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=n=>Number.isFinite(n)?n.toFixed(1):'—';
const qualification={graduation:'符合畢業條件','completion-certificate':'符合修業證明條件',incomplete:'尚未符合畢業條件'};
const requirements={'study-period':'修業期間尚未完成','required-study-load':'修課學分不足','unattended-compulsory':'尚有未修必修課程','total-credits':'取得學分不足','required-credits':'必修學分不足','elective-credits':'選修學分不足',conduct:'獎懲條件未符合','chinese-study-load':'國文修課時數不足','foreign-language-study-load':'外語修課時數不足','practical-study-load':'實作課程時數不足'};
function renderPublicAcademicSummary(d,individual=false){
 if(!d)return '';
 const mocks=d.mocks??[];
 const chart=lineChart({title:individual?'個人模考趨勢':'班級模考平均趨勢',
  points:mocks.map(x=>({label:x.date,value:individual?x.marks[0]?.score:x.average})),precision:1});
 const tables=mocks.map(x=>'<details><summary>'+esc(x.date)+' '+(x.family==='gsat'?'學測模考':'分科模考')+'・班級平均 '+score(x.average)+'</summary>'+
  '<ul>'+x.marks.map(r=>'<li>'+esc(r.name)+'：'+score(r.score)+'</li>').join('')+'</ul></details>').join('');
 const grad=d.graduation?'<h4>正式畢業資格</h4><ul>'+d.graduation.map(x=>'<li>'+esc(x.name)+'：'+esc(qualification[x.status]??'尚無正式紀錄')+
  (x.reasons.length?'（'+x.reasons.map(k=>esc(requirements[k]??'其他正式審查條件')).join('、')+'）':'')+'</li>').join('')+'</ul>':'';
 return '<section><h4>高三模考與升學</h4>'+chart+tables+(!individual?
  '<p>確認錄取：'+esc(d.confirmed??'尚無已確認資料')+(d.confirmed===null?'':' 人')+'。未公布結果保留待定。</p>'+grad:'')+'</section>';
}
export function renderAcademicIndividual(data){
 const samples=data.published?.individual??[];
 if(!samples.length)return '<p>尚無已公布的個人成績或排名趨勢。</p>'+renderPublicAcademicSummary(data.publicSummary,true);
 const recent=samples.filter(row=>row.termId===data.selectedTerm).at(-1)??samples.at(-1);
 const exam=data.published.exams.find(x=>x.key===recent.key);
 const subjects=Object.keys(recent.marks).filter(s=>Number.isFinite(exam?.subjects[s]?.classAverage));
 const graph=(field,label,pop)=>lineChart({title:label,points:samples.map(x=>({label:x.date,value:x[field]})),lo:1,
  hi:Math.max(2,...samples.map(x=>x[pop])),reverse:true});
 const radar=subjects.length>=3?radarChart({title:'個人各科與班級平均',axes:subjects,series:[{label:'個人',values:subjects.map(n=>recent.marks[n])},{label:'班級平均',values:subjects.map(n=>exam.subjects[n].classAverage)}],precision:1}):'';
 return '<section><h4>正式排名｜'+esc(recent.date)+' '+esc(recent.label)+'</h4><p>班排名 '+recent.classRank+'／'+recent.classPopulation+'・校排名（同年級） '+recent.gradeRank+'／'+recent.gradePopulation+'</p>'+
  '<div class="phase20-split">'+graph('classRank','班排名歷程','classPopulation')+graph('gradeRank','校排名歷程','gradePopulation')+'</div>'+radar+renderPublicAcademicSummary(data.publicSummary,true)+'</section>';
}

const whole=n=>Number.isFinite(n)?String(Math.round(n)):'—';
const weightedAverage=n=>Number.isFinite(n)?n.toFixed(2):'—';
const navigation=(values,active,action,label,style='')=>'<div role="group" aria-label="'+esc(label)+'" class="roster-controls '+style+'">'+
 values.map(([id,name])=>'<button type="button" data-action="notebook-summary-'+action+':'+esc(id)+'" aria-pressed="'+(id===active)+'">'+esc(name)+'</button>').join('')+'</div>';
const kinds=[['exams','段考總表'],['semester','學期成績總表'],['gsat','學測總表'],['ast','分科總表'],['admissions','升學總表']];
const routeLabels={special:'特殊選才',stars:'繁星推薦',stars8:'繁星第八學群',application:'申請入學',technical:'四技申請',distribution:'分科分發',vacancy:'缺額補錄','final-score':'最後成績分發','final-score-one-seat':'最後成績分發','ordinary-final':'普通校系末段管道'};
const resultLabels={regular:'正取，待確認',waitlist:'備取',allocated:'已分發，待確認',published:'已放榜，待確認',confirmed:'已確認',declined:'已放棄',withdrawn:'已撤回',employment:'就業','not-enrolled':'未取得入學結果'};
const headings=cols=>'<thead><tr>'+cols.map(col=>'<th scope="col">'+esc(col)+'</th>').join('')+'</tr></thead>';
export function renderClassSummary(data,{kind='exams',termId=null,examKey=null}={}){
 const {exams,students,admissions}=data;
 const names=new Set(students.map(x=>x.id));
 const identity=(r,span=1)=>'<td rowspan="'+span+'">'+esc(seatLabel(r.seatNo)||'—')+'</td><th scope="row" rowspan="'+span+'">'+(names.has(r.id)?
  '<button type="button" data-action="notebook-academic-student:'+esc(r.id)+'">'+esc(r.name)+'</button>':esc(r.name))+'</th>';
 const table=(cols,lines,style='')=>'<div class="phase20-scroll-x" tabindex="0" aria-label="可橫向捲動的班級總表"><table class="notebook-academic-table '+style+'">'+
  headings(['座號','姓名',...cols])+'<tbody>'+lines.join('')+'</tbody></table></div>';
 const title=kinds.find(([id])=>id===kind)?.[1]??kinds[0][1];
 let body='<p>尚未公布</p>',filters='';
 if(kind==='admissions'){
  const cols=['大學','科系','招生管道','錄取／確認狀態','校級','系級'];
  if(admissions.length)body=table(cols,admissions.map(r=>{
   const values=r.results.length?r.results.map(o=>[o.university,o.department,routeLabels[o.route],resultLabels[o.status],o.schoolLevel,o.departmentLevel]):
    [[null,null,null,r.waiting,null,null]];
   return values.map((entry,i)=>'<tr>'+(i===0?identity(r,values.length):'')+entry.map(v=>'<td>'+esc(v??'—')+'</td>').join('')+'</tr>').join('');
  }),'class-summary-result');
 }else{
  const semester=kind==='semester',school=semester||kind==='exams';
  const termIds=[...new Set(exams.filter(x=>x.termId).map(x=>x.termId))].sort();
  const selectedTerm=termIds.includes(termId)?termId:termIds[0];
  const scheduled=school?exams.filter(e=>e.termId===selectedTerm&&(semester?e.round==='semester':Number.isInteger(e.round))).sort((a,b)=>a.round-b.round):[];
  const selected=school?(scheduled.find(e=>e.key===examKey)??scheduled[0]):exams.find(e=>e.key===kind);
  if(school){
   filters=navigation(termIds.map((id,i)=>[id,['高一上','高一下','高二上','高二下','高三上','高三下'][i]]),selectedTerm,'term','選擇學期','class-summary-semesters');
   if(!semester)filters+=navigation(scheduled.map(e=>[e.key,e.examLabel]),selected?.key,'exam','選擇考試');
  }
  if(selected?.published){
   const mark=(value,has)=>{
    if(!has)return '不適用';
    if(value?.status==='absent')return '舊制：缺考';
    if(kind==='gsat')return whole(Number.isFinite(value)?value:value?.grade15);
    if(kind==='ast')return Number.isFinite(value?.raw)?String(value.raw)+' 分／'+whole(value.grade)+' 級分':'—';
    return whole(value);
   };
   const cols=selected.subjects.map(subject=>subject.replace(/^數學([AB])$/,'數學 $1'));
   const values=selected.rows.map(r=>'<tr>'+identity(r)+selected.subjects.map(subject=>'<td>'+esc(mark(r.marks[subject],Object.hasOwn(r.marks,subject)))+'</td>').join('')+
    (school?'<td>'+weightedAverage(r.average)+'</td><td>'+whole(r.classRank)+'</td><td>'+whole(r.gradeRank)+'</td>':'')+'</tr>');
   body=values.length?(kind==='gsat'?'<p>六科 15 級分；原始分數請點姓名查看。</p>':kind==='ast'?'<p>只列實際選考者。各科顯示原始分數／60 級分。</p>':'')+
    table(school?[...cols,'加權平均','班級排名','年級排名']:cols,values):'<p>本次無可查閱的正式成績。</p>';
  }
 }
 return '<section class="phase20-academic phase20-class-summary" aria-label="班級總表">'+navigation(kinds,kind,'kind','總表類別')+
  '<h4>'+esc(title)+'</h4>'+filters+body+'</section>';
}
