import {projectRescueHistory} from "./notebook-rescue.r-2e067b9b1711157f.js";
import {labelParts} from "./ui-label.r-2e067b9b1711157f.js";
import {yearData} from "../src/calendar/calendar.r-2e067b9b1711157f.js";
import {TG_INTERACTION_FACT} from "../src/runtime/student-exposure.r-2e067b9b1711157f.js";
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {pCareerHistory} from "../src/runtime/p-career-state.r-2e067b9b1711157f.js";
import {readPlayerView,readPlayerViewFromStoredWorld} from "../src/runtime/views.r-2e067b9b1711157f.js";
import {requireDurablyValidatedWorld} from "../src/storage/indexeddb.r-2e067b9b1711157f.js";
import {renderStoryText,storySubject} from '../src/runtime/story-text.js';
import {addDays,weekday} from '../src/calendar/civil.js';
import {playerPanelChanges} from './phase20-panel-format.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='teacher-hell/world';
const safeDate=(d,now)=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=now;
const term=(date,version)=>{
 const y=Number(date.slice(0,4));
 try{
  const calendar=yearData(y,version);
  return date>calendar.springFinal?y+'學年度上學期':date>calendar.winterFinal?(y-1)+'學年度下學期':(y-1)+'學年度上學期';
 }catch{return '學期未標示';}
};

export function projectPhase20Journal(world){return projectJournal(world,readPlayerView(world));}
export function projectPhase20JournalFromStoredWorld(world){
 requireDurablyValidatedWorld(world);
 return projectJournal(world,readPlayerViewFromStoredWorld(world));
}
function projectJournal(world,known){
 const runtime=world.extensions[key],n=world.numeric.evolution.world,now=world.position.date;
 const profiles=n.registry?.profiles??{};
 const subject=storySubject(world),entries=[];
 const names=ids=>[...new Set(ids)].flatMap(id=>
  id===world.identity.playerId||!profiles[id]?.displayName?[]:[{name:profiles[id].displayName,id}]);
 const text=s=>renderStoryText(s??'',subject);
 const facts=new Map(runtime.facts.map(f=>[f.id,f]));
 const knownFacts=new Map(known.facts.map(f=>[f.id,f]));
 const exposed=new Map();
 for(const f of runtime.facts){
  if(f.data?.type!==TG_INTERACTION_FACT||!f.witnessIds.includes(world.identity.playerId))continue;
  const ids=exposed.get(f.eventId)??new Set();
  for(const id of f.data.students??[])ids.add(id);
  exposed.set(f.eventId,ids);
 }
 const confirms=new Map(runtime.history.filter(h=>h.type==='tg-career-confirm').map(h=>[h.eventId,h]));
 const choices=new Map(known.choices.map(x=>[x.eventId,x]));
 const receipts=new Map([...runtime.numericArchives.flatMap(a=>a.receipts),...world.numeric.receipts].map(r=>[r.id,r]));
 const finishes=new Map(runtime.history.filter(h=>h.type==='p-career-complete'&&h.data.receiptId).map(h=>[h.data.occurrenceKey,h]));
 const bySource=new Map(),enrollmentCause=new Map();
 for(const h of runtime.history){
  if(h.type==='school-movement-check')bySource.set(h.id,h);
  if(h.type==='school'&&h.data.change?.type==='school-enroll'&&!enrollmentCause.has(h.operationId))enrollmentCause.set(h.operationId,h.data.basisFactId);
 }
 const consumed=new Set();
 const append=(title,date,extra={})=>{if(safeDate(date,now))entries.push({title:text(title),date,term:term(date,runtime.plan.calendarVersion),people:[],choice:null,result:null,changes:[],...extra});};
 for(const h of runtime.history){
  if(h.type==='tg-career-finish'){
   const confirmation=confirms.get(h.eventId),story=confirmation&&tgCareerStory(confirmation.data.storyId);
   if(!story)continue;
   const fact=confirmation.factIds.map(id=>facts.get(id)).find(f=>f?.data?.type==='tg-formal-outcome'&&f.witnessIds.includes(world.identity.playerId));
   if(fact)consumed.add(fact.id);
   append(story.title,h.at.date,{people:names(exposed.get(h.eventId)??[]),
    choice:text(choices.get(h.eventId)?.optionText??choices.get(h.eventId)?.text) || null,
    result:fact?text(fact.description):null,changes:playerPanelChanges(h.data.before,h.data.after)});
  }else if(h.type==='phase20-avg-finish'){
   const source=bySource.get(h.data.sourceId);
   if(source?.type!=='school-movement-check')continue;
   const movement=source.data.direction;
   const id=movement==='out'?source.data.personId:
    n.registry?.enrollments.find(e=>e.from===source.at.date&&e.reason===enrollmentCause.get(source.operationId))?.personId;
   append(movement==='out'?'學生轉出':'學生轉入',h.at.date,{people:names(id?[id]:[])});
  }
 }
 for(const entry of projectRescueHistory(world)?.entries??[])append(entry.title,entry.date,{result:entry.result});
 for(const event of pCareerHistory(world)){
  if(!event.completed)continue;
  const h=finishes.get(event.occurrenceKey), receipt=h&&receipts.get(h.data.receiptId)?.pTeacherState;
  append(event.title,event.date,{people:names(Object.values(event.bindings??{})),changes:receipt?playerPanelChanges(receipt.before,receipt.after):[]});
 }
 for(const f of knownFacts.values()){
  if(consumed.has(f.id))continue;
  if(['tg-formal-outcome',TG_INTERACTION_FACT].includes(facts.get(f.id)?.data?.type)||facts.get(f.id)?.data?.graduationSummary)continue;
  append(f.description,f.learnedAt?.date,{people:names(f.subjectIds??[])});
 }
 for(const f of runtime.facts){
  if(f.data?.graduationSummary&&f.witnessIds.includes(world.identity.playerId))
   append('畢業典禮',f.occurredAt?.date,{result:text(f.data.graduationSummary.description)});
 }
 entries.sort((a,b)=>b.date.localeCompare(a.date));
 return {entries,today:now};
}

