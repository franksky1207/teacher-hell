/** Standalone studio projection. No world, storage, receipts, RNG or transaction imports. */
import {PHASE21D_NARRATION_COPY as narration} from "../src/runtime/phase21d-narration-copy.r-5dc4b494a07ab653.js";
import {PHASE20_AVG_TEXT as special} from '../src/runtime/phase20-avg-text.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {BACKGROUND_ENTRIES,backgroundVariantLabel} from './background-scenes.js';
import {renderStoryView} from "./story-view.r-8865a87d3cef0033.js";
import {renderRescueOptions,renderRescueReminder,renderRescueSupply,renderRescueUse} from "./rescue-card-view.r-5dc4b494a07ab653.js";
import {SUPPLY_COPY} from './rescue-card-copy.js';
import {renderPanelSettlement} from "./panel-settlement-view.r-0f10b990ad2fd511.js";
import {renderCareerGuide} from "./career-guide.r-91708564adc3e4ac.js";
import {renderPhase20RatingCard} from "./phase20-career-view.r-46636d3fc51078bd.js";
import {ENDING_RATING_PREVIEWS,ENDING_PREVIEW_COPY as ending} from "./ending-preview-copy.r-5dc4b494a07ab653.js";
import {endingSequenceForStudents,endingAfterwordNarration,withEndingAfterword} from "./phase22-ending-pages.r-5dc4b494a07ab653.js";
import {savedEndingView} from "./phase22-ending-view.r-46636d3fc51078bd.js";
import {projectPhase20AvgScene,renderPhase20AvgHeading} from "./phase20-avg-view.r-8865a87d3cef0033.js";
import {narrationPreviewContexts,zeroPreviewContexts,systemEntryContexts,previewCalendarDay} from "./system-preview-context.r-aeb9187944b9c4de.js";
import {renderSystemCalendarPanel} from "./system-preview-panels.r-46636d3fc51078bd.js";
import {slotDisplayName} from "./system-calendar-view.r-aeb9187944b9c4de.js";
import {contextMusic} from "./music-context.r-8865a87d3cef0033.js";
import {movementAt} from "../src/runtime/academic-movement.r-8865a87d3cef0033.js";
import {yearData} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {storyCostume} from "./story-art-context.r-8865a87d3cef0033.js";
import {SENIOR_CALENDAR_VERSION} from "../src/calendar/calendar.r-8865a87d3cef0033.js";

