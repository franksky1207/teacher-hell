import {seatNameMarkup} from './seat-label.js';
import {NOTEBOOK_RELATION_CODES as TOWARD_TEACHER_CODES,projectDisclosedRelationships} from '../src/runtime/notebook-relationships.js';
import {seasonForDate} from '../src/calendar/season.js';
import {readPlayerView,readPlayerViewFromStoredWorld} from "../src/runtime/views.r-46636d3fc51078bd.js";
import {projectNotebookKnownEvents} from "./notebook-known-events.r-aeb9187944b9c4de.js";
import {TG_INTERACTION_FACT} from "../src/runtime/student-exposure.r-aeb9187944b9c4de.js";
import {requireDurablyValidatedWorld} from "../src/storage/indexeddb.r-46636d3fc51078bd.js";
/** The only numeric projection here is student/caregiver → player teacher. */
import {seatNumbers} from '../src/runtime/seats.js';
import {studentArtForActor} from "./story-scene.r-8865a87d3cef0033.js";
import {notebookRoster,notebookRosterFromStoredWorld} from "./notebook-roster.r-46636d3fc51078bd.js";
import {lineChart} from './phase20-charts.js';
import {renderStoryText,storySubject} from '../src/runtime/story-text.js';

const esc=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const terms=['信任','親近','尊重','不滿','專業肯定度','專業質疑度','規範接受度','安排配合度','決策支持度','進度督促度','協商彈性','協調合作度','人力投入度','資源提供度','程序變更要求度','導師關注度','決策介入度','問責要求度'];
export const RELATION_LABELS=Object.freeze(Object.fromEntries(TOWARD_TEACHER_CODES.map((code,i)=>[code,terms[i]])));
const role=id=>({father:'父親',mother:'母親',guardian:'照顧者'})[id]??'照顧者';
const fmt=v=>Number.isFinite(v)?v.toFixed(1):'—';
const approvedArt=id=>/^student-(?:00[1-9]|0[1-3][0-9]|04[0-4])$/.test(id??'');

