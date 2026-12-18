import {SYSTEM_GROUPS,FIXED_SYSTEM_ROWS,ZERO_ASSETS,zeroSystemRows,renderSystemPreview,systemPreviewState,updateSystemPreview} from "./system-performance-preview.r-46636d3fc51078bd.js";
import {readAvgTextSize,setAvgTextSize} from './player-preferences.js';
import {AVG_DEMO_ID,loadAvgDemo,loadStoryIndex,loadStoryPreview,renderStoryPerformancePreview,adjacentAvgResultId,DEFAULT_G_COSTUME_CONTEXT,resolveGCostumeTrigger,withGPreviewCostumeContext,currentPreviewAppVersion,isIsolatedBatchPreview,loadPreviewReleaseInfo,loadStoryReleaseInfo,detectPreviewUpdate,classifyPreviewLoadError} from "./story-performance-preview.r-8865a87d3cef0033.js";
import {choosePreviewCast,renderPreviewCastControls} from "./story-preview-cast.r-8865a87d3cef0033.js";
import {renderAvgStoryPicker,pickAvgStories,pickPAvgStories,pickSystemPreviews} from "./story-preview-picker.r-5dc4b494a07ab653.js";
import {allowSyntheticP,loadPRelease,loadPStory} from './p-story-library.js';
import {assertPPreviewAssetVersion,projectPPage,renderPStoryAvg,pAvgAction} from "./p-story-avg.r-8865a87d3cef0033.js";
import {MusicPlayer,MUSIC_TRACKS} from "./music-player.r-3167398ef2bdbf6b.js";
import {contextMusic} from "./music-context.r-8865a87d3cef0033.js";
import {renderNotebookReviews} from "./notebook-reviews.r-aeb9187944b9c4de.js";
import {renderYearResult} from "./year-result.r-46636d3fc51078bd.js";
import {renderScenePreview,scenePreviewControls} from "./scene-preview.r-46636d3fc51078bd.js";
import {mountSceneBackground} from "./scene-background.r-3167398ef2bdbf6b.js";
import {renderSpecialStoryBody} from './story-formats.js';
import {makeUi2PreviewState,renderUi2Preview,mountUi2Preview,ui2PreviewAction,ui2PreviewControls,ui2ExpressionControls} from "./ui2-preview.r-46636d3fc51078bd.js";
import {carryStudioPortraits,mountStoryPortraits} from "./story-portraits.r-46636d3fc51078bd.js";
import {renderArtPreview,mountArtPreview} from "./art-preview.r-3167398ef2bdbf6b.js";
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {BACKGROUND_GROUPS,BACKGROUND_ENTRIES,backgroundVariantLabel} from './background-scenes.js';
import {appearanceStudioMarkup,mountAppearanceStudio,makeAppearanceStudioState} from "./student-appearance-studio.r-8ffd7ecfee2e1d2a.js";

const app=document.querySelector('#app'), stage=document.querySelector('#studio-stage');
const drawer=document.querySelector('#studio-drawer'), handle=document.querySelector('#studio-open');
const drawerContent=drawer.querySelector('.studio-drawer__body');
const navigation=document.querySelector('.studio-tabs');
const readAsset=typeof document.studioAnimationAsset==='function' ? document.studioAnimationAsset : undefined;
const music=new MusicPlayer({store:null,readAsset});
let screen='',tab='art',drawerOpen=true;
let waitingScope;
const stopWaiting=()=>{waitingScope?.abort();waitingScope=null;};
addEventListener('pagehide',()=>{waitingScope?.abort();stopAppearanceStudio();});
addEventListener('pageshow',event=>{
 if(event.persisted&&tab==='special'&&ui4PreviewCase==='loading') showUi4Preview();
 if(event.persisted&&tab==='avg'&&lastMode==='student'&&document.body.dataset.studioTab==='avg')openAvgMode('student');
});
// Only shorten the drawer's visible scroll area while the keyboard is open.
const resizeDrawer=()=>{
 const viewport=window.visualViewport;
 if(!viewport||viewport.scale!==1)return;
 const top=drawer.getBoundingClientRect().top;
 drawer.style.setProperty('--studio-visible-height',Math.max(80,viewport.height+viewport.offsetTop-top)+'px');
};
window.visualViewport?.addEventListener('resize',resizeDrawer);
window.visualViewport?.addEventListener('scroll',resizeDrawer);
const firstMode={formal:true,free:true,student:true},expanded={formal:true,free:true,student:true};
const musicPreferences=(()=>{try{return globalThis.localStorage;}catch{return null;}})();
setAvgTextSize(document.documentElement,readAvgTextSize(musicPreferences),null);
let musicPreviewMood='school';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(text,action,extra='')=>`<button type="button" data-action="${action}" ${extra}>${text}</button>`;

let disposeArt,mediaScope,appearanceStudio;
const appearanceStudioState=makeAppearanceStudioState();
function stopAppearanceStudio(){
 appearanceStudio?.dispose();appearanceStudio=null;
}
// The two existing galleries claim their tabs in a capture-phase listener.
// Observe their ownership signal too, not just the original four setTab calls.
new MutationObserver(()=>{
 if(document.body.dataset.studioTab!=='avg')stopAppearanceStudio();
}).observe(document.body,{attributes:true,attributeFilter:['data-studio-tab']});
const mediaOptions=()=>({readAsset,signal:mediaScope?.signal});
function set(html,track='school',{reusePortraits=false,preserveMusic=false}={}){stopWaiting();stopAppearanceStudio();
 disposeArt?.();disposeArt=null;mediaScope?.abort();mediaScope=readAsset?new AbortController():null;
 if(reusePortraits){
  const template=document.createElement('template');
  template.innerHTML=html;
  carryStudioPortraits(stage,template.content);
  stage.replaceChildren(template.content);
 }else stage.innerHTML=html;
 if(!preserveMusic){music.sync();music.select(track);}
}
function syncDrawer({focus=false}={}){
 const avg=tab==='avg';
 drawer.hidden=!avg||!drawerOpen;
 handle.hidden=!avg||drawerOpen;
 handle.setAttribute('aria-expanded',String(avg&&drawerOpen));
 stage.inert=avg&&drawerOpen;
 if(avg&&lastMode==='student')appearanceStudio?.setDrawerOpen(drawerOpen);
 if(avg&&drawerOpen)resizeDrawer();
 if(!drawer.hidden&&focus)drawer.querySelector('[data-action=avg-close]').focus({preventScroll:true});
}
function toggleDrawer(value){
 if(tab!=='avg')return;
 drawerOpen=value;
 expanded[lastMode]=value;
 syncDrawer({focus:value});
 if(!value)handle.focus({preventScroll:true});
}
let ui2PreviewState=makeUi2PreviewState();
let ui4PreviewCase='phone',ui4PreviewPage=0;
let scenePreviewCase='opening',scenePreviewCast='two',scenePreviewWear='auto';