export const SYSTEM_GROUPS=[['opening','開場與學期'],['rescue','年度與救命卡'],['enrollment','學籍變動'],['review','學期結算與失敗'],['ending','畢業與結局']];
const narrationSource='src/runtime/phase21d-narration-copy.js';
const specialSource='src/runtime/phase20-avg-text.js';
const rescueSource='web/rescue-card-view.js';
const endingSource='22-A 三年終局回憶與學生謝幕完整演出紀錄';
const row=(id,title,group,kind,source,extra={})=>({id:'system/'+id,title,group,kind,source,status:'正式來源・唯讀試演',...extra});
const narrative=(id,title,group,key)=>row(id,title,group,'avg',narrationSource,{pages:narration[key],narrationKey:key,scene:'正式校曆背景',actors:'無'});
const scenario=(type,group,id)=>row(id,special[type].title,group,'avg',specialSource,{pages:special[type].pages.map(p=>[p]),scenario:type,scene:'正式校園背景',actors:type==='failure'?'無':'示範學生',status:'正式原文・示範演出'});
const panel=(id,title,group,source)=>row(id,title,group,'calendar',source,{panel:id,status:'正式版型・唯讀情境'});
const design=(id,title)=>row(id,title,'ending','ending',endingSource,{status:'正式演出・隔離試演'});
export const FIXED_SYSTEM_ROWS=[
 narrative('opening','開場與四狀態教學','opening','opening'),
 narrative('semester-a','新學期（實際恢復）','opening','semesterA'),
 narrative('semester-b','新學期（沒有恢復）','opening','semesterB'),
 narrative('year2-a','高二年度獎勵（獲得）','rescue','year2A'),
 narrative('year2-b','高二年度獎勵（滿額）','rescue','year2B'),
 narrative('year3-a','高三年度獎勵（獲得）','rescue','year3A'),
 narrative('year3-b','高三年度獎勵（滿額）','rescue','year3B'),
 row('rescue-reminder','救命卡提醒','rescue','reminder',rescueSource),
 row('rescue-choice','手動使用救命卡','rescue','choice',rescueSource),
 ...STATE_NAMES.map((state,i)=>row('rescue-use-'+i,'使用後旁白｜'+state,'rescue','use','web/rescue-card-copy.js',{state})),
 ...SUPPLY_COPY.map((copy,i)=>row('rescue-luck-'+(i+1),'今日的小確幸｜'+copy.title,'rescue','supply','web/rescue-card-copy.js',{rotation:i+1})),
 scenario('out','enrollment','transfer-out'),scenario('in','enrollment','transfer-in'),scenario('failure','review','semester-failure'),
 ...[['semester-review','學期回顧','semester'],['annual-review','學年結算','annual'],['failure-summary','失敗結果與重試','failure']].map(([id,title,fixture])=>row(id,title,'review','fixture','web/notebook-reviews.js、web/year-result.js',{fixture,status:'正式版型・隔離示範'})),
 row('panel-settlement','教師數值結算','review','panel','web/panel-settlement-view.js',{status:'正式版型・隔離示範'}),
 row('guide','導師生涯指南','opening','guide','web/career-guide.js'),
 panel('vacation-progress','連假與寒暑假週快轉','review','web/game.js → 假期週快轉'),
 panel('daily-context','主畫面固定行程、當日提示與進度','opening','web/game.js、web/presentation.js'),
 panel('student-procedures','學生個別程序、輔導與跟進','enrollment','src/runtime/procedures.js、web/notebook-tasks.js'),
 panel('festival-recap','春節六日回顧','review','web/p-career-view.js → pFestivalRecap'),
 panel('aftercare','六月善後與每週回顧','review','src/runtime/aftercare.js、web/game.js'),
 panel('graduation-live','校曆上的畢業典禮','ending','src/runtime/graduation.js、web/game.js'),
 panel('senior-results','高中修業資格與升學紀錄','ending','web/senior-summary.js、web/phase20-academics.js'),
 panel('completion','完成主卡、畢業紀念冊與唯讀筆記','ending','web/phase20-career-view.js、web/notebook-reviews.js'),
 ...ENDING_RATING_PREVIEWS.map(({difficulty,terminal})=>row('rating-'+difficulty,'六階總評｜'+(difficulty==='easy'?'簡單':'普通'),'ending','rating','21-F formal-pair-results.json、正式總評元件',{terminal,status:'真實終局數值・非完整存檔'})),
 design('ending-semesters','六學期回憶'),
 design('ending-full','三年終局：回憶、謝幕與落幕'),
 design('ending-students','全班謝幕、畢業典禮與空教室'),
 design('ending-ceremony','畢業典禮回憶（單段試演）'),
 design('ending-classroom','最後的空教室（單段試演）'),
 row('ending-afterword','七、八月升學後日談','ending','ending',endingSource,{status:'正式定稿旁白・不展示虛構升學結果'}),
];
export const ZERO_ASSETS=[
 '../content/events-v1/P/P1/零事件旁白.json',
 '../content/events-v1/P/P4/零事件旁白.json',
 './assets/zero-tg-day-lines.json',
].map(p=>new URL(p,import.meta.url));

export function zeroSystemRows(sources){
 if(sources.length!==3||sources.map(s=>s.category).join(',')!=='P1,P4,TG')throw Error('零事件旁白來源不符');
 const result=sources.flatMap(s=>s.pools.map(pool=>{
  if(!Array.isArray(pool.lines)||pool.lines.some(line=>typeof line!=='string'||!line.trim()))throw Error('零事件旁白不完整');
  const key=s.category==='TG'?'zero-tg-day':s.category==='P1'?'zero-p1-holiday':'zero-p4-'+pool.id;
  return row(key,'零事件｜'+pool.label,'opening','zero',s.category==='TG'?'web/assets/zero-tg-day-lines.json':'content/events-v1/P/'+s.category+'/零事件旁白.json',{lines:pool.lines,presentation:pool.presentation,category:s.category,poolId:pool.id});
 }));
 if(result.length!==14||new Set(result.map(r=>r.id)).size!==14||result.reduce((n,r)=>n+r.lines.length,0)!==504)throw Error('零事件旁白應有 14 池、504 則');
 return result;
}

