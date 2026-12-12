/** Standalone studio projection. No world, storage, receipts, RNG or transaction imports. */
import {PHASE21D_NARRATION_COPY as narration} from "../src/runtime/phase21d-narration-copy.r-5dc4b494a07ab653.js";
import {PHASE20_AVG_TEXT as special} from '../src/runtime/phase20-avg-text.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {BACKGROUND_ENTRIES} from './background-scenes.js';
import {renderStoryView} from "./story-view.r-5dc4b494a07ab653.js";
import {renderRescueOptions,renderRescueReminder,renderRescueSupply,renderRescueUse} from "./rescue-card-view.r-5dc4b494a07ab653.js";
import {SUPPLY_COPY} from './rescue-card-copy.js';
import {renderPanelSettlement} from './panel-settlement-view.js';
import {renderCareerGuide} from "./career-guide.r-5dc4b494a07ab653.js";
import {renderPhase20RatingCard} from "./phase20-career-view.r-5dc4b494a07ab653.js";
import {ENDING_RATING_PREVIEWS,ENDING_PREVIEW_COPY as ending} from "./ending-preview-copy.r-5dc4b494a07ab653.js";
import {endingSequenceForStudents,endingAfterwordNarration} from "./phase22-ending-pages.r-5dc4b494a07ab653.js";

export const SYSTEM_GROUPS=[['opening','開場與學期'],['rescue','年度與救命卡'],['enrollment','學籍變動'],['review','學期結算與失敗'],['ending','畢業與結局']];
const narrationSource='src/runtime/phase21d-narration-copy.js';
const specialSource='src/runtime/phase20-avg-text.js';
const rescueSource='web/rescue-card-view.js';
const endingSource='22-A 三年終局回憶與學生謝幕完整演出紀錄';
const row=(id,title,group,kind,source,extra={})=>({id:'system/'+id,title,group,kind,source,status:'正式來源・唯讀試演',...extra});
const narrative=(id,title,group,key)=>row(id,title,group,'avg',narrationSource,{pages:narration[key],scene:'校曆背景',actors:'無'});
const scenario=(type,group,id)=>row(id,special[type].title,group,'avg',specialSource,{pages:special[type].pages.map(p=>[p]),scenario:type,scene:'正式校園背景',actors:type==='failure'?'無':'示範學生',status:'正式原文・示範演出'});
const pending=(id,title,group,source)=>row(id,title,group,'pending',source,{status:'待正式來源／接線'});
const design=(id,title)=>row(id,title,'ending','ending',endingSource,{status:'定稿試演・未接線'});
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
 pending('vacation-progress','連假與寒暑假週快轉','review','web/game.js → 假期週快轉'),
 pending('daily-context','主畫面固定行程、當日提示與進度','opening','web/game.js、web/presentation.js'),
 pending('student-procedures','學生個別程序、輔導與跟進','enrollment','src/runtime/procedures.js、web/notebook-tasks.js'),
 pending('festival-recap','春節六日回顧','review','web/p-career-view.js → pFestivalRecap'),
 pending('aftercare','六月善後與每週回顧','review','src/runtime/aftercare.js、web/game.js'),
 pending('graduation-live','校曆上的畢業典禮','ending','src/runtime/graduation.js、web/game.js'),
 pending('senior-results','高中修業資格與升學紀錄','ending','web/senior-summary.js、web/phase20-academics.js'),
 pending('completion','完成主卡、畢業紀念冊與唯讀筆記','ending','web/phase20-career-view.js、web/notebook-reviews.js'),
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
  return row(key,'零事件｜'+pool.label,'opening','zero',s.category==='TG'?'web/assets/zero-tg-day-lines.json':'content/events-v1/P/'+s.category+'/零事件旁白.json',{lines:pool.lines,presentation:pool.presentation});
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
 const pages=endingSequenceForStudents(students,{recap:id==='system/ending-full'});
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
const previewDate='2026-07-20';