const AVG_MODES=[['formal','正式故事演出'],['free','自由演出'],['student','學生剪影']];
let freeKind='scene',freeMusic='',freeNarration='',freeGroup='',freePlace='',freeVariant='';
const avgPreview={index:[],base:null,storyId:null,indexSourceCommit:null,isolated:isIsolatedBatchPreview(document.baseURI),updateAvailable:null,indexLoading:false,indexError:'',preview:null,castSelection:{},costumeContext:{...DEFAULT_G_COSTUME_CONTEXT},page:0,resultPage:0,selected:null,showingResult:false,resultId:'R1',loading:false,error:'',pStory:null,pEnded:false};
let lastUpdateCheckAt=0;
const avgPicker={kind:'T',term:'all',topic:'all',group:'all',majorBatch:'all',batch:'all',pClass:'P1',event:'all',pGroup:'all',pTopic:'all',query:'',page:0};
const systemCatalog={rows:FIXED_SYSTEM_ROWS,groups:SYSTEM_GROUPS,loading:false,error:'',loaded:false};
let systemActive=null,systemState=null,systemTurning=false;
async function openSystemCatalog(){
 if(systemCatalog.loading||systemCatalog.loaded)return;
 systemCatalog.loading=true;systemCatalog.error='';refreshAvgSettings();
 try{
  const sources=await Promise.all(ZERO_ASSETS.map(async url=>{
   const response=await fetch(url);if(!response.ok)throw Error('無法載入正式來源（'+response.status+'）');return response.json();
  }));
  systemCatalog.rows=[...FIXED_SYSTEM_ROWS,...zeroSystemRows(sources)];systemCatalog.loaded=true;
 }catch(error){systemCatalog.error=error.message;}
 finally{systemCatalog.loading=false;refreshAvgSettings();}
}
function systemRender({enter=false}={}){
 const preview=renderSystemPreview(systemActive,systemState,ui4FixtureBody,currentPreviewAppVersion(import.meta.url,document));
 set(preview.html,preview.track,{reusePortraits:true});
 const surface=stage.querySelector('[data-system-preview]');
 if(enter)surface.classList.add('system-preview--arriving');
 if(preview.entry)mountSceneBackground(surface,preview.entry,{...mediaOptions(),preview:true});
 void mountStoryPortraits(surface,{...mediaOptions(),reuseReady:true});
}
async function systemAction(action){
 if(systemTurning)return;
 const owner=systemState;
 const next=updateSystemPreview(systemActive,owner,action);
 if(next===systemState)return;
 const transition=systemActive.kind==='ending'&&next.page!==systemState.page&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(transition){
  systemTurning=true;
  const surface=stage.querySelector('[data-system-preview]');
  surface?.classList.add('system-preview--leaving');
  await new Promise(resolve=>setTimeout(resolve,180));
  systemTurning=false;
  if(tab!=='avg'||lastMode!=='formal'||systemActive?.id!==next.id||systemState!==owner)return;
 }
 systemState=next;systemRender({enter:transition});
 if(action==='next'||action==='previous'){
  const button=stage.querySelector('[data-story-action="'+action+'"]')??stage.querySelector('[data-story-action="finish"]');
  button?.focus({preventScroll:true});
 }else stage.querySelector('.system-preview__body button:not([disabled])')?.focus({preventScroll:true});
}
const pCatalog={release:null,loading:false,error:''};
// The modal is a transaction: its selected story/cast never alters the stage until confirmed.
let avgDraft=null;
const storyReaderUrl=new URL('../stories/',document.baseURI);
const hostedStoryReaderUrl=new URL('https://franksky1207.github.io/teacher-hell/stories/');
const localPreview=['127.0.0.1','localhost'].includes(storyReaderUrl.hostname);
const pTestMode=allowSyntheticP(location);
async function openPAvgCatalog({force=false}={}){
 if(pCatalog.loading||(!force&&pCatalog.release))return;
 pCatalog.loading=true;pCatalog.error='';refreshAvgSettings();
 try{
  const release=await loadPRelease(new URL('p-data/',storyReaderUrl),{allowSynthetic:pTestMode});
  if(release.mode==='production')assertPPreviewAssetVersion(release,await loadPreviewReleaseInfo(document.baseURI));
  pCatalog.release=release;
 }
 catch(error){pCatalog.release=null;pCatalog.error='無法載入 P 故事清單：'+error.message;}
 finally{pCatalog.loading=false;refreshAvgSettings();}
}
function avgModeControl(mode){
 return `<label class="avg-mode-control">AVG 測試模式 <select data-avg-mode>${AVG_MODES.map(([id,label])=>
  `<option value="${id}"${mode===id?' selected':''}>${label}</option>`).join('')}</select></label>`;
}
function showFormalPreview(){
 if(tab!=='avg'||lastMode!=='formal')return;
 screen='avg-formal';
 if(systemActive){systemRender();return;}
 const preview=avgPreview.pStory?renderPStoryAvg(avgPreview.pStory,{page:avgPreview.page,ended:avgPreview.pEnded}):renderStoryPerformancePreview(avgPreview);
 set(preview.html,preview.music,{reusePortraits:true});
 if(preview.entry)mountSceneBackground(stage.querySelector('.avg-story-preview'),preview.entry,{
  ...mediaOptions(),preview:true,caption:app.querySelector('[data-avg-background-status]')
 });
 void mountStoryPortraits(stage,{...mediaOptions(),reuseReady:true});
}
const isGStoryId=id=>typeof id==='string'&&/^G\d{4}$/.test(id);
function renderGCostumeControls(context={}){
 const season=context?.season==='winter'?'winter':'summer';
 const dayType=context?.dayType==='sports'?'sports':'uniform';
 return '<section class="avg-settings-costume" aria-label="G 故事服裝情境"><h3>G 故事服裝情境</h3>'+
  '<label>季節 <select data-avg-g-season>'+
   '<option value="summer"'+(season==='summer'?' selected':'')+'>夏季</option>'+
   '<option value="winter"'+(season==='winter'?' selected':'')+'>冬季</option>'+
  '</select></label> '+
  '<label>平日服裝情境 <select data-avg-g-daytype>'+
   '<option value="uniform"'+(dayType==='uniform'?' selected':'')+'>制服日</option>'+
   '<option value="sports"'+(dayType==='sports'?' selected':'')+'>運動服日</option>'+
  '</select></label>'+
  '</section>';
}
function avgSettingsContent(){
 const draft=avgDraft;
 const ready=!!(draft?.preview||draft?.pStory||draft?.system)&&!draft.loading;
 const active=ready&&(systemActive?.id??avgPreview.pStory?.id??avgPreview.preview?.detail.storyId)===draft.storyId;
 const title=draft?.system?.title??draft?.pStory?.title??draft?.preview?.detail.title??avgPreview.index.find(s=>s.storyId===draft?.storyId)?.title??'尚未選擇故事';
 const showGCostume=isGStoryId(draft?.storyId);
 return '<div class="avg-settings-body">'+
  avgModeControl('formal')+
  button('完整演出示範（合成）','avg-demo')+
  renderAvgStoryPicker(avgPreview.index,avgPicker,draft?.storyId??'',pCatalog,systemCatalog)+
  '<p class="avg-settings-selection" role="status">已選故事：'+(draft?.system?'':esc(draft?.storyId??'尚未選擇')+'｜')+esc(title)+'</p>'+
  (showGCostume?renderGCostumeControls(draft?.costumeContext):'')+
  '<section class="avg-settings-cast"><h3>人物選擇</h3>'+
  (draft?.loading?'<p>正在讀取故事及人物槽位…</p>':
   draft?.system?'<p>採系統來源與隔離試演資料。</p>':
   draft?.pStory?'<p>P 人物及素材固定採用該篇驗收資料，不替換人物。</p>':
   draft?.preview?renderPreviewCastControls(draft.preview,draft.castSelection):
   '<p>請先選擇故事，再選擇人物。</p>')+
  '</section>'+
  (avgPreview.updateAvailable?'<div class="avg-update-banner" role="status"><span>偵測到新版 AVG 預覽'+(avgPreview.preview?'（載入最新版將會重新整理頁面，目前的 AVG 演出進度會重新開始）':'')+'</span> '+button('載入最新版','avg-load-latest')+'</div>':'')+
  (avgPreview.indexError?'<p class="error" role="alert">'+esc(avgPreview.indexError)+'</p>':'')+
  (draft?.error?'<p class="error" role="alert">'+esc(draft.error)+'</p>':'')+
  '<nav class="avg-settings-actions" aria-label="試演操作">'+
  button(active?'確認套用設定':'確認並開始試演','avg-start',ready?'':'disabled')+
  (avgPreview.showingResult?button('回到開場','avg-back-opening'):'')+
  (avgPreview.indexError?button('重新載入故事清單','avg-reload-index'):'')+
  '</nav></div>';
}
function initializeAvgDraft(){
 avgDraft=systemActive?{storyId:systemActive.id,system:systemActive,loading:false,error:''}:{storyId:avgPreview.pStory?.id??avgPreview.preview?.detail.storyId??null,preview:avgPreview.preview,pStory:avgPreview.pStory,
  castSelection:{...avgPreview.castSelection},costumeContext:{...avgPreview.costumeContext},loading:false,error:''};
}
function refreshAvgSettings(focusSelector=null){
 const body=drawerContent.querySelector('.avg-settings-body');
 if(!body||tab!=='avg'||lastMode!=='formal')return;
 const parent=drawerContent,parentTop=parent?.scrollTop??0;
 const resultsScroll=body.querySelector('.avg-picker__results')?.scrollTop??0;
 body.outerHTML=avgSettingsContent();
 const updated=drawerContent.querySelector('.avg-picker__results');
 if(updated)updated.scrollTop=resultsScroll;
 if(parent)parent.scrollTop=parentTop;
 if(focusSelector)drawerContent.querySelector(focusSelector)?.focus();
}
async function chooseAvgDraftStory(id){
 if(!avgDraft||avgDraft.loading||screen!=='avg-formal')return;
 if(avgPicker.kind==='system'){
  const system=systemCatalog.rows.find(item=>item.id===id);
  if(!system)return;
  avgDraft={storyId:system.id,system,loading:false,error:''};refreshAvgSettings();return;
 }
 if(avgDraft.system)avgDraft={storyId:null,preview:null,pStory:null,castSelection:{},costumeContext:{...avgPreview.costumeContext},loading:false,error:''};
 if(avgPicker.kind==='P'){
  if(avgDraft.storyId===id&&avgDraft.pStory)return;
 const release=pCatalog.release,row=release?.stories.find(item=>item.id===id);
  if(!row)return;
  const draft=avgDraft;
  draft.storyId=id;draft.preview=null;draft.pStory=null;draft.castSelection={};draft.error='';draft.loading=true;
  refreshAvgSettings();
  try{
   const story=await loadPStory(release,row);
   // Reject incompatible data before changing the active story or stage.
   story.pages.forEach((_,index)=>projectPPage(story,index));
   draft.pStory=story;
  }catch(error){draft.error='無法讀取 P 故事：'+error.message;}
  finally{draft.loading=false;if(avgDraft===draft&&screen==='avg-formal')refreshAvgSettings();}
  return;
 }
 if(!avgPreview.index.some(s=>s.storyId===id))return;
 if(avgDraft.storyId===id&&avgDraft.preview)return;
 avgDraft.pStory=null;
 const draft=avgDraft;
 const previousPreview=draft.preview, previousCast=draft.castSelection;
 if(avgPreview.preview?.detail.storyId===id){
  draft.storyId=id;
  draft.preview=isGStoryId(id)?withGPreviewCostumeContext(avgPreview.preview,draft.costumeContext):avgPreview.preview;
  draft.castSelection={...avgPreview.castSelection};draft.loading=false;draft.error='';
  refreshAvgSettings();return;
 }
 draft.storyId=id;draft.preview=null;draft.castSelection={};draft.error='';draft.loading=true;
 refreshAvgSettings();
 try{
  if(!avgPreview.base)throw Error('故事清單尚未載入，請稍後再試');
  const summary=avgPreview.index.find(item=>item.storyId===id);
  const trigger=isGStoryId(id)?resolveGCostumeTrigger(draft.costumeContext):null;
  draft.preview=await loadStoryPreview(avgPreview.base,summary,trigger);
  // Preserve students only for the same semantic role; revalidate against the new story.
  for(const [role,kind] of draft.preview.slots){
   if(previousPreview?.slots.get(role)!==kind||previousPreview?.visualActors?.[role]?.label!==draft.preview.visualActors?.[role]?.label)continue;
   const priorId=previousCast[role];
   if(!priorId)continue;
   const candidate=choosePreviewCast(draft.preview,draft.castSelection,role,priorId);
   if(!candidate.error)draft.castSelection=candidate.selection;
  }
 }catch(error){draft.error='無法讀取故事：'+error.message;}
 finally{
  draft.loading=false;
  if(avgDraft===draft&&screen==='avg-formal')refreshAvgSettings();
 }
}
function confirmAvgDraft(){
 const draft=avgDraft;
 if(!(draft?.preview||draft?.pStory||draft?.system)||draft.loading||screen!=='avg-formal')return;
 if(draft.system){
  if(systemActive?.id!==draft.system.id)systemState=systemPreviewState(draft.system.id);
  systemActive=draft.system;
  initializeAvgDraft();refreshAvgSettings();toggleDrawer(false);showFormalPreview();return;
 }
 systemActive=null;
 if(draft.pStory){
  if(avgPreview.pStory?.id!==draft.pStory.id||avgPreview.pStory!==draft.pStory)Object.assign(avgPreview,{page:0,pEnded:false});
  Object.assign(avgPreview,{pStory:draft.pStory,storyId:draft.storyId,preview:null,castSelection:{},showingResult:false,error:''});
  initializeAvgDraft();refreshAvgSettings();toggleDrawer(false);showFormalPreview();return;
 }
 avgPreview.pStory=null;avgPreview.pEnded=false;
 const same=avgPreview.preview?.detail.storyId===draft.storyId;
 const preservedResult=avgPreview.resultId;
 const nextPreview=isGStoryId(draft.storyId)?withGPreviewCostumeContext(draft.preview,draft.costumeContext):draft.preview;
 if(same){
  avgPreview.preview=nextPreview;
  avgPreview.castSelection={...draft.castSelection};
  avgPreview.costumeContext={...draft.costumeContext};
  avgPreview.error='';
 }else{
  Object.assign(avgPreview,{
   storyId:draft.storyId,preview:nextPreview,castSelection:{...draft.castSelection},
   costumeContext:{...draft.costumeContext},
   page:0,resultPage:0,selected:null,showingResult:false,
   resultId:nextPreview.detail.results[0]?.id??'R1',error:''
  });
 }
 // A re-confirmation of the same story only changes its cast/costume scenario, never its position.
 if(same)avgPreview.resultId=preservedResult;
 initializeAvgDraft();refreshAvgSettings();toggleDrawer(false);showFormalPreview();
}
function refreshAvgSearchResults(){
 const picker=drawerContent.querySelector('.avg-picker');
 if(!picker)return;
 const container=document.createElement('div');
 container.innerHTML=renderAvgStoryPicker(avgPreview.index,avgPicker,avgDraft?.storyId??avgPreview.storyId,pCatalog,systemCatalog);
 for(const selector of ['.avg-picker__count','.avg-picker__results','.avg-picker__paging']){
  const original=picker.querySelector(selector),replacement=container.querySelector(selector);
  if(original&&replacement)original.replaceWith(replacement);
 }
}
function updateAvgPicker(key,value){
 if(key==='kind'){
  Object.assign(avgPicker,{kind:value,term:'all',topic:'all',group:'all',majorBatch:'all',batch:'all',pClass:'P1',event:'all',pGroup:'all',pTopic:'all',query:'',page:0});
  if(value==='P')void openPAvgCatalog();
  if(value==='system'){avgPicker.systemGroup='all';void openSystemCatalog();}
 }else{
  avgPicker[key]=value;avgPicker.page=0;
  if(key==='term')avgPicker.topic='all';
  if(key==='majorBatch')avgPicker.batch='all';
  if(key==='pClass'){avgPicker.event='all';avgPicker.group='all';avgPicker.pGroup='all';avgPicker.pTopic='all';}
  if(key==='pGroup')avgPicker.pTopic='all';
  if(key==='event')avgPicker.group='all';
 }
 refreshAvgSettings();
}
async function checkAvgPreviewUpdate({force=false}={}){
 const now=Date.now();
 if(!force&&now-lastUpdateCheckAt<10000)return;
 lastUpdateCheckAt=now;
 const [publishedPreview,storyRelease]=await Promise.all([
  loadPreviewReleaseInfo(document.baseURI),
  loadStoryReleaseInfo(storyReaderUrl)
 ]);
 if(isIsolatedBatchPreview(document.baseURI,storyRelease))avgPreview.isolated=true;
 const nextUpdate=detectPreviewUpdate({
  appVersion:currentPreviewAppVersion(import.meta.url,document),
  publishedPreview,
  storyRelease,
  loadedSourceCommit:avgPreview.indexSourceCommit
 });
 const prevKey=JSON.stringify(avgPreview.updateAvailable);
 const nextKey=JSON.stringify(nextUpdate);
 avgPreview.updateAvailable=nextUpdate;
 if(prevKey!==nextKey&&screen==='avg-formal'){
  if(drawerContent.querySelector('.avg-settings-body'))refreshAvgSettings();
  else showFormalPreview();
 }
}
async function loadAvgIndex({force=false}={}){
 if(avgPreview.indexLoading)return;
 if(force){avgPreview.base=null;avgPreview.indexSourceCommit=null;}
 if(avgPreview.base)return;
 avgPreview.indexLoading=true;avgPreview.indexError='';
 if(drawerContent.querySelector('.avg-settings-body'))refreshAvgSettings();
 else showFormalPreview();
 try{
  const releaseInfo=await loadStoryReleaseInfo(storyReaderUrl);
  if(isIsolatedBatchPreview(document.baseURI,releaseInfo))avgPreview.isolated=true;
  const local=new URL('formal-data/',storyReaderUrl);
  try{avgPreview.index=await loadStoryIndex(local);avgPreview.base=local;}
  catch(error){throw error;}
  avgPreview.indexSourceCommit=avgPreview.index[0]?.sourceCommit??releaseInfo?.sourceCommit??null;
 }catch(error){
  console.warn('AVG story index load failed:',error);
  avgPreview.indexError=classifyPreviewLoadError(error,{
   isolated:avgPreview.isolated,
   updateAvailable:Boolean(avgPreview.updateAvailable)
  });
 }
 finally{avgPreview.indexLoading=false;if(screen==='avg-formal'){
  if(drawerContent.querySelector('.avg-settings-body'))refreshAvgSettings();
  else showFormalPreview();
 }}
}
function showMusicPreview(){screen='music-preview';set(`<main class="screen music-preview"><section class="panel"><h1>背景音樂試聽</h1><p>七種情境皆使用正式 OGG 音檔。選曲僅切換音樂，不會推進時間或更動存檔。</p><div class="music-preview__choices">${MUSIC_TRACKS.map(t=>button(`${esc(t.label)}｜${esc(t.title)}`,`music-preview-track:${t.key}`,`class="${musicPreviewMood===t.key?'music-preview__active':''}"`)).join('')}</div><p>使用畫面右上角的小喇叭開關音樂；展開箭頭即可調整音量。</p></section></main>`,musicPreviewMood);}
const UI4_CASES=[['phone','電話'],['chat','即時訊息'],['notice','公告'],['email','電子郵件'],['news','新聞'],['semester','學期回顧'],['annual','學年結算'],['failure','職務中斷'],['career','三年結局'],['warning','不可逆操作'],['loading','等待動畫']];
function ui4FixtureBody(type,page=ui4PreviewPage){
 const msg='關於明天的班級活動，校方已收到你的需求。確認後會再公告相關安排。';
 if(['phone','chat','notice','email','news'].includes(type)){
  const history=[{speaker:'學生家長',text:'老師您好，想確認明天活動是否照常進行。',own:false},{speaker:'導師',text:'您好，目前已向學務處確認，確定後會再通知。',own:true},{speaker:'學生家長',text:'了解，謝謝老師。',own:false}];
  return renderSpecialStoryBody(type,msg,'學生家長',history);
 }
 if(type==='semester'){
  const abilities=Object.fromEntries(ABILITY_NAMES.map((name,i)=>[name,{start:55+i*3,end:56+i*3,delta:1}]));
  return renderNotebookReviews({semesters:[{id:'preview',periodId:'2026:autumn',date:'2027-01-20',status:'read',abilities,events:[{summary:'完成班級活動協調與家長溝通'}],summary:'本學期有一些忙碌時刻，班級生活仍持續推進。'}],years:[],pendingId:null},'preview',false);
 }
 if(type==='annual'||type==='failure'){
  const failed=type==='failure',comparison=Object.fromEntries([...ABILITY_NAMES,...STATE_NAMES].map((name,i)=>[name,{start:55+i,end:56+i,delta:1}]));
  return renderYearResult({kind:failed?'failure':'success',year:1,date:'2027-06-30',summary:failed?'導師職務因已知事件而中斷。':'第一學年正式結算已完成。',grade:failed?null:'B',score:failed?null:78,comparison,events:['完成班級活動協調與家長溝通'],causes:failed?['示意：持續累積的校務爭議']:[],pending:failed?2:null,retryEligible:false},page);
 }
 if(type==='career')return '<section class="notebook-career ui4-career-demo"><h3>三年生涯完成紀錄</h3><p>正式評等：B・總分：78</p><div class="notebook-ending">三年時光走到終點。這是一段僅供視覺驗收的示意文字。</div><h4>結屆班級</h4><p>高三導師班：符合畢業 35 人／修業證明 3 人／尚未完成修業 2 人</p><p>完成槽保留原位置，只能唯讀查閱。</p></section>';
 return '<section class="ui4-warning-demo" role="note"><h3>⚠ 不可逆操作</h3><p>刪除或覆蓋存檔前，請確認已匯出備份。正式操作仍使用原本雙重確認與安全版本檢查。</p><p><strong>這裡僅展示警示樣式，沒有刪除、覆蓋或確認功能。</strong></p></section>';
}
function showUi4Preview(){
 screen='ui4-preview';const title=UI4_CASES.find(([key])=>key===ui4PreviewCase)?.[1]??'電話';
 set(`<main class="screen ui4-preview"><section class="ui4-preview__shell"><header><h1>特殊畫面展示</h1><p>僅使用安全展示資料；不寫入任何遊戲存檔。</p></header><nav class="ui4-preview__tabs" aria-label="切換特殊畫面">${UI4_CASES.map(([key,label])=>button(label,`ui4-case:${key}`,ui4PreviewCase===key?'class="selected" aria-pressed="true"':'aria-pressed="false"')).join('')}</nav><section class="ui4-preview__stage" data-ui4-case="${ui4PreviewCase}" aria-label="${esc(title)}畫面"><h2>${esc(title)}</h2>${ui4PreviewCase==='loading'?'<div data-studio-waiting>正在載入等待動畫…</div>':ui4FixtureBody(ui4PreviewCase)}</section></section></main>`);
 if(ui4PreviewCase==='loading'){
  const root=stage.querySelector('[data-studio-waiting]');
  const scope=waitingScope=new AbortController();
  const {signal}=scope;
  const visibility=new MutationObserver(()=>{if(panel.hidden)stopWaiting();});
  const panel=stage.closest('#studio-panel');
  visibility.observe(panel,{attributes:true,attributeFilter:['hidden']});
  signal.addEventListener('abort',()=>visibility.disconnect(),{once:true});
  void import("./studio-waiting.r-3167398ef2bdbf6b.js").then(({mountStudioWaiting})=>{
   if(!signal.aborted)return mountStudioWaiting(root,{base:document.baseURI,signal,readAsset:document.studioAnimationAsset});
  }).catch(()=>{
   if(!signal.aborted)root.textContent='等待動畫無法載入，請切換展示後再試。';
  });
 }
}