export function projectPhase20People(world){return projectPeople(world,notebookRoster(world),readPlayerView);}
export function projectPhase20PeopleFromStoredWorld(world){
 requireDurablyValidatedWorld(world);
 return projectPeople(world,notebookRosterFromStoredWorld(world),readPlayerViewFromStoredWorld);
}
// Transport only. Keep roster fields directly accessible, but defer materializing
// the 18 relationship timelines until that person is selected.
export function packPeopleHistories(projection){
 return {...projection,people:projection.people.map(person=>{
  if(!person.history)return person;
  const {history,...fields}=person;
  return {...fields,historyJSON:JSON.stringify(history)};
 })};
}
function projectPeople(world,roster,readKnown){
 const n=world.numeric.evolution.world,r=n.registry;
 if(!roster||!r)return {people:[],vacancies:[],className:'導師班'};
 const active=new Set(roster.students.map(p=>p.id));
 const seats=seatNumbers(r,roster.classId);
 const students=new Map(roster.students.map(p=>[p.id,{id:p.id,name:p.name,seat:p.seatNo,kind:'student',status:roster.archived?'已結屆':'在籍',
  joined:r.enrollments.find(e=>e.personId===p.id&&e.classId===roster.classId)?.from??null,ended:roster.archived?world.position.date:null,
  art:studentArtForActor(r,p.id),family:[]}]));
 for(const enrollment of r.enrollments){
  const {personId:id,until,from,classId,status}=enrollment;
  if(classId!==roster.classId||active.has(id)||!until||until>world.position.date||until<(students.get(id)?.ended??''))continue;
  const name=r.profiles[id]?.displayName;
  if(!name)continue;
  students.set(id,{id,name,seat:seats.get(id)??null,kind:'student',status:status==='transferred-out'?'已轉出':'已離班',
   joined:from,ended:until,art:studentArtForActor(r,id),family:[]});
 }
 const people=new Map(students);
 for(const {studentId,caregiverId} of n.careLinks){
  const student=students.get(studentId),p=r.profiles[caregiverId];
  if(!student||!p)continue;
  if(!people.has(caregiverId))people.set(caregiverId,{id:caregiverId,name:p.displayName,kind:'caregiver',status:role(p.familyRole),
   primary:p.primaryContact===true,joined:student.joined,ended:student.ended,art:null,family:[]});
  const caregiver=people.get(caregiverId);
  if(!student.ended||!caregiver.ended)caregiver.ended=null;
  else if(student.ended>caregiver.ended)caregiver.ended=student.ended;
  if(student.joined&&(!caregiver.joined||student.joined<caregiver.joined))caregiver.joined=student.joined;
  student.family.push(caregiverId);caregiver.family.push(studentId);
 }
 const known=readKnown(world),subject=storySubject(world);
 const events=projectNotebookKnownEvents(world,known),recent=new Map();
 for(const {sourceId:id} of known.claims){
  if(id===world.identity.playerId||people.has(id)||!r.profiles[id]?.displayName)continue;
  people.set(id,{id,name:r.profiles[id].displayName,kind:'other',status:'已知相關人物',art:null,family:[]});
 }
 for(const row of events.rows)for(const {id,name} of row.people){
  if(!people.has(id))people.set(id,{id,name,kind:'other',status:'已知相關人物',art:null,family:[]});
 }
 // Keep explicit observations separately. A saved outcome or the internal
 // role-evidence fact must not duplicate the occurrence's personal event row.
 const formalFactIds=new Set(world.extensions['teacher-hell/world'].facts
  .filter(f=>f.data?.type===TG_INTERACTION_FACT||f.data?.type==='tg-formal-outcome').map(f=>f.id));
 const seenFacts=new Set();
 for(const fact of known.facts){
  const date=fact.learnedAt?.date??fact.occurredAt?.date;
  if(!date||date>world.position.date||formalFactIds.has(fact.id)||seenFacts.has(fact.id))continue;
  seenFacts.add(fact.id);
  for(const id of new Set(fact.subjectIds??[])){
   if(!people.has(id))continue;
   const rows=recent.get(id)??[];
   rows.push({id:fact.id,date,description:renderStoryText(fact.description,subject)});recent.set(id,rows);
  }
 }
 for(const person of people.values()){
  person.recentKnown=(events.byActor.get(person.id)??[]).slice(0,3)
   .map(({eventKey,title,date,result})=>({id:eventKey,eventKey,title,date,description:result}));
  person.recentKnownFacts=(recent.get(person.id)??[]).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
 }
 for(const [id,row] of projectDisclosedRelationships(world,people))Object.assign(people.get(id),row);
 const present=[...students.values()].filter(p=>active.has(p.id));
 const occupied=new Set(present.map(p=>p.seat));
 const used=[...students.values()].map(p=>p.seat).filter(Number.isInteger);
 const vacancies=Array.from({length:Math.max(0,...used)},(_,i)=>i+1).filter(seat=>!occupied.has(seat));
 return {people:[...people.values()],vacancies,className:roster.className,season:seasonForDate(world.position.date)};
}

