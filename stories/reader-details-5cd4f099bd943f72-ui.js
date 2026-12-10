import {loadPackedStory,prefetchPackedStory} from './reader-details-5cd4f099bd943f72.js';
import {loadFastIndex,loadFastSummaries,loadPinnedPResponse} from './reader-fast-data.js';
import {
 filterStories, selectOptions, neighboringIds, sanitizeReaderPreferences, topicDisplayName, poolDisplayName,
 safeDetailPath, validateReaderIndex, validateReaderDetail, readerTechnicalTables, READER_STATES, projectReaderText, renderStoryText, SCHOOL_SUBJECTS
} from './reader-core.js';

const $=id=>document.getElementById(id);
const LIST_SIZE=60;
const state={listPage:0,byId:new Map(),summaryStatus:'idle',previewSubject:'數學',all:[],filtered:[],selected:null,detail:null,request:0,cache:new Map(),
  filters:{query:'',semester:'',topic:'',pool:''},prefs:sanitizeReaderPreferences()};
const PREF_KEY='teacher-hell-story-reader-prefs-v1';
const LAST_KEY='teacher-hell-story-reader-last-v1';
const PREVIEW_BASE=new URL('../preview/',import.meta.url);
const $status=$('reader-status');
const make=(tag,className,text)=>{
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=String(text);
 return node;
};
const setText=(id,text)=>{$(id).textContent=text??''};
function stored(key){
 try{return localStorage.getItem(key)}catch{return null}
}
function save(key,value){try{localStorage.setItem(key,value)}catch{}}
function preferences(){
 try{state.prefs=sanitizeReaderPreferences(JSON.parse(stored(PREF_KEY)||'{}'))}
 catch{state.prefs=sanitizeReaderPreferences()}
 document.body.dataset.theme=state.prefs.theme;
 document.documentElement.style.setProperty('--reading-size',state.prefs.size+'px');
 $('theme').value=state.prefs.theme;
 setText('font-size',state.prefs.size);
}
function updatePrefs(changes){
 state.prefs=sanitizeReaderPreferences({...state.prefs,...changes});
 save(PREF_KEY,JSON.stringify(state.prefs));
 preferences();
}
function setStatus(message,{error=false}={}){
 $status.textContent=message;
 $status.style.color=error?'#b44337':'';
}
function appendLabelValue(parent,label,value){
 const wrap=make('div','detail-list-item');
 const strong=make('strong','',label+'：');
 const span=make('span','',value??'');
 wrap.append(strong,span);
 parent.append(wrap);
 return wrap;
}
function addSummary(detail){
 const root=$('summary-content');root.replaceChildren();
 const data=detail.summary??{};
 for(const label of ['事件起因','核心衝突','導師困境','故事獨特性']){
  const row=make('div','summary-row'),dt=make('dt','',label),dd=make('dd','',data[label]??'');
  row.append(dt,dd);root.append(row);
 }
 if(detail.requiredConditions){
  const row=make('div','summary-row'),dt=make('dt','','必要條件'),dd=make('dd','',detail.requiredConditions);
  row.append(dt,dd);root.append(row);
 }
}
function addOptions(detail){
 const root=$('options-content');root.replaceChildren();
 for(const option of detail.options){
  const card=make('div','option-block');
  const label=make('div','option-label');
  label.append(make('strong','',option.id),make('span','',option.text));
  card.append(label);
  const extra=make('div','option-extra');
  appendLabelValue(extra,'已完成行動',option.action||'無');
  appendLabelValue(extra,'取捨',option.tradeoff||'無');
  if(option.emotional)appendLabelValue(extra,'情緒選項','是');
  card.append(extra);root.append(card);
 }
}
function addResults(detail){
 const root=$('results-content');root.replaceChildren();
 for(const result of detail.results){
  const card=make('section','result-block');
  const label=make('div','result-label');
  label.append(make('strong','',result.id),make('span','',result.title));
  card.append(label,make('p','result-main',result.text));
  const extra=make('div','result-extra');
  appendLabelValue(extra,'客觀後果',result.consequence||'無');
  card.append(extra);root.append(card);
 }
}
function technicalTable(headers,records,{firstHeader='結果'}={}){
 const scroll=make('div','matrix-scroller');
 const table=make('table','matrix technical-table');
 const thead=make('thead'),head=make('tr');
 for(const label of [firstHeader,...headers])head.append(make('th','',label));
 thead.append(head);table.append(thead);
 const tbody=make('tbody');
 for(const record of records){
  const tr=make('tr');
  tr.append(make('th','',record.label));
  for(const value of record.values){
   const text=value===null?'—':String(value);
   const cell=make('td','',text);
   if(typeof value==='number'){
    cell.classList.add(value>0?'delta-positive':value<0?'delta-negative':'delta-neutral');
    cell.textContent=value>0?'+'+value:String(value);
   }
   tr.append(cell);
  }
  tbody.append(tr);
 }
 table.append(tbody);scroll.append(table);
 return scroll;
}
function addTechnical(detail){
 const root=$('technical-content');root.replaceChildren();
 const tags=detail.tags?.join('、')||'無';
 const info=make('div','detail-list');
 for(const [label,value] of [
  ['正式故事ID',detail.storyId],
  ['類型／主題',detail.type+'／'+(detail.topicId||'無')],
  ['正式故事池',detail.poolId||'無'],['配額日期',detail.quotaDate||'無'],
  ['四碼種子',detail.seedId||'無'],['G分類標籤',tags]
 ])appendLabelValue(info,label,value);
 const isG=detail.type==='G'||detail.results?.length===4;
 if(isG){
  root.append(info,make('h4','','固定四選四對應'));
  root.append(make('p','technical-hint','G 故事採固定一對一對應：A→R1、B→R2、C→R3、D→R4，不使用 4×8 權重矩陣。'));
 }else{
  root.append(info,make('h4','','4×8 因果權重矩陣'));
  const matrixRows=['A','B','C','D'].map(id=>({label:id,values:detail.matrix?.[id]??[]}));
  // Display 4/2/1/0 as relative weights, never as percentages.
  root.append(technicalTable(['R1','R2','R3','R4','R5','R6','R7','R8'],matrixRows,{firstHeader:'選項'}));
  root.append(make('p','technical-hint','權重說明：4＝高、2＝中、1＝低、0＝不可達；每個選項各自換算機率，不是百分比。'));
 }

 const parsed=readerTechnicalTables(detail.results,detail.fourCodes);
 root.append(make('h4','','教師四狀態｜'+(isG?'四':'八')+'結果對照'));
 root.append(technicalTable(READER_STATES,parsed.rows.map(x=>({
  label:x.id,values:x.stateValues??READER_STATES.map(()=>null)
 }))));
 root.append(make('p','technical-hint','＋表示增加，−表示減少，0表示不變；此表列的是原稿結算值，不是故事抽中機率。'));

 root.append(make('h4','','玩家底層四碼｜'+(isG?'四':'八')+'結果增減'));
 const fourCodes=parsed.fourCodes.length?parsed.fourCodes:parsed.codes;
 if(!fourCodes.length){
  root.append(make('p','technical-hint','本篇尚無固定四碼資料。'));
 }else if(!parsed.playerCodes.length){
  root.append(make('p','technical-hint','不適用：本篇固定四碼（'+fourCodes.join('、')+'）皆非玩家合法個人碼（玩家不持有18項NPC對導師關係碼）。'));
 }else{
  root.append(technicalTable(fourCodes,parsed.rows.map(x=>({
   label:x.id,values:fourCodes.map(code=>!parsed.playerCodes.includes(code)?null:(x.deltaMap['teacher:'+code]??(x.deltaValid?0:null)))
  }))));
  root.append(make('p','technical-hint','欄位為本篇固定四碼；玩家合法個人碼未增減顯示0，未持有碼以「—」標示（不適用）。'));
 }

 root.append(make('h4','','NPC 四碼｜各人各結果增減'));
 if(!parsed.actors.length){
  root.append(make('p','technical-hint','這篇沒有NPC底層變動。'));
 }else{
  const npcCodes=parsed.fourCodes.length?parsed.fourCodes:parsed.codes;
  for(const actor of parsed.actors){
   root.append(make('h5','technical-actor',actor));
   root.append(technicalTable(npcCodes,parsed.rows.map(x=>({
    label:x.id,values:npcCodes.map(code=>x.deltaMap[actor+':'+code]??(x.deltaValid?0:null))
   }))));
  }
  root.append(make('p','technical-hint','欄位為本篇固定四碼；＋／−／0依原稿逐結果列出。原稿未列出的合法增減視為0；未能解析的格式以「—」標示，應回原稿核對。'));
 }
 if(parsed.rows.some(x=>!x.deltaValid||!x.stateValues))
  root.append(make('p','technical-warning','部分數值格式未能解析，請展開原始稿檢查，系統未更動原始數值。'));


}
function setExpanded(button,expanded){
 const target=$(button.dataset.target);
 target.hidden=!expanded;
 button.setAttribute('aria-expanded',String(expanded));
 button.textContent=expanded?'收合':'展開';
}
function resetSections(){
 document.querySelectorAll('.section-toggle').forEach(button=>
  setExpanded(button,button.dataset.target!=='technical-content'));
}
function presentStory(source,record,{reset=true}={}){
 state.detail=source;
 const detail=projectReaderText(source,state.previewSubject);
 setText('story-meta',[record.type,record.topicId,record.poolId].filter(Boolean).join(' · '));
 setText('story-title',detail.title);
 setText('story-subtitle',[record.storyId,record.quotaDate].filter(Boolean).join(' · '));
 const partial=Boolean(detail.previewIssue);
 $('structured-preview').hidden=partial;
 $('source-preview').hidden=!partial;
 setText('source-preview',partial?detail.sourceMarkdown:'');
 $('story-content').hidden=false;
 if(partial){
  setStatus('此篇以原稿預覽。'+detail.previewIssue);
  return;
 }
 addSummary(detail);
 setText('opening-content',detail.opening??'');
 addOptions(detail);
 setText('results-heading',detail.type==='G'||detail.results?.length===4?'固定結果 R1～R4':'共用結果 R1～R8');
 addResults(detail);
 addTechnical(detail);
 if(reset)resetSections();
 setStatus('');
}
function updateNeighbors(){
 const {previous,next}=neighboringIds(state.filtered,state.selected);
 for(const id of ['previous','previous-bottom'])$(id).disabled=!previous;
 for(const id of ['next','next-bottom'])$(id).disabled=!next;
}
function storyButton(record){
 const button=make('button','story-item');
 button.type='button';
 button.dataset.storyId=record.storyId;
 button.setAttribute('role','listitem');
 button.setAttribute('aria-current',String(record.storyId===state.selected));
 button.append(make('span','item-name',renderStoryText(record.title,state.previewSubject)));
 button.append(make('span','item-sub',[record.storyId,record.poolId].filter(Boolean).join(' · ')));
 button.addEventListener('click',()=>selectStory(record.storyId));
 return button;
}
function drawList(){
 $('story-list').replaceChildren();
 // Render only the index entries: no story detail is fetched until selected.
 const fragment=document.createDocumentFragment();
 const total=Math.max(1,Math.ceil(state.filtered.length/LIST_SIZE));
 state.listPage=Math.max(0,Math.min(total-1,state.listPage));
 const start=state.listPage*LIST_SIZE;
 for(const record of state.filtered.slice(start,start+LIST_SIZE))fragment.append(storyButton(record));
 $('tg-list-previous').disabled=state.listPage===0;
 $('tg-list-next').disabled=state.listPage>=total-1;
 setText('tg-list-page',(state.listPage+1)+' / '+total);
 $('story-list').append(fragment);
 setText('story-count',state.all.length+' 篇');
 setText('list-meta','符合條件 '+state.filtered.length+' 篇'+(state.filters.query&&state.summaryStatus==='loading'?'，正在搜尋摘要…':state.filters.query&&state.summaryStatus==='error'?'，摘要暫時無法讀取，再輸入可重試':''));
 updateNeighbors();
}
function updateSelect(id,values,formatter){
 const select=$(id),current=select.value;
 select.replaceChildren(new Option(id==='topic'?'全部主題':'全部故事池',''));
 for(const value of values)select.add(new Option(formatter?formatter(value):value,value));
 select.value=values.includes(current)?current:'';
}
function syncFilters(){
 const topics=selectOptions(state.all,'topicId',story=>
  !state.filters.semester||(state.filters.semester==='G'?
    story.type==='G':story.topicId?.split('-')[0]===state.filters.semester));
 updateSelect('topic',topics,topicDisplayName);
 state.filters.topic=$('topic').value;
 const pools=selectOptions(state.all,'poolId',story=>
  (!state.filters.semester||(state.filters.semester==='G'?
    story.type==='G':story.topicId?.split('-')[0]===state.filters.semester))&&
  (!state.filters.topic||story.topicId===state.filters.topic));
 updateSelect('pool',pools,poolDisplayName);
 state.filters.pool=$('pool').value;
 state.filtered=filterStories(state.all,state.filters);
 drawList();
}
function updateSelectionInList(){
 document.querySelectorAll('.story-item').forEach((button)=>
  button.setAttribute('aria-current',String(button.dataset.storyId===state.selected)));
 updateNeighbors();
}
function mobileClose(){
 if(window.matchMedia('(max-width: 850px)').matches){
  $('library').dataset.collapsed='true';
  $('mobile-list').setAttribute('aria-expanded','false');
 }
}
async function selectStory(id,{keepScroll=false}={}){
 const record=state.all.find(s=>s.storyId===id);
 if(!record)return;
 const seq=++state.request;
 state.selected=id;
 const at=state.filtered.findIndex(row=>row.storyId===id);
 if(at>=0&&Math.floor(at/LIST_SIZE)!==state.listPage){state.listPage=Math.floor(at/LIST_SIZE);drawList();}
 else updateSelectionInList();
 $('story-content').hidden=true;
 setStatus('正在讀取「'+record.title+'」…');
 try{
  let detail=state.cache.get(id);
  if(!detail){
   detail=validateReaderDetail(await loadPackedStory(record,PREVIEW_BASE),record);
   if(state.sourceCommit&&(detail.sourceCommit!==state.sourceCommit||detail.sourceBranch!==state.sourceBranch))
    throw Error('故事索引與單篇版本不一致，請重新整理');
   // Simple bounded cache; navigation among many thousands cannot accumulate 2,400 full texts.
   if(state.cache.size>=8)state.cache.delete(state.cache.keys().next().value);
   state.cache.set(id,detail);
  }
  if(seq!==state.request)return;
  presentStory(detail,record);
  const neighbors=neighboringIds(state.filtered,id);
  const idle=globalThis.requestIdleCallback??(fn=>setTimeout(fn,350));
  if(!navigator.connection?.saveData&&!["slow-2g","2g"].includes(navigator.connection?.effectiveType))
   idle(()=>{if(seq===state.request)prefetchPackedStory(id,[neighbors.next,neighbors.previous].filter(Boolean));});

  save(LAST_KEY,id);
  if(document.body.dataset.readerMode!=='p')
   history.replaceState(null,'',location.pathname+location.search+'#'+encodeURIComponent(id));
  mobileClose();
  if(!keepScroll)window.scrollTo({top:0,behavior:'instant'});
 }catch(error){
  if(seq!==state.request)return;
  $('story-content').hidden=true;
  setStatus('讀取故事失敗：'+error.message+'。可重新選擇故事再試一次。',{error:true});
 }
}
function selectAdjacent(direction){
 const ids=neighboringIds(state.filtered,state.selected);
 const nextId=direction==='previous'?ids.previous:ids.next;
 if(nextId)selectStory(nextId);
}
async function bootstrap(){
 preferences();
 for(const [name,label] of [['T1','T1 高一上'],['T2','T2 高一下'],['T3','T3 高二上'],
  ['T4','T4 高二下'],['T5','T5 高三上'],['T6','T6 高三下'],['G','G 通用']]){
  $('semester').add(new Option(label,name));
 }
 const index=await loadFastIndex();
 state.all=validateReaderIndex(index);
 state.byId=new Map(state.all.map(row=>[row.storyId,row]));
 document.documentElement.dataset.releaseId=index.releaseId;

 state.sourceCommit=index.sourceCommit;
 state.sourceBranch=index.sourceBranch;
 setText('catalog-warnings',(index.warnings??[]).join('；'));
 syncFilters();
 const fromHash=decodeURIComponent(location.hash.slice(1));
 if(isPHash(initialReaderHash)){setStatus('請從目錄選擇 T／G 故事。');return;}
 const first=state.all.find(x=>x.storyId===fromHash)?.storyId||
  state.all.find(x=>x.storyId===stored(LAST_KEY))?.storyId||state.all[0]?.storyId;
 if(first)await selectStory(first,{keepScroll:true});
 else setStatus('目前尚無故事。');
}
const previewSubject=$('preview-subject');
for(const subject of SCHOOL_SUBJECTS)previewSubject.add(new Option(subject,subject));
previewSubject.value=state.previewSubject;
previewSubject.addEventListener('change',()=>{
 state.previewSubject=previewSubject.value;
 drawList();
 const record=state.all.find(story=>story.storyId===state.detail?.storyId);
 if(record?.storyId===state.selected&&state.detail)presentStory(state.detail,record,{reset:false});
});
$('theme').addEventListener('change',e=>updatePrefs({theme:e.target.value}));
$('font-less').addEventListener('click',()=>updatePrefs({size:state.prefs.size-1}));
$('font-more').addEventListener('click',()=>updatePrefs({size:state.prefs.size+1}));
$('search').addEventListener('input',e=>{state.filters.query=e.target.value;state.listPage=0;void ensureSummaries();syncFilters();});
async function ensureSummaries(){
 if(!state.filters.query.trim()||!['idle','error'].includes(state.summaryStatus))return;
 state.summaryStatus='loading';
 try{
  const full=await loadFastSummaries();
  for(const row of full){
   const current=state.byId.get(row.storyId);
   if(current)current.summary=row.summary;
  }
  state.summaryStatus='ready';
 }catch(error){state.summaryStatus='error';}
 syncFilters();
}
for(const [id,op] of [['tg-list-previous',-1],['tg-list-next',1]])$(id).addEventListener('click',()=>{
 state.listPage+=op;drawList();
 $('story-list').firstElementChild?.focus();
});
$('semester').addEventListener('change',e=>{
 state.listPage=0;state.filters.semester=e.target.value;state.filters.topic='';state.filters.pool='';
 $('topic').value='';$('pool').value='';syncFilters();
});
$('topic').addEventListener('change',e=>{
 state.listPage=0;state.filters.topic=e.target.value;state.filters.pool='';$('pool').value='';syncFilters();
});
$('pool').addEventListener('change',e=>{state.listPage=0;state.filters.pool=e.target.value;syncFilters()});
$('clear-filters').addEventListener('click',()=>{
 state.listPage=0;state.filters={query:'',semester:'',topic:'',pool:''};
 $('search').value='';$('semester').value='';$('topic').value='';$('pool').value='';
 syncFilters();
});
for(const id of ['previous','previous-bottom'])$(id).addEventListener('click',()=>selectAdjacent('previous'));
for(const id of ['next','next-bottom'])$(id).addEventListener('click',()=>selectAdjacent('next'));
document.querySelectorAll('.section-toggle').forEach(button=>
 button.addEventListener('click',()=>setExpanded(button,button.getAttribute('aria-expanded')!=='true')));