const assetName=e=>e.scene+'-'+e.variant+'.webp';
const byFile=file=>BACKGROUND_ENTRIES.find(e=>assetName(e)===file);
const chunks=(item,n)=>Array.from({length:Math.ceil(item.paragraphs.length/n)},(_,i)=>({...item,paragraphs:item.paragraphs.slice(i*n,(i+1)*n)}));
export function endingPreviewPages(id,count=40){
 if(!Number.isInteger(count)||count<40||count>44)throw Error('謝幕試演需選擇 40～44 人');
 const ceremony=chunks(ending.ceremony,4),classroom=chunks(ending.classroom,4);
 if(id==='system/ending-afterword')return endingAfterwordNarration();
 if(id==='system/ending-semesters')return ending.semesters;
 if(id==='system/ending-ceremony')return ceremony;
 if(id==='system/ending-classroom')return classroom;
 const students=Array.from({length:count},(_,i)=>student(i+1,'center','happy'));
 const base=endingSequenceForStudents(students,{recap:id==='system/ending-full'});
 const pages=id==='system/ending-full'?withEndingAfterword({pages:base},{stage:'sealed'}).pages:base;
 if(pages.some(page=>page.background&&!byFile(page.background)))throw Error('缺少終局背景');
 return pages;
}
function student(n,position,expression){
 const id='student-'+String(n).padStart(3,'0');
 return {kind:'student',id,name:'示範學生 '+n,position,expression,wear:'uniform-summer',artId:id,speaking:false};
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,disabled=false)=>'<button type="button" data-action="'+esc(action)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
export const systemPreviewState=(id)=>({id,page:0,ended:false,count:40,revealed:false,lines:1,success:true,used:null,optionMode:'available',settlement:'changed',chapter:0});
const states={精神:4,熱忱:8,情緒:10,掌控:45};
const available=s=>s.used?[]:s.optionMode==='empty'?[]:STATE_NAMES.filter(k=>states[k]<10&&states[k]>0);
const choice=s=>renderRescueOptions({count:s.optionMode==='empty'?0:20},states,available(s));
const use=(state)=>renderRescueUse({state,before:4,after:10});
const momentLabel=m=>m.date+'・高'+('一二三'[m.context.grade-1])+'・'+slotDisplayName(m.slotId)+(m.entry?.sceneLabel?'・'+m.entry.sceneLabel+' '+backgroundVariantLabel(m.entry):'');
const select=(label,field,choices,current)=>'<label>'+esc(label)+' <select data-system-field="'+esc(field)+'">'+choices.map((choice,i)=>'<option value="'+i+'"'+(i===current?' selected':'')+'>'+esc(choice)+'</option>').join('')+'</select></label>';
const momentCache=new WeakMap();
const moments=item=>{
 if(!momentCache.has(item))momentCache.set(item,item.kind==='zero'?zeroPreviewContexts(item.category,item.poolId):
  item.narrationKey?narrationPreviewContexts(item.narrationKey):item.kind==='calendar'?systemEntryContexts(item.panel):[]);
 return momentCache.get(item);
};
const transferMoments=kind=>[2027,2028,2029].flatMap(year=>{
 const y=yearData(year);
 return (kind==='in'?[y.winterCamp,y.summerCamp]:[y.winterFinal,y.springFinal]).filter(d=>movementAt(d,kind==='in'?'enter':'review')===kind);
});
const previewEndingContext={preview:true,completion:null,previewTerminal:ENDING_RATING_PREVIEWS[0].terminal,summer:{stage:'sealed'},programmeName:()=>null};
function narrationBody(p,index,total,{entry,cast=[],finish=false,nextOnSurface=false}={}){
 return renderStoryView({page:{text:p.join('\n\n'),paragraphs:p,speaker:null,presentation:'narration'},pageIndex:index,pageCount:total,
  canPrevious:index>0,canNext:index<total-1,canFinish:finish&&index===total-1,nextOnSurface,sceneView:{label:entry.sceneLabel,speaker:'旁白',cast}});
}
function innerEndingView(pages,index,count){
 const students=Array.from({length:count},(_,i)=>student(i+1,'center','happy'));
 const formal=savedEndingView({pages,students},index,previewEndingContext);
 // The studio owns its outer surface, opening action and mode toggles. Only
 // the formal page body is reused inside, not the player's enclosing shell.
 const body=formal.html.replace(/^<main[^>]*>/,'').replace(/<\/main>$/,'');
 return {entry:formal.entry,body};
}