export function renderPhase20PersonDetails(data,{selectedId=null,portrait=null,metric='5-1'}={}){
 if(!data)return '';
 if(!Object.hasOwn(RELATION_LABELS,metric))metric='5-1';
 const button=(label,action,pressed)=>'<button type="button" data-action="'+esc(action)+'"'+(pressed===undefined?'':' aria-pressed="'+String(pressed)+'"')+'>'+esc(label)+'</button>';
 const link=(p,stacked=false)=>'<button type="button"'+(stacked?' class="roster-card-person"':'')+' data-action="notebook-person:'+esc(p.id)+'" aria-pressed="'+String(p.id===selectedId)+'">'+seatNameMarkup(p.seat,p.name,{stacked})+'</button>';
 const selectedValue=p=>p.values?.[metric]?.current;
 const selected=data.people.find(p=>p.id===selectedId);
 let profile='<div class="notebook-person-empty"><h3>每一個名字，都是班上的一段故事。</h3><p>選擇一位學生或照顧者，查看正式人物與已揭露紀錄。</p></div>';
 if(selected){
  const f=selected.family.flatMap(id=>data.people.find(p=>p.id===id)??[]);
  const legalArt=selected.kind==='student'&&approvedArt(selected.art);
  const costume=portrait?.artId===selected.art?portrait:null;
  const cells=['grade1-autumn-trip','grade2-autumn-trip','grade1-spring-trip','graduation-trip-1','graduation-trip-2','graduation-trip-3'];
  const cell=costume?.wear==='casual'&&cells.includes(costume.cell)?costume.cell:null;
  const wear=['uniform-summer','uniform-winter','sports-summer','sports-winter'].includes(costume?.wear)?costume.wear:cell?'casual':portraitWear(data.season);
  const expression=['calm','happy','angry','sad','surprised','embarrassed'].includes(costume?.expression)?costume.expression:'calm';
  const art=legalArt?
   '<div class="notebook-person-art"><button type="button" class="notebook-portrait-toggle" data-action="notebook-portrait-toggle" aria-expanded="true" aria-controls="notebook-student-portrait">收起人物立繪</button><figure id="notebook-student-portrait" class="notebook-student-portrait"><canvas data-story-portrait="'+esc(selected.art)+'" data-expression="'+expression+'" data-story-wear="'+wear+'"'+(cell?' data-story-cell="'+cell+'"':'')+' width="800" height="800" role="img" aria-label="'+esc(selected.name)+'的立繪"></canvas><figcaption>正式學生立繪</figcaption></figure></div>':
   '<div class="notebook-person-placeholder" aria-label="人物身分卡"><span>'+esc(selected.kind==='caregiver'?'家長／照顧者':selected.kind==='student'?'學生':'相關人物')+'</span><strong>'+esc(selected.name)+'</strong><p>目前沒有可用的正式立繪，文字紀錄仍可查閱。</p></div>';
  const known=(selected.recentKnown??[]).filter(item=>item.eventKey);
  const facts=[...(selected.recentKnownFacts??[]),...(selected.recentKnown??[]).filter(item=>!item.eventKey)];
  const dated=item=>'<time datetime="'+esc(item.date)+'">'+esc(item.date)+'</time>';
  const recent='<section class="notebook-person-recent" aria-label="最近已揭露事件"><h4>最近已揭露事件</h4>'+
   (known.length?'<ul>'+known.map(item=>'<li>'+dated(item)+button(esc(item.title),'notebook-person-event:'+item.eventKey)+
    (item.description?'<p>'+esc(item.description)+'</p>':'')+'</li>').join('')+'</ul>':
    '<p>尚無已揭露的個別事件紀錄。</p>')+'</section>'+
   (facts.length?'<section class="notebook-person-recent" aria-label="相關已知事實"><h4>相關已知事實</h4><ul>'+
    facts.map(item=>'<li>'+dated(item)+'<p>'+esc(item.description)+'</p></li>').join('')+'</ul></section>':'');
  const identity='<div class="notebook-person-identity"><p class="notebook-person-eyebrow">'+esc(selected.kind==='student'?'導師班學生':selected.kind==='caregiver'?'家庭聯繫':'已知人物')+'</p><h3>'+seatNameMarkup(selected.seat,selected.name)+'</h3><p>'+esc(selected.status)+(selected.ended?'・'+esc(selected.ended):'')+'</p>'+recent+'<div class="roster-family">'+(selected.kind==='student'?button('個人成績','notebook-academic-from-person:'+selected.id):'')+button('相關已知事件','notebook-events-from-person:'+selected.id)+'</div></div>';
  const compare=f.length?'<details><summary>家庭關係數值比較</summary>'+f.map(p=>{
   const a=selectedValue(selected),b=selectedValue(p);
   return '<p>'+esc(selected.name)+'：'+fmt(a)+'；'+esc(p.name)+'：'+fmt(b)+'</p>';
  }).join('')+'</details>':'';
  const history=selected.historyJSON?JSON.parse(selected.historyJSON):selected.history;
  const plots=(history?.[metric]??[]).map(x=>({label:x.date,value:x.value}));
  const groups=[TOWARD_TEACHER_CODES.slice(0,6),TOWARD_TEACHER_CODES.slice(6,12),TOWARD_TEACHER_CODES.slice(12)];
  profile='<div class="notebook-person-hero">'+art+identity+'</div><div class="notebook-person-data">'+
   '<h4>家庭與實際照顧者</h4><div class="roster-family">'+(f.length?f.map(p=>link(p)).join(''):'尚無可查閱的家庭資料。')+'</div>'+
   '<details class="notebook-person-relations"><summary>詳細關係與歷程</summary><p>以下為此人物對導師的公開關係值，不是個性或總好感度。</p>'+
   (selected.values?groups:[]).map(keys=>'<dl class="roster-relations">'+keys.map(k=>{
    const {current,initial}=selected.values?.[k]??{};const diff=Number.isFinite(current)&&Number.isFinite(initial)?current-initial:null;
    return '<dt>'+esc(RELATION_LABELS[k])+'</dt><dd>'+fmt(current)+' <small>（'+(diff>0?'+':'')+fmt(diff)+'）</small>'+(Number.isFinite(current)?'<progress value="'+current+'" max="100" aria-label="'+esc(RELATION_LABELS[k])+'"></progress>':'')+'</dd>';
   }).join('')+'</dl>').join('')+
   (selected.values?lineChart({title:RELATION_LABELS[metric]+'｜公開關係歷程',points:plots,precision:1}):'')+compare+'</details></div>';
 }
 return profile;
}