const tabLabels={art:'美術素材庫',avg:'AVG 演出',special:'特殊畫面展示',music:'背景音樂試聽'};
function setTab(id){
 tab=id;
 for(const button of navigation.querySelectorAll('button')){
  const selected=button.dataset.studioTab===id;
  button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
 }
 document.body.dataset.studioTab=id;
 const panel=document.querySelector('.studio-panel');
 panel.setAttribute('aria-labelledby','studio-tab-'+id);
 if(id==='avg'){openAvgMode(screen==='ui2-preview'||screen==='scene-preview'?'free':lastMode);return;}
 syncDrawer();
 if(id==='special'){showUi4Preview();return;}
 if(id==='music'){showMusicPreview();return;}
 screen='art';set('<main class="screen studio-art"><h1>美術素材庫</h1>'+renderArtPreview()+'</main>');
 disposeArt=mountArtPreview(stage.querySelector('.art-preview'),{readAsset});
}
let lastMode='formal';
function openAvgMode(mode){
 if(!AVG_MODES.some(([id])=>id===mode))return;
 lastMode=mode;
 drawerOpen=firstMode[mode]||expanded[mode];
 firstMode[mode]=false;
 if(mode==='formal'){
  if(!avgDraft)initializeAvgDraft();
  showFormalPreview();drawerContent.innerHTML=avgSettingsContent();
  void loadAvgIndex();void checkAvgPreviewUpdate({force:true});
 }else if(mode==='free'){renderFreeControls();showFreePreview();}
 else{
  screen='avg-student';
  if(!appearanceStudio){
   // Enter once, without a track selection or music sync. Every combination
   // change is then local to the shared student appearance stage and controller.
   set(appearanceStudioMarkup(),undefined,{preserveMusic:true});
   drawerContent.innerHTML='<div class="avg-settings-body appearance-studio-settings">'+avgModeControl('student')+
    '<div data-appearance-studio-sidebar></div></div>';
   appearanceStudio=mountAppearanceStudio(stage.querySelector('.appearance-studio-workbench'),
    drawerContent.querySelector('[data-appearance-studio-sidebar]'),{
     state:appearanceStudioState,readAsset,drawerOpen,
     active:()=>tab==='avg'&&lastMode==='student'&&document.body.dataset.studioTab==='avg',
     playable:()=>!drawerOpen&&document.visibilityState==='visible',
     onPlay:()=>toggleDrawer(false)
    });
  }
 }
 syncDrawer();
}
function freeBackground(){
 return BACKGROUND_ENTRIES.find(x=>x.scene===freePlace&&x.variant===freeVariant)??null;
}
function options(values,selected){
 return values.map(([key,label])=>'<option value="'+esc(key)+'"'+(key===selected?' selected':'')+'>'+esc(label)+'</option>').join('');
}
function renderFreeControls(){
 const group=BACKGROUND_GROUPS.find(x=>x.id===freeGroup);
 const places=group?.scenes??[];
 const versions=BACKGROUND_ENTRIES.filter(x=>x.scene===freePlace);
 const oldTop=drawerContent.scrollTop;
 drawerContent.innerHTML='<div class="avg-settings-body">'+avgModeControl('free')+
  '<fieldset><legend>既有演出情境</legend><label>演出 <select data-free-kind>'+options([['scene','場景、服裝與人物'],['demo','旁白、對話、選項與翻頁']],freeKind)+'</select></label>'+
  (freeKind==='scene'?scenePreviewControls(scenePreviewCase,scenePreviewCast,scenePreviewWear):ui2PreviewControls(ui2PreviewState))+
  (freeKind==='scene'?ui2ExpressionControls(ui2PreviewState):'')+'</fieldset>'+
  '<fieldset><legend>舞台設定</legend>'+
  '<label>背景分類 <select data-free-group>'+options([['','依原場景'],...BACKGROUND_GROUPS.map(g=>[g.id,g.label])],freeGroup)+'</select></label>'+
  (group?'<label>場所 <select data-free-place>'+options(places.map(p=>[p.id,p.label]),freePlace)+'</select></label>':'')+
  (versions.length?'<label>版本 <select data-free-variant>'+options(versions.map(e=>[e.variant,backgroundVariantLabel(e)]),freeVariant)+'</select></label>':'')+
  '<label>背景音樂 <select data-free-music>'+options([['','依原場景'],...MUSIC_TRACKS.map(t=>[t.key,t.label+'｜'+t.title])],freeMusic)+'</select></label>'+
  '<label>旁白 <select data-free-narration>'+options([['','依原畫面'],['narration','旁白・雙人正常亮度'],['pages','旁白・三頁示範']],freeNarration)+'</select></label></fieldset></div>';
 drawerContent.scrollTop=oldTop;
}
function showFreePreview(){
 const entry=freeBackground();
 if(freeKind==='scene'){
  screen='scene-preview';
  const preview=renderScenePreview(scenePreviewCase,scenePreviewCast,scenePreviewWear,null,{entry,settings:ui2PreviewState,narration:freeNarration});
  set(preview.html,freeMusic||contextMusic(preview.context));
  mountSceneBackground(stage.querySelector('.scene-preview'),preview.entry,{...mediaOptions(),preview:true,simulateMissing:preview.simulateMissing,caption:stage.querySelector('.scene-preview__load')});
  void mountStoryPortraits(stage,mediaOptions());
 }else{
  screen='ui2-preview';
  set(renderUi2Preview(ui2PreviewState,null,{entry,narration:freeNarration,readAsset}),freeMusic||'school');
  if(readAsset)mountSceneBackground(stage.querySelector('.ui2-preview'),entry??BACKGROUND_ENTRIES.find(row=>row.filename==='school-classroom-day.webp'),
   {...mediaOptions(),preview:true,prefix:'--ui2-bg-',widthOnly:true});
  mountUi2Preview(stage,mediaOptions());
 }
}
navigation.addEventListener('keydown',event=>{
 const ids=Object.keys(tabLabels),index=ids.indexOf(tab);
 const next=event.key==='ArrowRight'?ids[(index+1)%ids.length]:event.key==='ArrowLeft'?ids[(index+ids.length-1)%ids.length]:event.key==='Home'?ids[0]:event.key==='End'?ids.at(-1):null;
 if(next){event.preventDefault();setTab(next);navigation.querySelector('#studio-tab-'+next).focus();}
});
drawer.addEventListener('keydown',event=>{
 if(event.key==='Escape'){event.preventDefault();toggleDrawer(false);}
});

