import {seatLabel} from './seat-label.js';
import {lineChart,radarChart} from './phase20-charts.js';
const esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=n=>Number.isFinite(n)?n.toFixed(1):'—';
const options=(xs,selected)=>xs.map(([val,name])=>'<option value="'+esc(val)+'"'+(selected===val?' selected':'')+'>'+esc(name)+'</option>').join('');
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
export function renderAcademicClass(data,{examKey=null,subject='加權平均'}={}){
 const samples=data.published?.exams??[],exam=samples.find(x=>x.key===examKey)??samples.at(-1);
 if(!exam)return '<p>尚無正式公布的班級考試成績。</p>'+renderPublicAcademicSummary(data.publicSummary);
 const row=exam.subjects[subject]??exam.subjects.加權平均;
 if(!Object.hasOwn(exam.subjects,subject))subject='加權平均';
 const prior=samples.filter(x=>x.subjects[subject]);
 const max=Math.max(1,...row.bins);
 const hist='<figure class="academic-histogram"><figcaption>班級成績分布</figcaption><ol>'+row.bins.map((n,i)=>{
  const band=i*10+'～'+(i===9?'100':i*10+9);
  return '<li aria-label="'+band+' 分：'+n+' 人"><span>'+n+'</span><i aria-hidden="true" style="--bin-height:'+n/max*100+'%"></i><small>'+i*10+'</small></li>';
 }).join('')+'</ol></figure>';
 return '<section class="phase20-grade-class"><h3>班級成績</h3><label>正式考試 <select data-phase20-academic="exam">'+options(samples.map(x=>[x.key,x.date+'・'+x.label]),exam.key)+'</select></label> '+
  '<label>科目 <select data-phase20-academic="subject">'+options(Object.keys(exam.subjects).map(x=>[x,x]),subject)+'</select></label>'+
 '<div class="phase20-split"><div class="phase20-scroll-x"><table class="notebook-academic-table"><thead><tr><th>座號</th><th>姓名</th><th>'+esc(subject)+'</th><th>班排名</th></tr></thead><tbody>'+
  row.rows.map(r=>'<tr><td class="academic-score-seat">'+esc(seatLabel(r.seat)||'—')+'</td><th scope="row" class="academic-score-name"><button type="button" data-action="notebook-academic-student:'+esc(r.id)+'">'+esc(r.name)+'</button></th><td>'+score(r.mark)+'</td><td>'+esc(r.rank)+'</td></tr>').join('')+
  '</tbody></table></div><div><p>導師班平均 '+score(row.classAverage)+'・年級平均 '+score(row.gradeAverage)+'・年級班排名 '+esc(row.gradeClassRank)+(row.gradeClassCount?'／'+row.gradeClassCount:'')+'</p>'+hist+
  lineChart({title:'導師班平均趨勢',points:prior.map(x=>({label:x.date,value:x.subjects[subject].classAverage})),precision:1})+
  lineChart({title:'年級班排名趨勢',points:prior.map(x=>({label:x.date,value:x.subjects[subject].gradeClassRank})),lo:1,hi:Math.max(2,...prior.map(x=>x.subjects[subject].gradeClassCount??0)),reverse:true})+
  '</div></div>'+renderPublicAcademicSummary(data.publicSummary)+'</section>';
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

const asInteger=n=>Number.isFinite(n)?String(Math.round(n)):'—';
export function renderClassSummary(exams,{examKey=null,students=[]}={}){
 const selected=exams.find(e=>e.key===examKey)??exams.filter(e=>e.published).at(-1)??exams[0];
 if(!selected)return '<h3>班級總表</h3><p>尚未公布</p>';
 const mark=(value,kind)=>{
  if(Number.isFinite(value))return asInteger(value);
  if(value?.status==='absent')return '舊制：缺考';
  if(!Number.isFinite(value?.raw))return '—';
  return kind==='gsat'?asInteger(value.raw)+'／'+asInteger(value.rawMax)+'・'+asInteger(value.grade15)+' 級分':asInteger(value.raw)+' 分・'+asInteger(value.grade)+' 級分';
 };
 const names=new Set(students.map(s=>s.id));
 return '<section aria-label="班級總表"><h3>班級總表</h3><label>考試或結算 <select data-phase20-academic="exam">'+
  options(exams.map(e=>[e.key,e.date+'・'+e.label]),selected.key)+'</select></label>'+
  (!selected.published?'<p>尚未公布</p>':selected.rows.length===0?'<p>'+ (selected.key==='ast'?'本班沒有分科應考紀錄。':'沒有可查閱的歷史成績。')+'</p>':
   (selected.key==='ast'?'<p>只列實際參加分科測驗者；「—」代表該列不適用此考科。</p>':
    '<p>各欄只顯示該生適用的正式成績；「—」不等於零分。</p>')+
   '<div class="phase20-scroll-x" tabindex="0" aria-label="可橫向捲動的成績總表"><table class="notebook-academic-table"><thead><tr><th scope="col">座號</th><th scope="col">姓名</th>'+
   selected.subjects.map(s=>'<th scope="col">'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+
   selected.rows.map(r=>'<tr><td>'+esc(seatLabel(r.seatNo)||'—')+'</td><th scope="row">'+(names.has(r.id)?
    '<button type="button" data-action="notebook-academic-student:'+esc(r.id)+'">'+esc(r.name)+'</button>':esc(r.name))+'</th>'+
    selected.subjects.map(s=>'<td>'+esc(mark(r.marks[s],selected.key))+'</td>').join('')+'</tr>').join('')+
   '</tbody></table></div>')+'</section>';
}