const ROSTER_CATEGORIES=Object.freeze([['student','學生'],['caregiver','照顧者']]);
export const isRosterCategory=kind=>ROSTER_CATEGORIES.some(([id])=>id===kind);
export const normalizeRosterCategory=kind=>isRosterCategory(kind)?kind:'student';
// Resolve only an actor already in the authorized notebook projection.
export function knownPersonDestination(data,id){
 const target=data?.people.find(p=>p.id===id);
 if(!target)return null;
 return isRosterCategory(target.kind)?{tab:'people',id:target.id,category:target.kind}:{tab:'events',id:target.id};
}

export function rosterPeople(data,{category='student',search=''}={}){
 category=normalizeRosterCategory(category);
 const filtered=data.people.filter(p=>p.kind===category&&(p.name.includes(search)||p.status.includes(search)||
  (search&&String(p.seat??'').includes(search)))).sort((a,b)=>(a.seat??Infinity)-(b.seat??Infinity));
 const current=filtered.filter(p=>p.status==='已結屆'||!p.ended);
 const former=filtered.filter(p=>p.ended&&p.status!=='已結屆');
 return {current,former,ordered:[...current,...former]};
}

export function renderPersonNavigation(data,{selectedId=null,category='student',search='',open=false}={}){
 const {ordered}=rosterPeople(data,{category,search});
 const selected=data.people.find(person=>person.id===selectedId&&isRosterCategory(person.kind));
 const index=ordered.findIndex(person=>person.id===selectedId);
 const step=(label,dir,person)=>'<button type="button" data-person-step="'+dir+'"'+
  (person?' data-action="notebook-person:'+esc(person.id)+'"':' disabled')+'>'+label+'</button>';
 return '<span class="notebook-person-current" tabindex="-1" data-person-current role="status">'+
  (selected?seatNameMarkup(selected.seat,selected.name):'尚未選擇人物')+'</span>'+
  step('上一位','prev',index>0?ordered[index-1]:null)+step('下一位','next',ordered[index+1])+
  '<button type="button" class="notebook-roster-toggle" data-action="notebook-roster-toggle" aria-controls="notebook-roster-chooser" aria-expanded="'+String(open)+'">'+
  (open?'收合名冊':'展開名冊')+'</button>';
}

const rosterPersonButton=(p,selectedId,stacked=false)=>'<button type="button"'+(stacked?' class="roster-card-person"':'')+' data-action="notebook-person:'+esc(p.id)+'" aria-pressed="'+String(p.id===selectedId)+'">'+seatNameMarkup(p.seat,p.name,{stacked})+'</button>';

export function renderRosterLists(data,{selectedId=null,search='',category='student',mode='cards'}={}){
 const {current,former}=rosterPeople(data,{category,search});
 mode=mode==='list'?'list':'cards';
 const rows=rows=>rows.map(p=>{
  const portrait=mode==='cards'&&approvedArt(p.art)?
   '<canvas data-phase20-lazy-portrait data-story-portrait="'+esc(p.art)+'" data-expression="calm" data-story-wear="'+(portraitWear(data.season))+'" width="240" height="240" aria-hidden="true"></canvas>':'';
  const label=rosterPersonButton(p,selectedId,mode==='cards');
  return '<li class="roster-identity-card"'+(selectedId===p.id?' data-selected="true"':'')+'>'+portrait+label+'<small>'+esc(p.status)+(p.primary?'・主要聯絡人':'')+'</small></li>';
 }).join('');
 return '<ul class="roster-list roster-list--'+mode+'" aria-label="人物名單">'+(rows(current)||'<li>尚無可查閱人物。</li>')+'</ul>'+
  (former.length?'<h4>曾經的班級成員</h4><ul class="roster-list roster-list--'+mode+'">'+rows(former)+'</ul>':'');
}