const button=(label,action,pressed)=>'<button type="button" data-action="'+esc(action)+'"'+(pressed===undefined?'':' aria-pressed="'+(pressed?'true':'false')+'"')+'>'+esc(label)+'</button>';
export function renderPhase20Journal(data,{mode='time',date='',termFilter='',person='',search='',page=1,month=null}={}){
 if(!data)return '<p>正在查閱已保存的日誌。</p>';
 const all=data.entries;
 const terms=[...new Set(all.map(e=>e.term))],people=[...new Set(all.flatMap(e=>e.people.map(p=>p.name)))];
 const picked=all.filter(e=>(!date||e.date===date)&&(!termFilter||e.term===termFilter)&&
  (!person||e.people.some(p=>p.name===person))&&(!search||[e.title,e.choice,e.result,...e.people.map(p=>p.name)].some(x=>x?.includes(search))));
 const limit=12,pages=Math.max(1,Math.ceil(picked.length/limit)),index=Math.min(pages,Math.max(1,page));
 const visible=picked.slice((index-1)*limit,index*limit);
 const short=s=>s.length>120?s.slice(0,120)+'…':s;
 const cards=visible.map((e,i)=>{
  const detail=(e.choice?'<p><strong>你的選擇：</strong>'+esc(e.choice)+'</p>':'')+
   (e.result?'<p><strong>已揭露結果：</strong>'+esc(e.result)+'</p>':'')+
   (e.changes.length?'<ul>'+e.changes.map(c=>'<li>'+esc(c.name)+' '+esc(c.delta)+'</li>').join('')+'</ul>':'');
  return '<article class="phase20-log__entry">'+
   (i===0||visible[i-1].date!==e.date?'<div class="phase20-log__date-node"><time datetime="'+esc(e.date)+'">'+esc(e.date)+'</time></div>':'')+
   '<div class="phase20-log__card"><p class="notebook-eyebrow">'+esc(e.term)+'</p><h4>'+esc(e.title)+'</h4>'+
   (e.people.length?'<p class="phase20-log__people">'+e.people.map(p=>button(p.name,'notebook-known-person:'+p.id)).join(' ')+'</p>':'')+
   (e.result?'<p class="phase20-log__summary">'+esc(short(e.result))+'</p>':'')+
   (detail?'<details class="notebook-original-detail"><summary>查看完整紀錄</summary>'+detail+'</details>':'')+'</div></article>';
 });
 const option=(label,values,chosen)=>'<option value="">'+esc(label)+'</option>'+values.map(v=>'<option value="'+esc(v)+'"'+(v===chosen?' selected':'')+'>'+esc(v)+'</option>').join('');
 const first=(month??date.slice(0,7)??'').slice(0,7)||data.today.slice(0,7);
 const start=first+'-01';
 const previous=addDays(start,-1).slice(0,7),next=addDays(start,32).slice(0,7);
 const marks=new Map();
 for(const e of all)if(e.date.startsWith(first))marks.set(e.date,(marks.get(e.date)??0)+1);
 const days=[];
 for(let d=start;d.startsWith(first);d=addDays(d,1)){
  if(d===start)for(let n=1;n<weekday(d);n++)days.push('<span aria-hidden="true"></span>');
  days.push(marks.has(d)?'<button type="button" data-action="notebook-log-date:'+d+'" aria-pressed="'+(date===d)+'" aria-label="'+d+'，'+marks.get(d)+' 件事件">'+labelParts(d.slice(8),marks.get(d)+'件')+'</button>':'<span>'+d.slice(8)+'</span>');
 }
 const calendar=mode==='calendar'?'<section class="phase20-log__calendar"><h4>已發生事件月曆｜'+esc(first)+'</h4>'+
  button('上一月','notebook-log-month:'+previous)+button('下一月','notebook-log-month:'+next)+
  '<div class="phase20-log__days">'+['一','二','三','四','五','六','日'].map(day=>'<strong>'+day+'</strong>').join('')+days.join('')+'</div></section>':'';
 return '<section class="phase20-log"><h3>事件日誌</h3><div class="roster-controls">'+button('時間軸','notebook-log-mode:time',mode==='time')+
  button('月曆','notebook-log-mode:calendar',mode==='calendar')+'</div><div class="phase20-log__filters">'+
  '<label>事件日期 <input type="date" data-journal-filter="date" max="'+esc(data.today)+'" value="'+esc(date)+'"></label>'+
  '<label>學期 <select data-journal-filter="term">'+option('所有學期',terms,termFilter)+'</select></label>'+
  '<label>人物 <select data-journal-filter="person">'+option('所有人物',people,person)+'</select></label>'+
  '<label>搜尋事件 <input type="search" data-journal-filter="search" value="'+esc(search)+'"></label></div>'+
  '<p class="notebook-log-overview">符合篩選的已知事件 <strong>'+picked.length+'</strong> 件</p>'+calendar+'<section class="phase20-log__timeline" aria-label="已發生的事件">'+(cards.join('')||'<p>尚無符合條件的已知事件。</p>')+'</section>'+
  (pages>1?'<nav class="roster-controls" aria-label="事件頁碼">'+(index>1?button('上一頁','notebook-log-page:'+(index-1)):'')+
   '<span>'+index+'／'+pages+'</span>'+(index<pages?button('下一頁','notebook-log-page:'+(index+1)):'')+'</nav>':'')+'</section>';
}