app.addEventListener('change',event=>{
 const field=event.target;
 if(systemActive&&field.matches('[data-system-field]')&&!systemTurning){
  const key=field.dataset.systemField;
  if(key==='count')systemState={...systemState,count:Number(field.value),page:0,ended:false};
  if(['page','context','milestone'].includes(key))systemState={...systemState,[key]:Number(field.value)};
  if(key==='success')systemState={...systemState,success:field.value==='true',revealed:false,lines:1};
  if(key==='optionMode'||key==='settlement')systemState={...systemState,[key]:field.value};
  systemRender();stage.querySelector('[data-system-field="'+key+'"]')?.focus();return;
 }
 if(field.matches('[data-avg-mode]')){openAvgMode(field.value);return;}
 else if(screen==='avg-formal'&&field.matches('[data-avg-filter]'))updateAvgPicker(field.dataset.avgFilter,field.value);
 else if(screen==='avg-formal'&&field.matches('[data-avg-cast-role]')&&avgDraft?.preview){
  const role=field.dataset.avgCastRole;
  const changed=choosePreviewCast(avgDraft.preview,avgDraft.castSelection,role,field.value);
  if(changed.error)avgDraft.error=changed.error;
  else{avgDraft.castSelection=changed.selection;avgDraft.error='';}
  refreshAvgSettings('[data-avg-cast-role="'+role+'"]');
 }
 else if(screen==='avg-formal'&&(field.matches('[data-avg-g-season]')||field.matches('[data-avg-g-daytype]'))&&avgDraft){
  const isSeason=field.matches('[data-avg-g-season]');
  avgDraft.costumeContext={
   ...avgDraft.costumeContext,
   ...(isSeason?{season:field.value}:{dayType:field.value})
  };
  if(avgDraft.preview&&isGStoryId(avgDraft.storyId)){
   avgDraft.preview=withGPreviewCostumeContext(avgDraft.preview,avgDraft.costumeContext);
  }
  refreshAvgSettings(isSeason?'[data-avg-g-season]':'[data-avg-g-daytype]');
 }
 else if(screen==='avg-formal'&&field.matches('[data-avg-result]')&&avgPreview.preview?.detail.results.some(r=>r.id===field.value)){
  avgPreview.resultId=field.value;avgPreview.resultPage=0;
  showFormalPreview();
  app.querySelector('[data-avg-result]')?.focus();
 }
});