export function renderPhase20People(data,{selectedId=null,search='',category='student',mode='cards',metric='5-1',portrait=null,sort=false,open=false}={}){
 if(!data)return '<p>正在讀取班級名冊。</p>';
 if(!isRosterCategory(category)){category=normalizeRosterCategory(category);selectedId=null;search='';}
 if(!Object.hasOwn(RELATION_LABELS,metric))metric='5-1';
 mode=mode==='list'?'list':'cards';
 const button=(label,action,pressed)=>'<button type="button" data-action="'+esc(action)+'"'+(pressed===undefined?'':' aria-pressed="'+String(pressed)+'"')+'>'+esc(label)+'</button>';
 const link=(p,stacked=false)=>rosterPersonButton(p,selectedId,stacked);
 const {current}=rosterPeople(data,{category,search});
 const selectedValue=p=>p.values?.[metric]?.current;
 const order=sort?[...current].sort((a,b)=>(selectedValue(b)??-1)-(selectedValue(a)??-1)):current;
 const profile=renderPhase20PersonDetails(data,{selectedId,portrait,metric});
 const matrix='<details class="roster-heat"><summary>班級關係熱力圖與數值表</summary><p>選擇關係項目；數字與底色一起呈現。— 代表無資料。</p><div class="roster-controls">'+TOWARD_TEACHER_CODES.map(code=>button(RELATION_LABELS[code],'notebook-relation-metric:'+code,metric===code)).join('')+'</div><div class="roster-heat__cells">'+current.map(p=>{
  const v=selectedValue(p);
  return '<div class="roster-heat__cell" style="--relation-intensity:'+(Number.isFinite(v)?Math.min(68,Math.max(0,v*.68)):0)+'%">'+link(p,true)+'<strong>'+fmt(v)+'</strong></div>';
 }).join('')+'</div>'+button(sort?'按座號排序':'按數值排序','notebook-relation-sort',sort)+
 '<table class="roster-values"><thead><tr><th scope="col">人物</th><th scope="col">'+esc(RELATION_LABELS[metric])+'</th></tr></thead><tbody>'+order.map(p=>'<tr><th scope="row">'+link(p)+'</th><td>'+fmt(selectedValue(p))+'</td></tr>').join('')+'</tbody></table></details>';
 return '<section class="phase20-roster notebook-people"'+(open?' data-roster-open':'')+
  '><h3>'+esc(data.className)+'｜班級人物</h3><div class="roster-controls notebook-person-navigation" data-person-navigation>'+
  renderPersonNavigation(data,{selectedId,category,search,open})+'</div>'+
  '<div class="roster-layout"><div class="notebook-roster-chooser" id="notebook-roster-chooser" aria-label="選擇人物">'+
  '<div class="notebook-roster-settings">'+
  '<div class="notebook-roster-group" role="group" aria-labelledby="notebook-category-label"><strong id="notebook-category-label">人物分類</strong><div class="roster-controls">'+
  ROSTER_CATEGORIES.map(([id,label])=>button(label,'notebook-person-category:'+id,id===category)).join('')+
  '</div></div><div class="notebook-roster-group" role="group" aria-labelledby="notebook-mode-label"><strong id="notebook-mode-label">名冊顯示方式</strong><div class="roster-controls">'+
  button('立繪','notebook-roster-mode:cards',mode==='cards')+button('文字','notebook-roster-mode:list',mode==='list')+
  '</div></div></div><label>搜尋人物 <input type="search" data-notebook-search="people" aria-label="搜尋人物姓名" value="'+esc(search)+'"></label>'+
  (category==='student'&&data.vacancies.length?'<p>保留空號：'+data.vacancies.join('、')+'</p>':'')+
  '<div class="notebook-person-list" data-roster-category="'+esc(category)+'" tabindex="0" role="region" aria-label="人物名單捲動區">'+
  renderRosterLists(data,{selectedId,search,category,mode})+'</div></div>'+
  '<article class="notebook-person-details" tabindex="0" aria-label="人物詳細資料">'+profile+'</article></div>'+matrix+'</section>';
}
function portraitWear(season){return season==='winter'?'uniform-winter':'uniform-summer';}