// Keep the technical provenance on the catalog row, separate from its visible credit.
function sourceLabel(item){
 if(item.kind==='zero')return {TG:'一般上課日旁白',P1:'一般假日旁白',P4:'考試與活動日旁白'}[item.category];
 if(item.kind==='calendar')return {
  'daily-context':'校曆與每日行程','vacation-progress':'假期行程','student-procedures':'學生輔導與跟進',
  'festival-recap':'春節六日回顧','graduation-live':'校曆畢業典禮','aftercare':'六月善後紀錄',
  'senior-results':'修業與升學紀錄',completion:'完成生涯回顧'
 }[item.panel];
 if(item.scenario)return '學籍異動與學期失敗演出';
 return {
  avg:'開場、學期與年度旁白',ending:'三年終局回憶與學生謝幕',rating:'三年總評驗證樣本',
  reminder:'救命卡提醒',choice:'救命卡選擇畫面',use:'救命卡使用旁白',supply:'今日的小確幸旁白',
  fixture:'學期回顧與學年結算',panel:'教師數值結算',guide:'導師生涯指南'
 }[item.kind];
}

export function renderSystemPreview(item,s,fixture=()=>'',version=null){
 let entry=null,body='',track='school',controls='';
 if(s.ended)body='<p>演出結束。這次試演未寫入遊戲。</p>'+btn('重新試演','system-reset');
 else if(item.kind==='ending'){
  const pages=endingPreviewPages(item.id,s.count);
  ({entry,body}=innerEndingView(pages,s.page,s.count));
  if(pages[s.page].act==='july'&&s.page<pages.length-1)body+='<p>唯讀試演連續展示八月與回顧版型；不執行遊戲的暑期升學程序。</p>';
  if(pages[s.page].act==='rating')body='<p>此總評是既有正式驗證樣本，與示範名單無關。</p>'+body;
 }else if(item.scenario){
  const kind=item.scenario;
  const dates=kind==='failure'?[]:transferMoments(kind);
  const d=dates[s.context??0]??dates[0];
  const day=d?previewCalendarDay(d):null;
  const slotId=kind==='in'?day?.slots[0].id:day?.slots.at(-1).id;
  const {wear,cell}=d?storyCostume({position:{date:d,slotId},extensions:{'teacher-hell/world':{plan:{startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION}}}}):{};
  const seat=kind==='in'?40:18;
  const actor=kind==='failure'?null:{...student(kind==='in'?41:18,'center','calm'),wear,cell};
  const v=projectPhase20AvgScene(kind,s.page,{actor,seat,previousCount:39});
  entry=v.background;
  if(dates.length)controls=select('示範學籍日期','context',dates,s.context??0);
  body=renderPhase20AvgHeading(v)+renderStoryView(v.view);
 }else if(['avg','zero','calendar'].includes(item.kind)){
  const choices=moments(item),chosen=s.context??0,m=choices[chosen]??choices[0];
  if(m){
   entry=m.entry;track=contextMusic(m.context);
   const contextSelect=choices.length>1?select('正式校曆情境','context',choices.map(momentLabel),chosen):'';
   controls=contextSelect+'<p class="system-preview__context"><time datetime="'+esc(m.date)+'">'+esc(m.date)+'</time>・高'+('一二三'[m.context.grade-1])+'・'+esc(slotDisplayName(m.slotId))+'</p>';
  }
  if(item.kind==='avg')body=narrationBody(item.pages[s.page],s.page,item.pages.length,{entry,finish:true});
  if(item.kind==='zero'){
   controls+=select('旁白編號','page',item.lines.map((_,i)=>(i+1)+'／'+item.lines.length),s.page);
   body='<section data-system-zero-line>'+narrationBody([item.lines[s.page]],0,1,{entry})+'</section>';
  }
  if(item.kind==='calendar')body=renderSystemCalendarPanel(item.panel,m,s);
 }else if(['reminder','choice','use','supply'].includes(item.kind)){
  let card=item.kind==='reminder'?(s.optionMode==='choice'?(s.used?use(s.used):choice(s)):renderRescueReminder()):item.kind==='choice'?(s.used?use(s.used):choice(s)):item.kind==='use'?use(item.state):renderRescueSupply({rotation:item.rotation,success:s.success,beforeCount:12,afterCount:s.success?13:12},{revealed:s.revealed,lines:s.lines});
  if(item.kind==='supply')card='<label>試演結果 <select data-system-field="success"><option value="true"'+(s.success?' selected':'')+'>抽中</option><option value="false"'+(!s.success?' selected':'')+'>沒抽中</option></select></label>'+card;
  if(item.kind==='choice'&&!s.used)card='<label>持有狀態 <select data-system-field="optionMode"><option value="available">有卡可用</option><option value="empty"'+(s.optionMode==='empty'?' selected':'')+'>沒有卡片</option></select></label>'+card;
  body='<section class="dialog rescue-dialog system-preview__card" aria-label="'+esc(item.title)+'">'+card+'</section>';
 }else if(item.kind==='fixture')body=fixture(item.fixture,s.page);
 else if(item.kind==='panel')body='<label>試演分支<select data-system-field="settlement"><option value="changed">有整數變化</option><option value="none"'+(s.settlement==='none'?' selected':'')+'>未達顯示精度</option></select></label>'+renderPanelSettlement({changes:s.settlement==='none'?[]:[{name:'精神',start:4,end:10,delta:'+6'}]});
 else if(item.kind==='rating')body=renderPhase20RatingCard(item.terminal);
 else if(item.kind==='guide')body=renderCareerGuide(s.chapter);
 else body='<p>尚無可展示的正式資料；不產生結果、成績或收據。</p>';
 const countControl=['system/ending-students','system/ending-full'].includes(item.id)?'<label>謝幕人數 <select data-system-field="count">'+[40,41,42,43,44].map(n=>'<option'+(n===s.count?' selected':'')+'>'+n+'</option>').join('')+'</select></label>':'';
 return {entry,track,html:'<main class="screen avg-story-preview system-preview'+(item.kind==='ending'?' system-preview--ending':'')+'" data-system-preview="'+esc(item.id)+'"><header class="system-preview__header"><h1>'+esc(item.title)+'</h1><p>'+esc(item.status)+'｜僅試演，不寫入遊戲。</p><small>來源：'+esc(sourceLabel(item)??item.title)+'・'+(version?'版本 '+esc(version):'版本未標示')+'</small>'+countControl+controls+'</header><section class="system-preview__body">'+body+'</section></main>'};
}