app.addEventListener('change',event=>{
 if(tab!=='avg'||lastMode!=='free')return;
 const f=event.target, v=f.value, d=f.dataset;
 if('freeKind' in d)freeKind=v;
 else if('freeGroup' in d){freeGroup=v;freePlace=BACKGROUND_GROUPS.find(g=>g.id===v)?.scenes[0]?.id??'';freeVariant=BACKGROUND_ENTRIES.find(e=>e.scene===freePlace)?.variant??'';}
 else if('freePlace' in d){freePlace=v;freeVariant=BACKGROUND_ENTRIES.find(e=>e.scene===v)?.variant??'';}
 else if('freeVariant' in d)freeVariant=v;
 else if('freeMusic' in d)freeMusic=v;
 else if('freeNarration' in d){freeNarration=v;ui2PreviewState.page=0;}
 else if('sceneCase' in d)scenePreviewCase=v;
 else if('sceneCast' in d)scenePreviewCast=v;
 else if('sceneWear' in d)scenePreviewWear=v;
 else if('ui2Case' in d)Object.assign(ui2PreviewState,{caseId:v,page:0,selected:null,confirmed:false});
 else if('ui2LeftExpression' in d)ui2PreviewState.leftExpression=Number(v);
 else if('ui2RightExpression' in d)ui2PreviewState.rightExpression=Number(v);
 else return;
 const field=Object.keys(d)[0];
 renderFreeControls();showFreePreview();
 drawerContent.querySelector('[data-'+field.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+']')?.focus({preventScroll:true});
});
app.addEventListener('input',event=>{
 if(screen!=='avg-formal'||!event.target.matches('[data-avg-search]'))return;
 avgPicker.query=event.target.value;avgPicker.page=0;
 // Keep the actual input node: replacing a focused search field closes the
 // software keyboard on some phones and interrupts Chinese IME composition.
 refreshAvgSearchResults();
});