export function renderSystemPreview(item,s,fixture=()=>'' ){
 let entry=null,body='';
 if(s.ended)body='<p>演出結束。這次試演未寫入遊戲。</p>'+btn('重新試演','system-reset');
 else if(item.kind==='avg'||item.kind==='ending'){
  const pages=item.kind==='ending'?endingPreviewPages(item.id,s.count):item.pages.map(paragraphs=>({paragraphs}));
  const {paragraphs,background,cast=[]}=pages[s.page];
  const scene=item.scenario, showing=scene&&scene!=='failure'&&s.page>=3&&(scene==='in'||s.page<6);
  const backdrop=scene==='failure'&&s.page>=5?'school-teachers-office-day.webp':scene==='out'&&s.page>=6||scene==='failure'?'school-classroom-dusk.webp':'school-classroom-day.webp';
  entry=byFile(background??(item.id==='system/opening'&&s.page===0?'school-gate-day.webp':backdrop));
  body=(pages[s.page].title?'<h2>'+esc(pages[s.page].title)+'</h2>':'')+renderStoryView({page:{text:paragraphs.join('\n\n'),paragraphs,speaker:null,presentation:'narration'},pageIndex:s.page,pageCount:pages.length,canPrevious:s.page>0,canNext:s.page<pages.length-1,canFinish:s.page===pages.length-1,nextOnSurface:item.kind!=='ending',sceneView:{label:entry?.sceneLabel??'校園',speaker:'旁白',cast:showing?[student(41,'center','calm')]:cast}});
 }else if(item.kind==='zero'){
  const dateType=item.presentation==='date-and-narration-confirm-next-day';
  body='<div class="story story--idle">'+(dateType?'<p><time datetime="'+previewDate+'">'+previewDate+'</time>（示範日期）</p>':'')+'<p data-system-zero-line>'+esc(item.lines[s.page])+'</p>'+(dateType?btn('進入下一天','system-line-next'):'')+'</div><label>旁白編號 <select data-system-field="page">'+item.lines.map((_,i)=>'<option value="'+i+'"'+(s.page===i?' selected':'')+'>'+(i+1)+'／'+item.lines.length+'</option>').join('')+'</select></label><nav>'+btn('上一則','system-line-prev',s.page===0)+btn('下一則','system-line-next',s.page+1===item.lines.length)+'</nav>';
 }else if(['reminder','choice','use','supply'].includes(item.kind)){
  let card=item.kind==='reminder'?(s.optionMode==='choice'?(s.used?use(s.used):choice(s)):renderRescueReminder()):item.kind==='choice'?(s.used?use(s.used):choice(s)):item.kind==='use'?use(item.state):renderRescueSupply({rotation:item.rotation,success:s.success,beforeCount:12,afterCount:s.success?13:12},{revealed:s.revealed,lines:s.lines});
  if(item.kind==='supply')card='<label>試演結果 <select data-system-field="success"><option value="true"'+(s.success?' selected':'')+'>抽中</option><option value="false"'+(!s.success?' selected':'')+'>沒抽中</option></select></label>'+card;
  if(item.kind==='choice'&&!s.used)card='<label>持有狀態 <select data-system-field="optionMode"><option value="available">有卡可用</option><option value="empty"'+(s.optionMode==='empty'?' selected':'')+'>沒有卡片</option></select></label>'+card;
  body='<section class="dialog rescue-dialog system-preview__card" aria-label="'+esc(item.title)+'">'+card+'</section>';
 }else if(item.kind==='fixture')body=fixture(item.fixture,s.page);
 else if(item.kind==='panel')body='<label>試演分支<select data-system-field="settlement"><option value="changed">有整數變化</option><option value="none"'+(s.settlement==='none'?' selected':'')+'>未達顯示精度</option></select></label>'+renderPanelSettlement({changes:s.settlement==='none'?[]:[{name:'精神',start:4,end:10,delta:'+6'}]});
 else if(item.kind==='rating')body=renderPhase20RatingCard(item.terminal);
 else if(item.kind==='guide')body=renderCareerGuide(s.chapter);
 else body='<p>尚無可用的合法展示資料或正式接線。此處只顯示來源，不產生結果、成績或收據。</p>';
 const countControl=['system/ending-students','system/ending-full'].includes(item.id)?'<label>謝幕人數 <select data-system-field="count">'+[40,41,42,43,44].map(n=>'<option'+(n===s.count?' selected':'')+'>'+n+'</option>').join('')+'</select></label>':'';
 return {entry,html:'<main class="screen avg-story-preview system-preview'+(item.kind==='ending'?' system-preview--ending':'')+'" data-system-preview="'+esc(item.id)+'"><header class="system-preview__header"><h1>'+esc(item.title)+'</h1><p>'+esc(item.status)+'｜僅試演，不寫入遊戲。</p><small>來源：'+esc(item.source)+'</small>'+countControl+'</header><section class="system-preview__body">'+body+'</section></main>'};
}

export function updateSystemPreview(item,s,action){
 if(action==='system-reset')return {...systemPreviewState(item.id),count:s.count};
 if(s.ended)return s;
 if(action==='next'||action==='previous'){
  const length=item.kind==='ending'?endingPreviewPages(item.id,s.count).length:item.pages?.length??1;
  return {...s,page:Math.max(0,Math.min(length-1,s.page+(action==='next'?1:-1)))};
 }
 if(action==='system-line-next'||action==='system-line-prev')return {...s,page:Math.max(0,Math.min(item.lines.length-1,s.page+(action==='system-line-next'?1:-1)))};
 if(action==='rescue-select')return {...s,optionMode:'choice'};
 if(action.startsWith('rescue-use:')){const key=action.slice('rescue-use:'.length);return available(s).includes(key)?{...s,used:key}:s;}
 if(action==='rescue-next')return {...s,lines:s.lines+1};
 if(action==='rescue-reveal')return {...s,revealed:true,lines:1};
 if(action.startsWith('year-result-page:')&&item.kind==='fixture')return {...s,page:Math.max(0,Math.min(3,Number(action.split(':')[1])||0))};
 if(action.startsWith('career-guide-chapter:')&&item.kind==='guide')return {...s,chapter:Math.max(0,Math.min(11,Number(action.split(':')[1])||0))};
 return ['finish','rescue-dismiss','rescue-card-ack','rescue-supply-ack','panel-settlement-close'].includes(action)?{...s,ended:true}:s;
}