export function updateSystemPreview(item,s,action){
 if(action==='system-reset')return {...systemPreviewState(item.id),count:s.count};
 if(s.ended)return s;
 if(action==='next'||action==='previous'){
  const length=item.kind==='ending'?endingPreviewPages(item.id,s.count).length:item.pages?.length??1;
  return {...s,page:Math.max(0,Math.min(length-1,s.page+(action==='next'?1:-1)))};
 }
 if(item.panel==='completion'){
  if(action==='system-completion-destinations')return {...s,reviewMode:'destinations'};
  if(/^notebook-career-mode:(timeline|album|rating)$/.test(action))return {...s,reviewMode:action.split(':')[1]};
  if(/^notebook-career-stage:[0-5]$/.test(action))return {...s,stageIndex:Number(action.at(-1))};
 }
 if(action==='ending-close'&&item.kind==='ending')return {...s,ended:true};
 if(action==='rescue-select')return {...s,optionMode:'choice'};
 if(action.startsWith('rescue-use:')){const key=action.slice('rescue-use:'.length);return available(s).includes(key)?{...s,used:key}:s;}
 if(action==='rescue-next')return {...s,lines:s.lines+1};
 if(action==='rescue-reveal')return {...s,revealed:true,lines:1};
 if(action.startsWith('year-result-page:')&&item.kind==='fixture')return {...s,page:Math.max(0,Math.min(3,Number(action.split(':')[1])||0))};
 if(action.startsWith('career-guide-chapter:')&&item.kind==='guide')return {...s,chapter:Math.max(0,Math.min(11,Number(action.split(':')[1])||0))};
 return ['finish','rescue-dismiss','rescue-card-ack','rescue-supply-ack','panel-settlement-close'].includes(action)?{...s,ended:true}:s;
}