async function act(action){
 if(action==='avg-close'){toggleDrawer(false);return;}
 if(action==='avg-settings'){toggleDrawer(true);return;}
if(action==='avg-result-prev'||action==='avg-result-next'){
 if(screen!=='avg-formal'||!avgPreview.showingResult||!avgPreview.preview)return;
 const next=adjacentAvgResultId(avgPreview.preview,avgPreview.resultId,action==='avg-result-next'?1:-1);
 if(next!==avgPreview.resultId){avgPreview.resultId=next;avgPreview.resultPage=0;showFormalPreview();}
 return;
}if(action==='avg-demo'&&avgDraft&&!avgDraft.loading){
 Object.assign(avgDraft,{storyId:AVG_DEMO_ID,preview:loadAvgDemo(),pStory:null,system:null,castSelection:{},costumeContext:{...avgPreview.costumeContext},error:''});refreshAvgSettings();return;
}if(action==='system-reload'){await openSystemCatalog();return;}if(action==='p-avg-reload'){await openPAvgCatalog({force:true});return;}if(action==='p-avg-replay'&&screen==='avg-formal'&&avgPreview.pStory){avgPreview.page=0;avgPreview.pEnded=false;showFormalPreview();return;}if(action.startsWith('avg-kind:')){updateAvgPicker('kind',action.slice(9));return;}if(action.startsWith('avg-select-story:')){await chooseAvgDraftStory(action.slice(17));return;}if(action.startsWith('avg-page:')){const total=(avgPicker.kind==='system'?pickSystemPreviews(systemCatalog.rows,avgPicker):avgPicker.kind==='P'?pickPAvgStories(pCatalog.release,avgPicker):pickAvgStories(avgPreview.index,avgPicker)).length;avgPicker.page=Math.max(0,Math.min(Math.max(0,Math.ceil(total/50)-1),avgPicker.page+(action.endsWith('next')?1:-1)));refreshAvgSettings();return;}if(action==='avg-start'){confirmAvgDraft();return;}if(action==='avg-reload-index'){await loadAvgIndex({force:true});void checkAvgPreviewUpdate({force:true});return;}if(action==='avg-load-latest'){await fetch(document.baseURI,{cache:'reload'}).catch(()=>null);location.reload();return;}if(action==='avg-back-opening'){toggleDrawer(false);avgPreview.showingResult=false;avgPreview.resultPage=0;avgPreview.selected=null;showFormalPreview();return;}
 if(action.startsWith('music-preview-track:')){
  const key=action.slice('music-preview-track:'.length);
  if(MUSIC_TRACKS.some(t=>t.key===key)){musicPreviewMood=key;showMusicPreview();}return;
 }
 if(action.startsWith('ui4-case:')){
  const key=action.slice(9);
  if(UI4_CASES.some(([id])=>id===key)){ui4PreviewCase=key;ui4PreviewPage=0;showUi4Preview();}return;
 }
 if(action.startsWith('year-result-page:')&&screen==='ui4-preview'){ui4PreviewPage=Math.max(0,Math.min(3,Number(action.slice(17))||0));showUi4Preview();}
}
app.addEventListener('click',async event=>{
 const pick=event.target.closest('button[data-studio-tab]');
 if(pick){setTab(pick.dataset.studioTab);return;}
 if(drawerOpen&&tab==='avg'&&stage.contains(event.target))return;
 if(screen==='avg-formal'&&systemActive&&stage.contains(event.target)){
  const story=event.target.closest('[data-story-action]');
  const surface=event.target.closest('[data-story-advance]');
  const button=event.target.closest('[data-action]');
  const action=story?.dataset.storyAction??button?.dataset.action??(surface&&!event.target.closest('button,a,input,select,textarea')?surface.dataset.storyAdvance:null);
  const guide=event.target.closest('[data-career-guide-toggle]');
  if(guide){guide.setAttribute('aria-expanded',String(guide.getAttribute('aria-expanded')!=='true'));return;}
  if(action)await systemAction(action);
  return;
 }
 if(screen==='avg-formal'&&!avgPreview.loading){
  const control=event.target.closest('[data-story-action]');
  const surface=event.target.closest('[data-story-advance]');
  const safeSurface=surface&&!event.target.closest('.story-chat,.story-document,.story-phone,button,a,input,select,textarea');
  if((control||safeSurface)&&avgPreview.pStory&&!app.querySelector('.overlay')){
   const storyAction=control?.dataset.storyAction??surface.dataset.storyAdvance;
   const next=pAvgAction({page:avgPreview.page,ended:avgPreview.pEnded},storyAction,avgPreview.pStory.pages.length);
   avgPreview.page=next.page;avgPreview.pEnded=next.ended;showFormalPreview();return;
  }
  if((control||safeSurface)&&avgPreview.preview){
   const storyAction=control?.dataset.storyAction??surface.dataset.storyAdvance;
   const optionId=control?.dataset.optionId;
   if(avgPreview.showingResult){
    const resultIndex=avgPreview.preview.detail.results.findIndex(item=>item.id===avgPreview.resultId);
    const pages=avgPreview.preview.resultPages?.[resultIndex]??[avgPreview.preview.results[resultIndex]];
    if(storyAction==='next')avgPreview.resultPage=Math.min(pages.length-1,avgPreview.resultPage+1);
    else if(storyAction==='previous')avgPreview.resultPage=Math.max(0,avgPreview.resultPage-1);
   }else{
    const last=avgPreview.preview.pages.length-1;
    if(storyAction==='next')avgPreview.page=Math.min(last,avgPreview.page+1);
    else if(storyAction==='previous')avgPreview.page=Math.max(0,avgPreview.page-1);
    else if(storyAction==='select'&&avgPreview.page===last&&avgPreview.preview.detail.options.some(o=>o.id===optionId))avgPreview.selected=optionId;
    else if(storyAction==='cancel')avgPreview.selected=null;
    else if(storyAction==='confirm'&&avgPreview.selected){
     const choiceIdx=['A','B','C','D'].indexOf(avgPreview.selected);
     if((avgPreview.preview.detail.type==='G'||avgPreview.preview.detail.results.length===4)&&choiceIdx>=0){
      avgPreview.resultId=avgPreview.preview.detail.results[choiceIdx]?.id??('R'+(choiceIdx+1));
     }
     avgPreview.showingResult=true;avgPreview.resultPage=0;
    }
   }
   showFormalPreview();return;
  }
 }
 if(screen==='ui2-preview'||screen==='scene-preview'){
  const control=event.target.closest('[data-story-action]');
  const surface=event.target.closest('[data-story-advance]');
  if(control||surface&&!event.target.closest('button,a,input,select,textarea')){
   const action=control?.dataset.storyAction??surface.dataset.storyAdvance;
   ui2PreviewAction(ui2PreviewState,action,control?.dataset.optionId??null);
   showFreePreview();return;
  }
 }

 const el=event.target.closest('[data-action]');
 if(!el)return;
 try{el.disabled=true;await act(el.dataset.action);}catch(error){console.error(error);alert('操作失敗：'+error.message);}
 finally{el.disabled=false;}
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&screen==='avg-formal')void checkAvgPreviewUpdate();});
setTab('art');
