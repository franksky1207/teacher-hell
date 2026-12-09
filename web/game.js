import {mountCareerGuide} from './career-guide.js';
import {renderPhase20Menu} from './phase20-menu.js';
import {readAvgTextSize,setAvgTextSize,renderPlayerSettings} from './player-preferences.js';
import {sameToken} from '../src/storage/format.js';
import {RELATION_LABELS} from './phase20-people.js';
import {displayPlayerValue,playerPanelChanges} from './phase20-panel-format.js';
import {renderNotebookTeacher,TEACHER_RANGES} from './notebook-teacher.js';
import {projectPhase20Avg,requestPhase20Avg} from './phase20-avg-view.js';
import {retrySemester} from '../src/runtime/retry-checkpoint.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {renderPanelSettlement} from './panel-settlement-view.js';
import {tgCareerProgress} from '../src/runtime/tg-career-state.js';
import {createCalendarView,mountCalendarView} from './calendar-view.js';
import {AVG_DEMO_ID,loadAvgDemo,loadStoryIndex,loadStoryPreview,renderStoryPerformancePreview,adjacentAvgResultId,DEFAULT_G_COSTUME_CONTEXT,resolveGCostumeTrigger,withGPreviewCostumeContext,currentPreviewAppVersion,isIsolatedBatchPreview,loadPreviewReleaseInfo,loadStoryReleaseInfo,detectPreviewUpdate,classifyPreviewLoadError} from './story-performance-preview.js';
import {choosePreviewCast,renderPreviewCastControls} from './story-preview-cast.js';
import {renderAvgStoryPicker,pickAvgStories,pickPAvgStories} from './story-preview-picker.js';
import {allowSyntheticP,loadPRelease,loadPStory} from './p-story-library.js';
import {assertPPreviewAssetVersion,projectPPage,renderPStoryAvg,pAvgAction} from './p-story-avg.js';
import {loadPCareerStory,projectPCareerStory,makePCareerStoryRequest,pFestivalRecap} from './p-career-view.js';
import {loadTGCareerAvg,projectTGCareerAvg,tgCareerPresentationKey,tgCareerAvgAction,tgCareerInteractionHandoff} from './tg-career-view.js';
import {tgCurrentCareerReservation,tgCareerStatus} from '../src/runtime/tg-career-state.js';
import {currentPCareerStory,currentPCareerOccurrence,pCareerSpringSummary,pCareerStoryMetadata} from '../src/runtime/p-career-state.js';
import {MusicPlayer,MUSIC_TRACKS} from './music-player.js';
import {contextMusic,gameMusic,slotActivityKinds} from './music-context.js';
import {nextProgression} from '../src/runtime/progression.js';
import {makeTeacherProfile,teacherDisplayName} from '../src/runtime/teacher-profile.js';
import { readAftercare } from '../src/runtime/aftercare.js';
import { pendingSchoolEvent } from '../src/runtime/campus.js';
import { runtimeCalendarDay,aftercareWindow } from '../src/runtime/aftercare-calendar.js';
import {projectNotebookReviews,renderNotebookReviews} from './notebook-reviews.js';
import {pendingSemesterReview,representativeEvents} from '../src/runtime/reviews.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {projectYearResult,renderYearResult} from './year-result.js';
import {createId} from '../src/contracts/foundation.js';
import {PHASE20_TABS,renderPhase20Notebook} from './phase20-notebook.js';
import {focusDeskDialog} from './phase20-dialog.js';
import {periodLabel,scheduledPhase} from './presentation.js';
import {renderStoryView} from './story-view.js';
import {selectScene,sceneImageUrls} from './scene-context.js';
import {studentArtForActor} from './story-scene.js';
import {storyCostume} from './story-art-context.js';
import {renderScenePreview} from './scene-preview.js';
import {mountSceneBackground} from './scene-background.js';
import {renderSpecialStoryBody} from './story-formats.js';
import {makeUi2PreviewState,renderUi2Preview,mountUi2Preview,ui2PreviewAction} from './ui2-preview.js';
import {mountStoryPortraits} from './story-portraits.js';
import {renderArtPreview,mountArtPreview} from './art-preview.js';
import {currentStory,makeStoryRequest} from './story-controller.js';
import {createDirectAbilityDraft,rerollDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {isDirectCareer,isIntegratedDirectCareer} from '../src/runtime/phase20-rules.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {teacherTenure,nextVacationOperation} from '../src/runtime/schedule.js';
import {careerResult} from '../src/runtime/career.js';
import {createIndexedDBStorage} from '../src/storage/indexeddb.js';
import {readNameMemory} from '../src/storage/name-memory.js';
import {preferUnusedOpeningNames} from '../src/runtime/opening-name-memory.js';
import {calendarDay,gradeAt,newThreeYearStart,yearData} from '../src/calendar/calendar.js';
import {addDays,weekday} from '../src/calendar/civil.js';
import {SCHOOL_SUBJECTS} from '../src/runtime/story-text.js';

const app=document.querySelector('#app');
const isPhone=navigator.userAgentData?.mobile===true||/iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent);
document.documentElement.dataset.phase20Phone=String(isPhone);
const music=new MusicPlayer();
function preferenceStorage(){try{return globalThis.localStorage;}catch{return null;}}
setAvgTextSize(document.documentElement,readAvgTextSize(preferenceStorage()),null);
let musicPreviewMood='school';
// Resolve original shared art from the published preview root, not versioned JS.
const gateDesktop=new URL('./web/assets/backgrounds/desktop/school-gate-day.webp',document.baseURI).href;
const gateMobile=new URL('./web/assets/backgrounds/mobile/school-gate-day.webp',document.baseURI).href;
app.style.setProperty('--fallback-gate-desktop',`url("${gateDesktop}")`);
app.style.setProperty('--fallback-gate-mobile',`url("${gateMobile}")`);
// Keep former preview careers intact; the clean eventless preview uses
// its existing separate development IndexedDB namespace.
const progressionOptions={enablePCareer:true,enableTGCareer:true,enableP6:true};
const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
let current=null,slot=0,draft=null,proposal=null,screen='home',openingPage=0,storyBusy=false;
let ceremonyPage=0,pCareerReplay=null,pAutoFailure=null,pVacationRunning=false;
function schedulePCareerAction(world,next){
 const {request}=next;
 if(pAutoFailure?.requestId===request.id)return '<p role="alert">無法保存本時段：'+esc(pAutoFailure.message)+'</p>'+
  button('重新檢查本時段','p-career-retry-auto');
 // The app paints its saving status before an automatic draw/adoption. A reload
 // reads the committed store, so this never reselects an already-drawn story.
 requestAnimationFrame(()=>{
  if(screen!=='game'||!current||storyBusy||pVacationRunning||document.querySelector('.overlay')||gameData()!==world)return;
  const retry=nextProgression(world,progressionOptions);
  if(!(retry.automaticP||retry.automaticTG)||retry.request.id!==request.id)return;
  void executeProgress(request,{automaticP:true}).catch(()=>{});
 });
 return '<p role="status" data-p-career-auto>正在確認本時段的故事…</p>';
}
const careerPStories=new Map();
const careerPKey=(world,record)=>world.identity.attemptId+':'+record.occurrenceKey;
function careerPContent(world,record){
 const meta=pCareerStoryMetadata(record.storyId);
 if(!meta)return {error:'存檔中的 P 故事不在這次建置。'};
 const key=meta.sha256;
 if(careerPStories.has(key))return careerPStories.get(key);
 const state={};careerPStories.set(key,state);
 // Keep networking separate from authoritative transaction progress.
 loadPCareerStory(document.baseURI,meta).then(story=>{state.story=story;},error=>{state.error=error.message;}).then(()=>{
  if(screen!=='game'||!current||document.querySelector('.overlay'))return;
  const shown=currentPCareerStory(gameData());
  if(shown?.storyId===record.storyId)showGame();
 });
 return state;
}
function careerPViewport(world,record){
 const content=careerPContent(world,record);
 if(!content.story)return {html:`<div class="story story--idle" data-p-career-loading><p role="status">${content.error?'P 故事無法載入：'+esc(content.error):'正在載入 P 正式故事…'}</p>${content.error?button('重新載入故事資料','p-career-retry-load'):''}</div>`,entry:null};
 const replay=record.completed?pCareerReplay:null;
 try{
  const {view,scene,metadata}=projectPCareerStory(world,content.story,replay?{...record,page:replay.page,completed:replay.ended}:record);
  const label=`${esc(content.story.id)}｜${esc(content.story.title)}`;
  return {html:`<div class="p-career-view" data-p-career="${esc(record.storyId)}">
   <div class="p-career-view__status"><strong>${label}</strong>${metadata}${replay?button('離開重播','p-career-close-replay'):''}</div>
   ${renderStoryView(view)}</div>`,entry:scene.entry};
 }catch(error){
  return {html:`<div class="story story--idle" role="alert">P 正式演出無法讀取：${esc(error.message)}</div>`,entry:null};
 }
}
// Opening/result page positions are disposable; the worker owns the saved lifecycle.
const careerTGCache=new Map();
let careerTGState=null;
function careerTGViewport(world,reservation){
 const key=tgCareerPresentationKey(world,reservation);
 if(careerTGState?.key!==key)careerTGState={key,page:0,selection:null,seen:new Map()};
 const digest=reservation.sourceSha256;
 if(!careerTGCache.has(digest)){
  if(careerTGCache.size>=12)careerTGCache.delete(careerTGCache.keys().next().value);
  const loaded={};careerTGCache.set(digest,loaded);
  loadTGCareerAvg(document.baseURI,reservation).then(
   story=>{loaded.story=story;},error=>{loaded.error=error.message;}
  ).then(()=>{
   if(screen!=='game'||!current||document.querySelector('.overlay'))return;
   const active=tgCurrentCareerReservation(gameData());
   if(active&&tgCareerPresentationKey(gameData(),active)===key)showGame();
  });
 }
 const loaded=careerTGCache.get(digest);
 if(!loaded.story)return {entry:null,html:'<div class="story story--idle" data-tg-career-loading><p role="status">'+
  (loaded.error?'無法載入正式故事：'+esc(loaded.error):'正在核對正式故事原稿…')+'</p>'+
  (loaded.error?button('重試載入','tg-career-reload'):'')+'</div>'};
 const status=tgCareerStatus(world,reservation);
 if(!status.started){
  return {entry:null,html:'<div class="story story--idle"><p>有一則已保存的正式事件。</p>'+
   button('閱讀故事','tg-career-start')+'</div>'};
 }
 try{
  const confirmed=status.confirmed?{...status.confirmed,reservationKey:key}:null,branch=confirmed?.resultId??'opening';
  if(careerTGState.branch!==branch)Object.assign(careerTGState,{branch,page:0,selection:null,seen:new Map()});
  const projection=projectTGCareerAvg(world,loaded.story,reservation,careerTGState,confirmed);
  return {...projection,html:'<div class="p-career-view" data-tg-career="'+esc(reservation.storyId)+'" data-tg-branch="'+esc(branch)+'">'+
   '<div class="p-career-view__status"><strong>'+esc(reservation.storyId)+'｜'+esc(loaded.story.detail.title)+'</strong></div>'+
   renderStoryView(projection.view)+'</div>'};
 }catch(error){
  return {entry:null,html:'<div class="story story--idle" role="alert">正式故事無法安全呈現：'+esc(error.message)+'</div>'};
 }
}
function makeTgCareerRequest(world,reservation,action,details={}){
 const type='tg-career-'+action,expectedRevision=world.extensions['teacher-hell/world'].revision;
 return {id:createId('operation',[world.identity.attemptId,type,reservation.date,reservation.slotId,reservation.storyId,String(expectedRevision)]),
  actorId:world.identity.playerId,attemptId:world.identity.attemptId,expectedRevision,preconditions:[],
  calendarContext:{kind:'formal-event'},operations:[{type,storyId:reservation.storyId,...details}]};
}
let ui2PreviewState=makeUi2PreviewState();
let ui4PreviewCase='phone',ui4PreviewPage=0;
let scenePreviewCase='opening',scenePreviewCast='two',scenePreviewWear='auto';
const AVG_MODES=[['formal','正式故事演出'],['reader','故事閱讀'],['free','自由演出'],['scene','場景測試']];
const avgPreview={index:[],base:null,storyId:null,indexSourceCommit:null,isolated:isIsolatedBatchPreview(document.baseURI),updateAvailable:null,indexLoading:false,indexError:'',preview:null,castSelection:{},costumeContext:{...DEFAULT_G_COSTUME_CONTEXT},page:0,resultPage:0,selected:null,showingResult:false,resultId:'R1',loading:false,error:'',pStory:null,pEnded:false};
let lastUpdateCheckAt=0;
const avgPicker={kind:'T',term:'all',topic:'all',group:'all',majorBatch:'all',batch:'all',pClass:'P1',event:'all',pGroup:'all',pTopic:'all',query:'',page:0};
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
function showScenePreview(){
 screen='scene-preview';
 const preview=renderScenePreview(scenePreviewCase,scenePreviewCast,scenePreviewWear,avgModeControl('scene'));
 set(preview.html,contextMusic(preview.context));
 mountSceneBackground(app.querySelector('.scene-preview'),preview.entry,{preview:true,simulateMissing:preview.simulateMissing,caption:app.querySelector('.scene-preview__load')});
 void mountStoryPortraits(app);
}
function showUi2Preview(){
 screen='ui2-preview';set(renderUi2Preview(ui2PreviewState,avgModeControl('free')));mountUi2Preview(app);
}
function showFormalPreview(){
 screen='avg-formal';
 const preview=avgPreview.pStory?renderPStoryAvg(avgPreview.pStory,{page:avgPreview.page,ended:avgPreview.pEnded}):renderStoryPerformancePreview(avgPreview);
 set(preview.html,preview.music);
 if(preview.entry)mountSceneBackground(app.querySelector('.avg-story-preview'),preview.entry,{
  preview:true,caption:app.querySelector('[data-avg-background-status]')
 });
 void mountStoryPortraits(app);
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
 const ready=!!(draft?.preview||draft?.pStory)&&!draft.loading;
 const active=ready&&(avgPreview.pStory?.id??avgPreview.preview?.detail.storyId)===draft.storyId;
 const title=draft?.pStory?.title??draft?.preview?.detail.title??avgPreview.index.find(s=>s.storyId===draft?.storyId)?.title??'尚未選擇故事';
 const showGCostume=isGStoryId(draft?.storyId);
 return '<div class="avg-settings-body">'+
  avgModeControl('formal')+
  button('完整演出示範（合成）','avg-demo')+
  renderAvgStoryPicker(avgPreview.index,avgPicker,draft?.storyId??'',pCatalog)+
  '<p class="avg-settings-selection" role="status">已選故事：'+esc(draft?.storyId??'尚未選擇')+'｜'+esc(title)+'</p>'+
  (showGCostume?renderGCostumeControls(draft?.costumeContext):'')+
  '<section class="avg-settings-cast"><h3>人物選擇</h3>'+
  (draft?.loading?'<p>正在讀取故事及人物槽位…</p>':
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
  button('返回測試中心','dev-center')+
  '</nav></div>';
}
function openAvgSettings(){
 if(screen!=='avg-formal')return;
 if(document.querySelector('.overlay'))return;
 void checkAvgPreviewUpdate();
 avgDraft={storyId:avgPreview.pStory?.id??avgPreview.preview?.detail.storyId??null,preview:avgPreview.preview,pStory:avgPreview.pStory,
  castSelection:{...avgPreview.castSelection},costumeContext:{...avgPreview.costumeContext},loading:false,error:''};
 dialog('AVG 試演設定',avgSettingsContent());
}
function refreshAvgSettings(focusSelector=null){
 const body=app.querySelector('.overlay .avg-settings-body');
 if(!body)return;
 const parent=body.closest('.dialog'),parentTop=parent?.scrollTop??0;
 const resultsScroll=body.querySelector('.avg-picker__results')?.scrollTop??0;
 body.outerHTML=avgSettingsContent();
 const updated=app.querySelector('.overlay .avg-picker__results');
 if(updated)updated.scrollTop=resultsScroll;
 if(parent)parent.scrollTop=parentTop;
 if(focusSelector)app.querySelector('.overlay '+focusSelector)?.focus();
}
async function chooseAvgDraftStory(id){
 if(!avgDraft||avgDraft.loading||screen!=='avg-formal')return;
 if(avgPicker.kind==='P'){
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
 }catch(error){draft.error='無法讀取故事：'+error.message;}
 finally{
  draft.loading=false;
  if(avgDraft===draft&&screen==='avg-formal')refreshAvgSettings();
 }
}
function confirmAvgDraft(){
 const draft=avgDraft;
 if(!(draft?.preview||draft?.pStory)||draft.loading||screen!=='avg-formal')return;
 if(draft.pStory){
  if(avgPreview.pStory?.id!==draft.pStory.id||avgPreview.pStory!==draft.pStory)Object.assign(avgPreview,{page:0,pEnded:false});
  Object.assign(avgPreview,{pStory:draft.pStory,storyId:draft.storyId,preview:null,showingResult:false,error:''});
  avgDraft=null;close();showFormalPreview();return;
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
 avgDraft=null;close();showFormalPreview();
}
function refreshAvgSearchResults(){
 const picker=app.querySelector('.overlay .avg-picker');
 if(!picker)return;
 const container=document.createElement('div');
 container.innerHTML=renderAvgStoryPicker(avgPreview.index,avgPicker,avgDraft?.storyId??avgPreview.storyId,pCatalog);
 for(const selector of ['.avg-picker__count','.avg-picker__results','.avg-picker__paging']){
  const original=picker.querySelector(selector),replacement=container.querySelector(selector);
  if(original&&replacement)original.replaceWith(replacement);
 }
}
function updateAvgPicker(key,value){
 if(key==='kind'){
  Object.assign(avgPicker,{kind:value,term:'all',topic:'all',group:'all',majorBatch:'all',batch:'all',pClass:'P1',event:'all',pGroup:'all',pTopic:'all',query:'',page:0});
  if(value==='P')void openPAvgCatalog();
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
  if(app.querySelector('.overlay .avg-settings-body'))refreshAvgSettings();
  else showFormalPreview();
 }
}
async function loadAvgIndex({force=false}={}){
 if(avgPreview.indexLoading)return;
 if(force){avgPreview.base=null;avgPreview.indexSourceCommit=null;}
 if(avgPreview.base)return;
 avgPreview.indexLoading=true;avgPreview.indexError='';
 if(app.querySelector('.overlay .avg-settings-body'))refreshAvgSettings();
 else showFormalPreview();
 try{
  const releaseInfo=await loadStoryReleaseInfo(storyReaderUrl);
  if(isIsolatedBatchPreview(document.baseURI,releaseInfo))avgPreview.isolated=true;
  const local=new URL('data/',storyReaderUrl);
  try{avgPreview.index=await loadStoryIndex(local);avgPreview.base=local;}
  catch(error){
   if(avgPreview.isolated||!localPreview)throw error;
   const hosted=new URL('data/',hostedStoryReaderUrl);
   avgPreview.index=await loadStoryIndex(hosted);avgPreview.base=hosted;
  }
  avgPreview.indexSourceCommit=avgPreview.index[0]?.sourceCommit??releaseInfo?.sourceCommit??null;
 }catch(error){
  console.warn('AVG story index load failed:',error);
  avgPreview.indexError=classifyPreviewLoadError(error,{
   isolated:avgPreview.isolated,
   updateAvailable:Boolean(avgPreview.updateAvailable)
  });
 }
 finally{avgPreview.indexLoading=false;if(screen==='avg-formal'){
  if(app.querySelector('.overlay .avg-settings-body'))refreshAvgSettings();
  else showFormalPreview();
 }}
}
async function openStoryReader(){
 let url=storyReaderUrl;
 if(!avgPreview.isolated&&localPreview){
  if(avgPreview.base?.origin===hostedStoryReaderUrl.origin)url=hostedStoryReaderUrl;
  else if(!avgPreview.base){
   const response=await fetch(url,{method:'HEAD'}).catch(()=>null);
   if(!response?.ok)url=hostedStoryReaderUrl;
  }
 }
 if(pTestMode&&url.origin===location.origin){url=new URL(url.href);url.searchParams.set('p-test','1');}
 if(screen==='avg-reader')location.assign(url.href);
}
function openAvgMode(mode){
 if(mode==='formal'){showFormalPreview();void loadAvgIndex();void checkAvgPreviewUpdate({force:true});}
 else if(mode==='free')showUi2Preview();
 else if(mode==='scene')showScenePreview();
 else if(mode==='reader'){
  screen='avg-reader';
  set(`<main class="screen"><section class="panel"><h1>故事閱讀</h1>${avgModeControl('reader')}
   <p>${button('開啟故事閱讀','story-reader')} ${button('返回測試中心','dev-center')}</p></section></main>`);
 }
}
let yearResultPage=0;
let notebookTab='teacher',notebookPersonId=null,notebookPersonCategory='student',notebookPersonSearch='',notebookEventSearch='',notebookEventView='time',notebookEventTerm=null;
let notebookEventYear='all',notebookEventKind='all',notebookEventPage=1;
let rosterMode='list',relationMetric='5-1',relationSort=false,rosterObserver=null;
let academicMode='class',academicExam=null,academicSubject='加權平均';
const freshJournal=()=>({mode:'time',date:'',termFilter:'',person:'',search:'',page:1,month:null});
const notebookScroll=new Map();
let returnDeskFocus=null;
let journalOptions=freshJournal(),careerOptions={mode:'timeline',stageIndex:null,albumId:null};
let notebookAcademicStudent=null,notebookAcademicTerm=null,notebookReviewId=null;
function notebookStudentPortrait(world,people){
 const person=people?.people?.find(p=>p.id===notebookPersonId);
 if(person?.kind!=='student')return null;
 const artId=studentArtForActor(world.numeric.evolution.world.registry,person.id);
 return artId?{artId,...storyCostume(world)}:null;
}
const activityNames={clubs:'社團活動',parents:'親師活動',sports:'運動會',fair:'校慶園遊會','graduation-trip-1':'畢業旅行','graduation-trip-2':'畢業旅行','graduation-trip-3':'畢業旅行',graduation:'畢業典禮','university-fair':'大學博覽會','japan-visit':'日本交流','field-trip':'校外教學','teachers-day':'教師節活動',halloween:'萬聖節活動',christmas:'聖誕節活動'};
const activityName=a=>activityNames[a.kind]??({'mock-gsat':'學測模考階段摘要','mock-subject':'分科模考階段摘要'})[a.kind]??a.kind;
const labels={easy:'簡單',normal:'普通',hard:'困難'},tenures={easy:20,normal:10,hard:1};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(text,action,extra='')=>`<button type="button" data-action="${action}" ${extra}>${text}</button>`;
const taipeiDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const value=displayPlayerValue;
function panelBars(p,names){return `<div class="bars">${names.map(n=>`<div class="bar"><span>${n}</span><progress max="100" value="${p[n]}"></progress><span>${value(p[n],n)}</span></div>`).join('')}</div>`;}
function set(html,track='school'){app.innerHTML=html;music.sync();music.select(track);}
/** Retain the student's list scroll within an open notebook; a new notebook
 * always starts at the top. Avoid scrollIntoView (which can move the modal).
 */
function connectRosterArt(){
 rosterObserver?.disconnect();rosterObserver=null;
 const list=app.querySelector('.phase20-roster .roster-list--cards,.phase20-album');
 if(!list)return;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);
   if(entry.target.isConnected)void mountStoryPortraits(entry.target);
  }
 },{root:null,rootMargin:'80px'});
 rosterObserver=observer;
 for(const canvas of list.querySelectorAll('canvas[data-phase20-lazy-portrait]'))observer.observe(canvas.closest('li'));
}
function replaceNotebookContent(html,{preservePersonScroll=false}={}){
 const notebook=document.querySelector('.overlay .notebook');
 if(!notebook)return;
 const list=preservePersonScroll?notebook.querySelector('.notebook-person-list'):null;
 const oldContent=notebook.querySelector('.phase20-notebook__content');
 if(oldContent&&notebook.dataset.notebookTopic)notebookScroll.set(notebook.dataset.notebookTopic,oldContent.scrollTop);
 const listPosition=list?.scrollTop??0;
 const active=notebook.contains(document.activeElement)?document.activeElement:null;
 const action=active?.dataset.action;
 const oldHeat=notebook.querySelector('.roster-heat')?.open;
 notebook.outerHTML=html;
 const updatedNotebook=app.querySelector('.phase20-notebook'),updatedContent=updatedNotebook?.querySelector('.phase20-notebook__content');
 if(updatedContent)updatedContent.scrollTop=notebookScroll.get(updatedNotebook.dataset.notebookTopic)??0;
 const nextAction=action?[...updatedNotebook.querySelectorAll('[data-action]')].find(btn=>btn.dataset.action===action&&!btn.disabled):null;
 (nextAction??updatedNotebook?.querySelector('[role=tab][aria-selected=true]'))?.focus({preventScroll:true});
 const heat=document.querySelector('.overlay .roster-heat');if(heat&&oldHeat)heat.open=true;
 connectRosterArt();
 if(list){
  const updated=document.querySelector('.overlay .notebook .notebook-person-list');
  if(updated)updated.scrollTop=listPosition;
 }
}
function dialog(title,body){app.insertAdjacentHTML('beforeend',`<div class="overlay" data-action="outside"><section class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${button('×','close','aria-label="關閉"')}</header>${body}</section></div>`);music.sync();}
function showHome(){screen='home';forgetCurrentView();const desktopArt=gateDesktop,mobileArt=gateMobile;set(`<main class="home home--avg" style="--home-desktop-art:url('${desktopArt}');--home-mobile-art:url('${mobileArt}')"><div class="home__shade" aria-hidden="true"></div><div class="home__layout"><header class="home__title"><p class="home__eyebrow">一段教書生涯，一所充滿意外的學校。</p><h1>今天也要當導師</h1><p class="home__subtitle">三年導師生涯 · 今天應該會很平靜吧？</p></header><nav class="home__menu" aria-label="主選單">${button('繼續遊戲','continue')}${button('選擇存檔','slots')}${button('導師生涯指南','help')}${button('設定','settings')}</nav></div><aside class="home__dev-tools" aria-label="開發工具">${button('開發測試中心','dev-center')}</aside></main>`);}
function showMusicPreview(){screen='music-preview';set(`<main class="screen music-preview"><section class="panel"><h1>背景音樂｜15-E 試聽</h1><p>七種情境皆使用正式 OGG 音檔。選曲僅切換音樂，不會推進時間或更動存檔。</p><div class="music-preview__choices">${MUSIC_TRACKS.map(t=>button(`${esc(t.label)}｜${esc(t.title)}`,`music-preview-track:${t.key}`,`class="${musicPreviewMood===t.key?'music-preview__active':''}"`)).join('')}</div><p>使用畫面右上角的小喇叭開關音樂；展開箭頭即可調整音量。</p><p>${button('返回開發測試中心','dev-center')}</p></section></main>`,musicPreviewMood);}
function showDeveloperCenter(){
 screen='dev-center';forgetCurrentView();
 const cards=[
  ['◈','美術素材','學生立繪、成人剪影與校園背景。','art-preview'],
  ['▣','AVG 劇情演出','正式故事演出、故事閱讀、自由演出與場景測試。','avg-preview'],
  ['▤','特殊畫面','通訊、公告、回顧與結局。','ui4-preview'],
  ['♫','背景音樂','七種情境試聽、切換、音量與靜音。','music-preview']
 ];
 set(`<main class="screen dev-center" aria-label="開發測試中心"><header class="dev-center__header"><h1>開發測試中心</h1>
  <p>僅供畫面驗收。操作不會推進遊戲或寫入存檔。</p></header>
  <section class="dev-center__grid" aria-label="可用的驗收工具">${cards.map(([symbol,label,description,action])=>
   `<article class="dev-center__card"><span class="dev-center__symbol" aria-hidden="true">${symbol}</span><h2>${label}</h2>
   <p>${description}</p>${button(label,action)}</article>`).join('')}</section>
  <footer class="dev-center__footer">${button('返回首頁','home')}</footer></main>`);
}
const UI4_CASES=[['phone','電話'],['chat','即時訊息'],['notice','公告'],['email','電子郵件'],['news','新聞'],['semester','學期回顧'],['annual','學年結算'],['failure','職務中斷'],['career','三年結局'],['warning','不可逆操作']];
function ui4FixtureBody(type){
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
  return renderYearResult({kind:failed?'failure':'success',year:1,date:'2027-06-30',summary:failed?'導師職務因已知事件而中斷。':'第一學年正式結算已完成。',grade:failed?null:'B',score:failed?null:78,comparison,events:['完成班級活動協調與家長溝通'],causes:failed?['示意：持續累積的校務爭議']:[],pending:failed?2:null,retryEligible:false},ui4PreviewPage);
 }
 if(type==='career')return '<section class="notebook-career ui4-career-demo"><h3>三年生涯完成紀錄</h3><p>正式評等：B・總分：78</p><div class="notebook-ending">三年時光走到終點。這是一段僅供視覺驗收的示意文字。</div><h4>結屆班級</h4><p>高三導師班：符合畢業 35 人／修業證明 3 人／尚未完成修業 2 人</p><p>完成槽保留原位置，只能唯讀查閱。</p></section>';
 return '<section class="ui4-warning-demo" role="note"><h3>⚠ 不可逆操作</h3><p>刪除或覆蓋存檔前，請確認已匯出備份。正式操作仍使用原本雙重確認與安全版本檢查。</p><p><strong>這裡僅展示警示樣式，沒有刪除、覆蓋或確認功能。</strong></p></section>';
}
function showUi4Preview(){
 screen='ui4-preview';const title=UI4_CASES.find(([key])=>key===ui4PreviewCase)?.[1]??'電話';
 set(`<main class="screen ui4-preview"><section class="ui4-preview__shell"><header><h1>UI-4 特殊畫面驗收</h1><p>僅使用安全展示資料；不寫入任何遊戲存檔。</p></header><nav class="ui4-preview__tabs" aria-label="切換特殊畫面">${UI4_CASES.map(([key,label])=>button(label,`ui4-case:${key}`,ui4PreviewCase===key?'class="selected" aria-pressed="true"':'aria-pressed="false"')).join('')}</nav><section class="ui4-preview__stage" data-ui4-case="${ui4PreviewCase}" aria-label="${esc(title)}畫面"><h2>${esc(title)}</h2>${ui4FixtureBody(ui4PreviewCase)}</section><footer>${button('返回測試中心','dev-center')}</footer></section></main>`);
}
async function showSlots(){
 screen='slots';forgetCurrentView();set('<main class="screen"><p>正在讀取存檔…</p></main>');
 const rows=[];
 for(let i=1;i<=3;i++){
  try{
   const w=(await workerRead({slot:i,summary:true})).summary;
   if(!w){
    rows.push(`<article class="panel slot ui4-slot-card ui4-slot-card--empty"><header class="ui4-slot-card__top"><span class="ui4-slot-card__number">SLOT ${i}</span><span class="ui4-slot-card__status">尚未使用</span></header><div class="ui4-slot-card__identity"><h2>空存檔</h2><p>從這裡開始三年導師生涯。</p></div><div class="ui4-slot-card__actions">${button('建立新生涯',`new:${i}`,'class="ui4-slot-card__primary"')}<details class="ui4-slot-card__more"><summary>其他管理操作</summary><div class="ui4-slot-card__more-actions">${button('匯入存檔',`import:${i}`)}</div></details></div></article>`);
    continue;
   }
   const finished=w.completed,grade=w.grade,validGrade=[1,2,3].includes(grade)?'高'+'一二三'[grade-1]:'年級未確認';
   const totalYears='三年';
   const status=finished?`${totalYears}完成・唯讀`:w.prepared?'新版開局・尚未開放遊玩':'生涯進行中';
   rows.push(`<article class="panel slot ui4-slot-card"><header class="ui4-slot-card__top"><span class="ui4-slot-card__number">SLOT ${i}</span><span class="ui4-slot-card__status ${finished?'ui4-slot-card__status--done':''}">${status}</span></header><div class="ui4-slot-card__identity"><h2>${esc(w.teacherName)}</h2><p>${esc(w.subject)}教師 <span aria-hidden="true">・</span> 任教第 ${w.tenure} 年</p></div><div class="ui4-slot-card__meta"><div><span>遊戲日期</span><strong>${esc(w.date)}</strong></div><div><span>班級年級</span><strong>${validGrade}</strong></div><div><span>生涯進度</span><strong>第 ${w.serviceYear} 年／${totalYears}</strong></div></div><div class="ui4-slot-card__actions">${button(finished?'唯讀查閱':w.prepared?'查閱開局':'繼續遊戲',`load:${i}`,'class="ui4-slot-card__primary"')}<details class="ui4-slot-card__more"><summary>存檔管理</summary><div class="ui4-slot-card__more-actions">${button('匯出備份',`export:${i}`)}${button('覆蓋建立新生涯',`new:${i}`)}${button('匯入覆蓋',`import:${i}`)}${button('刪除存檔',`delete:${i}`,'class="ui4-slot-card__danger"')}</div></details></div></article>`);
  }catch(e){rows.push(`<article class="panel slot ui4-slot-card"><header class="ui4-slot-card__top"><span class="ui4-slot-card__number">SLOT ${i}</span></header><p class="error">無法讀取：${esc(e.code==='VERSION'?'此槽保留舊版存檔，新版使用 v3，不會自動覆蓋。':e.message)}</p></article>`);}
 }
 set(`<main class="screen ui4-slots-screen"><header class="ui4-slots-screen__header"><p class="ui4-setup__eyebrow">LOCAL SAVE DATA</p><h1>選擇存檔</h1><p>三個存檔保存在此瀏覽器。重要進度建議定期匯出備份。</p></header><div class="slots">${rows.join('')}</div><footer class="ui4-slots-screen__footer">${button('返回首頁','home')}</footer></main>`);
}
function draftStart(i){slot=i;draft={difficulty:'normal',subject:'國文',abilityDraft:createDirectAbilityDraft(seed(),'normal'),seed:seed(),careerKey:crypto.randomUUID(),taipeiDate:taipeiDate(),surname:'',givenName:'',nameMemoryWarning:false};proposal=null;showDifficulty();}
function showDifficulty(){
 screen='difficulty';
 const descriptions={easy:['資深導師','從任教第 20 年起步，帶著長期教學經驗面對新的一屆。'],normal:['中堅導師','從任教第 10 年起步，既有經歷與新的難題並存。'],hard:['新進導師','從任教第 1 年起步，以新手身分迎接校園日常。']};
 set(`<main class="screen ui4-setup ui4-setup--difficulty"><section class="panel stack"><header class="ui4-setup__header"><p class="ui4-setup__eyebrow">STEP 1 / 4 ・ 存檔 ${slot}</p><h2>選擇導師起點</h2><p>三種難度都遊玩三年，差別在教師起始年資。</p></header><div class="choices ui4-difficulty-cards">${Object.keys(labels).map(k=>button(`<span class="ui4-difficulty-card__level">${labels[k]}</span><strong>${descriptions[k][0]}</strong><span class="ui4-difficulty-card__tenure">任教第 ${tenures[k]} 年</span><small>${descriptions[k][1]}</small><span class="ui4-card__selection">${draft.difficulty===k?'✓ 已選擇':'點選以選擇'}</span>`,`difficulty:${k}`,`class="ui4-difficulty-card ${draft.difficulty===k?'selected':''}" aria-pressed="${draft.difficulty===k}"`)).join('')}</div><fieldset class="teacher-name-fields ui4-teacher-name"><legend>教師姓名（2～4 個中文字）</legend><label>姓氏 <input name="teacher-surname" aria-label="教師姓氏" maxlength="2" value="${esc(draft.surname)}" placeholder="姓氏"></label><label>名字 <input name="teacher-given-name" aria-label="教師名字" maxlength="3" value="${esc(draft.givenName)}" placeholder="名字"></label><p class="muted">支援複姓；正式建檔後姓名會隨存檔保存。</p></fieldset><div class="row ui4-setup__actions">${button('返回存檔','slots')}${button('下一步：教師前史與能力','teacher','class="ui4-setup__next"')}</div></section></main>`);
}
async function makeProposal(){
 await new Promise(r=>setTimeout(r,20));
 // Rebuild and rename an *uncommitted* proposal only. This database is distinct
 // from the three save slots and survives save deletion/replacement.
 const opening=createIntegratedDirectOpening({abilityDraft:draft.abilityDraft,seed:draft.seed,taipeiDate:draft.taipeiDate,difficulty:draft.difficulty,subject:draft.subject,careerKey:draft.careerKey,teacherName:makeTeacherProfile(draft.surname,draft.givenName)});
 let recent=[];
 try{recent=await readNameMemory({factory:indexedDB,namespace:'development'});draft.nameMemoryWarning=false;}
 catch(error){draft.nameMemoryWarning=true;console.warn('姓名記憶庫無法讀取；本次僅保證生涯內不重名',error);}
 preferUnusedOpeningNames(opening,recent);
 return opening;
}
async function showTeacher(){screen='teacher';const p=draft.abilityDraft.abilities;
 set(`<main class="screen ui4-setup"><section class="panel stack"><h2>${esc(draft.surname.trim()+draft.givenName.trim())}・教師前史與能力</h2><p>${labels[draft.difficulty]}・任教第 ${tenures[draft.difficulty]} 年。</p><h3>六項長期能力</h3>${panelBars(p,ABILITY_NAMES)}<p class="muted">重抽只改變六能力的分配，不改難度和年資。正式前史於確認資料時顯示。</p><div class="row">${button('返回','difficulty')}${button('重抽能力','reroll')}${button('選擇任教科目','subjects')}</div></section></main>`);
}
function showSubjects(){
 screen='subjects';
 set(`<main class="screen ui4-setup ui4-setup--subjects"><section class="panel stack"><header class="ui4-setup__header"><p class="ui4-setup__eyebrow">STEP 3 / 4 ・ 存檔 ${slot}</p><h2>選擇任教科目</h2><p>請從九科中選擇任教科目。</p></header><div class="choices ui4-subject-cards">${SCHOOL_SUBJECTS.map(subject=>button(`<strong>${subject}</strong><span class="ui4-card__selection">${draft.subject===subject?'✓ 已選擇':'點選以選擇'}</span>`,`subject:${subject}`,`class="ui4-subject-card ${draft.subject===subject?'selected':''}" aria-pressed="${draft.subject===subject}"`)).join('')}</div><p class="ui4-setup__footnote">選擇後按「確認資料」進入總確認。</p><div class="row ui4-setup__actions">${button('返回教師能力','teacher')}${button('確認資料','review','class="ui4-setup__next"')}</div></section></main>`);
}
async function showReview(){screen='review';set('<main class="screen"><p>正在確認正式開局資料…</p></main>');proposal=await makeProposal();const n=proposal.numeric.evolution.world,p=deriveWorldPanel(n),start=newThreeYearStart(draft.taipeiDate);set(`<main class="screen ui4-setup"><section class="panel stack"><h2>最終確認</h2><p>教師姓名：${esc(teacherDisplayName(proposal))}</p><p>存檔 ${slot}・${labels[draft.difficulty]}・任教第 ${tenures[draft.difficulty]} 年<br>任教 ${draft.subject}<br>起始學年 ${start.startYear}・${start.start} 暑輔開始</p><p>${n.background?.episodes.map(e=>esc(e.summary)).join(' ')||'首次任教，沒有資深前史。'}</p>${panelBars(p,ABILITY_NAMES)}<p class="notice">確認後才會寫入存檔。若此槽已有資料，將再次確認覆蓋。${draft.nameMemoryWarning?'（姓名歷史暫時無法讀取，跨生涯避重名可能無法生效。）':''}</p><div class="row">${button('返回修改','subjects')}${button('建立正式生涯','create')}</div></section></main>`);}
function lockControls(){const controls=[...app.querySelectorAll('button')].map(button=>({button,disabled:button.disabled}));for(const {button} of controls)button.disabled=true;return ()=>{for(const {button,disabled} of controls)if(button.isConnected)button.disabled=disabled;};}
async function storageAction(message,run){const note=document.createElement('p');note.className='operation-status';note.setAttribute('role','status');note.textContent=message;app.append(note);const previous=storyBusy,unlock=lockControls();storyBusy=true;try{return await run();}finally{note.remove();unlock();storyBusy=previous;}}
async function create(){if(screen!=='review'||!proposal)return;return storageAction('正在檢查並安全寫入存檔…',async()=>{
 try{
  const {summary,token}=await workerRead({slot,summary:true});
  if(summary&&!confirm('此存檔已有生涯。覆蓋後原資料將消失，建議先匯出。確定繼續？'))return;
  if(summary&&!confirm('再次確認：要以新生涯覆蓋這個存檔嗎？'))return;
  set('<main class="screen"><p role="status">正在安全寫入存檔，請稍候…</p></main>');
  const operation=summary?(summary.completed?{restart:proposal}:{replaceOpening:proposal}):{initialize:proposal};
  const {record,nameMemoryWarning}=await workerRead({slot,...operation,expectedToken:token,confirmed:true});current={snapshot:()=>record};draft=null;proposal=null;resetNotebook();openingPage=1;ceremonyPage=0;showGame();if(nameMemoryWarning)alert('生涯已成功儲存，但姓名歷史暫時無法更新；下次重玩可能再次出現相同名字。');
 }catch(error){await showReview();throw error;}
});}
async function load(i){resetNotebook();slot=i;set('<main class="screen"><p role="status">正在讀取並驗證存檔…</p></main>');try{const {record}=await workerRead({slot:i});if(!record.payload)throw Error('存檔是空的');current={snapshot:()=>record};openingPage=0;ceremonyPage=0;showGame();}catch(error){showHome();throw error;}}
// Widgets share one detached read-only snapshot; every transaction replaces current.
let displayedSession=null,displayedWorld=null,displayedToken=null;
function gameData(){if(displayedSession!==current){displayedSession=current;const snap=current.snapshot();displayedWorld=snap.payload.world;displayedToken=snap.token;notebookCache.clear();notebookOwner=null;}return displayedWorld;}
function careerPanelForDisplay(world){
 const reservation=tgCurrentCareerReservation(world),confirmed=tgCareerStatus(world,reservation)?.confirmed;
 return confirmed?.panelBefore??deriveWorldPanel(world.numeric.evolution.world);
}
function currentSemesterStart(w,phase){
 const y=Number(phase.slice(0,4));
 const dates=yearData(y,w.extensions['teacher-hell/world'].plan.calendarVersion);return phase.endsWith(':autumn')?dates.summerCamp:dates.winterFinal;
}
function showGame(){screen='game';const w=gameData();
 if(isDirectCareer(w)){
  const special=projectPhase20Avg(w);
  if(special){
   set(`<main class="game game--story game--active-dialogue" data-phase20-avg><header><h2>${esc(special.title)}</h2>${special.personName?`<p>${special.firstIntroduction?'新同學介紹・':''}${esc(special.personName)}・${special.firstIntroduction?'新座號：':'座號 '}${special.seat}</p>`:''}</header>${renderStoryView(special.view)}</main>`);
   mountSceneBackground(app,special.background);void mountStoryPortraits(app);return;
  }
  const failure=failureResult(w);
  if(failure){
   const phase=retrySemester(w),side=phase.endsWith(':autumn')?'上學期':'下學期';
   const states=Object.fromEntries(STATE_NAMES.map(k=>[k,failure.data.comparison[k].end]));
   const history=w.extensions['teacher-hell/world'].history;
   const from=history.find(x=>x.at.date>=currentSemesterStart(w,phase))?.order??0;
   const choices=representativeEvents(w,Math.max(0,from-1),failure.order).slice(0,5);
   set(`<main class="screen phase20-failure"><section class="panel stack"><h2>本學期未能完成</h2><p>${esc(phase.slice(0,4))}・${side}・${esc(failure.at.date)}</p><p>${esc(failure.data.summary)}</p><p>歸零項目：${esc(STATE_NAMES.filter(k=>states[k]===0).join('、'))}</p><p>${STATE_NAMES.map(k=>esc(k)+' '+esc(value(states[k],k))).join('・')}</p>${choices.length?`<h3>本學期最近事件</h3><p>${choices.map(h=>esc(h.summary)).join('、')}</p>`:''}<div class="row">${button('重新挑戰本學期','phase20-retry')}${button('返回主選單','home')}</div></section></main>`);
   return;
  }
  if(!isIntegratedDirectCareer(w)&&!careerResult(w)){
   const n=w.numeric.evolution.world,p=deriveWorldPanel(n);
   set(`<main class="screen"><section class="panel stack"><h2>新版生涯開局已保存</h2><p>${esc(teacherDisplayName(w))}・${esc(w.position.date)}</p><h3>六項能力</h3>${panelBars(p,ABILITY_NAMES)}<h3>四項狀態</h3>${panelBars(p,STATE_NAMES)}<p class="notice">可查閱、匯出此開局；故事與時間推進尚未開放。</p><div class="row">${button('返回存檔','slots')}</div></section></main>`);
   return;
  }
 }
 const failed=!!failureResult(w),activeStory=currentStory(w),plan=w.extensions['teacher-hell/world'].plan,n=w.numeric.evolution.world,day=runtimeCalendarDay(w),panel=careerPanelForDisplay(w),done=!!careerResult(w),grade=gradeAt(w.position.date,plan.startYear),period=periodLabel(w.position.date,day),aftercarePhase=!!aftercareWindow(w)&&w.position.date>=aftercareWindow(w).startDate,slotText=({early:'早自習',lunch:'午餐',noon:'午休',private:'私人時間',morning:'上午',afternoon:'下午',evening:'晚間',dinner:'晚餐','vacation-day':'假期','festival-day':'春節'})[w.position.slotId]??(w.position.slotId.startsWith('p')?`第 ${w.position.slotId.slice(1)} 節`:w.position.slotId);
const sceneContext={opening:openingPage>0,completed:done,failed,aftercare:aftercarePhase,
 slotId:w.position.slotId,dayKind:day.kind,
 activityKinds:slotActivityKinds(day,w.position.slotId),grade,termId:day.term?.id??day.courseSemesterId};
const visibleStory=!done&&!failed&&!openingPage?activeStory:null;
const mayShowP=!visibleStory&&!done&&!failed&&!openingPage;
const pCandidate=mayShowP?currentPCareerStory(w):null;
const pRecord=pCandidate?.category==='P6'&&pendingSchoolEvent(w)?null:pCandidate;
if(!pRecord||!pRecord.completed||pCareerReplay?.key!==careerPKey(w,pRecord))pCareerReplay=null;
const pView=pRecord&&(!pRecord.completed||pCareerReplay)?careerPViewport(w,pRecord):null;
const pOccurrence=mayShowP?currentPCareerOccurrence(w):null;
const recap=pRecord?.completed&&pRecord.category==='P3'?pFestivalRecap(pCareerSpringSummary(w)):'';
const tgZero=mayShowP?tgCareerProgress(w,true).zeroLine:null;
const tgReservation=mayShowP&&!pView?tgCurrentCareerReservation(w):null;
if(!tgReservation)careerTGState=null;
const tgView=tgReservation?careerTGViewport(w,tgReservation):null;
const pAftermath=pOccurrence?.status==='zero'&&pOccurrence.zeroLine?
 '<p data-p-career-zero>'+esc(pOccurrence.zeroLine)+'</p>':
 pRecord?.completed?'<p>本次 P 事件已完成。 '+button('重播本次故事','p-career-replay')+'</p>'+recap:'';
const visualScene=tgView?tgView.entry:pView?pView.entry:selectScene({...sceneContext,sceneTag:visibleStory?.page?.scene??null,presentation:visibleStory?.page?.presentation??null});
app.dataset.sceneName=visualScene?.filename??'neutral';
set(`<main class="game game--story ${done?'phase20-completion':''} ${visibleStory||pView||tgView||done?'game--active-dialogue':''}" data-revision="${w.extensions['teacher-hell/world'].revision}"${visibleStory||!!pView?.entry||!!tgView?.entry?' data-phase20-story':''}><div class="top">${w.position.date} 星期${'一二三四五六日'[weekday(w.position.date)-1]}・任教第 ${teacherTenure(w)} 年・導師 ${esc(teacherDisplayName(w))}・高${'一二三'[grade-1]}<br>遊玩第 ${w.position.serviceYear} 學年・${aftercarePhase?'六月教師善後':period}・${aftercarePhase?'週進度':pView&&pRecord?.interlude?'午餐':slotText}</div><nav class="game-nav">${button('月曆','calendar')}${button('筆記本','notebook')}${button('選單','menu')}</nav><section class="states" aria-label="教師當前狀態">${STATE_NAMES.map(k=>`<div class="state-meter"><span class="state-meter__head"><span class="state-meter__name">${esc(k)}</span><span class="state-meter__value">${value(panel[k],k)}</span></span><progress max="100" value="${Math.max(0,Math.min(100,Number(panel[k])||0))}" aria-label="${esc(k)}"></progress></div>`).join('')}${button('<span aria-hidden="true">▤</span> 教師能力與狀態 <span aria-hidden="true">›</span>','panel','class="state-detail-button" aria-label="查看教師六項長期能力與四項當前狀態"')}</section>${tgView?tgView.html:pView?pView.html:visibleStory?renderStoryView(visibleStory):`<div class="story ${!done&&!failed?'story--idle':''}">${done?completionCard(w):failed?failureCard(w):openingPage===1?'【開場 1／2】暑輔的第一天，你站在校門前。新的三年，從這裡開始。':openingPage===2?'【開場 2／2】走進校園，準備迎接你的導師班。接下來依校曆與班級近況展開。':aftercareWindow(w)&&w.position.date>=aftercareWindow(w).startDate?'學生已離校，導師繼續處理六月善後。':aftercareWindow(w)&&w.position.date===aftercareWindow(w).ceremonyDate?'畢業典禮依正式校曆進行。':'依正式校曆處理課程、校務及事件。'}${!done&&!failed&&!openingPage?(scheduledPhase(day,w.position.slotId)?'<p>'+esc(scheduledPhase(day,w.position.slotId))+'</p>':'')+pAftermath+(tgZero?'<p data-tg-career-zero>'+esc(tgZero)+'</p>':'')+h4Controls(w)+progressionControls(w):''}${openingPage?`<p>${button(openingPage===1?'下一頁':'結束開場','opening-next')}</p>`:''}</div>`}</main>`,tgView?.music??gameMusic(w,visibleStory,sceneContext));mountSceneBackground(app,visualScene);
if(tgView?.evidence&&!careerTGState.seen.has(tgView.evidence.id)&&app.querySelector('[data-tg-career] .story-view'))
 careerTGState.seen.set(tgView.evidence.id,tgView.evidence);
if(visibleStory||pView||tgView)void mountStoryPortraits(app);if(!done&&!openingPage)showPanelSettlement(w);showPendingReview();void remindKnownDeadlines().catch(error=>console.error('待辦提醒查閱失敗',error));}
function h4Controls(w){
 const bounds=aftercareWindow(w);if(!bounds)return '';
 const fact=w.extensions['teacher-hell/world'].facts.findLast(f=>f.data.graduationSummary);
 if(w.position.date===bounds.ceremonyDate){
  const summary=fact?.data.graduationSummary,pages=[summary?.description??'畢業典禮依正式校曆進行；資格與錄取仍以當時正式紀錄為準。',...(summary?.representatives??[]).map(p=>(w.numeric.evolution.world.registry.profiles[p.personId]?.displayName??p.personId)+'：'+p.interaction)];
  ceremonyPage=Math.min(ceremonyPage,pages.length-1);
  return `<p>${esc(pages[ceremonyPage])}</p>${pages.length>1?`<nav aria-label="畢典敘事分頁">${button('上一頁','ceremony-page:-1',ceremonyPage===0?'disabled':'')} ${ceremonyPage+1}／${pages.length} ${button('下一頁','ceremony-page:1',ceremonyPage===pages.length-1?'disabled':'')}</nav>`:''}`;
 }
 if(w.position.date<bounds.startDate)return '';
 const state=readAftercare(w),last=state.weeks.at(-1);
 return `<p>${esc(state.adoption?.notice??'從目前日期接續六月教師善後，保留先前歷史。')}</p>${last?`<p>${last.startDate}～${last.endDate}：${esc(last.summary)}</p>`:''}${state.next.status==='boundary'?'<p>已到六月教師結算邊界。</p>':''}`;
}
function failureCard(w){const result=failureResult(w);return `<h3>本學年導師職務中斷</h3><p>${esc(result?.data?.summary??'本學年已依正式事件紀錄結束。')}</p><p>${button('閱讀失敗結果與重試安排','year-result')}</p>`;}
function completionCard(w){const d=careerResult(w).data,years=d.years===3?'三年':`${d.years}年`;return `<h3>${years}任期完成</h3><p>${esc(d.rating.status==='pending'?'三年總評尚未開放':d.rating.grade??'證據不足，未評等')}${d.rating.score===null?'':'・'+value(d.rating.score)}</p><p>完成於 ${esc(w.position.date)}。此槽為唯讀。</p><p>${button('結局與任期成果','completion-details')}</p>`;}
function vacationControls(w){
 if(pVacationRunning)return '<p data-p-career-vacation role="status">正在依校曆推進假期…</p>';
 if(w.position.slotId!=='vacation-day')return '';
 const pending=nextVacationOperation(w);
 if(pending.status==='advance'||pending.status==='p-draw-required')return '<p>'+button('繼續假期快轉','p-vacation-run')+'</p>';
 if(pending.status==='idle')return '<p>'+button('設定假期週快轉','p-vacation-open')+'</p>';
 return '';
}
async function followVacation(){
 pVacationRunning=true;
 try{
  // The existing vacation driver ends at its original date boundary, or stops
  // before a reserved event. It never advances in place of reading P2.
  for(let step=0;step<9&&screen==='game'&&current&&!pendingPanelSettlement(gameData());step++){
   const next=nextVacationOperation(gameData());
   if(!['advance','p-draw-required'].includes(next.status))break;
   await executeProgress(next.request);
  }
 }finally{pVacationRunning=false;if(screen==='game'&&current)showGame();}
}
function progressionControls(w){const next=nextProgression(w,progressionOptions);if(next.automaticP||next.automaticTG)return schedulePCareerAction(w,next);if(w.extensions['teacher-hell/world'].plan.vacation&&next.status==='action'){const controls=vacationControls(w);if(controls)return controls;}if(next.status==='review-required')return `<p>${button('閱讀學期報告','review-open')}</p>`;return next.status==='action'?`<p>${button(next.label,'progress')}</p>`+vacationControls(w):`<p role="status">${esc(next.label??({ 'review-required':'請先閱讀學期報告','attention-required':'請先處理事件','failed':'本次任期已結束',boundary:'已到結算邊界' }[next.status]??''))}</p>`;}
// UI-only reminders. No new game transaction, no browser notification permission, no deadline judgment changes.
const remindedTaskIds=new Set();
let taskReminderRevision=null;
async function remindKnownDeadlines(){
 // A queued automatic P/TG draw must run before a reminder takes the shared
 // UI lock, otherwise the draw's frame callback can be discarded on retry.
 if(!current||screen!=='game'||storyBusy||document.querySelector('.overlay, [data-p-career-auto]'))return;
 const world=gameData();
 if(careerResult(world))return;
 const history=world.extensions['teacher-hell/world'].history,latest=history.at(-1);
 // Ordinary calendar progression is checked once per game day; a newly committed
 // story/institution action may create a same-day responsibility.
 const trigger=latest&&['story','institution'].includes(latest.type)?latest.id:null;
 const checkpoint=JSON.stringify([world.identity.attemptId,world.position.date,trigger]);
 if(taskReminderRevision===checkpoint)return;
 const key=JSON.stringify(displayedToken);
 const {items}=await notebookData('tasks');
 if(!current||screen!=='game'||JSON.stringify(displayedToken)!==key||document.querySelector('.overlay'))return;
 taskReminderRevision=checkpoint;
 const today=world.position.date;
 const tomorrow=addDays(today,1);
 const eligible=items.filter(t=>t.due&&t.due<=tomorrow&&!remindedTaskIds.has(JSON.stringify([world.identity.attemptId,t.id,t.due])));
 if(!eligible.length)return;
 for(const t of eligible)remindedTaskIds.add(JSON.stringify([world.identity.attemptId,t.id,t.due]));
 const rows=eligible.slice(0,5).map(t=>`<li>${esc(t.label)}（${esc(t.due)}${t.overdue?'，期限已過':t.due===today?'，今日到期':'，明日到期'}）</li>`).join('');
 dialog('校務待辦提醒',`<p>以下事項仍須依正式校務或事件流程處理，提醒不等於失敗，也不改變存檔。</p><ul>${rows}</ul>${eligible.length>5?'<p>其他項目請至筆記本待辦事項查閱。</p>':''}`);
}
function forgetCurrentView(){resetNotebook();current=null;displayedSession=null;displayedWorld=null;displayedToken=null;notebookCache.clear();notebookOwner=null;}
function workerRead(data){return new Promise((resolve,reject)=>{const worker=new Worker(new URL('./progress-worker.js',import.meta.url),{type:'module'});worker.onmessage=({data})=>{worker.terminate();data.ok?resolve(data):reject(Object.assign(Error(data.message),{code:data.code}));};worker.onerror=e=>{worker.terminate();reject(Error(e.message));};worker.postMessage({...data,storySourceBase:document.baseURI});});}
let notebookOwner=null,notebookCache=new Map();
async function notebookData(kind,studentId=null,termId=null){
 const owner=JSON.stringify(displayedToken);if(notebookOwner!==owner){notebookOwner=owner;notebookCache=new Map();}
 const key=JSON.stringify([kind,studentId,termId]);if(notebookCache.has(key))return notebookCache.get(key);
 const note=document.createElement('p');note.className='operation-status';note.setAttribute('role','status');note.textContent='正在查閱保存紀錄…';document.querySelector('.game')?.append(note);storyBusy=true;const unlock=lockControls();
 const reading=workerRead({slot,view:kind,studentId,termId,token:displayedToken}).then(r=>r.projection);notebookCache.set(key,reading);
 try{return await reading;}catch(error){notebookCache.delete(key);throw error;}finally{note.remove();unlock();storyBusy=false;}
}
let teacherMetric=ABILITY_NAMES[0],teacherRange='semester';
async function openTeacherRecord(refresh=false){
 if(!current||!refresh&&document.querySelector('.overlay'))return;
 const owner=displayedToken,projection=await notebookData('teacher');
 if(displayedToken!==owner)return;
 const body=renderNotebookTeacher(projection,teacherMetric,teacherRange);
 if(refresh){
  const host=document.querySelector('.overlay .teacher-record');
  if(!host)return;
  const {action}=document.activeElement?.dataset??{};
  const scroll=host.closest('.dialog').scrollTop;
  host.outerHTML=body;
  const updated=document.querySelector('.overlay .teacher-record');
  if(action)[...updated.querySelectorAll('[data-action]')].find(button=>button.dataset.action===action)?.focus({preventScroll:true});
  updated.closest('.dialog').scrollTop=scroll;
 }else{
  dialog('教師紀錄',body);
  app.querySelector('.overlay .dialog')?.classList.add('phase20-sheet','teacher-record-dialog');
 }
}
function resetNotebook(){
 notebookTab='teacher';notebookScroll.clear();teacherMetric=ABILITY_NAMES[0];teacherRange='semester';
 notebookPersonId=null;notebookPersonCategory='student';notebookPersonSearch='';rosterMode='list';relationMetric='5-1';relationSort=false;
 academicMode='class';academicExam=null;academicSubject='加權平均';notebookAcademicStudent=null;notebookAcademicTerm=null;
 journalOptions=freshJournal();careerOptions={mode:'timeline',stageIndex:null,albumId:null};
}
function optionalDeskAllowed(){
 return screen==='game'&&current&&!storyBusy&&!pVacationRunning&&!openingPage&&
  !app.querySelector('.overlay,[data-phase20-avg], [data-p-career-auto], [data-p-career-loading], [data-tg-career-loading], .operation-status')&&
  !app.querySelector('main.game .story-view')&&!pendingSemesterReview(gameData());
}
function deskDialog(title,body,name,trigger){
 dialog(title,body);
 const layer=app.querySelector('.overlay:last-child'),section=layer?.querySelector('.dialog');
 if(!section)return;
 section.classList.add('phase20-sheet',name);
 returnDeskFocus=focusDeskDialog(section,{onClose:close,trigger});
}
async function paintNotebook({initial=false,trigger}={}){
 const w=gameData(),keep=w;
 const teacher=notebookTab==='teacher'?await notebookData('teacher'):null;
 const career=notebookTab==='career'?await notebookData('career'):null;
 const academics=notebookTab==='academics'?await notebookData('academics',academicMode==='individual'?notebookAcademicStudent:null,notebookAcademicTerm):null;
 const people=notebookTab==='people'?await notebookData('people'):null;
 const events=notebookTab==='events'?await notebookData('events'):null;
 if(!current||gameData()!==keep)return;
 const html=renderPhase20Notebook({date:w.position.date,readonly:!!careerResult(w),tab:notebookTab,teacher,teacherMetric,teacherRange,people,
  selectedPersonId:notebookPersonId,personCategory:notebookPersonCategory,personSearch:notebookPersonSearch,rosterMode,relationMetric,relationSort,
  portrait:notebookStudentPortrait(w,people),events,journalOptions,academics,academicOptions:{mode:academicMode,examKey:academicExam,subject:academicSubject},career,careerOptions});
 if(initial){
  deskDialog('筆記本',html,'phase20-notebook-desk',trigger);
  const content=app.querySelector('.phase20-notebook__content');if(content)content.scrollTop=notebookScroll.get(notebookTab)??0;
  connectRosterArt();
 }else replaceNotebookContent(html,{preservePersonScroll:true});
}
function showYearResult(){
 const result=projectYearResult(gameData());
 if(!result)throw new RangeError('尚無正式保存的學年結果');
 yearResultPage=0;
 dialog('學年結算與重試',renderYearResult(result,yearResultPage));
}
async function retryFailedYear(){
 const w=gameData(),result=projectYearResult(w);
 if(!result?.retryEligible||!failureResult(w))throw new RangeError('只有已保存的當學年失敗可重新挑戰');
 if(!confirm('確定重新開始當前學期？上學期從暑輔第一天開始，下學期從上學期期末結算完成後接續。先前學期與學年的成果保留，本次失敗嘗試的變化將撤銷。建議先匯出備份。'))return;
 const options={
  attemptId:createId('attempt',[w.identity.careerId,'retry',crypto.randomUUID()]),
  seeds:{settlement:seed(),streams:Object.fromEntries(current.snapshot().retryStreams.map(key=>[key,seed()]))},
  failureId:result.failureId,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,
  expectedRevision:w.extensions['teacher-hell/world'].revision
 };
 const token=displayedToken;
 try{
  const {record}=await workerRead({slot,retry:options,expectedToken:token});
  document.querySelector('.overlay')?.remove();
  current={snapshot:()=>record};openingPage=0;ceremonyPage=0;resetNotebook();
  showGame();
 }catch(error){
  // A write may have succeeded before the response was lost. Reload the real
  // slot instead of pretending the failed attempt still exists.
  try{const {record}=await workerRead({slot});current=record.payload?{snapshot:()=>record}:null;}catch{}
  document.querySelector('.overlay')?.remove();
  if(current)showGame();else showHome();
  throw error;
 }
}
async function executeProgress(request,{automaticP=false}={}){
 const previous=gameData().extensions['teacher-hell/world'].history.findLast(h=>h.type==='annual-success'||h.type==='annual-failure')?.id??null;
 storyBusy=true;const unlock=lockControls(),note=document.createElement('p');note.setAttribute('role','status');note.textContent='正在處理並保存，請稍候…';note.className='operation-status';document.querySelector('.game')?.append(note);
 document.querySelectorAll('[data-action="progress"]').forEach(b=>b.disabled=true);
 try{
  const {record}=await workerRead({slot,request,expectedToken:displayedToken});current={snapshot:()=>record};showGame();
  const latest=gameData().extensions['teacher-hell/world'].history.findLast(h=>h.type==='annual-success'||h.type==='annual-failure')?.id??null;
  if(latest&&latest!==previous&&!isDirectCareer(gameData())&&!document.querySelector('.overlay'))showYearResult();
 }catch(error){if(automaticP)pAutoFailure={requestId:request.id,message:error.message};try{const {record}=await workerRead({slot});current=record.payload?{snapshot:()=>record}:null;}catch{}if(current)showGame();else showHome();throw error;}
 finally{unlock();storyBusy=false;if(screen==='game')void remindKnownDeadlines().catch(error=>console.error('待辦提醒查閱失敗',error));}
}
function showPendingReview(){
 if(!current||document.querySelector('.overlay')||failureResult(gameData())||careerResult(gameData()))return;
 const d=projectNotebookReviews(gameData());if(!d.pendingId)return;
 dialog('學期總結｜必須閱讀後才能繼續',renderNotebookReviews(d,d.pendingId,true));
 app.querySelector('.overlay .dialog')?.classList.add('phase20-review');
}
async function acknowledgeReview(id){
 const w=gameData(),pending=pendingSemesterReview(w);
 if(!pending||pending.id!==id)throw new RangeError('No matching pending semester review');
 const runtime=w.extensions['teacher-hell/world'];
 await executeProgress({id:createId('operation',[w.identity.attemptId,'read-semester-review',id]),attemptId:w.identity.attemptId,expectedRevision:runtime.revision,actorId:w.identity.playerId,preconditions:[],operations:[{type:'read-semester-review',reviewId:id}]});
 close();showGame();
}
async function showCalendar(trigger){
 const w=gameData(),{startYear,calendarVersion}=w.extensions['teacher-hell/world'].plan;
 const journal=await notebookData('events');
 if(gameData()!==w||!optionalDeskAllowed())return;
 const seenSlotsByDate={};
 for(const h of w.extensions['teacher-hell/world'].history){
  if(h.type==='slot-complete'&&h.at.date<=w.position.date)(seenSlotsByDate[h.at.date]??=[]).push(h.at.slotId);
 }
 const state=createCalendarView({today:w.position.date,startYear,calendarVersion,
  journalDates:[...new Set(journal.entries.map(item=>item.date))],seenSlotsByDate});
 deskDialog('月曆','<div class="career-calendar"></div>','phase20-calendar-desk',trigger);
 mountCalendarView(app.querySelector('.overlay .career-calendar'),state);
}
function currentSettlementForDisplay(world){
 const pending=pendingPanelSettlement(world);
 if(!pending)return null;
 const h=world.extensions['teacher-hell/world'].history.findLast(e=>e.data?.receiptId===pending.receiptId&&e.type!=='panel-settlement-read');
 const p=h?.type==='p-career-complete'?world.numeric.receipts.find(r=>r.id===pending.receiptId)?.pTeacherState:null;
 const before=p?.before??h?.data.before,after=p?.after??h?.data.after;
 return before&&after?{...pending,changes:playerPanelChanges(before,after)}:pending;
}
function showPanelSettlement(world){
 if(app.querySelector('.overlay'))return;
 const content=renderPanelSettlement(currentSettlementForDisplay(world));
 if(!content)return;
 dialog('教師數值結算',content);
 const layer=app.querySelector('.overlay');
 const dismiss=layer.querySelector('[data-action="panel-settlement-close"]');
 const cross=layer.querySelector('header [data-action="close"]');
 cross.dataset.action='panel-settlement-close';
 layer.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();dismiss.click();}
  else if(event.key==='Tab'){event.preventDefault();(document.activeElement===cross?dismiss:cross).focus();}
 });
 dismiss.focus();
}
async function closePanelSettlement(){
 const w=gameData(),pending=pendingPanelSettlement(w);
 if(!pending)return;
 const expectedRevision=w.extensions['teacher-hell/world'].revision;
 await executeProgress({id:createId('operation',[w.identity.attemptId,'panel-settlement-read',pending.receiptId]),
  attemptId:w.identity.attemptId,expectedRevision,actorId:w.identity.playerId,preconditions:[],
  calendarContext:{kind:'routine'},operations:[{type:'panel-settlement-read',receiptId:pending.receiptId}]});
}
function close(){rosterObserver?.disconnect();rosterObserver=null;if(app.querySelector('[data-panel-settlement]'))return;if(current&&!failureResult(gameData())&&!careerResult(gameData())&&pendingSemesterReview(gameData())&&document.querySelector('.overlay .notebook-reviews'))return;const layer=document.querySelector('.overlay'),wasCalendar=layer?.querySelector('.career-calendar');
 const topic=layer?.querySelector('.phase20-notebook');if(topic)notebookScroll.set(topic.dataset.notebookTopic,topic.querySelector('.phase20-notebook__content')?.scrollTop??0);
 layer?.remove();const recover=returnDeskFocus;returnDeskFocus=null;recover?.();
 if(screen==='game'&&current&&app.querySelector('[data-tg-career-loading]'))showGame();
 if(wasCalendar)app.querySelector('[data-action=calendar]')?.focus();}