$('mobile-list').addEventListener('click',()=>{
 const expanded=$('library').dataset.collapsed==='true';
 $('library').dataset.collapsed=expanded?'false':'true';
 $('mobile-list').setAttribute('aria-expanded',String(expanded));
 if(expanded)$(document.body.dataset.readerMode==='p'?'p-search':'search').focus();
});
if(window.matchMedia('(max-width: 850px)').matches)$('library').dataset.collapsed='true';
const initialReaderHash=location.hash;
bootstrap().catch(error=>setStatus('無法載入故事庫：'+error.message,{error:true}));

// Load the independent P index only when the reader is opened on P.
function isPHash(hash){return /^#P[1-6]-\d{3}$/.test(hash);}
let pLoading=null;
$('reader-mode').hidden=false;
function openP(hash){
 if(!pLoading)pLoading=import('./p-reader-fast.js').then(({bootPReader})=>bootPReader({
  renderText:text=>renderStoryText(text,state.previewSubject),mobileClose,
  currentTGId:()=>state.selected,initialHash:hash,openImmediately:true,fetcher:loadPinnedPResponse
 })).catch(e=>{pLoading=null;setStatus('無法載入 P 事件：'+e.message+'。可再次點選 P 事件。',{error:true});});
 return pLoading;
}
$('reader-mode-p').addEventListener('click',()=>{if(!pLoading)void openP('');});
if(isPHash(initialReaderHash))void openP(initialReaderHash);
window.addEventListener('hashchange',()=>{if(isPHash(location.hash)&&!pLoading)void openP(location.hash);});