async function act(action,el){if(action==='phase20-retry'){await retryFailedYear();return;}if(action==='panel-settlement-close'){await closePanelSettlement();return;}if(action==='outside'){if(el.classList.contains('overlay'))close();return;}if(action==='close'){close();return;}if(action==='home'){showHome();return;}if(action==='slots'){await showSlots();return;}if(action==='continue'){for(let i=1;i<=3;i++){const s=await workerRead({slot:i,summary:true});if(s.summary){await load(i);return;}}await showSlots();return;}if(action==='help'){
 const returnTo=app.querySelector('.phase20-menu')?app.querySelector('[data-action="menu"]'):el;
 if(app.querySelector('.phase20-menu'))close();
 if(app.querySelector('.overlay'))return;
 deskDialog('導師生涯指南','<div data-career-guide-host></div>','phase20-guide-dialog',returnTo);
 app.querySelector('.phase20-guide-dialog')?.classList.add('phase20-guide-desk');
 mountCareerGuide(app.querySelector('[data-career-guide-host]'),0);return;
}if(action==='story-reader'){await openStoryReader();return;}if(action==='avg-preview'){openAvgMode('formal');return;}if(action==='avg-result-prev'||action==='avg-result-next'){
 if(screen!=='avg-formal'||!avgPreview.showingResult||!avgPreview.preview)return;
 const next=adjacentAvgResultId(avgPreview.preview,avgPreview.resultId,action==='avg-result-next'?1:-1);
 if(next!==avgPreview.resultId){avgPreview.resultId=next;avgPreview.resultPage=0;showFormalPreview();}
 return;
}if(action==='avg-settings'){openAvgSettings();return;}if(action==='avg-demo'&&avgDraft&&!avgDraft.loading){
 Object.assign(avgDraft,{storyId:AVG_DEMO_ID,preview:loadAvgDemo(),pStory:null,castSelection:{},error:''});refreshAvgSettings();return;
}if(action==='p-avg-reload'){await openPAvgCatalog({force:true});return;}if(action==='p-avg-replay'&&screen==='avg-formal'&&avgPreview.pStory){avgPreview.page=0;avgPreview.pEnded=false;showFormalPreview();return;}if(action.startsWith('avg-kind:')){updateAvgPicker('kind',action.slice(9));return;}if(action.startsWith('avg-select-story:')){await chooseAvgDraftStory(action.slice(17));return;}if(action.startsWith('avg-page:')){const total=(avgPicker.kind==='P'?pickPAvgStories(pCatalog.release,avgPicker):pickAvgStories(avgPreview.index,avgPicker)).length;avgPicker.page=Math.max(0,Math.min(Math.max(0,Math.ceil(total/50)-1),avgPicker.page+(action.endsWith('next')?1:-1)));refreshAvgSettings();return;}if(action==='avg-start'){confirmAvgDraft();return;}if(action==='avg-reload-index'){await loadAvgIndex({force:true});void checkAvgPreviewUpdate({force:true});return;}if(action==='avg-load-latest'){await fetch(new URL('./',location.href).href,{cache:'reload'}).catch(()=>null);location.reload();return;}if(action==='avg-back-opening'){close();avgPreview.showingResult=false;avgPreview.resultPage=0;avgPreview.selected=null;showFormalPreview();return;}if(action==='dev-center'){showDeveloperCenter();return;}if(action==='music-preview'){musicPreviewMood='school';showMusicPreview();return;}if(action.startsWith('music-preview-track:')){const key=action.slice('music-preview-track:'.length);if(MUSIC_TRACKS.some(t=>t.key===key)){musicPreviewMood=key;showMusicPreview();}return;}if(action==='ui4-preview'){ui4PreviewCase='phone';ui4PreviewPage=0;showUi4Preview();return;}if(action==='scene-preview'){scenePreviewCase='opening';scenePreviewCast='two';scenePreviewWear='auto';showScenePreview();return;}if(action==='ui2-preview'){ui2PreviewState=makeUi2PreviewState();showUi2Preview();return;}if(action==='art-preview'){dialog('美術素材預覽',renderArtPreview());mountArtPreview(document.querySelector('.overlay .art-preview'));return;}if(action==='settings'){
 const returnTo=screen==='game'&&app.querySelector('.phase20-menu')?app.querySelector('[data-action="menu"]'):el;
 if(app.querySelector('.phase20-menu'))close();
 deskDialog('遊戲設定',renderPlayerSettings(document.documentElement.dataset.avgTextSize),'phase20-settings-dialog',returnTo);
 music.sync();return;
}
if(action==='p-vacation-open'){
 dialog('假期週快轉',`<p>快轉會停下來等你讀完本週的 P2 故事，也不會越過目前假期。</p>
 <label>週數 <input type="number" data-vacation-weeks min="1" max="52" step="1" value="1" required></label>
 <p>${button('休息','p-vacation-start:rest')} ${button('私人生活','p-vacation-start:private-life')}</p>`);return;
}
if(action.startsWith('p-vacation-start:')){
 const w=gameData(),direction=action.slice('p-vacation-start:'.length),weeks=document.querySelector('[data-vacation-weeks]')?.valueAsNumber;
 if(!['rest','private-life'].includes(direction)||!Number.isInteger(weeks)||weeks<1||weeks>52)throw new RangeError('請輸入 1 至 52 週');
 const expectedRevision=w.extensions['teacher-hell/world'].revision;
 const id=createId('operation',[w.identity.attemptId,'vacation-plan',String(expectedRevision)]);
 close();await executeProgress({id,attemptId:w.identity.attemptId,actorId:w.identity.playerId,expectedRevision,preconditions:[],
  calendarContext:{kind:'routine'},operations:[{type:'plan-vacation',id,weeks,direction}]});
 await followVacation();return;
}
if(action==='p-vacation-run'){await followVacation();return;}
if(action==='tg-career-start'){
 const w=gameData(),reservation=tgCurrentCareerReservation(w);
 if(!reservation||tgCareerStatus(w,reservation).started)return;
 await executeProgress(makeTgCareerRequest(w,reservation,'start'));return;
}
if(action==='tg-career-reload'){
 if(screen!=='game'||!current)return;
 const reservation=tgCurrentCareerReservation(gameData());
 if(!reservation||!careerTGState)return;
 careerTGCache.delete(reservation.sourceSha256);
 showGame();return;
}
if(action==='p-career-retry-auto'){pAutoFailure=null;showGame();return;}
if(action==='p-career-retry-load'||action==='p-career-replay'||action==='p-career-close-replay'){
 const world=gameData(),record=currentPCareerStory(world);
 if(!record)return;
 if(action==='p-career-retry-load'){const meta=pCareerStoryMetadata(record.storyId);if(meta)careerPStories.delete(meta.sha256);}
 if(action==='p-career-replay'&&record.completed)pCareerReplay={key:careerPKey(world,record),page:0,ended:false};
 if(action==='p-career-close-replay')pCareerReplay=null;
 showGame();return;
}
const [cmd,...argParts]=action.split(':');const arg=argParts.join(':');
if(cmd==='career-guide-chapter'){
 const host=app.querySelector('[data-career-guide-host]');
 if(host&&/^\d+$/.test(arg))mountCareerGuide(host,Number(arg),{focus:true});
 return;
}if(screen==='ui4-preview'&&cmd==='notebook-review'){showUi4Preview();return;}if(cmd==='ui4-case'){if(!UI4_CASES.some(([key])=>key===arg))return;ui4PreviewCase=arg;ui4PreviewPage=0;showUi4Preview();return;}if(cmd==='year-result-page'&&screen==='ui4-preview'){ui4PreviewPage=Math.max(0,Math.min(3,Number(arg)||0));showUi4Preview();return;}if(cmd==='new'){draftStart(Number(arg));return;}if(cmd==='load'){await load(Number(arg));return;}if(cmd==='difficulty'){if(arg&&Object.hasOwn(labels,arg)){if(draft.difficulty!==arg)draft.abilityDraft=rerollDirectAbilityDraft(draft.abilityDraft,arg);draft.difficulty=arg;proposal=null;showDifficulty();}else showDifficulty();return;}if(cmd==='teacher'){try{makeTeacherProfile(draft.surname,draft.givenName);}catch(e){alert(e.message);return;}await showTeacher();return;}if(cmd==='reroll'){if(screen==='teacher'&&draft){draft.abilityDraft=rerollDirectAbilityDraft(draft.abilityDraft);proposal=null;await showTeacher();}return;}if(cmd==='subjects'){showSubjects();return;}if(cmd==='subject'){draft.subject=arg;proposal=null;showSubjects();return;}if(cmd==='review'){await showReview();return;}if(cmd==='create'){await create();return;}if(cmd==='opening-next'){openingPage=openingPage===1?2:0;showGame();return;}if(cmd==='ceremony-page'){ceremonyPage=Math.max(0,ceremonyPage+Number(arg));showGame();return;}if(cmd==='progress'){const next=nextProgression(gameData(),progressionOptions);if(next.status==='action')await executeProgress(next.request);else showGame();return;}if(cmd==='completion-details'){
 if(!current||!careerResult(gameData())||app.querySelector('.overlay'))return;
 notebookTab='career';careerOptions={...careerOptions,mode:'rating'};await paintNotebook({initial:true,trigger:el});return;
}if(cmd==='panel'){
 if(!optionalDeskAllowed())return;
 notebookTab='teacher';await paintNotebook({initial:true,trigger:el});return;
}if(['teacher-metric','teacher-range'].includes(cmd)){
 if(!document.querySelector('.teacher-record'))return;
 if(cmd==='teacher-metric'&&[...ABILITY_NAMES,...STATE_NAMES].includes(arg))teacherMetric=arg;
 if(cmd==='teacher-range'&&Object.hasOwn(TEACHER_RANGES,arg))teacherRange=arg;
 await paintNotebook();return;
}if(cmd==='calendar'&&optionalDeskAllowed()){await showCalendar(el);return;}
 if(cmd==='calendar-journal'){
  const link=app.querySelector('.career-calendar__journal');
  if(!link||link.dataset.action!==action||!current||arg>gameData().position.date)return;
  const trigger=app.querySelector('[data-action="calendar"]');close();
  notebookTab='events';journalOptions={...freshJournal(),date:arg,month:arg.slice(0,7)};
  await paintNotebook({initial:true,trigger});return;
 }if(cmd==='review-open'){document.querySelectorAll('.overlay').forEach(node=>node.remove());showPendingReview();return;}if(cmd==='review-ack'){await acknowledgeReview(arg);return;}
if(cmd==='year-result'){document.querySelector('.overlay')?.remove();showYearResult();return;}
if(cmd==='year-result-page'){
 if(!document.querySelector('.overlay .year-result'))return;
 const page=Number(arg);if(!Number.isInteger(page)||page<0||page>3)return;
 const result=projectYearResult(gameData());if(!result)return;
 yearResultPage=page;document.querySelector('.overlay .year-result').outerHTML=renderYearResult(result,page);return;
}
if(cmd==='year-retry'){if(!document.querySelector('.overlay .year-result'))return;await retryFailedYear();return;}
if(cmd==='notebook-task-story'){
 if(notebookTab!=='tasks'||!document.querySelector('.overlay .notebook-tasks'))return;
 const world=gameData(),task=(await notebookData('tasks')).items.find(item=>item.id==='story:'+arg);
 // The saved current world is the authority, never the HTML button alone.
 if(!task||task.navigation!=='story'||task.availability!=='ready'||currentStory(world)?.eventId!==arg)
  throw new RangeError('這件事件目前無法直接接續，請重新查閱待辦事項');
 close();document.querySelector('.story-view')?.setAttribute('tabindex','-1');
 document.querySelector('.story-view')?.focus();
 return;
}
if(cmd==='notebook'){
 if(optionalDeskAllowed()||current&&careerResult(gameData())&&!app.querySelector('.overlay'))await paintNotebook({initial:true,trigger:el});
 return;
}
if(cmd==='notebook-portrait-toggle'){
 const toggle=document.querySelector('.overlay .notebook-portrait-toggle');
 const figure=document.querySelector('.overlay .notebook-student-portrait');
 if(!toggle||!figure||notebookTab!=='people'||!notebookPersonId)return;
 figure.hidden=!figure.hidden;
 toggle.textContent=figure.hidden?'顯示人物立繪':'收起人物立繪';
 toggle.setAttribute('aria-expanded',String(!figure.hidden));
 if(!figure.hidden)void mountStoryPortraits(figure);
 return;
}
if(['notebook-career-mode','notebook-career-stage','notebook-album-person','notebook-log-mode','notebook-log-date','notebook-log-month','notebook-log-page','notebook-known-person','notebook-roster-mode','notebook-relation-metric','notebook-relation-sort','notebook-academic-from-person','notebook-academic-mode','notebook-academic-exam','notebook-academic-subject','notebook-events-from-person','notebook-tab','notebook-person','notebook-person-category','notebook-event-year','notebook-event-kind','notebook-event-page','notebook-event-view','notebook-event-term','notebook-academic-student','notebook-academic-term','notebook-review'].includes(cmd)){
 if(!current||!document.querySelector('.overlay .notebook'))return;
 const w=gameData(),plan=w.extensions['teacher-hell/world'].plan;
 if(cmd==='notebook-tab'){
  if(!PHASE20_TABS.some(([id])=>id===arg))return;
  notebookTab=arg;
 }
 if(cmd==='notebook-career-mode'&&['timeline','rating','album'].includes(arg))careerOptions={...careerOptions,mode:arg};
 if(cmd==='notebook-career-stage'&&/^[0-5]$/.test(arg))careerOptions={...careerOptions,stageIndex:Number(arg)};
 if(cmd==='notebook-album-person'){
  const career=await notebookData('career');
  if(!career.album?.some(row=>row.id===arg))return;
  careerOptions={...careerOptions,albumId:careerOptions.albumId===arg?null:arg};
 }
 if(cmd==='notebook-log-mode'&&['time','calendar'].includes(arg))journalOptions={...journalOptions,mode:arg};
 if(cmd==='notebook-log-date')journalOptions={...journalOptions,date:arg,month:arg.slice(0,7),page:1};
 if(cmd==='notebook-log-month')journalOptions={...journalOptions,date:'',month:arg,page:1};
 if(cmd==='notebook-log-page')journalOptions={...journalOptions,page:Number(arg)};
 if(cmd==='notebook-known-person'){
  const target=(await notebookData('people')).people.find(p=>p.id===arg);
  if(!target)return;
  notebookTab='people';notebookPersonId=arg;notebookPersonCategory=target.kind;notebookPersonSearch='';
 }
 if(cmd==='notebook-roster-mode'&&['list','cards'].includes(arg))rosterMode=arg;
 if(cmd==='notebook-relation-metric'&&Object.hasOwn(RELATION_LABELS,arg))relationMetric=arg;
 if(cmd==='notebook-relation-sort')relationSort=!relationSort;
 if(cmd==='notebook-academic-from-person'){
  const academic=await notebookData('academics');
  if(!academic.students.some(row=>row.id===arg))throw new RangeError('此學生沒有可由目前名冊查閱的成績。');
  notebookTab='academics';academicMode='individual';notebookAcademicStudent=arg;notebookAcademicTerm=null;
 }
 if(cmd==='notebook-events-from-person'){
  const person=(await notebookData('people')).people.find(p=>p.id===arg);
  if(!person)return;
  notebookTab='events';journalOptions={...freshJournal(),person:person.name};notebookEventSearch=person.name;notebookEventPage=1;
  notebookEventYear='all';notebookEventKind='all';notebookEventTerm='all';notebookEventView='time';
 }
 if(cmd==='notebook-person-category'){
   if(notebookTab!=='people'||!['student','caregiver','other'].includes(arg))return;
   notebookPersonCategory=arg;notebookPersonId=null;
  }
  if(cmd==='notebook-person'){
  if(notebookTab!=='people')return;
  const available=await notebookData('people');
  const target=available.people.find(p=>p.id===arg);
  if(!target)throw new RangeError('Unknown notebook person');
  // A relation link may point outside the current category or search results.
  notebookPersonCategory=target.kind;
  notebookPersonSearch='';
  notebookPersonId=arg;
 }
 if(cmd==='notebook-event-year'||cmd==='notebook-event-kind'||cmd==='notebook-event-page'||cmd==='notebook-event-view'||cmd==='notebook-event-term'){
  if(notebookTab!=='events')return;
  if(cmd==='notebook-event-year'){notebookEventYear=arg;notebookEventPage=1;}
  if(cmd==='notebook-event-kind'){notebookEventKind=arg;notebookEventPage=1;}
  if(cmd==='notebook-event-page'){notebookEventPage=Number(arg);}
   if(cmd==='notebook-event-view'){notebookEventView=arg;notebookEventPage=1;}
   if(cmd==='notebook-event-term'){notebookEventTerm=arg;notebookEventPage=1;}
 }
 if(cmd==='notebook-academic-mode'&&['class','individual'].includes(arg))academicMode=arg;
 if(cmd==='notebook-academic-exam'){academicExam=arg;academicSubject='加權平均';}
 if(cmd==='notebook-academic-subject')academicSubject=arg;
 if(cmd==='notebook-academic-student'||cmd==='notebook-academic-term'){
  if(notebookTab!=='academics')return;
  if(cmd==='notebook-academic-student'){
   const available=await notebookData('academics');
   if(!available.students.some(s=>s.id===arg))throw new RangeError('Unknown academic student');
   academicMode='individual';notebookAcademicStudent=arg;notebookAcademicTerm=null;
  }else{
   const available=await notebookData('academics',notebookAcademicStudent);
   if(!available.terms.some(t=>t.id===arg))throw new RangeError('Unknown academic term');
   notebookAcademicTerm=arg;
  }
 }
 if(cmd==='notebook-review'){
  if(notebookTab!=='semesters')return;
  if(!(await notebookData('reviews')).semesters.some(s=>s.id===arg))throw new RangeError('Unknown semester review');
  notebookReviewId=arg;
 }
 await paintNotebook();
 if(cmd==='notebook-tab')app.querySelector('[data-action="notebook-tab:'+notebookTab+'"]')?.focus({preventScroll:true});
 if(cmd==='notebook-album-person'){
  const figure=app.querySelector('.phase20-album-preview');
  if(figure){void mountStoryPortraits(figure);figure.scrollIntoView({block:'nearest'});}
 }
 return;}if(cmd==='menu'){
 if(!optionalDeskAllowed()&&!(current&&careerResult(gameData())&&!app.querySelector('.overlay')))return;
 const opened=gameData(),token=displayedToken;
 let summary=null,savedToken=null,failed=false;
 try{const record=await workerRead({slot,summary:true});summary=record.summary;savedToken=record.token;}catch{failed=true;}
 if(!current||gameData()!==opened||app.querySelector('.overlay'))return;
 deskDialog('暫停選單',renderPhase20Menu({slot,position:opened.position,summary,savedToken,currentToken:token,sameToken,failed}),'phase20-menu-dialog',el);
 return;
}
if(cmd==='menu-choose-slot'||cmd==='menu-return-title'){
 if(!current||!app.querySelector('.phase20-menu'))return;
 const actionTitle=cmd==='menu-choose-slot'?'離開目前畫面並選擇存檔？':'返回標題畫面？';
 const openToken=displayedToken;
 const saved=await workerRead({slot,summary:true});
 if(!sameToken(saved.token,openToken))throw Error('存檔已在其他頁面更新；請先重新讀取。');
 if(!confirm(actionTitle))return;
 const checked=await workerRead({slot,summary:true});
 if(!sameToken(checked.token,openToken))throw Error('存檔已在其他頁面更新；請先重新讀取。');
 close();
 if(cmd==='menu-choose-slot')await showSlots();else showHome();
 return;
}if(cmd==='delete'){await storageAction('正在檢查存檔…',async()=>{const {summary,token}=await workerRead({slot:Number(arg),summary:true});if(!summary)return;if(confirm('確定刪除此存檔？建議先匯出備份。')&&confirm('再次確認：刪除後無法復原。')){await workerRead({slot:Number(arg),delete:true,expectedToken:token,confirmed:true});await showSlots();}});return;}
if(cmd==='export'){await storageAction('正在驗證並匯出完整存檔…',async()=>{const {blob}=await workerRead({slot:Number(arg),export:true}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`teacher-hell-slot-${arg}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});return;}
if(cmd==='import'){const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{if(!input.files.length)return;await storageAction('正在驗證匯入存檔…',async()=>{const incoming=input.files[0],{review}=await workerRead({slot:Number(arg),reviewImport:incoming});if(!confirm(`匯入生涯 ${review.incoming.identity.careerId}？${review.replacing?'此槽已有存檔，將被覆蓋。':''}`))return;if(review.replacing&&!confirm('再次確認覆蓋原存檔？'))return;await workerRead({slot:Number(arg),import:incoming,expectedToken:review.token,confirmed:true});await showSlots();});}catch(e){alert(`匯入失敗：${e.message}`);}};input.click();}}

app.addEventListener('change',event=>{
 const field=event.target;
 if(field.matches('[data-avg-text-size]'))setAvgTextSize(document.documentElement,field.value,preferenceStorage());
 else if(field.matches('[data-journal-filter]')){
  const prop=field.dataset.journalFilter==='term'?'termFilter':field.dataset.journalFilter;
  if(['date','termFilter','person','search'].includes(prop)){
   journalOptions={...journalOptions,[prop]:field.value,page:1};
   if(prop==='date'&&field.value)journalOptions.month=field.value.slice(0,7);
   void act('notebook-log-page:1').catch(error=>alert(error.message));
  }
 }
 else if(field.matches('[data-phase20-academic]')){
  const key=field.dataset.phase20Academic;
  if(['exam','subject'].includes(key))void act('notebook-academic-'+key+':'+field.value).catch(error=>alert(error.message));
 }
 else if(field.matches('[data-avg-mode]'))openAvgMode(field.value);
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
 if(screen!=='scene-preview')return;
 if(event.target.matches('[data-scene-case]')){scenePreviewCase=event.target.value;showScenePreview();}
 else if(event.target.matches('[data-scene-cast]')){scenePreviewCast=event.target.value;showScenePreview();}
 else if(event.target.matches('[data-scene-wear]')){scenePreviewWear=event.target.value;showScenePreview();}
});
app.addEventListener('input',event=>{
 if(screen!=='avg-formal'||!event.target.matches('[data-avg-search]'))return;
 avgPicker.query=event.target.value;avgPicker.page=0;
 // Keep the actual input node: replacing a focused search field closes the
 // software keyboard on some phones and interrupts Chinese IME composition.
 refreshAvgSearchResults();
});
app.addEventListener('input',event=>{
 const field=event.target.closest('input[name="teacher-surname"],input[name="teacher-given-name"]');
 if(!field||!draft||screen!=='difficulty')return;
 if(field.name==='teacher-surname')draft.surname=field.value;
 if(field.name==='teacher-given-name')draft.givenName=field.value;
});
app.addEventListener('change',async event=>{
 const field=event.target.closest('[data-notebook-search]');if(!field||!current||!document.querySelector('.overlay .notebook'))return;
 const kind=field.dataset.notebookSearch;
 if(kind==='people')notebookPersonSearch=field.value;
 else if(kind==='events'){notebookEventSearch=field.value;notebookEventPage=1;}
 else return;
 try{
  await paintNotebook();
 }catch(error){alert('查詢失敗：'+error.message);}
});
app.addEventListener('change',event=>{
 if(screen!=='ui2-preview')return;
 if(event.target.matches('[data-ui2-case]')){ui2PreviewState.caseId=event.target.value;ui2PreviewState.page=0;ui2PreviewState.selected=null;ui2PreviewState.confirmed=false;showUi2Preview();}
 if(event.target.matches('[data-ui2-left-expression]')){ui2PreviewState.leftExpression=Number(event.target.value);showUi2Preview();}
 if(event.target.matches('[data-ui2-right-expression]')){ui2PreviewState.rightExpression=Number(event.target.value);showUi2Preview();}
});
app.addEventListener('click',async event=>{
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
 if(screen==='ui2-preview'){
  const control=event.target.closest('[data-story-action]');
  const surface=event.target.closest('[data-story-advance]');
  if(control||surface&&!event.target.closest('button,a,input,select,textarea')){
   const action=control?.dataset.storyAction??surface.dataset.storyAdvance;
   ui2PreviewAction(ui2PreviewState,action,control?.dataset.optionId??null);
   showUi2Preview();return;
  }
 }
 if(screen==='game'&&current&&!document.querySelector('.overlay')){
  const control=event.target.closest('[data-story-action]');
  // Long chat/document/phone contents must be selectable and scrollable
  // without accidentally turning the page.
  const surface=event.target.closest('[data-story-advance]');
  const safeSurface=surface&&!event.target.closest('.story-chat,.story-document,.story-phone,button,a,input,select,textarea,[role="button"]');
  if(control||safeSurface){
   if(storyBusy)return;
   const action=control?.dataset.storyAction??safeSurface.dataset.storyAdvance;
   const optionId=action==='select'?control?.dataset.optionId:null;
   try{storyBusy=true;
    const w=gameData();
    if(app.querySelector('[data-phase20-avg]')){await executeProgress(requestPhase20Avg(w,action));return;}
    const view=currentStory(w),record=view?null:currentPCareerStory(w);
    if(!view&&app.querySelector('[data-tg-career]')&&careerTGState){
     const reservation=tgCurrentCareerReservation(w),story=careerTGCache.get(reservation?.sourceSha256)?.story;
     if(!story||tgCareerPresentationKey(w,reservation)!==careerTGState.key)throw Error('正式故事預約已變更');
     const locked=tgCareerStatus(w,reservation).confirmed;
     const confirmed=locked?{...locked,reservationKey:careerTGState.key}:null;
     const projected=projectTGCareerAvg(w,story,reservation,careerTGState,confirmed);
     if(action==='confirm'&&projected.view.confirmation){
      const {pages}=tgCareerInteractionHandoff(w,story,reservation,careerTGState.seen.values());
      await executeProgress(makeTgCareerRequest(w,reservation,'confirm',{optionId:projected.view.confirmation.optionId,pages}));
     }else if(action==='finish'&&projected.view.canFinish&&confirmed){
      const {pages}=tgCareerInteractionHandoff(w,story,reservation,careerTGState.seen.values(),{confirmed});
      await executeProgress(makeTgCareerRequest(w,reservation,'finish',{pages}));
     }else{
      careerTGState=tgCareerAvgAction(careerTGState,action,projected.view,optionId);showGame();
     }
     return;
    }
    if(record?.completed&&pCareerReplay?.key===careerPKey(w,record)){
     Object.assign(pCareerReplay,pAvgAction(pCareerReplay,action,record.pageCount));
     showGame();return;
    }
    if(!view&&!record)throw Error('沒有可操作的正式劇情');
    const request=record?makePCareerStoryRequest(w,record,action):makeStoryRequest(w,view.eventId,action,optionId);
    await executeProgress(request);
   }catch(error){console.error(error);alert(`劇情操作失敗：${error.message}`);}
   finally{storyBusy=false;}
   return;
  }
 }
 if(storyBusy||pVacationRunning)return;
 const el=event.target.closest('[data-action]');if(!el)return;const action=el.dataset.action;if(action==='outside'&&event.target!==el)return;try{el.disabled=true;await act(action,el);}catch(error){console.error(error);alert(`操作失敗：${error.message}`);if(screen==='slots')await showSlots();}finally{el.disabled=false;}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&screen==='avg-formal')void checkAvgPreviewUpdate();});
window.addEventListener('pageshow',event=>{if(event.persisted&&screen==='avg-formal')void checkAvgPreviewUpdate({force:true});});
showHome();
