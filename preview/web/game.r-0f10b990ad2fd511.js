import {studentAppearanceOpportunity,studentAppearanceCurrent,studentAppearanceRequest} from "../src/runtime/student-appearance.r-46636d3fc51078bd.js";
import {createStudentAppearanceView} from "./student-appearance-view.r-8ffd7ecfee2e1d2a.js";
import {createPrivateTimeFlow} from "./private-time-flow.r-9c46c0e36a53e5cb.js";
import {canRollPrivateTime,privateTimePending,privateTimeRequest} from "../src/runtime/private-time.r-aeb9187944b9c4de.js";
import {privateTimeState} from "../src/runtime/private-time-journal.r-8865a87d3cef0033.js";
import {boundaryKind,finishBeforeBoundary,calendarRevealDetails,sameDayStoryAdvance} from "./calendar-boundary-view.r-8865a87d3cef0033.js";
import {pDay} from "../src/runtime/p-career.r-8865a87d3cef0033.js";
import {p5TransitionAnimationCodes,p5TransitionStep} from "./p5-transition.r-8865a87d3cef0033.js";
import {loadTransitionNarration} from "./transition-narration.r-aeb9187944b9c4de.js";
import {createNarrationLayout} from "./narration-layout.r-253259eb094721a8.js";
import {academicTermStatus,academicSupportDueForWorld,academicState} from "../src/runtime/academics.r-aeb9187944b9c4de.js";
import {nextEntranceOperations,entranceCalendarEnabled} from "../src/runtime/entrance.r-aeb9187944b9c4de.js";
import {teachingTerm,assessmentCalendar,nextPosition,planMode} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {journalRows as zeroDayRows,firstJournalRow} from "../src/runtime/history-query.r-3167398ef2bdbf6b.js";
import {allowsArchivedSlotAction} from "./archived-slot-view.r-aeb9187944b9c4de.js";
import {applyRecorded} from "../src/runtime/recorded-delta.r-3167398ef2bdbf6b.js";
import {beginDraft,finishDraft} from "../src/runtime/tracked-cow.r-3167398ef2bdbf6b.js";
import {READ_PROJECTION_IDLE_MS,createSessionProjectionCache,storageAuthorityMatches} from "./save-reading-session.r-46636d3fc51078bd.js";
import {careerProgrammeLabel,renderSummerAdmissions} from "./summer-admissions-view.r-aeb9187944b9c4de.js";
import {renderCompletionSummary} from "./phase20-career-view.r-46636d3fc51078bd.js";
import {admissionProgrammeLabel} from "../src/runtime/academics.r-aeb9187944b9c4de.js";
import {mountCareerAnimation} from "./career-animation-player.r-0f10b990ad2fd511.js";
import {admittedAnimationCast,createAnimationJournal,milestoneCareerAnimations,careerRatingAnimation,ratingAnimationForCompletion,careerSummerExamAnimation,careerUiAnimation} from "./career-animation-triggers.r-46636d3fc51078bd.js";
import {installGameDevice} from "./game-device.r-5dc4b494a07ab653.js";
import {renderPlannedSummerCalendar} from "./summer-admissions-calendar-view.r-5dc4b494a07ab653.js";
import {savedEndingView,savedEndingPageIndex,readEndingBookmark,storeEndingBookmark} from "./phase22-ending-view.r-46636d3fc51078bd.js";
import {withEndingAfterword} from "./phase22-ending-pages.r-5dc4b494a07ab653.js";
import {pendingPhase21dNarration} from "../src/runtime/phase21d-narration.r-5dc4b494a07ab653.js";
import {rescueCardInventory,rescueCardEligibleStates} from "../src/runtime/rescue-card-state.r-8865a87d3cef0033.js";
import {hasBalance21D} from "../src/player/phase21d-balance.r-5dc4b494a07ab653.js";
import {rescueCardOptions,rescueCardSupplyOpportunity,rescueReminderDeferred} from "../src/runtime/rescue-card-window.r-aeb9187944b9c4de.js";
import {rescueCardButton,renderRescueOptions,renderRescueUse,renderRescueSupply,renderRescueReminder} from "./rescue-card-view.r-5dc4b494a07ab653.js";
import {labelParts} from "./ui-label.r-2e067b9b1711157f.js";
import {mountStudioEntry} from './studio-entry.js';
import {mountCareerGuide} from "./career-guide.r-91708564adc3e4ac.js";
import {renderPhase20Menu,careerSlotStage} from "./phase20-menu.r-aeb9187944b9c4de.js";
import {readAvgTextSize,setAvgTextSize,renderPlayerSettings} from './player-preferences.js';
import {mountPlayerResourceSettings} from "./player-resource-settings.r-46636d3fc51078bd.js";
import {sameToken} from "../src/storage/format.r-46636d3fc51078bd.js";
import {BACKUP_ACCEPT,stagedJSONDownload} from "../src/storage/backup-compression.r-46636d3fc51078bd.js";
import {requestSaveWorker} from "./save-worker-request.r-3167398ef2bdbf6b.js";
import {RELATION_LABELS,renderPhase20PersonDetails,renderPersonNavigation,renderRosterLists,rosterPeople,isRosterCategory,knownPersonDestination} from "./phase20-people.r-46636d3fc51078bd.js";
import {displayPlayerValue,playerPanelChanges} from './phase20-panel-format.js';
import {TEACHER_RANGES} from "./notebook-teacher.r-aeb9187944b9c4de.js";
import {projectPhase20Avg,requestPhase20Avg,renderPhase20AvgHeading} from "./phase20-avg-view.r-8865a87d3cef0033.js";
import {retrySemester} from "../src/runtime/retry-checkpoint.r-aeb9187944b9c4de.js";
import {pendingPanelSettlement} from "../src/runtime/panel-settlement.r-3167398ef2bdbf6b.js";
import {renderPanelSettlement,animatePanelValues,createPanelMotionSession} from "./panel-settlement-view.r-0f10b990ad2fd511.js";
import {tgCareerProgress} from "../src/runtime/tg-career-state.r-aeb9187944b9c4de.js";
import {createCalendarView,mountCalendarView} from "./calendar-view.r-aeb9187944b9c4de.js";
import {pAvgAction} from "./p-story-avg.r-8865a87d3cef0033.js";
import {createStoryTitleReveal} from "./story-title-reveal.r-f665ae4b5758bcef.js";
import {loadPCareerStory,projectPCareerStory,makePCareerStoryRequest,pFestivalRecap} from "./p-career-view.r-8865a87d3cef0033.js";
import {loadTGCareerAvg,projectTGCareerAvg,tgCareerPresentationKey,tgCareerAvgAction,tgCareerInteractionHandoff} from "./tg-career-view.r-aeb9187944b9c4de.js";
import {tgCurrentCareerReservation,tgCareerStatus} from "../src/runtime/tg-career-state.r-aeb9187944b9c4de.js";
import {pCareerConsumesSlot,currentPCareerStory,currentPCareerOccurrence,pCareerSpringSummary,pCareerStoryMetadata} from "../src/runtime/p-career-state.r-8865a87d3cef0033.js";
import {MusicPlayer} from "./music-player.r-3167398ef2bdbf6b.js";
import {installGameWaiting} from "./game-waiting.r-3167398ef2bdbf6b.js";
import {gameMusic} from "./music-context.r-8865a87d3cef0033.js";
import {nextProgression} from "../src/runtime/progression.r-aeb9187944b9c4de.js";
import {makeTeacherProfile,teacherDisplayName} from '../src/runtime/teacher-profile.js';
import { readAftercare } from "../src/runtime/aftercare.r-aeb9187944b9c4de.js";
import { pendingSchoolEvent } from "../src/runtime/campus.r-aeb9187944b9c4de.js";
import { runtimeCalendarDay,aftercareWindow } from "../src/runtime/aftercare-calendar.r-8865a87d3cef0033.js";
import {projectNotebookReviews,renderNotebookReviews} from "./notebook-reviews.r-0f10b990ad2fd511.js";
import {pendingSemesterReview,representativeEvents} from "../src/runtime/reviews.r-8865a87d3cef0033.js";
import {failureResult} from "../src/runtime/homeroom.r-aeb9187944b9c4de.js";
import {projectYearResult,renderYearResult} from "./year-result.r-46636d3fc51078bd.js";
import {createId} from "../src/contracts/foundation.r-3167398ef2bdbf6b.js";
import {PHASE20_TABS,renderPhase20Notebook,handleNotebookTabKey} from "./phase20-notebook.r-46636d3fc51078bd.js";
import {focusDeskDialog} from './phase20-dialog.js';
import {periodLabel} from "./presentation.r-aeb9187944b9c4de.js";
import {allowsRoutineButton,visibleRoutineChoices,zeroDayCard,ordinaryPool,ordinaryCalendarAdmission,ordinarySpecialPool,ordinaryCommand,ordinaryJournal,narrationRequestId,narrationDuration,narrationLine} from "./ordinary-progression.r-aeb9187944b9c4de.js";
import {routineChoices,slotDisplayName,systemSceneContext,routineNotice,renderScheduledNotice,ceremonyNarrativePages,renderCeremonyNarrative,renderAftercareSummary,renderVacationPlanner,renderVacationSummary} from "./system-calendar-view.r-aeb9187944b9c4de.js";
import {renderStoryView} from "./story-view.r-8865a87d3cef0033.js";
import {selectScene} from './scene-context.js';
import {studentArtForActor} from "./story-scene.r-8865a87d3cef0033.js";
import {storyCostume} from "./story-art-context.r-8865a87d3cef0033.js";
import {mountSceneBackground,preparePlayerBackground,keepPlayerBackground,clearSceneImageCache} from "./scene-background.r-3167398ef2bdbf6b.js";
import {mountStoryPortraits,preparePlayerActor,keepPlayerActors,transferReadyPortraits,clearStoryArtCache} from "./story-portraits.r-46636d3fc51078bd.js";
import {preloadBudget,adjacentPages,presentationResultIds,createPresentationQueue} from "./player-preload.r-7d1563d9b090e183.js";
import {currentStory,makeStoryRequest} from "./story-controller.r-aeb9187944b9c4de.js";
import {createDirectAbilityDraft,rerollDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {isDirectCareer,isIntegratedDirectCareer} from '../src/runtime/phase20-rules.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {deriveWorldPanel} from "../src/social/reputation.r-5dc4b494a07ab653.js";
import {createIntegratedDirectOpening} from "../src/runtime/opening.r-46636d3fc51078bd.js";
import {teacherTenure,nextVacationOperation} from "../src/runtime/schedule.r-aeb9187944b9c4de.js";
import {careerResult,readCareerCompletion} from "../src/runtime/career.r-aeb9187944b9c4de.js";
import {createIndexedDBStorage} from "../src/storage/indexeddb.r-46636d3fc51078bd.js";
import {readNameMemory} from '../src/storage/name-memory.js';
import {preferUnusedOpeningNames} from '../src/runtime/opening-name-memory.js';
import {calendarDay,gradeAt,newThreeYearStart,yearData} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {weekday} from '../src/calendar/civil.js';
import {SCHOOL_SUBJECTS} from '../src/runtime/story-text.js';

const app=document.querySelector('#app');
const storyTitleReveal=createStoryTitleReveal(document);
const narrationLayout=createNarrationLayout(document);
const gameWaiting=installGameWaiting(document.querySelector('#game-wait-underlay'));
let resourceBlocked=false;
navigator.serviceWorker?.addEventListener('message',event=>{
 if(event.source!==navigator.serviceWorker.controller||event.data?.type!=='player-resource-unavailable'||resourceBlocked)return;
 resourceBlocked=true;
 suspendStudentAppearance();
 storyTitleReveal.clear();
 gameWaiting.cancel();
 // A repair nudge must stay above any optional presentation and must
 // never acknowledge or continue its interrupted formal activity.
 privateTimeFlow.close();
 app.querySelector('.career-animation-layer')?.remove();
 app.inert=true;
 const repair=document.createElement('section');
 repair.className='player-download';
 repair.innerHTML='<h2>本機遊戲資源缺漏</h2><p role="alert">已暫停操作，已保存的進度不受影響。請連網檢查並修復。</p><button type="button">重新檢查資源</button>';
 repair.querySelector('button').onclick=()=>{
  const url=new URL(location.href);url.hash='';
  url.searchParams.set('repair-player-assets','1');
  location.assign(url);
 };
 app.after(repair);
 repair.querySelector('button').focus();
});
const directionDeferred=new Map();
function whilePlayable(key,callback){
 if(resourceBlocked)return;
 if(gameDevice.allowed()){directionDeferred.delete(key);callback();}
 else directionDeferred.set(key,callback);
}
const gameDevice=installGameDevice(globalThis,app,document.querySelector('.phase20-rotate-notice'),{
 onResume(){
  if(current&&screen==='game')void checkOpenView();
  const pending=[...directionDeferred];directionDeferred.clear();
  for(const [key,callback] of pending)requestAnimationFrame(()=>whilePlayable(key,callback));
 },
});
const decodeBudget=preloadBudget(gameDevice.profile,navigator.deviceMemory);
const previewQueue=createPresentationQueue({
 concurrency:decodeBudget.concurrency,
 idle:callback=>globalThis.requestIdleCallback?.(callback,{timeout:120})??setTimeout(callback,0),
});
let preloadEpoch=0;
function warmFrames(currentFrame, frames){
 const epoch=++preloadEpoch;
 const cast=currentFrame.view?.sceneView?.cast??[];
 keepPlayerBackground(currentFrame.entry,gameDevice.profile,decodeBudget.backgrounds);
 void keepPlayerActors(cast,decodeBudget.portraits).catch(()=>{});
 const tasks=[];
 for(const [index,mkFrame] of frames.entries()){
  // Each item computes only the visual projection of a known page.
  let frame;
  const projection=()=>frame??=mkFrame();
  tasks.push({key:epoch+':bg:'+index,load:()=>preparePlayerBackground(projection().entry,gameDevice.profile)});
  for(let actor=0;actor<2;actor++)tasks.push({key:epoch+':art:'+index+':'+actor,load:()=>{
   const role=projection().view?.sceneView?.cast?.[actor];
   return role?preparePlayerActor(role):undefined;
  }});
 }
 previewQueue.replace(tasks);
}
function clearPresentationBuffers(){
 storyTitleReveal.clear();
 previewQueue.clear();careerPStories.clear();careerTGCache.clear();careerTGState=null;
 clearStoryArtCache();clearSceneImageCache();
}
const music=new MusicPlayer();
const p23ScreenAllowed=()=>!resourceBlocked&&gameDevice.allowed()&&!document.hidden&&document.hasFocus()&&
 screen==='game'&&!!current&&!currentArchive()&&!checkingView&&!recheckView&&!animationReturn&&
 !progressWriteBusy&&!storyBusy&&!pVacationRunning&&!appearanceRun;
const p23AssetReader=(url,options)=>document.privateTimeAsset?.(url,options)??null;
function repairPrivateTimeResources(){
 const url=new URL(location.href);url.hash='';url.searchParams.set('repair-player-assets','1');location.assign(url);
}
const privateTimeFlow=createPrivateTimeFlow(app,{music,device:gameDevice.profile,readAsset:p23AssetReader,
 allowed:p23ScreenAllowed,onLeave:showHome,onRepair:repairPrivateTimeResources,
 commit(type,prior){
  if(!p23ScreenAllowed())return 'not-submitted';
  const w=gameData(),state=privateTimeState(w).current;
  if(!privateTimePending(w)||state.nightId!==prior.nightId||state.phase!==prior.phase)return 'not-submitted';
  return executeProgress(privateTimeRequest(w,type));
 }
});
function renderPrivateTimeBoundary(w,kind){
 const original=boundaryButton(kind);
 if(kind!=='day'||typeof document.privateTimeAsset!=='function'||!canRollPrivateTime(w))return original;
 return '<div class="p23-day-boundary">'+button('隨機事件','p23-roll')+original+'</div>';
}
function mountSavedPrivateTime(w){
 if(!privateTimePending(w)||resourceBlocked||app.querySelector('.overlay:not(.p23-animation-layer),.rescue-layer,.calendar-reveal,[data-story-title-reveal]'))return false;
 void privateTimeFlow.show(privateTimeState(w).current);
 return true;
}
function preferenceStorage(){try{return globalThis.localStorage;}catch{return null;}}
const animationJournal=createAnimationJournal(preferenceStorage());
const DAILY_ANIMATION_KEY='teacher-hell:daily-animation-enabled:v1';
function dailyAnimationEnabled(){
 try{return preferenceStorage()?.getItem(DAILY_ANIMATION_KEY)!=='false';}catch{return true;}
}
let newCareerAnimationBoundary=null,animationReturn=null,animationViewEpoch=0;
async function returnFromCareerAnimation(owner,target,epoch,resume){
 if(current!==owner||slot!==target||screen!=='game'||epoch!==animationViewEpoch)return;
 const {careerId,attemptId}=owner.snapshot().token,handoff={epoch};
 animationReturn=handoff;
 try{await resume();}
 catch(error){
  if(animationReturn===handoff){
   animationReturn=null;
   if(epoch===animationViewEpoch&&screen==='game'&&slot===target)alert('無法返回原畫面：'+error.message);
  }
  return;
 }
 // The original callback may have installed a newer confirmed revision.
 // Never resume another career or replay a command as part of this handoff.
 requestAnimationFrame(()=>{
  if(animationReturn!==handoff)return;
  animationReturn=null;
  if(epoch!==animationViewEpoch||resourceBlocked||screen!=='game'||slot!==target||!current||
    !gameDevice.allowed()||document.hidden)return;
  const token=current.snapshot().token;
  if(token.careerId!==careerId||token.attemptId!==attemptId||
     app.querySelector('.overlay,.rescue-layer,.calendar-reveal'))return;
  if(!document.activeElement||document.activeElement===document.body){
   const main=app.querySelector('main:not([inert])');
   if(main&&!app.inert){
    if(!main.hasAttribute('tabindex'))main.tabIndex=-1;
    main.focus({preventScroll:true});
   }
  }
  void checkOpenView();
 });
}
function delayForCareerAnimation(w,selection,resume){
 const archived=currentArchive();
 if(!selection||resourceBlocked||!current||viewData()!==w||!gameDevice.allowed()||
    app.querySelector('.career-animation-layer')||(!archived&&failureResult(w)))return false;
 const id=archived?current.snapshot().token.careerId:w.identity.careerId,state=animationJournal.state(id,selection.key);
 if(state==='seen'||(selection.daily&&(!dailyAnimationEnabled()||
    state!=='pending'&&!animationJournal.dailyAllowed(id,selection.date))))return false;
 if(!animationJournal.begin(id,selection))return false;
 const owner=current,target=slot,epoch=++animationViewEpoch;
 pauseOrdinary();
 try{
  mountCareerAnimation(app,{...selection,actors:selection.actors??(archived?[]:admittedAnimationCast(
   w,selection.date,selection.key,selection.cast,null,selection.maxActors))},{music,device:gameDevice.profile,
   allowed:()=>!resourceBlocked&&gameDevice.allowed()&&current===owner&&slot===target&&screen==='game'&&epoch===animationViewEpoch,
   onFinish(){
    if(current!==owner||slot!==target||screen!=='game'||epoch!==animationViewEpoch)return;
    animationJournal.finish(id,selection);
    if(owner===current&&screen==='game')whilePlayable('career-animation-return',()=>{
     void returnFromCareerAnimation(owner,target,epoch,resume);
    });
   }
  });
  return true;
 }catch(error){
  // A presentation failure never prevents the player resuming the legal
  // transaction path. Do not replay a broken resource indefinitely at a slot.
  animationJournal.finish(id,selection);console.warn('無法顯示校園動畫',error);
  queueMicrotask(resumeBackgroundProgress);
  return false;
 }
}
function exposedCareerRatingAnimation(w){
 const record=current?.snapshot().payload;
 return currentArchive()?ratingAnimationForCompletion(w.completion,w.position.date):careerRatingAnimation(w,record);
}
function showCareerMilestone(w,options){
 if(!isIntegratedDirectCareer(w)||pVacationRunning||resourceBlocked||app.querySelector('.career-animation-layer'))return;
 whilePlayable('career-animation-boundary',()=>{
  if(screen!=='game'||!current||gameData()!==w||app.querySelector('.career-animation-layer'))return;
  try{
   const rows=milestoneCareerAnimations(w,options);
   for(const row of rows)if(delayForCareerAnimation(w,row,options.review?()=>{}:showGame))break;
  }catch(error){console.warn('無法確認校園動畫條件',error);}
 });
}
setAvgTextSize(document.documentElement,readAvgTextSize(preferenceStorage()),null);
// Only one orientation-specific URL is bound to the actual playing surface.
const gateArt=new URL('./web/assets/backgrounds/'+gameDevice.profile.background+'/school-gate-day.webp',document.baseURI).href;
app.style.setProperty('--game-gate-art',`url("${gateArt}")`);
const mountGameScene=(entry)=>mountSceneBackground(app,entry,{device:gameDevice.profile});
// Keep former preview careers intact; the clean eventless preview uses
// its existing separate development IndexedDB namespace.
const progressionOptions={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'three-page-formal-integrated-v1'});
const panelMotion=createPanelMotionSession();
let current=null,slot=0,draft=null,proposal=null,screen='home',openingPage=0,storyBusy=false;
let endingPlayback=null,unconfirmedSlotWrite=null;
let ceremonyPage=0,pCareerReplay=null,pAutoFailure=null,pVacationRunning=false;
function schedulePCareerAction(world,next){
 const {request}=next;
 if(pAutoFailure?.requestId===request.id)return '<p role="alert">無法保存本時段：'+esc(pAutoFailure.message)+'</p>'+
  button('重新檢查本時段','p-career-retry-auto');
 // A reload reads the committed store before selecting again.
 requestAnimationFrame(()=>whilePlayable('story',()=>{
  if(screen!=='game'||!current||document.hidden||!document.hasFocus()||animationReturn||storyBusy||storyFinish||pVacationRunning||appearanceRun||checkingView||recheckView||document.querySelector('.overlay,.career-animation-layer,.calendar-reveal,[data-story-title-reveal]')||gameData()!==world)return;
  const retry=nextProgression(world,progressionOptions);
  if(!(retry.automaticP||retry.automaticTG)||retry.request.id!==request.id)return;
  void executeProgress(request,{automaticP:true}).catch(()=>{});
 }));
 return '<span hidden data-p-career-auto></span>';
}
const careerPStories=new Map();
const careerPKey=(world,record)=>world.identity.attemptId+':'+record.occurrenceKey;
const careerPTitleKey=(world,record)=>JSON.stringify(['P',world.identity.attemptId,record.occurrenceKey,record.storyId,pCareerStoryMetadata(record.storyId)?.sha256]);
function storyTitleIdentity(world){
 if(currentStory(world)||pendingPhase21dNarration(world)||failureResult(world)||careerResult(world))return null;
 const p=currentPCareerStory(world);
 if(p&&!p.completed&&!(p.category==='P6'&&pendingSchoolEvent(world)))
  return {key:careerPTitleKey(world,p),kind:'P',opening:p.page===0};
 const tg=tgCurrentCareerReservation(world);
 if(!tg)return null;
 const status=tgCareerStatus(world,tg);
 return {key:tgCareerPresentationKey(world,tg),kind:tg.type,opening:status.started&&!status.confirmed};
}
function observeCommittedStory(before,after,request){
 // The visual queue cannot invalidate or retry a successful save.
 try{storyTitleReveal.observe(storyTitleIdentity(before),storyTitleIdentity(after),request.operations[0]?.type);}
 catch(error){storyTitleReveal.clear();console.warn('無法確認開場標題',error);}
}
function careerPContent(world,record){
 const meta=pCareerStoryMetadata(record.storyId);
 if(!meta)return {error:'存檔中的 P 故事不在這次建置。'};
 const key=meta.sha256;
 if(careerPStories.has(key))return careerPStories.get(key);
 if(careerPStories.size>=12)careerPStories.delete(careerPStories.keys().next().value);
 const state={};careerPStories.set(key,state);
 const target=slot,attempt=world.identity.attemptId,occurrence=record.occurrenceKey;
 // Keep networking separate from authoritative transaction progress.
 loadPCareerStory(document.baseURI,meta).then(story=>{state.story=story;},error=>{state.error=error.message;}).then(()=>{
  if(screen!=='game'||!current||slot!==target||document.querySelector('.overlay'))return;
  const live=gameData(),shown=currentPCareerStory(live);
  if(live.identity.attemptId===attempt&&shown?.occurrenceKey===occurrence&&shown.storyId===record.storyId)showGame();
 });
 return state;
}
function careerPViewport(world,record){
 const content=careerPContent(world,record);
 if(!content.story)return {html:`<div class="story story--idle" data-p-career-loading><p role="status">${content.error?'故事暫時無法載入。':'正在載入故事…'}</p>${content.error?button('重新載入故事資料','p-career-retry-load'):''}</div>`,entry:null};
 const replay=record.completed?pCareerReplay:null;
 try{
  const {view,scene,metadata}=projectPCareerStory(world,content.story,replay?{...record,page:replay.page,completed:replay.ended}:record);
  const currentPage=replay?.page??record.page;
  warmFrames({entry:scene.entry,view},adjacentPages(currentPage,content.story.pages.length).map(page=>()=>{
   const preview=projectPCareerStory(world,content.story,{...record,page,completed:false});
   return {entry:preview.scene.entry,view:preview.view};
  }));
  const tools=metadata+(replay?button('離開重播','p-career-close-replay'):'');
  const title=!replay&&!record.completed&&currentPage===0?{key:careerPTitleKey(world,record),id:record.storyId,kind:'P',title:content.story.title}:null;
  return {html:`<div class="p-career-view${tools?' p-career-view--has-tools':''}" data-p-career="${esc(record.storyId)}"${replay?' data-p-career-replay':''}>
   ${tools?'<div class="p-career-view__status">'+tools+'</div>':''}
   ${renderStoryView(view)}</div>`,entry:scene.entry,title};
 }catch(error){
  return {html:`<div class="story story--idle" role="alert">故事暫時無法播放。</div>`,entry:null};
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
  (loaded.error?'故事暫時無法載入。':'正在載入故事…')+'</p>'+
  (loaded.error?button('重試載入','tg-career-reload'):'')+'</div>'};
 const status=tgCareerStatus(world,reservation);
 if(!status.started){
  return {entry:null,html:'<div class="story story--idle"><p>有一則已保存的正式事件。</p>'+
   button('閱讀故事','tg-career-start')+'</div>'};
 }
 try{
  const confirmed=status.confirmed?{...status.confirmed,reservationKey:key}:null,branch=confirmed?.resultId??'opening';
  if(careerTGState.branch!==branch)Object.assign(careerTGState,{branch,page:0,selection:null,seen:new Map()});
  const presentation={...careerTGState};
  const projection=projectTGCareerAvg(world,loaded.story,reservation,presentation,confirmed);
  const frames=adjacentPages(projection.view.pageIndex,projection.view.pageCount).map(page=>
   ()=>projectTGCareerAvg(world,loaded.story,reservation,{...presentation,page,selection:null},confirmed));
  if(!confirmed&&projection.view.pageIndex>=projection.view.pageCount-2){
   const detail=loaded.story.detail;
   for(const resultId of presentationResultIds(reservation.type,detail,presentation.selection)){
    // This value is consumed only by the projection, never by any command,
    // handoff, transaction or saved result.
    const index=detail.results.findIndex(result=>result.id===resultId);
    const optionId=presentation.selection??(reservation.type==='G'?detail.options[index].id:
      detail.options.find(option=>detail.matrix[option.id][index]>0)?.id);
    if(optionId)frames.push(()=>projectTGCareerAvg(world,loaded.story,reservation,{page:0},{reservationKey:key,optionId,resultId}));
   }
  }
  warmFrames(projection,frames);
  return {...projection,html:'<div class="p-career-view" data-tg-career="'+esc(reservation.storyId)+'" data-tg-branch="'+esc(branch)+'">'+
   renderStoryView(projection.view)+'</div>',
   title:branch==='opening'&&projection.view.pageIndex===0?
    {key,id:reservation.storyId,kind:reservation.type,title:loaded.story.detail.title}:null};
 }catch(error){
  return {entry:null,html:'<div class="story story--idle" role="alert">故事暫時無法播放。</div>'};
 }
}
function makeTgCareerRequest(world,reservation,action,details={}){
 const type='tg-career-'+action,expectedRevision=world.extensions['teacher-hell/world'].revision;
 return {id:createId('operation',[world.identity.attemptId,type,reservation.date,reservation.slotId,reservation.storyId,String(expectedRevision)]),
  actorId:world.identity.playerId,attemptId:world.identity.attemptId,expectedRevision,preconditions:[],
  calendarContext:{kind:'formal-event'},operations:[{type,storyId:reservation.storyId,...details}]};
}
let yearResultPage=0;
let notebookTab='teacher',notebookPersonId=null,notebookPersonCategory='student',notebookPersonSearch='';
let rosterMode='cards',relationMetric='5-1',relationSort=false,rosterObserver=null;
let rosterJobs=[],rosterActive=0,rosterOpen=true,notebookActionEpoch=0;
const rosterPainting=new WeakSet(),rosterScroll=new Map();
const wideRoster=matchMedia('(min-width:1180px) and (min-height:520px)');
const narrowRoster=()=>!wideRoster.matches;
let classSummaryOptions={kind:'exams',termId:null,examKey:null};
const freshJournal=()=>({mode:'time',date:'',termFilter:'',personId:'',eventKey:'',search:'',page:1,month:null});
const notebookScroll=new Map();
let returnDeskFocus=null;
let journalOptions=freshJournal(),careerOptions={mode:'timeline',stageIndex:null,albumId:null};
let notebookAcademicStudent=null,notebookAcademicTerm=null;
function notebookStudentPortrait(world,people){
 const person=people?.people?.find(p=>p.id===notebookPersonId);
 if(person?.kind!=='student')return null;
 const archived=currentArchive();
 const artId=archived?archived.portraits[person.id]:studentArtForActor(world.numeric.evolution.world.registry,person.id);
 return artId?{artId,...(archived?archived.costume:storyCostume(world))}:null;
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
function set(html,track='school'){
 suspendStudentAppearance();
 storyTitleReveal.detach();
 const dock=document.querySelector('.music-dock');if(app.querySelector('.rescue-layer')&&dock)dock.inert=false;
 const next=document.createElement('template');
 next.innerHTML=html;
 transferReadyPortraits(app,next.content);
 narrationLayout.clear();
 app.replaceChildren(next.content);music.sync();music.select(track);
 for(const node of app.querySelectorAll('[data-narration-copy]'))if(node.textContent)narrationLayout.show(node,node.textContent);
}
/** Retain the student's list scroll within an open notebook; a new notebook
 * always starts at the top. Avoid scrollIntoView (which can move the modal).
 */
function drainRosterArt(){
 while(rosterActive<2&&rosterJobs.length){
  const target=rosterJobs.shift();
  if(!target.isConnected||!target.getClientRects().length||rosterPainting.has(target))continue;
  rosterPainting.add(target);rosterActive++;
  void mountStoryPortraits(target).finally(()=>{rosterPainting.delete(target);rosterActive--;drainRosterArt();});
 }
}
function clearRosterArt(){
 rosterObserver?.disconnect();rosterObserver=null;rosterJobs=[];
}
function connectRosterArt({includeDetail=true}={}){
 clearRosterArt();
 const figure=includeDetail&&app.querySelector('.overlay .notebook .notebook-student-portrait:not([hidden])');
 if(figure)void mountStoryPortraits(figure);
 const list=app.querySelector('.phase20-roster .notebook-person-list,.phase20-album');
 if(!list||!list.getClientRects().length||typeof IntersectionObserver!=='function')return;
 const observer=new IntersectionObserver(entries=>{
  if(rosterObserver!==observer)return;
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);
   if(entry.target.isConnected)rosterJobs.push(entry.target);
  }
  drainRosterArt();
 },{root:list.closest('.notebook-person-list,.phase20-notebook__content')??null,rootMargin:'30px'});
 rosterObserver=observer;
 for(const canvas of list.querySelectorAll('canvas[data-phase20-lazy-portrait]:not([data-roster-painted])')){
  const tile=canvas.closest('li');if(tile)observer.observe(tile);
 }
}
function rememberRoster(list){
 if(!list?.getClientRects().length)return;
 const {top,bottom}=list.getBoundingClientRect();
 const anchor=[...list.querySelectorAll('button[data-action^="notebook-person:"]')].find(b=>{
  const r=b.getBoundingClientRect();return r.bottom>top&&r.top<bottom;
 });
 rosterScroll.set(list.dataset.rosterCategory,{top:list.scrollTop,action:anchor?.dataset.action,
  offset:anchor?anchor.getBoundingClientRect().top-top:0});
}
function restoreRoster(list){
 if(!list?.getClientRects().length)return;
 const saved=rosterScroll.get(list.dataset.rosterCategory);
 if(!saved)return;
 const anchor=saved.action&&[...list.querySelectorAll('button[data-action^="notebook-person:"]')].find(b=>b.dataset.action===saved.action);
 list.scrollTop=anchor?list.scrollTop+anchor.getBoundingClientRect().top-list.getBoundingClientRect().top-saved.offset:saved.top;
}
function setRosterOpen(root,open){
 const list=root.querySelector('.notebook-person-list');
 if(!open)rememberRoster(list);
 rosterOpen=open;root.toggleAttribute('data-roster-open',open);
 const toggle=root.querySelector('[data-action="notebook-roster-toggle"]');
 if(toggle){
  toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'收合名冊':'展開名冊';
 }
 if(open)restoreRoster(list);
 if(narrowRoster()){
  if(!open)clearRosterArt();
  else connectRosterArt();
 }
}
function rosterViewportChanged(){
 const list=app.querySelector('.overlay .phase20-roster .notebook-person-list');
 if(!list)return;
 restoreRoster(list);
 connectRosterArt();
}
if(wideRoster.addEventListener)wideRoster.addEventListener('change',rosterViewportChanged);
else wideRoster.addListener?.(rosterViewportChanged);
function replaceNotebookContent(html,{preservePersonScroll=false}={}){
 const notebook=document.querySelector('.overlay .notebook');
 if(!notebook)return;
 const list=preservePersonScroll?notebook.querySelector('.notebook-person-list'):null;
 const oldContent=notebook.querySelector('.phase20-notebook__content');
 if(oldContent&&notebook.dataset.notebookTopic)notebookScroll.set(notebook.dataset.notebookTopic,oldContent.scrollTop);
 rememberRoster(list);
 const active=notebook.contains(document.activeElement)?document.activeElement:null;
 const action=active?.dataset.action;
 const oldHeat=notebook.querySelector('.roster-heat')?.open;
 notebook.outerHTML=html;
 const updatedNotebook=app.querySelector('.phase20-notebook'),updatedContent=updatedNotebook?.querySelector('.phase20-notebook__content');
 if(updatedContent)updatedContent.scrollTop=notebookScroll.get(updatedNotebook.dataset.notebookTopic)??0;
 const nextAction=action?[...updatedNotebook.querySelectorAll('[data-action]')].find(btn=>btn.dataset.action===action&&!btn.disabled):null;
 (nextAction??updatedNotebook?.querySelector('[role=tab][aria-selected=true]'))?.focus({preventScroll:true});
 const heat=document.querySelector('.overlay .roster-heat');if(heat&&oldHeat)heat.open=true;
 if(preservePersonScroll)restoreRoster(updatedNotebook?.querySelector('.notebook-person-list'));
 connectRosterArt();
}
function dialog(title,body){pauseOrdinary();app.insertAdjacentHTML('beforeend',`<div class="overlay" data-action="outside"><section class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${button('×','close','aria-label="關閉"')}</header>${body}</section></div>`);music.sync();}
function showHome(){screen='home';unconfirmedSlotWrite=null;forgetCurrentView();set(`<main class="home home--avg"><div class="home__shade" aria-hidden="true"></div><div class="home__layout"><header class="home__title"><p class="home__eyebrow">一段教書生涯，一所充滿意外的學校。</p><h1>今天也要當導師</h1><p class="home__subtitle">三年導師生涯 · 今天應該會很平靜吧？</p></header><nav class="home__menu" aria-label="主選單">${button('繼續遊戲','continue')}${button('選擇存檔','slots')}${button('導師生涯指南','help')}${button('設定','settings')}</nav></div></main>`);}
async function showSlots(){
 screen='slots';unconfirmedSlotWrite=null;forgetCurrentView();set('<main class="screen"><p>正在讀取存檔…</p></main>');
 const rows=[];
 for(let i=1;i<=3;i++){
  try{
   const {summary:w,metadataOnly}=await slotMenuSummary(i);
   if(!w){
    rows.push(`<article class="panel slot ui4-slot-card ui4-slot-card--empty"><header class="ui4-slot-card__top"><span class="ui4-slot-card__number">SLOT ${i}</span><span class="ui4-slot-card__status">尚未使用</span></header><div class="ui4-slot-card__identity"><h2>空存檔</h2><p>從這裡開始三年導師生涯。</p></div><div class="ui4-slot-card__actions">${button('建立新生涯',`new:${i}`,'class="ui4-slot-card__primary"')}<details class="ui4-slot-card__more"><summary>其他管理操作</summary><div class="ui4-slot-card__more-actions">${button('匯入存檔',`import:${i}`)}</div></details></div></article>`);
    continue;
   }
   const {readOnly:finished,status,action}=careerSlotStage(w),grade=w.grade,validGrade=[1,2,3].includes(grade)?'高'+'一二三'[grade-1]:'年級未確認';
   const totalYears='三年';
   rows.push(`<article class="panel slot ui4-slot-card"><header class="ui4-slot-card__top"><span class="ui4-slot-card__number">SLOT ${i}</span><span class="ui4-slot-card__status ${finished?'ui4-slot-card__status--done':''}">${status}</span></header><div class="ui4-slot-card__identity"><h2>${esc(w.teacherName)}</h2><p>${esc(w.subject)}教師 <span aria-hidden="true">・</span> 任教第 ${w.tenure} 年</p>${metadataOnly?'<small>摘要 · 開啟時驗證完整存檔</small>':''}</div><div class="ui4-slot-card__meta"><div><span>遊戲日期</span><strong>${esc(w.date)}</strong></div><div><span>班級年級</span><strong>${validGrade}</strong></div><div><span>生涯進度</span><strong>第 ${w.serviceYear} 年／${totalYears}</strong></div></div><div class="ui4-slot-card__actions">${button(action,`load:${i}`,'class="ui4-slot-card__primary"')}<details class="ui4-slot-card__more"><summary>存檔管理</summary><div class="ui4-slot-card__more-actions">${button('匯出壓縮備份（gzip）',`export-gzip:${i}`)}${button('匯出原始備份（JSON）',`export:${i}`)}${button('覆蓋建立新生涯',`new:${i}`)}${button('匯入覆蓋',`import:${i}`)}${button('刪除存檔',`delete:${i}`,'class="ui4-slot-card__danger"')}</div></details></div></article>`);
  }catch(e){dropSlotMenuWorker();rows.push(`<article class="panel slot ui4-slot-card"><header class="ui4-slot-card__top"><span class="ui4-slot-card__number">SLOT ${i}</span></header><p class="error">無法讀取：${esc(e.code==='VERSION'?'此槽保留舊版存檔，新版使用 v3，不會自動覆蓋。':e.message)}</p><div class="ui4-slot-card__actions">${button('從備份復原',`recover-import:${i}`)}<p>必須有可驗證的 v3 備份及原槽識別資料。系統不會先清空原槽。</p></div></article>`);}
 }
 set(`<main class="screen ui4-slots-screen"><header class="ui4-slots-screen__header"><p class="ui4-setup__eyebrow">LOCAL SAVE DATA</p><h1>選擇存檔</h1><p>三個存檔保存在此瀏覽器。重要進度建議定期匯出備份。</p></header><div class="slots">${rows.join('')}</div><footer class="ui4-slots-screen__footer">${button('返回首頁','home')}</footer></main>`);
}
function draftStart(i){dropSlotMenuWorker();slot=i;draft={difficulty:'normal',subject:'國文',abilityDraft:createDirectAbilityDraft(seed(),'normal'),seed:seed(),careerKey:crypto.randomUUID(),taipeiDate:taipeiDate(),surname:'',givenName:'',nameMemoryWarning:false};proposal=null;showDifficulty();}
function showDifficulty(){
 screen='difficulty';
 const descriptions={easy:['資深導師','從任教第 20 年起步，帶著長期教學經驗面對新的一屆。'],normal:['中堅導師','從任教第 10 年起步，既有經歷與新的難題並存。'],hard:['新進導師','從任教第 1 年起步，以新手身分迎接校園日常。']};
 set(`<main class="screen ui4-setup ui4-setup--difficulty"><section class="panel stack"><header class="ui4-setup__header"><p class="ui4-setup__eyebrow">STEP 1 / 4 ・ 存檔 ${slot}</p><h2>選擇導師起點</h2><p>三種難度都遊玩三年，起始年資、能力和身心狀態各有不同。</p></header><div class="choices ui4-difficulty-cards">${Object.keys(labels).map(k=>button(`<span class="ui4-difficulty-card__level">${labels[k]}</span><strong>${descriptions[k][0]}</strong><span class="ui4-difficulty-card__tenure">任教第 ${tenures[k]} 年</span><small>${descriptions[k][1]}</small><span class="ui4-card__selection">${draft.difficulty===k?'✓ 已選擇':'點選以選擇'}</span>`,`difficulty:${k}`,`class="ui4-difficulty-card ${draft.difficulty===k?'selected':''}" aria-pressed="${draft.difficulty===k}"`)).join('')}</div><fieldset class="teacher-name-fields ui4-teacher-name"><legend>教師姓名（2～4 個中文字）</legend><label>姓氏 <input name="teacher-surname" aria-label="教師姓氏" maxlength="2" value="${esc(draft.surname)}" placeholder="姓氏"></label><label>名字 <input name="teacher-given-name" aria-label="教師名字" maxlength="3" value="${esc(draft.givenName)}" placeholder="名字"></label><p class="muted">支援複姓；正式建檔後姓名會隨存檔保存。</p></fieldset><div class="row ui4-setup__actions">${button('返回存檔','slots')}${button('下一步：教師前史與能力','teacher','class="ui4-setup__next"')}</div></section></main>`);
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
async function storageAction(message,run){const note=document.createElement('p');note.className='operation-status';note.setAttribute('role','status');note.textContent=message;app.append(note);const previous=storyBusy,unlock=lockControls();storyBusy=true;const endWait=gameWaiting.begin();try{return await run();}finally{endWait();note.remove();unlock();storyBusy=previous;}}
function showUnconfirmedSlotWrite(spec){
 unconfirmedSlotWrite=spec;screen='save-recovery';
 set(`<main class="screen"><section class="panel stack"><h2>無法確認存檔結果</h2><p role="alert">存檔 ${spec.slot} 尚未能核對。可能已保存，也可能尚未保存。請先重新讀取，不會自動重送原操作。</p><div class="row">${button('重新核對同一存檔','save-write-check')}${button('返回存檔列表','slots')}</div></section></main>`);
}
async function reconcileSlotWrite(spec,error){
 if(slot!==spec.slot)return;
 let checked;
 try{checked=await workerRead({slot:spec.slot,writeCheck:spec.check});}
 catch{if(slot===spec.slot)showUnconfirmedSlotWrite(spec);return;}
 if(slot!==spec.slot)return;
 if(checked.writeOutcome==='committed'){
  try{await spec.accept(checked.record);unconfirmedSlotWrite=null;}
  catch{showUnconfirmedSlotWrite(spec);}
 }else if(checked.writeOutcome==='not-committed'){
  try{await spec.restore(checked.record);unconfirmedSlotWrite=null;}
  catch{showUnconfirmedSlotWrite(spec);return;}
  dialog('尚未提交',`<p role="status">已核對存檔，原進度仍在。${error?.kind==='rejected'?' '+esc(error.message):''}若要繼續，請重新確認操作。</p>`);
 }else showUnconfirmedSlotWrite(spec);
}
async function checkedSlotWrite(spec){
 try{
  const {record,nameMemoryWarning}=await workerRead(spec.command);
  if(slot===spec.slot)await spec.accept(record,nameMemoryWarning);
 }catch(error){
  await reconcileSlotWrite(spec,error);
 }
}
async function create(){if(screen!=='review'||!proposal)return;return storageAction('正在檢查並安全寫入存檔…',async()=>{
 const target=slot,{summary,token}=await workerRead({slot:target,summary:true});
 if(summary&&!confirm('此存檔已有生涯。覆蓋後原資料將消失，建議先匯出。確定繼續？'))return;
 if(summary&&!confirm('再次確認：要以新生涯覆蓋這個存檔嗎？'))return;
 const pending=proposal,{careerId,attemptId}=pending.identity;
 set('<main class="screen"><p role="status">正在安全寫入存檔，請稍候…</p></main>');
 const operation=summary?(summary.completed?{restart:pending}:{replaceOpening:pending}):{initialize:pending};
 await checkedSlotWrite({slot:target,check:{kind:'opening',expectedToken:token,careerId,attemptId},
  command:{slot:target,...operation,expectedToken:token,confirmed:true},
  accept(record,nameMemoryWarning){
   if(record?.token?.careerId!==careerId||record.token.attemptId!==attemptId)throw Error('新生涯識別未確認');
   current={snapshot:()=>record};newCareerAnimationBoundary=careerId;resetNotebook();openingPage=hasBalance21D(record.payload.world)?0:1;ceremonyPage=0;showGame();draft=null;proposal=null;
   if(nameMemoryWarning)alert('生涯已成功儲存，但姓名歷史暫時無法更新；下次重玩可能再次出現相同名字。');
  },
  restore:()=>showReview()
 });
});}
function selectRecoveryBackup(target){
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=async()=>{
  if(!input.files.length||screen!=='slots'||storyBusy||!gameDevice.allowed())return;
  try{await storageAction('正在檢查備份與原槽識別…',async()=>{
   const backup=input.files[0],{review}=await workerRead({slot:target,recoveryReview:backup});
   const {incoming,replacing,token}=review;
   if(!replacing||!sameToken(replacing,token))throw Error('原槽識別無法核對，沒有變更存檔。');
   if(!confirm(`存檔 ${target} 的原生涯：${replacing.careerId}（修訂 ${replacing.revision}）。
備份：${incoming.teacherName??incoming.identity.careerId}，遊戲日期 ${incoming.position.date}。
確定用這份備份復原？成功後會取代此槽舊內容。`))return;
   await workerRead({slot:target,recoveryImport:backup,expectedToken:token,confirmed:true});
   await showSlots();dialog('備份已復原','<p role="status">已重新驗證存檔，現在可從列表開啟。</p>');
  });}catch(error){
   await showSlots();
   const uncertain=error.code==='RECOVERY_RECHECK'||error.kind==='unknown'||error.kind==='aborted';
   dialog(uncertain?'請先確認存檔':'未能從備份復原',`<p role="alert">${esc(uncertain?'未能完整確認回覆。請先查看重新讀取的存檔列表，不要重新送出原復原操作。':error.message)}</p>`);
  }
 };
 input.click();
}
async function load(i){
 panelMotion.clear();
 screen='loading';pCareerReplay=null;dropTransactionWorker();dropProjectionWorker();clearPresentationBuffers();resetNotebook();slot=i;
 set('<main class="screen"><p role="status">正在讀取並驗證存檔…</p></main>');
 const endWait=gameWaiting.begin();
 try{
  const {summary,token}=await slotMenuSummary(i);
  if(summary&&careerSlotStage(summary).readOnly){
   dropSlotMenuWorker();
   // The menu summary only selects a path. The worker re-reads the whole
   // snapshot, verifies V3 and the token, and returns only view data.
   const {record}=await projectionRead({slot:i,token,openArchive:true});
   current={snapshot:()=>record};displayedToken=record.token;
  }else{
   const lease=transactionWorker={slot:i,worker:takeSlotMenuWorker()??makeSaveWorker(),timer:null,pending:false,invalidate:false};
   const {record,transactionRetained}=await workerRead({slot:i,primeTransaction:true,transactionLease:true},{worker:lease.worker,retain:true});
   if(transactionWorker!==lease||!transactionRetained)throw Error('存檔載入工作階段沒有保留');
   lease.timer=setTimeout(()=>{if(transactionWorker===lease)dropTransactionWorker();},TRANSACTION_WORKER_IDLE_MS);
   if(!record.payload)throw Error('存檔是空的');current={snapshot:()=>record};
  }
  openingPage=0;ceremonyPage=0;showGame();
 }catch(error){showHome();throw error;}
 finally{endWait();}
}
// Widgets share one detached read-only snapshot; every transaction replaces current.
let displayedSession=null,displayedWorld=null,displayedToken=null;
function gameData(){if(displayedSession!==current){displayedSession=current;const snap=current.snapshot();displayedWorld=snap.payload.world;displayedToken=snap.token;}return displayedWorld;}
function currentArchive(){return current?.snapshot().archive??null;}
function viewData(){return currentArchive()??gameData();}
function atCompletion(){return !!(current&&(currentArchive()||careerResult(gameData())));}
function careerPanelForDisplay(world){
 const reservation=tgCurrentCareerReservation(world),confirmed=tgCareerStatus(world,reservation)?.confirmed;
 return confirmed?.panelBefore??deriveWorldPanel(world.numeric.evolution.world);
}
function currentSemesterStart(w,phase){
 const y=Number(phase.slice(0,4));
 const dates=yearData(y,w.extensions['teacher-hell/world'].plan.calendarVersion);return phase.endsWith(':autumn')?dates.summerCamp:dates.winterFinal;
}
async function paintEndingPlayback(){
 const owner=endingPlayback,{sequence,page,context}=owner;
 if(!owner.replay&&sequence.pages[page].act==='rating'&&
    delayForCareerAnimation(viewData(),exposedCareerRatingAnimation(viewData()),()=>paintEndingPlayback()))return;
 const {html,entry}=savedEndingView(sequence,page,context);
 set(html);app.dataset.sceneName=entry.filename??'neutral';
 const canAnimate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const actors=[...app.querySelectorAll('.phase22-ending .story-actor')];
 for(const actor of actors)actor.style.opacity='0';
 const unlock=lockControls();
 try{
  await Promise.all([mountGameScene(entry),mountStoryPortraits(app)]);
  if(endingPlayback!==owner||owner.page!==page)return;
  const entering=actors.map(actor=>{
   actor.style.removeProperty('opacity');
   return canAnimate?actor.animate?.([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:200,easing:'ease-out'})?.finished.catch(()=>{}):null;
  });
  await Promise.all(entering);
 }finally{unlock();}
 if(endingPlayback===owner&&owner.page===page)
  app.querySelector('[data-story-action="next"],[data-story-action="finish"],[data-action="ending-seal"]')?.focus({preventScroll:true});
}
async function turnEndingPage(action){
 if(action==='finish'&&endingPlayback.sequence.pages[endingPlayback.page].act==='rating'&&
  current.snapshot().payload.summer?.stage!=='sealed')return;
 const next=savedEndingPageIndex(endingPlayback.sequence,endingPlayback.page,action);
 if(next===endingPlayback.page)return;
 const unlock=lockControls();
 try{
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   await Promise.all([...app.querySelectorAll('.phase22-ending .story-actor')].map(a=>
    a.animate?.([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(8px)'}],
     {duration:180,easing:'ease-in',fill:'forwards'})?.finished.catch(()=>{})));
  const {page,sequence,replay}=endingPlayback;
  const paused=next===null&&sequence.pages[page].act==='july';
  if(!replay)storeEndingBookmark(preferenceStorage(),sequence.completionId,paused?page:next);
  if(next===null){
   endingPlayback=null;showGame();
   app.querySelector(paused?'[data-action^="summer-advance:"]':'[data-action="ending-open"]')?.focus();
  }else{endingPlayback.page=next;await paintEndingPlayback();}
 }finally{unlock();}
}
function showArchivedGame(w){
 if(endingPlayback){
  void paintEndingPlayback().catch(error=>{endingPlayback=null;showGame();alert('無法載入謝幕：'+error.message);});return;
 }
 const {position,completion,scene,grade,tenure,teacherName,panel,period,slotText,names}=w;
 const {graduationStage:stage,summer}=current.snapshot().payload;
 const entry=selectScene(scene);app.dataset.sceneName=entry?.filename??'neutral';
 const states=STATE_NAMES.map(k=>`<div class="state-meter"><span class="state-meter__head"><span class="state-meter__name">${esc(k)}</span><span class="state-meter__value">${value(panel[k],k)}</span></span><progress max="100" value="${Math.max(0,Math.min(100,Number(panel[k])||0))}" aria-label="${esc(k)}"></progress></div>`).join('');
 set(`<main class="game game--story phase20-completion game--active-dialogue" data-revision="${current.snapshot().token.revision}"><div class="top">${labelParts(position.date,'星期'+'一二三四五六日'[weekday(position.date)-1],'任教第 '+tenure+' 年','導師 '+teacherName,'高'+'一二三'[grade-1])}${labelParts('遊玩第 '+position.serviceYear+' 學年',period,slotText)}</div><nav class="game-nav">${button('月曆','calendar')}${button('筆記本','notebook')}${button('選單','menu')}</nav><section class="states" aria-label="教師當前狀態">${states}<div class="rescue-state-actions">${button('教師能力與狀態','panel','class="state-detail-button"')}</div></section><div class="story">${completionContent(completion,stage,summer,id=>names[id],w.canReplayEnding)}</div></main>`);
 mountGameScene(entry);
 if(stage==='sealed'&&animationJournal.state(current.snapshot().token.careerId,`C17/${completion.id}`)==='pending')
  delayForCareerAnimation(w,careerUiAnimation(w,'C17',completion.id,{important:true}),()=>{});
}
const revealKey=w=>w.identity.attemptId+'/'+w.position.date;
let pendingDateReveal=null;
function showDateReveal(w,day,entry){
 const pending=pendingDateReveal;
 const version=w.extensions['teacher-hell/world'].plan.calendarVersion;
 const aftercareStart=aftercareWindow(w)?.startDate??null;
 const label=calendarRevealDetails(day,version,aftercareStart);
 if(entry?.filename)app.dataset.sceneName=entry.filename;
 set(`<main class="game game--story game--date-reveal" aria-label="日期揭幕">
 <button type="button" class="calendar-reveal" data-action="skip-date-reveal" aria-label="${esc([label.period,label.date,label.weekday,'略過日期揭幕'].filter(Boolean).join('，'))}">
 <span class="calendar-reveal__title" aria-hidden="true"><small>${esc(label.period)}</small><strong>${esc(label.date)}</strong><span>${esc(label.weekday)}</span></span></button></main>`,gameMusic(w,null,systemSceneContext(day,w.position.slotId,{aftercare:day.kind==='aftercare'})));
 const node=app.querySelector('.calendar-reveal');
 const started=performance.now();
 const ready=()=>{if(node.isConnected&&app.dataset.sceneAsset!=='loading')node.dataset.ready='true';};
 void mountGameScene(entry).then(ready);
 node.focus({preventScroll:true});
 // Do not spend the visible animation budget while loading the actual scene
 // or while Safari has suspended the foreground. Timeout is visual only.
 let last=null,shown=0;
 const tick=now=>{
  if(!node.isConnected||pendingDateReveal!==pending||screen!=='game')return;
  if(!resourceBlocked&&!checkingView&&!recheckView&&gameDevice.allowed()&&!document.hidden&&document.hasFocus()){
   if(last!==null&&now-last<200)shown+=now-last;
   last=now;
   if(node.dataset.ready==='true'){
    if(!node.dataset.revealing){node.dataset.revealing='true';shown=0;}
    node.style.setProperty('--reveal-progress',Math.min(1800,shown)+'ms');
    if(shown>=1800){finishDateReveal();return;}
   }else if(performance.now()-started>=5000){finishDateReveal();return;}
  }else last=null;
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
}
function finishDateReveal(){
 const pending=pendingDateReveal;
 if(!pending||!current||pending.key!==revealKey(gameData())||screen!=='game')return;
 pendingDateReveal=null;showGame();
 if(pending.vacationTask){
  if(gameData().extensions['teacher-hell/world'].plan.vacation?.id===pending.vacationTask)void followVacation().catch(e=>alert(e.message));
  else showVacationSummary(pending.vacationTask,slot);
 }else resumeBackgroundProgress();
}

function showGame(){pauseOrdinary();screen='game';const archived=currentArchive();if(archived){showArchivedGame(archived);return;}const w=gameData();
 if(privateTimeFlow.active()&&mountSavedPrivateTime(w))return;
 privateTimeFlow.close();

 if(endingPlayback){
  if(careerResult(w)?.id===endingPlayback.sequence.completionId){void paintEndingPlayback().catch(error=>{endingPlayback=null;showGame();alert('無法載入謝幕：'+error.message);});return;}
  endingPlayback=null;
 }
 if(isDirectCareer(w)){
  const special=projectPhase20Avg(w);
  if(special){
   set(`<main class="game game--story game--active-dialogue" data-phase20-avg>${renderPhase20AvgHeading(special)}${renderStoryView(special.view)}</main>`);
   mountGameScene(special.background);void mountStoryPortraits(app);return;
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
 const inv=rescueCardInventory(w);
 const narration=!pendingPanelSettlement(w)&&!pendingSemesterReview(w)&&!inv?.pendingUse&&
  !inv?.supply.pending?pendingPhase21dNarration(w):null;
 if(narration){
  const {page,pages,kind}=narration,last=page===pages.length-1;
  const title=kind==='opening'?'開場':kind.startsWith('semester')?'新學期開始':kind.startsWith('year2')?'高二暑輔':'高三暑輔';
  const body=renderStoryView({page:{text:pages[page].join('\n\n'),paragraphs:pages[page],speaker:null,presentation:'narration'},
   pageIndex:page,pageCount:pages.length,canPrevious:page>0,canNext:!last,canFinish:last,nextOnSurface:false});
  const day=runtimeCalendarDay(w),slotId=w.position.slotId;
  const context=systemSceneContext(day,slotId,{opening:kind==='opening'});
  const scene=selectScene(context);
  set(`<main class="game game--story game--active-dialogue" data-phase21d-narration aria-label="${title}">${body}</main>`,gameMusic(w,null,context));
  app.dataset.sceneName=scene?.filename??'neutral';
  mountGameScene(scene);
  app.querySelector('.story-reader')?.setAttribute('tabindex','0');
  app.querySelector(last?'[data-story-action="finish"]':'[data-story-action="next"]')?.focus({preventScroll:true});
  if(kind==='opening'&&page===0&&(newCareerAnimationBoundary===w.identity.careerId||
     animationJournal.state(w.identity.careerId,'C06/opening')==='pending')){
   newCareerAnimationBoundary=null;showCareerMilestone(w,{opening:true});
  }
  return;
 }
 const failed=!!failureResult(w),activeStory=currentStory(w),plan=w.extensions['teacher-hell/world'].plan,n=w.numeric.evolution.world,day=runtimeCalendarDay(w),panel=careerPanelForDisplay(w),completion=careerResult(w),done=!!completion,grade=gradeAt(w.position.date,plan.startYear),period=periodLabel(w.position.date,day),aftercare=aftercareWindow(w),aftercarePhase=!!aftercare&&w.position.date>=aftercare.startDate,slotText=slotDisplayName(w.position.slotId,day);
const sceneContext=systemSceneContext(day,w.position.slotId,{opening:openingPage>0,completed:done,failed,aftercare:aftercarePhase,grade});
const visibleStory=!done&&!failed&&!openingPage?activeStory:null;
const mayShowP=!visibleStory&&!done&&!failed&&!openingPage;
const pCandidate=mayShowP?currentPCareerStory(w):null;
const pRecord=pCandidate?.category==='P6'&&pendingSchoolEvent(w)?null:pCandidate;
if(!pRecord||!pRecord.completed||pCareerReplay?.key!==careerPKey(w,pRecord))pCareerReplay=null;
const pView=pRecord&&(!pRecord.completed||pCareerReplay)?careerPViewport(w,pRecord):null;
const pOccurrence=mayShowP?currentPCareerOccurrence(w):null;
const recap=pRecord?.completed&&pRecord.category==='P3'?pFestivalRecap(pCareerSpringSummary(w)):'';
const tgReservation=mayShowP&&!pView?tgCurrentCareerReservation(w):null;
if(!tgReservation)careerTGState=null;
const tgView=tgReservation?careerTGViewport(w,tgReservation):null;
const pAftermath=pOccurrence?.status==='zero'&&pOccurrence.zeroLine?
 '<p data-p-career-zero class="daily-line"><span data-narration-copy>'+esc(pOccurrence.zeroLine)+'</span></p>':
 pRecord?.completed?'<p>本次故事已完成。 '+button('重播本次故事','p-career-replay')+'</p>'+recap:'';
if(!pView&&!tgView)previewQueue.clear();
const visualScene=tgView?tgView.entry:pView?pView.entry:selectScene({...sceneContext,sceneTag:visibleStory?.page?.scene??null,presentation:visibleStory?.page?.presentation??null});
const title=tgView?.title??pView?.title;
 const starting=storyTitleReveal.pending(title?.key);
 if(pendingDateReveal?.key===revealKey(w)&&!openingPage&&!done&&!failed&&!visibleStory&&((!pView&&!tgView)||starting)&&
 !pendingPanelSettlement(w)&&!pendingSemesterReview(w)&&!inv?.pendingUse&&!inv?.supply.pending){
 showDateReveal(w,day,starting?selectScene(sceneContext):visualScene);return;
}
app.dataset.sceneName=visualScene?.filename??'neutral';
const lowRescueStates=inv?rescueCardEligibleStates(n.teacherStates):[];
set(`<main class="game game--story ${done?'phase20-completion':''} ${visibleStory||pView||tgView||done?'game--active-dialogue':''}" data-revision="${w.extensions['teacher-hell/world'].revision}"${visibleStory||!!pView?.entry||!!tgView?.entry?' data-phase20-story':''}><div class="top">${labelParts(w.position.date,'星期'+'一二三四五六日'[weekday(w.position.date)-1],'任教第 '+teacherTenure(w)+' 年','導師 '+teacherDisplayName(w),'高'+'一二三'[grade-1])}${labelParts('遊玩第 '+w.position.serviceYear+' 學年',aftercarePhase?'六月教師善後':period,aftercarePhase?'週進度':pView&&pRecord?.interlude?'午餐':slotText)}</div><nav class="game-nav">${button('月曆','calendar')}${button('筆記本','notebook')}${button('選單','menu')}</nav><section class="states" aria-label="教師當前狀態">${STATE_NAMES.map(k=>`<div class="state-meter"><span class="state-meter__head"><span class="state-meter__name">${esc(k)}${lowRescueStates.includes(k)?'<span class="rescue-state-low" title="真實值低於 10">偏低</span>':''}</span><span class="state-meter__value">${value(panel[k],k)}</span></span><progress max="100" value="${Math.max(0,Math.min(100,Number(panel[k])||0))}" aria-label="${esc(k)}"></progress></div>`).join('')}<div class="rescue-state-actions">${!done?rescueCardButton(inv):''}${button('<span aria-hidden="true">▤</span> 教師能力與狀態 <span aria-hidden="true">›</span>','panel','class="state-detail-button" aria-label="查看教師六項長期能力與四項當前狀態"')}</div></section>${tgView?tgView.html:pView?pView.html:visibleStory?renderStoryView(visibleStory):`<div class="story ${!done&&!failed?'story--idle':''}">${done?completionCard(w):failed?failureCard(w):openingPage===1?'【開場 1／2】暑輔的第一天，你站在校門前。新的三年，從這裡開始。':openingPage===2?'【開場 2／2】走進校園，準備迎接你的導師班。接下來依校曆與班級近況展開。':(aftercarePhase?routineNotice('aftercare'):w.position.date===aftercare?.ceremonyDate?routineNotice('graduation'):'')}${!done&&!failed&&!openingPage?renderScheduledNotice(day,w.position.slotId)+pAftermath+h4Controls(w)+progressionControls(w):''}${openingPage?`<p>${button(openingPage===1?'下一頁':'結束開場','opening-next')}</p>`:''}</div>`}</main>`,tgView?.music??gameMusic(w,visibleStory,sceneContext));
const sceneMounted=mountGameScene(visualScene);
const p5Line=app.querySelector('[data-p5-transition]');
if(p5Line)void sceneMounted.then(()=>{
 if(!p5Line.isConnected||screen!=='game'||!current||gameData()!==w)return;
 if(!ordinarySceneReady(p5Line))p5Line.replaceWith(p5BackgroundFallback());
 else resumeBackgroundProgress();
});
const evidenceState=careerTGState,owner=current,targetSlot=slot;
 const stillCurrent=()=>current===owner&&slot===targetSlot&&screen==='game'&&gameData()===w;
 const markStorySeen=()=>{
  if(stillCurrent()&&evidenceState&&careerTGState===evidenceState&&tgView?.evidence&&
     app.querySelector('[data-tg-career] .story-view')&&!evidenceState.seen.has(tgView.evidence.id))
   evidenceState.seen.set(tgView.evidence.id,tgView.evidence);
 };
 if(visibleStory||pView||tgView)void mountStoryPortraits(app);
 if(!done&&!openingPage)showPanelSettlement(w);showPendingReview();
 if(!openingPage&&!visibleStory&&!pView&&!tgView&&!done&&!failed)syncRescueDialogs(w);
 if(starting){
  const playable=()=>!resourceBlocked&&gameDevice.allowed()&&!document.hidden&&document.hasFocus()&&
   !checkingView&&!recheckView&&!storyBusy&&!progressWriteBusy&&!animationReturn&&!pVacationRunning&&
   !app.querySelector('.overlay,.rescue-layer,.calendar-reveal');
  // A formal stop opened by the original flow remains above the opening.
  // Do not expose/acknowledge the underlying first page before its reveal.
  if(app.querySelector('.overlay,.rescue-layer')){
   const hidden=app.querySelector('.p-career-view');if(hidden){hidden.inert=true;hidden.setAttribute('aria-hidden','true');hidden.dataset.storyTitleCovered='';}
  }else storyTitleReveal.mount({meta:title,main:app.querySelector('main.game'),scene:sceneMounted,
   current:stillCurrent,playable,presented:markStorySeen});
 }else markStorySeen();
if(!openingPage&&!failed&&!done&&!visibleStory&&!pView&&!tgView&&!rescueCardSupplyOpportunity(w)&&!app.querySelector('.overlay,.rescue-layer'))
 showCareerMilestone(w,{allowDaily:dailyAnimationEnabled()});
if(!openingPage&&!failed&&!done&&!visibleStory&&!pView&&!tgView)mountSavedPrivateTime(w);
if(done&&current.snapshot().payload.graduationStage==='sealed'){
 const id=completion.id;
 if(animationJournal.state(w.identity.careerId,`C17/${id}`)==='pending')
  delayForCareerAnimation(w,careerUiAnimation(w,'C17',id,{important:true}),()=>{});
}
 queueMicrotask(resumeBackgroundProgress);
}
function h4Controls(w){
 const bounds=aftercareWindow(w);if(!bounds)return '';
 const fact=w.extensions['teacher-hell/world'].facts.findLast(f=>f.data.graduationSummary);
 if(w.position.date===bounds.ceremonyDate){
  const pages=ceremonyNarrativePages(fact?.data.graduationSummary,id=>w.numeric.evolution.world.registry.profiles[id]?.displayName);
  ceremonyPage=Math.min(ceremonyPage,pages.length-1);
  return renderCeremonyNarrative(pages,ceremonyPage);
 }
 if(w.position.date<bounds.startDate)return '';
 return renderAftercareSummary(readAftercare(w));
}
function failureCard(w){const result=failureResult(w);return `<h3>本學年導師職務中斷</h3><p>${esc(result?.data?.summary??'本學年已依正式事件紀錄結束。')}</p><p>${button('閱讀失敗結果與重試安排','year-result')}</p>`;}
function completionCard(w){
 const d=readCareerCompletion(w),{graduationStage:stage,summer}=current.snapshot().payload;
 const school=w.numeric.evolution.world.registry;
 return completionContent(d,stage,summer,id=>school.profiles[id]?.displayName,
  isIntegratedDirectCareer(w)&&d.years===3&&w.position.date==='2029-06-29');
}
function completionContent(d,stage,summer,studentName,canReplay){
 const status=careerSlotStage({completed:true,graduationStage:stage,summerNextId:summer?.next?.id});
 const endingButton=readEndingBookmark(preferenceStorage(),d.id);
 return `${renderCompletionSummary(d,{graduationStage:stage,summerNextId:summer?.next?.id})}<p>${!status.readOnly?button('結局與任期成果','completion-details'):''}${canReplay?button(endingButton.read?'重看回憶與謝幕':endingButton.page?'繼續回憶與謝幕':'閱讀回憶與謝幕','ending-open'):''}</p>${renderPlannedSummerCalendar(stage)}${renderSummerAdmissions(summer,{studentName,programmeName:admissionProgrammeLabel,
  completion:d,students:d.postCareerEligibility?.map(x=>x.personId)??[],readOnly:status.readOnly})}`;
}
const runtimePlan=w=>w.extensions['teacher-hell/world'].plan;
function requestedBoundary(w,request,day=runtimeCalendarDay(w)){
 return boundaryKind(w.position,runtimePlan(w),day,request);
}
function p2DepartureBoundary(w,next,day){
 const op=next.request?.operations[0];
 if(runtimePlan(w).vacation||w.position.slotId!=='vacation-day'||day.kind!=='long-vacation'||
    next.status!=='action'||next.request?.operations.length!==1||
    !(op.type==='school-action'||op.type==='finish-slot'&&op.completedActivityIds?.length===0)||
    pDay(w.position.date).category!=='P2')return null;
 // Classify the boundary for display only. The real planner must supply
 // the advance request after slot completion is durably confirmed.
 return requestedBoundary(w,{operations:[{type:'advance-time',steps:1}]},day);
}
function boundaryButton(kind){return '<div class="daily-line" data-time-boundary="'+kind+'">'+
 button(kind==='week'?'進入下一週':'進入下一天','confirm-time-boundary')+'</div>';}
function vacationBoundary(w,next){
 return next.status==='advance'&&requestedBoundary(w,next.request)==='week';
}
function vacationStep(w,next){
 const request=next.request;
 if(!vacationBoundary(w,next)||request.operations.length===1)return request;
 // The weekly task keeps its own direction, story and summary. Save its
 // existing finish operation before offering the week boundary to the player.
 return {...request,id:createId('operation',[request.id,'before-week-boundary']),
  operations:request.operations.slice(0,-1)};
}
function vacationControls(w){
 if(pVacationRunning)return '<p data-p-career-vacation role="status">正在依校曆推進假期…</p>';
 if(w.position.slotId!=='vacation-day')return '';
 const pending=nextVacationOperation(w);
 if(vacationBoundary(w,pending)&&pending.request.operations.length===1)return boundaryButton('week');
 if(pending.status==='advance'||pending.status==='p-draw-required')return '<p>'+button('繼續假期快轉','p-vacation-run')+'</p>';
 if(pending.status==='idle')return '<p>'+button('設定假期週快轉','p-vacation-open')+'</p>';
 return '';
}
async function followVacation(){
 const taskId=gameData().extensions['teacher-hell/world'].plan.vacation?.id,owner=slot;
 if(!taskId||pVacationRunning||appearanceRun)return;
 pVacationRunning=true;
 try{
  // The existing vacation driver ends at its original date boundary, or stops
  // before a reserved event. It never advances in place of reading P2.
  while(!resourceBlocked&&!document.hidden&&document.hasFocus()&&gameDevice.allowed()&&screen==='game'&&current&&owner===slot&&!app.querySelector('.overlay,[data-story-title-reveal]')){
   const w=gameData(),state=w.extensions['teacher-hell/world'];
   if(state.plan.vacation?.id!==taskId||pendingPanelSettlement(w)||pendingSemesterReview(w)||failureResult(w))break;
   const next=nextVacationOperation(w);
   if(!['advance','p-draw-required'].includes(next.status))break;
   // A raw P12 weekly edge can also be a transition-school-year milestone.
   // Let the optional visual own that edge before the untouched vacation driver.
   if(navigator.locks?.request&&appearanceOpportunity(w))break;
   if(vacationBoundary(w,next)&&next.request.operations.length===1)break;
   if(await executeProgress(vacationStep(w,next))!=='confirmed')break;
   if(!current||gameData().extensions['teacher-hell/world'].revision===state.revision)break;
  }
 }finally{
  pVacationRunning=false;
  if(screen==='game'&&current){
   showGame();showVacationSummary(taskId,owner);
  }
 }
}
function showVacationSummary(taskId,owner){
 whilePlayable('vacation-ui',()=>{
  if(screen!=='game'||!current||slot!==owner||app.querySelector('.overlay,.calendar-reveal'))return;
  const {plan,history}=gameData().extensions['teacher-hell/world'];
  if(plan.vacation)return;
  const body=renderVacationSummary(history,taskId,pCareerStoryMetadata);
  if(!body)return;
  dialog('假期生活摘要',body);
  app.querySelector('main').inert=true;
  app.querySelector('.overlay [data-action="close"]')?.focus();
 });
}

let ordinaryRun=null,ordinaryWitness=null,ordinaryFailure=null,storyFinish=null;
function cancelStoryFinish(){if(storyFinish)storyFinish.cancelled=true;}
function pauseOrdinary(){
 if(!ordinaryRun)return;
 clearTimeout(ordinaryRun.timer);ordinaryRun=null;
}
// One optional presentation owns the same ordinary-progress handoff. A
// Web Lock is held across selection, rendering and durable completion; CAS
// remains the authority for every record and protects older/stale writers.
const APPEARANCE_AUTO_KEY='teacher-hell:student-appearance-auto:v1';
let appearanceRun=null,appearanceSnapshot=null,appearanceFailure=null,appearanceDeskPending=false,appearanceLockWarning=false;
const appearanceAuto=()=>{try{return preferenceStorage()?.getItem(APPEARANCE_AUTO_KEY)!=='false';}catch{return true;}};
const appearanceKey=(w,unitKey)=>[slot,w.identity.careerId,w.identity.attemptId,unitKey].join('|');
const currentAppearance=()=>current?studentAppearanceCurrent(gameData()):null;
const appearanceOpportunities=new WeakMap();
function appearanceOpportunity(world){
 if(!appearanceOpportunities.has(world))appearanceOpportunities.set(world,studentAppearanceOpportunity(world));
 return appearanceOpportunities.get(world);
}
function refreshAppearanceRevision(){
 const w=gameData();
 const main=app.querySelector('main.game[data-revision]');
 if(main)main.dataset.revision=String(w.extensions['teacher-hell/world'].revision);
}
function appearancePlayable(run){
 return appearanceRun===run&&!run.ended&&run.locked&&screen==='game'&&!!current&&
  appearanceKey(gameData(),run.unitKey)===run.key&&run.host.isConnected&&
  !resourceBlocked&&!document.hidden&&document.hasFocus()&&gameDevice.allowed()&&
  !checkingView&&!recheckView&&!progressWriteBusy&&!storyBusy&&!appearanceDeskPending&&
  !animationReturn&&!storyFinish&&!pVacationRunning&&
  !app.querySelector('.overlay,.rescue-layer,.career-animation-layer,.calendar-reveal,[data-story-title-reveal],.game--active-dialogue');
}
function suspendStudentAppearance({forget=false}={}){
 const run=appearanceRun;
 if(run){
  const saved=run.view?.snapshot();
  if(saved&&run.selectionId&&!forget)appearanceSnapshot={key:run.key,selectionId:run.selectionId,saved};
  appearanceRun=null;run.ended=true;run.view?.dispose();run.host.remove();
  delete run.main.dataset.studentAppearance;
  // An already issued CAS must settle before another tab can display the
  // same selection. Stale callbacks cannot acquire new authority.
  if(run.pending)void run.pending.catch(()=>{}).finally(()=>run.release?.());
  else run.release?.();
 }
 if(forget){appearanceSnapshot=null;appearanceFailure=null;}
}
function endAppearance(run,{committed=false}={}){
 if(appearanceRun!==run)return;
 const w=committed&&current?gameData():null;
 // Retain the vacation driver's original automatic year transition at its
 // exact formal weekly boundary. The driver itself still stops at every
 // separate day/week confirmation, and this never sends an advance directly.
 const continuation=w&&runtimePlan(w).vacation&&
  nextVacationOperation(w).request?.operations[0]?.type==='transition-school-year';
 suspendStudentAppearance({forget:true});
 queueMicrotask(()=>{if(continuation&&current&&gameData()===w&&screen==='game')
  void followVacation().catch(error=>alert(error.message));
  else resumeBackgroundProgress();});
}
function appearanceStatus(run,text,retry=false){
 if(appearanceRun!==run)return;
 run.view?.dispose();run.view=null;run.host.replaceChildren();
 const panel=document.createElement('div');panel.className='student-appearance-wait';
 const msg=document.createElement('p');msg.setAttribute('role','status');msg.textContent=text;panel.append(msg);
 if(retry){
  const btn=document.createElement('button');btn.type='button';btn.textContent='重新檢查並繼續';
  btn.addEventListener('click',()=>{if(appearanceRun!==run)return;
   suspendStudentAppearance({forget:true});void checkOpenView();});
  panel.append(btn);
 }
 run.host.append(panel);
}
function appearanceSaveFailed(run,error){
 if(appearanceRun!==run)return;
 appearanceFailure={key:run.key,message:error?.message??'尚未確認保存'};
 appearanceStatus(run,'無法確認學生剪影的保存結果。請重新檢查存檔後繼續。',true);
}
async function appearanceWrite(run,type,reason){
 while(!appearancePlayable(run)){
  if(!await waitAppearancePlayable(run)){if(appearanceRun===run)suspendStudentAppearance();return false;}
 }
 const w=gameData();
 const pending=executeProgress(studentAppearanceRequest(w,type,{reason}),{appearance:true});
 run.pending=pending;
 try{
  if(await pending!=='confirmed'||appearanceRun!==run)return false;
  return true;
 }catch(error){appearanceSaveFailed(run,error);return false;}
 finally{if(run.pending===pending)run.pending=null;}
}
async function waitAppearancePlayable(run){
 while(appearanceRun===run&&!run.ended){
  if(appearancePlayable(run))return true;
  if(document.hidden||!document.hasFocus()||!gameDevice.allowed()||resourceBlocked)return false;
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 return false;
}
async function startStudentAppearance(run){
 if(appearanceRun!==run||run.ended)return;
 if(!navigator.locks?.request){appearanceStatus(run,'此瀏覽器無法安全取得單一演出控制權。請重新檢查存檔或使用支援的瀏覽器。',true);return;}
 try{
  await navigator.locks.request(run.lockName,
    {mode:'exclusive',ifAvailable:true},async lock=>{
   if(appearanceRun!==run||run.ended)return;
   if(!lock){appearanceStatus(run,'此存檔目前由另一分頁控制，請關閉其他分頁後重新檢查。',true);return;}
   run.locked=true;
   // Acquire owner before any save or first displayed frame. Independent
   // tokens cannot silently take over a still-visible prior document.
   const held=new Promise(resolve=>{run.release=resolve;});
   try{
    if(!await waitAppearancePlayable(run)){endAppearance(run);return;}
    // A prior owner could have committed just before releasing the lock.
    // Check the materialized token inside the acquired lease before showing
    // a previously displayed choice (that path needs no new transaction).
    await checkOpenView();
    if(!await waitAppearancePlayable(run)){endAppearance(run);return;}
    const fresh=appearanceOpportunity(gameData());
    if(!fresh||fresh.unitKey!==run.unitKey){endAppearance(run);return;}
    if(!['reserved','displayed'].includes(currentAppearance()?.phase)||
      currentAppearance()?.unitKey!==run.unitKey){
     if(!await appearanceWrite(run,'p29-reserve')){if(appearanceRun===run&&!appearanceFailure)appearanceSaveFailed(run);return;}
    }
    if(appearanceRun!==run)return;
    const chosen=currentAppearance();
    if(chosen?.unitKey!==run.unitKey||!['reserved','displayed'].includes(chosen.phase)){endAppearance(run);return;}
    run.selectionId=chosen.selectionId;
    const validRoster=()=>gameData().numeric.evolution.world.registry.enrollments.some(e=>
      e.personId===chosen.actorId&&e.classId===gameData().numeric.evolution.world.registry.homeClassId&&
      e.status==='enrolled'&&e.until===null&&e.from<=gameData().position.date);
    if(!validRoster()){
     if(await appearanceWrite(run,'p29-cancel','departed'))endAppearance(run,{committed:true});
     return;
    }
    const selection={artId:chosen.artId,wear:chosen.wear,expression:chosen.expression,
     seat:chosen.seatNo,name:chosen.name,campus:chosen.background==='campus',device:gameDevice.profile};
    run.host.replaceChildren();
    run.view=createStudentAppearanceView(run.host,{
     auto:appearanceAuto(),playable:()=>appearancePlayable(run),
     onDisplayed:async()=>{
      if(!await waitAppearancePlayable(run))return false;
      if(!validRoster()){
       if(await appearanceWrite(run,'p29-cancel','departed'))endAppearance(run,{committed:true});
       return false;
      }
      const selected=currentAppearance();
      if(selected?.selectionId!==run.selectionId)return false;
      if(selected.phase==='displayed')return true;
      if(selected.phase!=='reserved')return false;
      const saved=await appearanceWrite(run,'p29-displayed');
      return saved&&await waitAppearancePlayable(run);
     },
     onComplete:async()=>{
      if(!await waitAppearancePlayable(run))return;
      if(currentAppearance()?.selectionId!==run.selectionId)return;
      if(await appearanceWrite(run,validRoster()?'p29-complete':'p29-cancel',validRoster()?undefined:'departed'))
       endAppearance(run,{committed:true});
      else if(appearanceRun===run&&!appearanceFailure)appearanceSaveFailed(run);
     },
     onError:async(error)=>{
      console.warn('學生剪影素材未能載入',error);
      if(appearanceRun!==run||appearanceFailure)return;
      if(!await waitAppearancePlayable(run))return;
      if(await appearanceWrite(run,'p29-cancel','resource-failed'))endAppearance(run,{committed:true});
      else if(appearanceRun===run&&!appearanceFailure)appearanceSaveFailed(run);
     }
    });
    const resume=appearanceSnapshot?.key===run.key&&appearanceSnapshot.selectionId===run.selectionId?
      appearanceSnapshot.saved:undefined;
    appearanceSnapshot=null;
    await run.view.show(selection,{auto:appearanceAuto(),resume});
   }catch(error){appearanceSaveFailed(run,error);}
   finally{await held;}
  });
 }catch(error){appearanceSaveFailed(run,error);}
}
// Called by both ordinary scheduling and explicit boundary controls. It never
// starts a time operation. Underlying day/week and P23 buttons are suppressed
// only while the vignette owns the local stage, then restored unchanged.
function maybeStudentAppearance(){
 if(appearanceRun)return true;
 if(screen!=='game'||!current||currentArchive()||resourceBlocked||!gameDevice.allowed()||
    document.hidden||!document.hasFocus()||checkingView||recheckView||progressWriteBusy||
    storyBusy||storyFinish||openingPage||pendingDateReveal||pVacationRunning||animationReturn||
    privateTimeFlow.active()||ordinaryRun||ordinaryFailure||app.querySelector('.overlay,.rescue-layer,.career-animation-layer,.calendar-reveal,[data-story-title-reveal],.game--active-dialogue,[data-p-career-auto],[data-p-career-loading],[data-tg-career-loading]'))return false;
 const main=app.querySelector('main.game[data-revision]');
 if(!main||!main.querySelector(':scope > .story'))return false;
 const world=gameData(),candidate=appearanceOpportunity(world);
 if(!candidate)return false;
 // Older browsers without origin-scoped locks may still play the ordinary
 // career. Do not reserve a choice that cannot be presented exclusively. A
 // durable pending choice is different: protect it and request safe recovery.
 if(!navigator.locks?.request&&!['reserved','displayed'].includes(currentAppearance()?.phase)){
  if(!appearanceLockWarning){appearanceLockWarning=true;console.warn('瀏覽器未提供安全的互斥演出控制；本次不執行學生剪影');}
  return false;
 }
 if(candidate.mode==='daytime'){
  const step=ordinaryStep(world,nextProgression(world,progressionOptions),runtimeCalendarDay(world));
  if(!step||step.scene)return false;
 }
 pauseOrdinary();
 const host=document.createElement('section');host.className='student-appearance-host';main.append(host);
 main.dataset.studentAppearance='';
 const run={main,host,key:appearanceKey(world,candidate.unitKey),unitKey:candidate.unitKey,locked:false,ended:false,
  lockName:'teacher-hell:student-appearance:'+JSON.stringify([storage.namespace,slot,world.identity.careerId,world.identity.attemptId])};
 appearanceRun=run;
 if(appearanceFailure?.key===run.key){
  appearanceStatus(run,'無法確認學生剪影的保存結果。請重新檢查存檔後繼續。',true);
 }else{
  appearanceStatus(run,'正在準備畫面…');
  void startStudentAppearance(run);
 }
 return true;
}
function ordinaryAcademicStop(w,day){
 const date=w.position.date,slot=w.position.slotId,plan=w.extensions['teacher-hell/world'].plan;
 const term=teachingTerm(date,plan.calendarVersion);
 const saved=term&&academicTermStatus(w,term.id);
 if(term&&!saved)return true;
 if(term&&!term.camp){
  const policy=assessmentCalendar(term.id,day.grade,plan.calendarVersion);
  if([policy.publicationDate,policy.marksCloseDate,policy.studyCompletionDate,
      policy.ordinaryAssessmentDates?.at(-1),...policy.exams.map(x=>x.dates.at(-1)),...policy.examPublications.map(x=>x.date)].includes(date))return true;
 }
 if(slot===day.slots.at(-1)?.id&&(academicSupportDueForWorld(w)||
     entranceCalendarEnabled(w)&&nextEntranceOperations(w,academicState(w)).length))return true;
 return false;
}
function ordinaryStep(w,next,day){
 const position=w.position,plan=runtimePlan(w),{attemptId}=w.identity,date=position.date,slotId=position.slotId;
 if(!isIntegratedDirectCareer(w)||plan.vacation||next.status!=='action'||next.automaticP||next.automaticTG||
    pendingPanelSettlement(w)||pendingPhase21dNarration(w)||next.weekly||next.settlement||
    pendingDateReveal?.key===revealKey(w)||rescueCardSupplyOpportunity(w))return null;
 const inv=rescueCardInventory(w);
 if(inv?.pendingUse||inv?.supply.pending)return null;
 const formalDay=pDay(date),{category,poolRef}=formalDay,tg=tgCareerProgress(w,true),p=currentPCareerStory(w);
 if(tg.blocked||p&&!p.completed||pendingSchoolEvent(w)||currentZeroDay(w,next,day))return null;
 // Academic close/support is part of the authoritative finish receipt. Use
 // no incidental narration at that edge; the next render observes the actual
 // review, rescue or other required stop before anything can advance.
 const academicEdge=slotId===day.slots.at(-1)?.id&&ordinaryAcademicStop(w,day);
 const dayRows=day.activities.length?zeroDayRows(w,date,'date'):[];
 const ceremony=aftercareWindow(w);
 if(date===ceremony?.ceremonyDate){
  const summary=w.extensions['teacher-hell/world'].facts.findLast(f=>f.data.graduationSummary)?.data.graduationSummary;
  if(!summary||ceremonyPage<(summary.representatives?.length??0))return null;
 }
 const boundary=requestedBoundary(w,next.request,day);
 const sameDay=day.slots.at(-1)?.id!==slotId&&
   nextPosition(position,plan.startYear,planMode(plan),plan.calendarVersion).date===date;
 const complete=!!firstJournalRow(w,plan.cursor,h=>h.type==='slot-complete'&&h.attemptId===attemptId,'cursor');
 const command=ordinaryCommand({next,position,plan,day,boundary,slotComplete:complete,consumed:tg.consumed||pCareerConsumesSlot(w),sameDay});
 if(!command||ordinaryCalendarAdmission({day,slotId,category,poolRef,dayRows,attemptId,
    formalCommand:command.kind==='formal'}))return null;
 // An unplanned long vacation is a real scheduling choice. Keep its
 // configurator available before completing the slot (the engine closes it
 // afterwards). Daily departure is offered via the same boundary command.
 if(p2DepartureBoundary(w,next,day))return null;
 const {request}=command;
 if(command.kind==='formal'){
  // Preserve the existing planner transaction on the same date. At a boundary,
  // only the finish portion is allowed; the separate day/week button owns advance.
  const finish=finishAtBoundary(w,day,request);
  return {request:finish===request?request:{...finish,id:createId('operation',[request.id,'before-formal-day-boundary'])}};
 }
 const occurrence=currentPCareerOccurrence(w);
 if(category==='P5'&&command.kind==='routine'&&slotId==='p8'){
  const activity=day.activities.find(a=>a.id===poolRef);
  const code=activity&&Object.hasOwn(p5TransitionAnimationCodes,activity.kind)&&p5TransitionAnimationCodes[activity.kind];
  const seen=key=>animationJournal.state(w.identity.careerId,key)==='seen';
  if(code&&seen(code+'/'+activity.id)&&!milestoneCareerAnimations(w).some(cue=>!seen(cue.key))){
   ordinaryWitness=ordinaryJournal(w,ordinaryWitness);
   const choice=p5TransitionStep({world:w,day,next,occurrence,dayRows,journal:ordinaryWitness,
    scene:selectScene(systemSceneContext(day,slotId)),animationResolved:true});
   if(choice)return choice;
  }
 }
 if(command.kind!=='routine')return {request};
 const original=['TG','P1'].includes(category)?ordinaryPool(day,slotId):null;
 const pool=academicEdge?null:original??ordinarySpecialPool({day,slotId,category,poolRef,zeroLine:occurrence?.status==='zero'&&occurrence.zeroLine});
 const operation=finishAtBoundary(w,day,request);
 if(!pool)return {request:operation};
 ordinaryWitness=ordinaryJournal(w,ordinaryWitness);
 return {pool,index:ordinaryWitness.counts[pool],request:{...operation,id:narrationRequestId(request.attemptId,request.expectedRevision,pool)}};
}
function ordinarySceneReady(node){
 const expected=node.dataset.p5Transition;
 return !expected||app.dataset.sceneName===expected&&app.dataset.sceneAsset==='ready';
}
function p5BackgroundFallback(){
 const line=document.createElement('p');
 line.innerHTML=button('繼續活動／課程','progress','data-p5-background-fallback');
 return line;
}
function ordinaryCanSend(run){
 return ordinaryRun===run&&screen==='game'&&current&&gameData()===run.world&&sameToken(run.token,displayedToken)&&
  !resourceBlocked&&gameDevice.allowed()&&!document.hidden&&document.hasFocus()&&!checkingView&&!recheckView&&
  !appearanceRun&&!animationReturn&&!storyBusy&&!storyFinish&&!progressWriteBusy&&!pVacationRunning&&!app.querySelector('.overlay,.rescue-layer,.career-animation-layer,.calendar-reveal,[data-story-title-reveal],.game--active-dialogue')&&
  run.node.isConnected&&ordinarySceneReady(run.node);
}
function ordinaryError(error,world){
 ordinaryFailure={attemptId:world.identity.attemptId,message:error.message};
 if(screen==='game'&&current&&gameData().identity.attemptId===world.identity.attemptId&&!document.hidden)showGame();
}
function resumeBackgroundProgress(){
 if(privateTimeFlow.active()){privateTimeFlow.sync();return;}
 if(screen==='game'&&current&&!currentArchive()&&mountSavedPrivateTime(gameData()))return;
 if(animationReturn||storyFinish||screen!=='game'||!current||currentArchive()||storyBusy||
  resourceBlocked||!gameDevice.allowed()||document.hidden||!document.hasFocus()||checkingView||recheckView||
  pVacationRunning||app.querySelector('.overlay,.rescue-layer,.calendar-reveal,[data-story-title-reveal]'))return;
 if(maybeStudentAppearance())return;
 if(app.querySelector('[data-p-career-auto]')){
  const w=gameData(),next=nextProgression(w,progressionOptions);
  if(next.automaticP||next.automaticTG)schedulePCareerAction(w,next);
 }
 kickOrdinary();
}
function kickOrdinary(){
 if(screen!=='game'||!current||ordinaryRun||ordinaryFailure||animationReturn||storyBusy||storyFinish||document.hidden||!document.hasFocus())return;
 if(maybeStudentAppearance())return;
 const node=app.querySelector('[data-ordinary-line]');if(!node)return;
 const world=gameData(),step=ordinaryStep(world,nextProgression(world,progressionOptions),runtimeCalendarDay(world));
 if(!step||!ordinarySceneReady(node))return;
 const run={node,world,token:displayedToken,timer:null};ordinaryRun=run;
 if(!ordinaryCanSend(run)){pauseOrdinary();return;}
 const schedule=line=>{
  if(!ordinaryCanSend(run)){if(ordinaryRun===run)pauseOrdinary();return;}
  if(line)narrationLayout.show(node.querySelector('[data-narration-copy]'),line);
  // Still pass through the same visible, current frame & single-flight owner.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!ordinaryCanSend(run)){if(ordinaryRun===run)pauseOrdinary();return;}
   run.timer=setTimeout(async()=>{
    if(!ordinaryCanSend(run)){if(ordinaryRun===run)pauseOrdinary();return;}
    try{await executeProgress(step.request,{ordinary:true});}
    catch(error){ordinaryError(error,world);}
    finally{
     if(ordinaryRun===run)pauseOrdinary();
     if(!ordinaryFailure&&!document.hidden)kickOrdinary();
    }
   },line?narrationDuration(line):0);
  }));
 };
 if(!step.pool){schedule(null);return;}
 void loadTransitionNarration(step.pool).then(lines=>schedule(narrationLine(step.pool,step.index,lines)))
  .catch(error=>{if(ordinaryRun===run){pauseOrdinary();ordinaryError(error,world);}});

}
function finishAtBoundary(w,day,request){
 return requestedBoundary(w,request,day)?finishBeforeBoundary(request,day.slots.at(-1)):request;
}
function currentZeroDay(w,next,day=runtimeCalendarDay(w)){
 const zeroLine=tgCareerProgress(w,true).zeroLine;
 if(!zeroLine||next.request?.operations[0]?.type!=='advance-time')return null;
 return zeroDayCard({day,position:w.position,zeroLine,next,rows:zeroDayRows(w,w.position.date,'date')});
}
function progressionControls(w){
 const inv=rescueCardInventory(w);
 if(inv?.pendingUse||inv?.supply.pending)return '<p role="status">請先完成已保存的救命卡提示。</p>';
 if(privateTimePending(w))return '<p role="status">接續已保存的私人時間…</p>';
 if(rescueCardSupplyOpportunity(w))return '<p>'+button('處理今日的小確幸','rescue-supply-draw')+'</p>';
 const next=nextProgression(w,progressionOptions);if(next.automaticP||next.automaticTG)return schedulePCareerAction(w,next);if(w.extensions['teacher-hell/world'].plan.vacation&&next.status==='action'){const controls=vacationControls(w);if(controls)return controls;}if(next.status==='review-required')return `<p>${button('閱讀學期報告','review-open')}</p>`;
 const day=runtimeCalendarDay(w),dayEnd=currentZeroDay(w,next,day);
 if(ordinaryFailure?.attemptId===w.identity.attemptId)return '<p role="alert">'+esc(ordinaryFailure.message)+'</p>'+button('重新檢查並繼續','retry-ordinary');
 if(dayEnd)return '<section data-tg-career-zero class="daily-line" aria-label="日末旁白"><h3>'+esc(dayEnd.date)+'</h3><p><span data-narration-copy>'+esc(dayEnd.line)+'</span></p>'+renderPrivateTimeBoundary(w,'day')+'</section>';
 const boundary=requestedBoundary(w,next.request,day);
 if(boundary&&next.request.operations[0].type==='advance-time')return renderPrivateTimeBoundary(w,boundary);
 const vacationChoice=p2DepartureBoundary(w,next,day);
 if(vacationChoice)return boundaryButton(vacationChoice)+vacationControls(w);
 const step=ordinaryStep(w,next,day);
 if(step&&!step.pool)return '<span hidden data-ordinary-line></span>';
 if(step)return '<p data-ordinary-line'+(step.scene?' data-p5-transition="'+esc(step.scene)+'"':'')+
  ' class="daily-line"><span data-narration-copy></span></p>';
 const choices=visibleRoutineChoices(day,routineChoices(next,w.position.slotId,tgCareerProgress(w,true).zeroLine));
 if(!allowsRoutineButton(day,next.request)&&next.status==='action')return '<p role="status">請先處理待辦</p>';
 if(choices.length)return '<div class="row">'+choices.map(([id,label])=>
  button(label,id===next.request.operations[0].activity?'progress':'routine:'+id)).join('')+'</div>';
 return next.status==='action'?`<p>${button(next.label,'progress')}</p>`+vacationControls(w):`<p role="status">${esc(next.label??({ 'review-required':'請先閱讀學期報告','attention-required':'請先處理事件','failed':'本次任期已結束',boundary:'已到結算邊界' }[next.status]??''))}</p>`;}
function forgetCurrentView(){panelMotion.clear();suspendStudentAppearance({forget:true});pCareerReplay=null;privateTimeFlow.close();animationViewEpoch++;animationReturn=null;cancelStoryFinish();pauseOrdinary();pendingDateReveal=null;ordinaryWitness=null;ordinaryFailure=null;notebookDisplayCache.clear();dropSlotMenuWorker();dropTransactionWorker();dropProjectionWorker();clearPresentationBuffers();directionDeferred.clear();endingPlayback=null;resetNotebook();current=null;displayedSession=null;displayedWorld=null;displayedToken=null;}
const writesSave=data=>['request','initialize','restart','replaceOpening','import','reviewedImport','delete','retry','summerAdvance','recoveryImport'].some(k=>Object.hasOwn(data,k));
const makeSaveWorker=()=>new Worker(new URL("./progress-worker.r-0f10b990ad2fd511.js",import.meta.url),{type:'module'});
let projectionWorker=null,transactionWorker=null,slotMenuWorker=null,slotMenuTimer=null;
function takeSlotMenuWorker(){
 const old=slotMenuWorker;slotMenuWorker=null;clearTimeout(slotMenuTimer);return old;
}
function dropSlotMenuWorker(){takeSlotMenuWorker()?.terminate();}
async function slotMenuSummary(slot){
 // One metadata-only worker for the three summary reads. Opening can take
 // this worker (and its loaded modules), never a cached slot authority.
 clearTimeout(slotMenuTimer);
 const worker=slotMenuWorker??=makeSaveWorker();
 const result=await workerRead({slot,summary:true},{worker,retain:true});
 if(slotMenuWorker===worker)slotMenuTimer=setTimeout(dropSlotMenuWorker,15_000);
 return result;
}
const TRANSACTION_WORKER_IDLE_MS=45_000;
function dropTransactionWorker(){
 const prior=transactionWorker;transactionWorker=null;
 if(prior){clearTimeout(prior.timer);prior.worker.terminate();}
}
const changeClient=globalThis.crypto?.randomUUID?.();
const saveChanges=typeof BroadcastChannel==='function'?new BroadcastChannel('teacher-hell:save-commit'):null;
let checkingView=false,recheckView=false,localSaveWrites=0;
function discardStaleView(){
 showHome();
 const notice=document.createElement('p');notice.className='operation-status';notice.setAttribute('role','alert');
 notice.textContent='此存檔已在其他分頁更新，請重新選擇存檔。';app.append(notice);
}
async function checkOpenView(){
 if(!current||screen!=='game'||document.hidden)return;
 if(localSaveWrites||progressWriteBusy){recheckView=true;return;}
 if(checkingView){recheckView=true;return;}
 const opened=current,target=slot,{token,authority}=opened.snapshot();
 checkingView=true;
 try{
  const live=await storage.inspect(target,{readView:true});
  if(localSaveWrites||progressWriteBusy){recheckView=true;return;}
  if(opened===current&&target===slot&&(!sameToken(token,live.token)||
      authority&&!storageAuthorityMatches(authority,live.authority)))discardStaleView();
 }catch{
  if(localSaveWrites||progressWriteBusy){recheckView=true;return;}
  if(opened===current&&target===slot)discardStaleView();
 }finally{
  checkingView=false;
  if(recheckView&&!progressWriteBusy&&!localSaveWrites){recheckView=false;void checkOpenView();}
  else if(!recheckView)resumeBackgroundProgress();
 }
}
if(saveChanges)saveChanges.onmessage=({data})=>{
 if(data?.namespace===storage.namespace&&data.slot===slot&&(!changeClient||data.client!==changeClient)){
  // Do not interrupt an in-flight write merely for this signal: native CAS
  // settles it, then the ordinary caller reconciles the durable outcome.
  suspendStudentAppearance();cancelStoryFinish();pauseOrdinary();
  if(transactionWorker?.pending)transactionWorker.invalidate=true;
  else dropTransactionWorker();
  void checkOpenView();
 }
};
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)void checkOpenView();
 else {suspendStudentAppearance();cancelStoryFinish();pauseOrdinary();dropSlotMenuWorker();if(transactionWorker?.pending)transactionWorker.invalidate=true;else dropTransactionWorker();}
});
window.addEventListener('focus',()=>void checkOpenView());
const pauseForegroundProgress=()=>{suspendStudentAppearance();cancelStoryFinish();pauseOrdinary();};
window.addEventListener('blur',pauseForegroundProgress);
window.addEventListener('pagehide',pauseForegroundProgress);
window.addEventListener('resize',()=>{if(!gameDevice.allowed())suspendStudentAppearance();});
// Also catches older tabs without notifications and a writer interrupted
// immediately after commit. A hidden tab checks before displaying on return.
setInterval(()=>{
 void checkOpenView();
 // Sustained foreground reading counts as a session even without clicks.
 // Renew only an existing compact lease; never fetch a world to renew it.
 if(projectionWorker&&current&&screen==='game'&&!document.hidden&&!localSaveWrites&&
    performance.now()-projectionWorker.lastUse>=180_000&&
    app.querySelector('.phase20-notebook-desk,[data-phase22-ending]')){
  const {token,authority}=current.snapshot();
  if(authority)void projectionRead({slot,checkViewToken:true,maintainReading:true,token,authority}).catch(()=>{});
 }
},5000);
window.addEventListener('pagehide',()=>{dropSlotMenuWorker();dropProjectionWorker();dropTransactionWorker();});
function dropProjectionWorker(){
 const old=projectionWorker;projectionWorker=null;
 if(old){clearTimeout(old.timer);old.controller.abort();old.worker.terminate();}
}
async function projectionRead(data){
 if(projectionWorker&&projectionWorker.slot!==data.slot)dropProjectionWorker();
 const owner=projectionWorker??={slot:data.slot,worker:makeSaveWorker(),controller:new AbortController(),tail:Promise.resolve(),timer:null,lastUse:performance.now()};
 clearTimeout(owner.timer);
 const result=owner.tail.then(async()=>{
  if(projectionWorker!==owner)throw Object.assign(Error('查閱已關閉。'),{code:'READ_CLOSED'});
  try{
   // A single Worker serializes read/inspect requests. Only read-only calls
   // have a bounded lifetime; no timeout can repeat an uncertain write.
   const signal=typeof AbortSignal.any==='function'&&typeof AbortSignal.timeout==='function'?
    AbortSignal.any([owner.controller.signal,AbortSignal.timeout(90_000)]):owner.controller.signal;
   const reply=await workerRead(data,{worker:owner.worker,retain:true,signal});
   owner.lastUse=performance.now();
   return reply;
  }catch(error){
   if(projectionWorker===owner)dropProjectionWorker();
   if(error.code==='STALE'&&(data.view||data.maintainReading)&&current&&slot===data.slot&&sameToken(displayedToken,data.token))discardStaleView();
   throw error;
  }
 });
 owner.tail=result.catch(()=>{});
 try{return await result;}
 finally{
  if(projectionWorker===owner){
   clearTimeout(owner.timer);owner.timer=setTimeout(()=>{if(projectionWorker===owner)dropProjectionWorker();},READ_PROJECTION_IDLE_MS);
  }
 }
}
async function workerRead(data,{worker=null,retain=false,isolated=false,signal=null}={}){
 const writing=writesSave(data);
 const eligible=!worker&&!isolated&&data.request&&screen==='game'&&!document.hidden;
 if(writing&&!eligible&&!data.transactionLease)dropTransactionWorker();
 if(eligible){
  if(transactionWorker?.slot!==data.slot||transactionWorker?.invalidate)dropTransactionWorker();
  const lease=transactionWorker??={slot:data.slot,worker:makeSaveWorker(),timer:null,pending:false,invalidate:false};
  if(lease.pending)throw Object.assign(Error('存檔交易尚未結束。'),{code:'BUSY'});
  clearTimeout(lease.timer);lease.pending=true;
  try{
   const result=await workerRead({...data,transactionLease:true},{worker:lease.worker,retain:true,signal});
   if(result.worldDelta){
    const prior=current?.snapshot();
    if(!prior?.payload?.world||!sameToken(prior.token,result.baseToken)||slot!==data.slot)
     throw Object.assign(Error('顯示中的存檔與增量結果不同，請重新讀取。'),{code:'STALE'});
    result.record.payload.world=finishDraft(applyRecorded(beginDraft(prior.payload.world),result.worldDelta));
   }
   if(transactionWorker===lease){
    if(!result.transactionRetained||lease.invalidate||document.hidden)dropTransactionWorker();
    else lease.timer=setTimeout(()=>{if(transactionWorker===lease)dropTransactionWorker();},TRANSACTION_WORKER_IDLE_MS);
   }
   return result;
  }catch(error){
   if(transactionWorker===lease)dropTransactionWorker();
   throw error;
  }finally{lease.pending=false;}
 }
 if(writing&&!gameDevice.allowed())throw Object.assign(Error('請先轉回可遊玩的方向。'),{code:'DIRECTION'});
 if(writing){dropProjectionWorker();localSaveWrites++;}
 // A large notebook projection or portable export must not keep a
 // second full save session alive alongside the active transaction world.
 if(!worker&&(data.view||data.cacheRead||data.export)){
  if(transactionWorker?.pending)transactionWorker.invalidate=true;else dropTransactionWorker();
 }
 if(!worker&&!isolated&&(data.view||data.cacheRead||data.checkViewToken))return projectionRead(data);
 const controller=new AbortController();
 let notice=null;const cancel=()=>controller.abort(signal?.reason);
 signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 try{return await requestSaveWorker(worker?()=>worker:makeSaveWorker,
  {...data,storySourceBase:document.baseURI,changeClient},{retainOnSuccess:retain,signal:controller.signal,onWait(){
   notice=document.createElement('aside');notice.className='operation-status operation-status--waiting';
   notice.innerHTML='<p role="status">存檔工具仍在處理，尚未收到確認。</p>';
   const stop=document.createElement('button');stop.type='button';
   stop.textContent=writing?'停止等待並查看存檔':'停止等待';
   stop.addEventListener('click',event=>{
    event.stopPropagation();
    if(gameDevice.allowed()&&!resourceBlocked)controller.abort();
   });
   notice.append(stop);app.append(notice);
  }});}
 finally{
  if(writing&&!--localSaveWrites&&recheckView){
   // Let the caller install its newly committed snapshot first.
   recheckView=false;setTimeout(()=>void checkOpenView(),0);
  }
  signal?.removeEventListener('abort',cancel);notice?.remove();
 }
}
async function importInSaveWorker(target,incoming){
 dropTransactionWorker();dropProjectionWorker();
 const worker=makeSaveWorker();
 try{
  const {review}=await workerRead({slot:target,reviewImport:incoming},{worker,retain:true});
  if(!confirm(`匯入生涯 ${review.incoming.identity.careerId}？${review.replacing?'此槽已有存檔，將被覆蓋。':''}`))return;
  if(review.replacing&&!confirm('再次確認覆蓋原存檔？'))return;
  try{
   await workerRead({slot:target,reviewedImport:{id:review.reviewId,sha256:review.sourceSha256},expectedToken:review.token,confirmed:true},{worker});
  }catch(error){
   if(error.mayHaveCommitted&&(error.kind==='unknown'||error.kind==='aborted')){
    // Do not retry a possible commit or claim success. Re-read the disk menu.
    await showSlots();
    throw Error('未收到匯入結果確認，已重新查閱目前存檔；請確認後再操作。');
   }
   throw error;
  }
  await showSlots();
  deskDialog('存檔匯入成功',`<p role="status">存檔 ${target} 已成功匯入並保存。現在可以從存檔列表開啟。</p>`,
   'phase20-save-import-dialog',app.querySelector(`[data-action="load:${target}"]`));
 }finally{worker.terminate();}
}
const notebookPending=new Map(),notebookDisplayCache=createSessionProjectionCache({maxEntries:12});
async function notebookData(kind,studentId=null,termId=null){
 const opened=current,target=slot,snap=opened?.snapshot(),token=displayedToken??snap?.token,authority=snap?.authority;
 const cacheCtx={owner:opened,slot:target,token,authority};
 const key=JSON.stringify([target,token,kind,studentId,termId]);
 const cached=notebookDisplayCache.get(cacheCtx,key);
 const archivePeople=kind==='people'&&!!snap?.archive&&!!authority;
 if(cached!==undefined&&!archivePeople)return cached;
 const prior=notebookPending.get(key);
 if(prior?.opened===opened)return prior.reading;
 const note=document.createElement('p');note.className='operation-status';note.setAttribute('role','status');note.textContent='正在查閱保存紀錄…';document.querySelector('.game')?.append(note);storyBusy=true;const unlock=lockControls();
 // Even a compact archive cache hit must still check the live slot before display.
 const request=cached!==undefined
  ?{slot:target,checkViewToken:true,maintainReading:true,token,authority}
  :{slot:target,view:kind,studentId,termId,token,authority,archiveView:!!snap?.archive,packHistories:archivePeople};
 const entry={opened,reading:workerRead(request).then(({projection})=>{
  if(current!==opened)throw Object.assign(Error('查閱已關閉。'),{code:'READ_CLOSED'});
  if(cached!==undefined)return cached;
  notebookDisplayCache.set(cacheCtx,key,projection);
  return projection;
 })};
 notebookPending.set(key,entry);
 try{return await entry.reading;}
 finally{if(notebookPending.get(key)===entry)notebookPending.delete(key);note.remove();unlock();storyBusy=false;}
}
let teacherMetric=ABILITY_NAMES[0],teacherRange='semester';
function resetNotebook(){
 notebookDisplayCache.clear();
 notebookActionEpoch++;notebookTab='teacher';notebookScroll.clear();rosterScroll.clear();rosterOpen=true;teacherMetric=ABILITY_NAMES[0];teacherRange='semester';
 notebookPersonId=null;notebookPersonCategory='student';notebookPersonSearch='';rosterMode='cards';relationMetric='5-1';relationSort=false;
 classSummaryOptions={kind:'exams',termId:null,examKey:null};notebookAcademicStudent=null;notebookAcademicTerm=null;
 journalOptions=freshJournal();careerOptions={mode:'timeline',stageIndex:null,albumId:null};
}
function optionalDeskAllowed(){
 return screen==='game'&&current&&!currentArchive()&&!storyBusy&&!pVacationRunning&&!openingPage&&
  !app.querySelector('.overlay,[data-phase20-avg], [data-phase21d-narration], [data-p-career-auto], [data-p-career-loading], [data-tg-career-loading], .operation-status')&&
  !app.querySelector('main.game .story-view')&&!pendingSemesterReview(gameData());
}
function deskDialog(title,body,name,trigger){
 dialog(title,body);
 const layer=app.querySelector('.overlay:last-child'),section=layer?.querySelector('.dialog');
 if(!section)return;
 section.classList.add('phase20-sheet',name);
 returnDeskFocus=focusDeskDialog(section,{onClose:close,trigger});
}
async function paintNotebook({initial=false,trigger,prefetched=null}={}){
 const w=viewData(),keep=w,epoch=notebookActionEpoch,tab=notebookTab,owner=current;
 const read=(kind,studentId=null,termId=null)=>{
  const key=JSON.stringify([kind,studentId,termId]);
  if(prefetched?.has(key))return Promise.resolve(prefetched.get(key));
  return notebookData(kind,studentId,termId);
 };
 const teacher=notebookTab==='teacher'?await read('teacher'):null;
 const career=notebookTab==='career'?await read('career'):null;
 const academics=notebookTab==='academics'?await read('academics',notebookAcademicStudent,notebookAcademicTerm):null;
 const classSummary=notebookTab==='classSummary'?await read('classSummary'):null;
 const people=notebookTab==='people'?await read('people'):null;
 const events=notebookTab==='events'?await read('events'):null;
 if(!current||current!==owner||viewData()!==keep||epoch!==notebookActionEpoch||notebookTab!==tab||
  (!initial&&!app.querySelector('.overlay .notebook')))return;
 if(tab==='people'&&!isRosterCategory(notebookPersonCategory)){
  notebookPersonCategory='student';notebookPersonId=null;notebookPersonSearch='';
 }
 const {graduationStage,summer}=current.snapshot().payload;
 const state=careerSlotStage({completed:atCompletion(),graduationStage,summerNextId:summer?.next?.id});
 const html=renderPhase20Notebook({date:w.position.date,readonly:state.readOnly,careerStatus:graduationStage&&!state.readOnly?state.status:null,tab:notebookTab,teacher,teacherMetric,teacherRange,people,
  selectedPersonId:notebookPersonId,personCategory:notebookPersonCategory,personSearch:notebookPersonSearch,rosterMode,rosterOpen,relationMetric,relationSort,
  portrait:notebookStudentPortrait(w,people),events,journalOptions,academics,classSummary,classSummaryOptions,career,careerOptions});
 if(initial){
  deskDialog('筆記本',html,'phase20-notebook-desk',trigger);
  const content=app.querySelector('.phase20-notebook__content');if(content)content.scrollTop=notebookScroll.get(notebookTab)??0;
  restoreRoster(content?.querySelector('.notebook-person-list'));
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
let progressWriteBusy=false;
async function finishStoryAndContinue(world,request){
 const run={slot,cancelled:false,token:displayedToken};storyFinish=run;
 try{
  // An uncertain finish is reconciled by executeProgress but never chained
  // here. A confirmed finish always has its own durable revision and receipt.
  if(await executeProgress(request)!=='confirmed'||run.cancelled||slot!==run.slot||screen!=='game'||
     !current||document.hidden||!document.hasFocus()||checkingView||recheckView||
     resourceBlocked||!gameDevice.allowed()||openingPage||pendingDateReveal||
     document.querySelector('.overlay,.rescue-layer,.career-animation-layer,.calendar-reveal,[data-phase21d-narration],.game--active-dialogue')||
     !app.querySelector('[data-action="progress"]'))return;
  const updated=gameData(),state=updated.extensions['teacher-hell/world'],token=displayedToken;
  if(!run.token||token?.careerId!==run.token.careerId||token.attemptId!==run.token.attemptId||
     token.revision!==request.expectedRevision+1||state.revision!==token.revision||
     state.commits.at(-1)?.id!==request.id||
     updated.position.date!==world.position.date||updated.position.slotId!==world.position.slotId||
     state.plan.cursor!==runtimePlan(world).cursor)return;
  const next=nextProgression(updated,progressionOptions);
  const advance=sameDayStoryAdvance(updated.position,state.plan,runtimeCalendarDay(updated),next);
  // executeProgress captures the latest token and uses the original CAS.
  // No retry or second draw on a failed or missing acknowledgement.
  if(advance&&!appearanceOpportunity(updated))await executeProgress(advance);
 }finally{
  if(storyFinish===run)storyFinish=null;
  queueMicrotask(resumeBackgroundProgress);
 }
}
async function executeProgress(request,{automaticP=false,ordinary=false,firstReveal=false,vacationTask=null,appearance=false}={}){
 if(resourceBlocked||progressWriteBusy||!gameDevice.allowed()||!current||appearanceRun&&!appearance)return 'not-submitted';
 const owner=current,targetSlot=slot,token=displayedToken,previousWorld=gameData();
 const shouldReveal=firstReveal||requestedBoundary(previousWorld,request);
 const queueReveal=record=>{
  const world=record.payload.world;
  if(shouldReveal&&(firstReveal||world.position.date!==previousWorld.position.date))
   pendingDateReveal={key:revealKey(world),vacationTask};
 };
 const previous=previousWorld.extensions['teacher-hell/world'].history.findLast(h=>h.type==='annual-success'||h.type==='annual-failure')?.id??null;
 // The Worker keeps the existing slow/uncertain warning; normal sends are silent.
 const inheritedBusy=storyBusy;progressWriteBusy=true;storyBusy=true;const unlock=lockControls();
 try{
  const {record}=await workerRead({slot:targetSlot,request,expectedToken:token});
  if(owner!==current||slot!==targetSlot||screen!=='game')return 'not-submitted';
  if(!record?.payload?.world||record.token?.attemptId!==token?.attemptId||
      record.payload.world.extensions['teacher-hell/world'].revision!==request.expectedRevision+1)
   throw Object.assign(Error('尚未確認交易結果，請重新檢查存檔。'),{code:'UNKNOWN'});
  if(!appearance){panelMotion.noteCommit(previousWorld,record.payload.world);observeCommittedStory(previousWorld,record.payload.world,request);}
  current={snapshot:()=>record};
  if(appearance){refreshAppearanceRevision();return 'confirmed';}
  queueReveal(record);showGame();
  const latest=gameData().extensions['teacher-hell/world'].history.findLast(h=>h.type==='annual-success'||h.type==='annual-failure')?.id??null;
  if(failureResult(gameData())&&latest&&latest!==previous&&!isDirectCareer(gameData())&&!document.querySelector('.overlay'))showYearResult();
  return 'confirmed';
 }catch(error){
  if(error.code==='DIRECTION')return 'not-submitted';
  if(automaticP)pAutoFailure={requestId:request.id,message:error.message};
  if(ordinary)ordinaryFailure={attemptId:request.attemptId,message:error.message};
  if(owner===current&&slot===targetSlot&&screen==='game'){
   try{const {record}=await workerRead({slot:targetSlot});
    if(owner===current&&slot===targetSlot){
     current=record.payload?{snapshot:()=>record}:null;
     const state=record.payload?.world?.extensions['teacher-hell/world'];
     const committed=state?.commits.at(-1);
     // A missing ACK is only recovered when the issued command actually owns
     // the newest durable revision. Never resend the next-day command blindly.
     if(record.token?.attemptId===token?.attemptId&&state?.revision===request.expectedRevision+1&&committed?.id===request.id){
      if(ordinary)ordinaryFailure=null;
      if(automaticP)pAutoFailure=null;
      if(appearance){refreshAppearanceRevision();return 'confirmed';}
      panelMotion.noteCommit(previousWorld,record.payload.world);
      observeCommittedStory(previousWorld,record.payload.world,request);
      queueReveal(record);showGame();return 'confirmed';
     }
    }
   }catch{}
   if(current&&slot===targetSlot){if(appearance)refreshAppearanceRevision();else showGame();}else if(!current&&screen==='game')showHome();
  }
  throw error;
 }
 finally{
  unlock();progressWriteBusy=false;storyBusy=inheritedBusy;
  // The CAS/ACK reconciler, including its strict read-back, owns the view
  // until this point. A concurrent focus check must not discard its old token
  // merely because our own durable write already advanced the revision.
  queueMicrotask(()=>{
   if(recheckView){recheckView=false;void checkOpenView();}
   else resumeBackgroundProgress();
  });
 }
}
function showPendingReview(){
 if(!current||document.querySelector('.overlay')||failureResult(gameData())||careerResult(gameData()))return;
 const d=projectNotebookReviews(gameData());if(!d.pendingId)return;
 dialog('學期總結｜必須閱讀後才能繼續',renderNotebookReviews(d,d.pendingId,true));
 app.querySelector('.overlay .dialog')?.classList.add('phase20-review');
 showCareerMilestone(gameData(),{review:pendingSemesterReview(gameData())});
 animatePanelValues(app.querySelector('.overlay [data-panel-values]'),{fresh:panelMotion.take(gameData(),'review',d.pendingId),
  ready:()=>gameDevice.allowed()&&!document.hidden&&!app.querySelector('.career-animation-layer')});
}
async function acknowledgeReview(id){
 const w=gameData(),pending=pendingSemesterReview(w);
 if(!pending||pending.id!==id)throw new RangeError('No matching pending semester review');
 const runtime=w.extensions['teacher-hell/world'];
 await executeProgress({id:createId('operation',[w.identity.attemptId,'read-semester-review',id]),attemptId:w.identity.attemptId,expectedRevision:runtime.revision,actorId:w.identity.playerId,preconditions:[],operations:[{type:'read-semester-review',reviewId:id}]});
 close();showGame();
}
async function showCalendar(trigger){
 const archived=currentArchive(),w=viewData(),{startYear,calendarVersion}=archived?.calendar??w.extensions['teacher-hell/world'].plan;
 const journal=await notebookData('events');
 if(!current||viewData()!==w||(!archived&&!optionalDeskAllowed()))return;
 const seenSlotsByDate=archived?.calendar.seenSlotsByDate??{};
 if(!archived)for(const h of w.extensions['teacher-hell/world'].history){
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
 return before&&after?{...pending,changes:playerPanelChanges(before,after).map(row=>({...row,before:before[row.name],after:after[row.name]}))}:pending;
}
function showPanelSettlement(world){
 if(app.querySelector('.overlay'))return;
 const receipt=currentSettlementForDisplay(world);
 const content=renderPanelSettlement(receipt,{formal:true});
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
 animatePanelValues(layer.querySelector('[data-panel-values]'),{fresh:panelMotion.take(world,'settlement',receipt.receiptId),ready:()=>gameDevice.allowed()&&!document.hidden});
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
let rescueDismissed=null,rescueSupplyView=null,rescueAutoFor=null,rescueContinue=null;
const rescueKey=w=>[w.identity.careerId,w.identity.attemptId,w.position.date].join('/');
function cardDialog(title,html,kind){
 const old=app.querySelector('.rescue-layer');
 if(old){
  old.dataset.rescueKind=kind;
  const root=old.querySelector('.dialog');root.setAttribute('aria-label',title);
  root.querySelector('h2').textContent=title;
  old.querySelector('[data-rescue-body]').innerHTML=html;
  const copy=old.querySelector('.rescue-copy');if(copy)copy.scrollTop=copy.scrollHeight;
  old.querySelector('button:not([disabled])')?.focus({preventScroll:true});return;
 }
 dialog(title,`<div data-rescue-body>${html}</div>`);
 const layer=app.querySelector('.overlay:last-child'),root=layer.querySelector('.dialog');
 layer.classList.add('rescue-layer');layer.dataset.rescueKind=kind;
 root.classList.add('rescue-dialog');root.querySelector('[data-action="close"]').remove();
 app.querySelector('main').inert=true;
 const dock=document.querySelector('.music-dock');if(dock)dock.inert=true;
 focusDeskDialog(root,{onClose:()=>{if(['options','reminder'].includes(layer.dataset.rescueKind))void deferRescue().catch(error=>alert(error.message));}});
 root.querySelector('button:not([disabled])')?.focus({preventScroll:true});
}
function dismissRescue(){
 rescueDismissed=rescueKey(gameData());app.querySelector('.rescue-layer')?.remove();
 const main=app.querySelector('main');if(main)main.inert=false;
 const dock=document.querySelector('.music-dock');if(dock)dock.inert=false;
 app.querySelector('[data-action="rescue-open"]')?.focus({preventScroll:true});
}
async function deferRescue(){
 if(storyBusy)return;
 const w=gameData();rescueContinue=null;
 if(hasBalance21D(w)&&!rescueReminderDeferred(w)&&rescueCardOptions(w).length){
  await executeProgress(makeRescueRequest(w,'rescue-reminder-defer'));
  app.querySelector('[data-action="rescue-open"]')?.focus({preventScroll:true});
 }else dismissRescue();
}
function openRescue(w){
 const inv=rescueCardInventory(w);if(!inv||!isIntegratedDirectCareer(w))return;
 cardDialog('教師救命卡',renderRescueOptions(inv,w.numeric.evolution.world.teacherStates,rescueCardOptions(w),{recovery:hasBalance21D(w)?6:5}),'options');
}
function syncRescueDialogs(w){
 const inv=rescueCardInventory(w);
 if(!inv||app.querySelector('.overlay'))return;
 if(inv.pendingUse){cardDialog('使用救命卡',renderRescueUse(inv.pendingUse,{recovery:hasBalance21D(w)?6:5}),'use');return;}
 if(inv.supply.pending){
  const p=inv.supply.pending;
  if(rescueSupplyView?.id!==p.resultId)rescueSupplyView={id:p.resultId,lines:1,revealed:false};
  cardDialog('今日的小確幸',renderRescueSupply(p,rescueSupplyView),'supply');return;
 }
 if(rescueCardSupplyOpportunity(w)){
  const key=rescueKey(w)+'/'+w.extensions['teacher-hell/world'].revision;
  if(rescueAutoFor!==key){rescueAutoFor=key;setTimeout(()=>whilePlayable('rescue-supply',()=>{
   if(screen==='game'&&current&&gameData()===w&&!storyBusy&&!app.querySelector('.overlay')){
    executeProgress(makeRescueRequest(w,'rescue-supply-draw')).catch(error=>alert('補給未確認：'+error.message+'。可重新確認。'));
   }
  }),0);}
  return;
 }
 if(!rescueCardOptions(w).length){rescueContinue=null;return;}
 if(rescueContinue===rescueKey(w)){rescueContinue=null;openRescue(w);return;}
 if(hasBalance21D(w)){
  if(!rescueReminderDeferred(w))cardDialog('教師狀態提醒',renderRescueReminder(),'reminder');
 }else if(rescueDismissed!==rescueKey(w))openRescue(w);
}
function makeRescueRequest(w,type,parameters={}){
 const revision=w.extensions['teacher-hell/world'].revision;
 return {id:createId('operation',[w.identity.attemptId,type,String(revision)]),attemptId:w.identity.attemptId,
  actorId:w.identity.playerId,expectedRevision:revision,preconditions:[],calendarContext:{kind:'routine'},operations:[{type,...parameters}]};
}
async function actRescue(action){
 const w=gameData(),inv=rescueCardInventory(w);
 if(!inv)return;
 if(action==='rescue-open'||action==='rescue-select'){openRescue(w);return;}
 if(action==='rescue-dismiss'){await deferRescue();return;}
 if(action==='rescue-next'||action==='rescue-reveal'){
  if(!inv.supply.pending||rescueSupplyView?.id!==inv.supply.pending.resultId)return;
  if(action==='rescue-reveal'){rescueSupplyView.revealed=true;rescueSupplyView.lines=1;}
  else rescueSupplyView.lines++;
  cardDialog('今日的小確幸',renderRescueSupply(inv.supply.pending,rescueSupplyView),'supply');return;
 }
 const [type,state]=action.split(':');
 if(type==='rescue-use'){
  rescueDismissed=null;
  await executeProgress(makeRescueRequest(w,'rescue-card-use',{state}));return;
 }
 if(type==='rescue-supply-draw'){await executeProgress(makeRescueRequest(w,type));return;}
 if(type==='rescue-card-ack'||type==='rescue-supply-ack'){
  const pending=type==='rescue-card-ack'?inv.pendingUse:inv.supply.pending;
  if(pending){
   if(type==='rescue-card-ack')rescueContinue=rescueKey(w);
   await executeProgress(makeRescueRequest(w,type,{resultId:pending.resultId}));
  }
 }
}
function close(){if(app.querySelector('.rescue-layer')){if(app.querySelector('[data-rescue-kind="options"],[data-rescue-kind="reminder"]'))void deferRescue().catch(error=>alert(error.message));return;}clearRosterArt();if(app.querySelector('[data-panel-settlement]'))return;if(current&&!currentArchive()&&!failureResult(gameData())&&!careerResult(gameData())&&pendingSemesterReview(gameData())&&document.querySelector('.overlay .notebook-reviews'))return;const layer=document.querySelector('.overlay'),wasCalendar=layer?.querySelector('.career-calendar'),wasVacation=layer?.querySelector('[data-vacation-summary]');
 const topic=layer?.querySelector('.phase20-notebook');if(topic){notebookActionEpoch++;notebookScroll.set(topic.dataset.notebookTopic,topic.querySelector('.phase20-notebook__content')?.scrollTop??0);rememberRoster(topic.querySelector('.notebook-person-list'));}
 layer?.remove();const recover=returnDeskFocus;returnDeskFocus=null;recover?.();
 if(screen==='game'&&current&&(wasVacation||app.querySelector('[data-tg-career-loading],[data-story-title-covered]')))showGame();
 if(wasCalendar)app.querySelector('[data-action=calendar]')?.focus();
 resumeBackgroundProgress();}
async function submitSummerNode(nodeId){
 const target=slot,owner=gameData(),expectedToken=displayedToken,completionId=careerResult(owner)?.id;
 if(!completionId||!expectedToken)return;
 const stillEnding=endingPlayback;
 await storageAction(nodeId==='seal'?'正在封存完整生涯…':'正在確認並保存正式升學紀錄…',()=>checkedSlotWrite({
  slot:target,check:{kind:'summer',completionId,nodeId,expectedToken},
  command:{slot:target,summerAdvance:nodeId,expectedToken},
  accept(record){
   if(!record?.payload||record.token?.careerId!==expectedToken.careerId||record.token.attemptId!==expectedToken.attemptId)throw Error('升學存檔識別未確認');
   if(nodeId==='seal'){
    if(record.payload.graduationStage!=='sealed')throw Error('完整生涯尚未封存');
    storeEndingBookmark(preferenceStorage(),completionId,null);endingPlayback=null;
   }
   current={snapshot:()=>record};showGame();
   if(nodeId==='seal')delayForCareerAnimation(gameData(),careerUiAnimation(gameData(),'C17',completionId,{important:true}),()=>{});
  },
  restore(record){
   if(!record?.payload)throw Error('找不到原升學存檔');
   current={snapshot:()=>record};endingPlayback=stillEnding;showGame();
  }
 }));
}
async function act(action,el){if(action==='skip-date-reveal'){if(!resourceBlocked&&gameDevice.allowed()&&!checkingView&&!recheckView)finishDateReveal();return;}if(resourceBlocked||!gameDevice.allowed()||currentArchive()&&!allowsArchivedSlotAction(action))return;if(action.startsWith('rescue-')){await actRescue(action);return;}if(action==='phase20-retry'){await retryFailedYear();return;}if(action==='panel-settlement-close'){await closePanelSettlement();return;}if(action==='outside'){if(el.classList.contains('overlay'))close();return;}if(action==='close'){close();return;}if(action==='home'){showHome();return;}if(action==='slots'){await showSlots();return;}if(action==='continue'){for(let i=1;i<=3;i++){const s=await workerRead({slot:i,summary:true});if(s.summary){await load(i);return;}}await showSlots();return;}if(action==='help'){
 const returnTo=app.querySelector('.phase20-menu')?app.querySelector('[data-action="menu"]'):el;
 if(app.querySelector('.phase20-menu'))close();
 if(app.querySelector('.overlay'))return;
 deskDialog('導師生涯指南','<div data-career-guide-host></div>','phase20-guide-dialog',returnTo);
 app.querySelector('.phase20-guide-dialog')?.classList.add('phase20-guide-desk');
 mountCareerGuide(app.querySelector('[data-career-guide-host]'),0);return;
}if(action==='settings'){
 const returnTo=screen==='game'&&app.querySelector('.phase20-menu')?app.querySelector('[data-action="menu"]'):el;
 if(app.querySelector('.phase20-menu'))close();
 deskDialog('遊戲設定',renderPlayerSettings(document.documentElement.dataset.avgTextSize)+
  '<p><label><input type="checkbox" data-student-appearance-auto '+(appearanceAuto()?'checked':'')+'> 自動播放學生剪影</label></p><p><label><input type="checkbox" data-career-daily-animation '+(dailyAnimationEnabled()?'checked':'')+'> 播放隨機日常動畫</label></p><div data-resource-settings hidden></div>','phase20-settings-dialog',returnTo);
 mountStudioEntry(app.querySelector('.phase20-settings-dialog'));
 void mountPlayerResourceSettings(app.querySelector('[data-resource-settings]')).catch(()=>{});
 music.sync();return;
}
if(action.startsWith('routine:')){
 const w=gameData(),activity=action.slice('routine:'.length);
 // Re-check the displayed choice against the same live progression controller.
 const next=nextProgression(w,progressionOptions);
 if(!visibleRoutineChoices(runtimeCalendarDay(w),routineChoices(next,w.position.slotId,tgCareerProgress(w,true).zeroLine)).some(([id])=>id===activity))return;
 const request=nextProgression(w,{...progressionOptions,activity}).request;
 await executeProgress(finishAtBoundary(w,runtimeCalendarDay(w),request));return;
}
if(action==='p-vacation-open'){
 dialog('假期週快轉',renderVacationPlanner());return;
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
if(action==='retry-ordinary'){
 if(storyBusy||!current)return;
 const owner=current,target=slot;
 await checkOpenView();
 if(current===owner&&slot===target&&!checkingView){ordinaryFailure=null;showGame();}
 return;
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
if(cmd==='recover-import'){if(screen==='slots')selectRecoveryBackup(Number(arg));return;}
if(cmd==='save-write-check'){
 const pending=unconfirmedSlotWrite;
 if(screen==='save-recovery'&&pending)await storageAction('正在讀取既有存檔…',()=>reconcileSlotWrite(pending));
 return;
}
if(cmd==='career-guide-chapter'){
 const host=app.querySelector('[data-career-guide-host]');
 if(host&&/^\d+$/.test(arg))mountCareerGuide(host,Number(arg),{focus:true});
 return;
}if(cmd==='new'){draftStart(Number(arg));return;}if(cmd==='load'){await load(Number(arg));return;}if(cmd==='difficulty'){if(arg&&Object.hasOwn(labels,arg)){if(draft.difficulty!==arg)draft.abilityDraft=rerollDirectAbilityDraft(draft.abilityDraft,arg);draft.difficulty=arg;proposal=null;showDifficulty();}else showDifficulty();return;}if(cmd==='teacher'){try{makeTeacherProfile(draft.surname,draft.givenName);}catch(e){alert(e.message);return;}await showTeacher();return;}if(cmd==='reroll'){if(screen==='teacher'&&draft){draft.abilityDraft=rerollDirectAbilityDraft(draft.abilityDraft);proposal=null;await showTeacher();}return;}if(cmd==='subjects'){showSubjects();return;}if(cmd==='subject'){draft.subject=arg;proposal=null;showSubjects();return;}if(cmd==='review'){await showReview();return;}if(cmd==='create'){await create();return;}if(cmd==='opening-next'){openingPage=openingPage===1?2:0;if(!openingPage)pendingDateReveal={key:revealKey(gameData())};showGame();return;}if(cmd==='ceremony-page'){ceremonyPage=Math.max(0,ceremonyPage+Number(arg));showGame();return;}if(cmd==='p23-roll'){
 if(!p23ScreenAllowed()||!el.isConnected||openingPage||pendingDateReveal||
    typeof document.privateTimeAsset!=='function'||
    app.querySelector('.overlay,.rescue-layer,.calendar-reveal,[data-story-title-reveal],.game--active-dialogue'))return;
 const w=gameData();
 if(!canRollPrivateTime(w))return;
 // Unlock the SFX graph inside the actual gesture, not after the Worker.
 privateTimeFlow.unlock();
 await executeProgress(privateTimeRequest(w,'p23-roll'));
 return;
}if(cmd==='confirm-time-boundary'){
 if(!current||screen!=='game'||storyBusy||progressWriteBusy||checkingView||recheckView||document.hidden||
    !el.isConnected||app.querySelector('.overlay,.career-animation-layer,.calendar-reveal'))return;
 const w=gameData(),inv=rescueCardInventory(w);
 if(inv?.pendingUse||inv?.supply.pending||rescueCardSupplyOpportunity(w)||pendingPanelSettlement(w))return;
 const vacationTask=runtimePlan(w).vacation?.id??null,ownerSlot=slot;
 let next=vacationTask?nextVacationOperation(w):nextProgression(w,progressionOptions);
 const day=runtimeCalendarDay(w);
 if(p2DepartureBoundary(w,next,day)){
  // The player chose daily departure instead of configuring a fast-forward.
  // Complete this same slot first; a newly uncovered stop always wins.
  if(await executeProgress(finishAtBoundary(w,day,next.request))!=='confirmed'||!current||slot!==ownerSlot||
     screen!=='game'||document.hidden||!document.hasFocus()||!gameDevice.allowed()||checkingView||recheckView)return;
  const updated=gameData(),r=rescueCardInventory(updated);
  if(updated.identity.attemptId!==w.identity.attemptId||updated.position.date!==w.position.date||
     updated.position.slotId!==w.position.slotId||r?.pendingUse||r?.supply.pending||rescueCardSupplyOpportunity(updated)||
     pendingPanelSettlement(updated)||app.querySelector('.overlay,.rescue-layer,.calendar-reveal,[data-story-title-reveal]'))return;
  if(maybeStudentAppearance())return;
  next=nextProgression(updated,progressionOptions);
 }
 if(next.status!==(vacationTask?'advance':'action')||next.request?.operations.length!==1||
    next.request.operations[0].type!=='advance-time'||!requestedBoundary(gameData(),next.request))return;
 if(await executeProgress(next.request,{vacationTask})==='confirmed'&&vacationTask&&!pendingDateReveal)
  showVacationSummary(vacationTask,slot);
 return;
}if(cmd==='progress'){
 if(storyFinish||progressWriteBusy||storyBusy||!current||screen!=='game'||!el.isConnected)return;
 const w=gameData(),next=nextProgression(w,progressionOptions),day=runtimeCalendarDay(w);
 if(next.request?.operations[0].type==='advance-time'&&requestedBoundary(w,next.request,day))return;
 const step=ordinaryStep(w,next,day);
 if(step&&!(step.scene&&el.hasAttribute('data-p5-background-fallback')&&
    !app.querySelector('[data-p5-transition]')))return;
 if(next.status==='action'&&allowsRoutineButton(day,next.request)){
  const request=finishAtBoundary(w,day,next.request);
  if(next.request.operations.length===1&&next.request.operations[0].type==='finish-slot'&&
     ['TG','P1','P3','P4','P5'].includes(pDay(w.position.date).category)&&
     !runtimePlan(w).vacation&&day.kind!=='aftercare'&&
     (pCareerConsumesSlot(w)||tgCareerProgress(w,true).consumed))
   await finishStoryAndContinue(w,request);
  else await executeProgress(request);
 }
 else showGame();
 return;
}if(cmd==='completion-details'){
 if(!current||!careerResult(gameData())||app.querySelector('.overlay'))return;
 notebookTab='career';careerOptions={...careerOptions,mode:'rating'};
 const w=viewData(),resume=()=>paintNotebook({initial:true,trigger:el}),record=current.snapshot().payload;
 if(record.graduationStage==='sealed'&&delayForCareerAnimation(w,careerUiAnimation(w,'C16','completed-entry',{important:true}),resume))return;
 if(!delayForCareerAnimation(w,exposedCareerRatingAnimation(w),resume))await resume();
 return;
}if(cmd==='summer-advance'){
 if(arg==='seal'||!current||!careerResult(gameData())||current.snapshot().payload.summer?.next?.id!==arg)return;
 const node=current.snapshot().payload.summer.next,w=gameData(),resume=async()=>{
  if(gameData()===w&&current.snapshot().payload.summer?.next?.id===arg)await submitSummerNode(arg);
 };
 // The movie is optional presentation only; its continuation re-enters
 // the same already-selected legal operation with normal Worker/CAS guards.
 let exam=null;
 try{exam=careerSummerExamAnimation(w,node);}catch(error){console.warn('無法確認分科動畫條件',error);}
 if(!delayForCareerAnimation(w,exam,resume))await resume();
 return;
}if(cmd==='ending-seal'){
 if(!current||endingPlayback?.sequence.pages[endingPlayback.page]?.act!=='rating'||
  current.snapshot().payload.summer?.next?.id!=='seal')return;
 await submitSummerNode('seal');
 return;
}if(cmd==='ending-open'){
 if(!current||app.querySelector('.overlay'))return;
 const owner=current,unlock=lockControls();
 try{
  const raw=await notebookData('ending');
  if(!raw||owner!==current||endingPlayback)return;
  const {summer}=current.snapshot().payload,sequence=withEndingAfterword(raw,summer);
  const bookmark=readEndingBookmark(preferenceStorage(),sequence.completionId);
  endingPlayback={sequence,page:bookmark.page<sequence.pages.length?bookmark.page:0,replay:bookmark.read,
   context:{summer,completion:currentArchive()?.completion??readCareerCompletion(gameData()),programmeName:careerProgrammeLabel}};
  showGame();
 }finally{unlock();}
 return;
}if(cmd==='ending-close'){
 if(endingPlayback){endingPlayback=null;showGame();app.querySelector('[data-action="ending-open"]')?.focus();}
 return;
}if(cmd==='panel'){
 if(!optionalDeskAllowed()&&!currentArchive())return;
 notebookTab='teacher';await paintNotebook({initial:true,trigger:el});return;
}if(['teacher-metric','teacher-range'].includes(cmd)){
 if(!document.querySelector('.teacher-record'))return;
 if(cmd==='teacher-metric'&&[...ABILITY_NAMES,...STATE_NAMES].includes(arg))teacherMetric=arg;
 if(cmd==='teacher-range'&&Object.hasOwn(TEACHER_RANGES,arg))teacherRange=arg;
 await paintNotebook();return;
}if(cmd==='calendar'&&(optionalDeskAllowed()||currentArchive()&&!app.querySelector('.overlay'))){await showCalendar(el);return;}
 if(cmd==='calendar-journal'){
  const link=app.querySelector('.career-calendar__journal');
  if(!link||link.dataset.action!==action||!current||arg>viewData().position.date)return;
  const trigger=app.querySelector('[data-action="calendar"]');close();
  notebookTab='events';journalOptions={...freshJournal(),date:arg,month:arg.slice(0,7)};
  await paintNotebook({initial:true,trigger});return;
 }if(cmd==='review-open'){document.querySelectorAll('.overlay').forEach(node=>node.remove());showPendingReview();return;}if(cmd==='review-ack'){await acknowledgeReview(arg);return;}
if(cmd==='year-result'){if(!current||!failureResult(gameData()))return;document.querySelector('.overlay')?.remove();showYearResult();return;}
if(cmd==='year-result-page'){
 if(!document.querySelector('.overlay .year-result'))return;
 const page=Number(arg);if(!Number.isInteger(page)||page<0||page>3)return;
 const result=projectYearResult(gameData());if(!result)return;
 yearResultPage=page;document.querySelector('.overlay .year-result').outerHTML=renderYearResult(result,page);return;
}
if(cmd==='year-retry'){if(!document.querySelector('.overlay .year-result'))return;await retryFailedYear();return;}
if(cmd==='notebook'){
 if(optionalDeskAllowed()||atCompletion()&&!app.querySelector('.overlay')){
  const w=viewData(),resume=()=>paintNotebook({initial:true,trigger:el});
  if(!delayForCareerAnimation(w,careerUiAnimation(w,'C10',w.position.statisticsPeriodId),resume))await resume();
 }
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
if(cmd==='notebook-roster-toggle'){
 const root=app.querySelector('.overlay .phase20-roster');
 if(root&&notebookTab==='people')setRosterOpen(root,!root.hasAttribute('data-roster-open'));
 return;
}
if(['notebook-person-event','notebook-clear-event-filter','notebook-career-mode','notebook-career-stage','notebook-album-person','notebook-log-mode','notebook-log-date','notebook-log-month','notebook-log-page','notebook-known-person','notebook-roster-mode','notebook-relation-metric','notebook-relation-sort','notebook-academic-from-person','notebook-summary-kind','notebook-summary-term','notebook-summary-exam','notebook-events-from-person','notebook-tab','notebook-person','notebook-person-category','notebook-academic-student','notebook-academic-term'].includes(cmd)){
 if(!current||!document.querySelector('.overlay .notebook'))return;
 const w=viewData();
 const existingOverlay=app.querySelector('.overlay .notebook'),opened=current,activeSlot=slot,epoch=++notebookActionEpoch;
 const stillOpen=()=>current===opened&&slot===activeSlot&&viewData()===w&&existingOverlay?.isConnected&&epoch===notebookActionEpoch;
 const resume=()=>{if(stillOpen())return act(action,el);};
 const period=w.position.statisticsPeriodId;
 const prefetched=new Map();
 const fetchNotebook=(kind,studentId=null,termId=null)=>{
  const key=JSON.stringify([kind,studentId,termId]);
  if(prefetched.has(key))return Promise.resolve(prefetched.get(key));
  return notebookData(kind,studentId,termId).then(data=>{prefetched.set(key,data);return data;});
 };
 let postAnimation=null;
 if(cmd==='notebook-tab'&&arg==='events'&&notebookTab!==arg&&(await fetchNotebook('events')).entries.length){
  if(current&&viewData()===w&&existingOverlay.isConnected&&
   delayForCareerAnimation(w,careerUiAnimation(w,'C13',period),resume))return;
 }
 if(cmd==='notebook-tab'&&arg==='academics'&&notebookTab!==arg){
  const data=await fetchNotebook('academics',notebookAcademicStudent,notebookAcademicTerm);
  if(data?.published?.exams?.length&&current&&viewData()===w&&existingOverlay.isConnected&&
   delayForCareerAnimation(w,careerUiAnimation(w,'C12',period),resume))return;
 }
 if((cmd==='notebook-career-mode'&&['album','timeline','rating'].includes(arg)&&careerOptions.mode!==arg)||
   (cmd==='notebook-tab'&&arg==='career'&&notebookTab!==arg&&careerOptions.mode==='timeline')){
  const data=await fetchNotebook('career');
  if(current&&viewData()===w&&existingOverlay.isConnected){
   if(arg==='album'&&data?.album?.length)postAnimation=careerUiAnimation(w,'C15','archived-album',{important:true});
   if((arg==='timeline'||arg==='career')&&data?.stage?.readOnly&&data.stages.some(row=>row.status==='已完成'))
    postAnimation=careerUiAnimation(w,'C20','archived-timeline',{important:true});
   if(arg==='rating'&&data?.terminal?.grade)postAnimation=exposedCareerRatingAnimation(w);
   if(delayForCareerAnimation(w,postAnimation,resume))return;
  }
 }
 if(cmd==='notebook-career-stage'&&/^[0-5]$/.test(arg)){
  const data=await fetchNotebook('career');
  const stage=data?.stages[Number(arg)];
  if(stage?.status==='已完成'&&current&&viewData()===w&&existingOverlay.isConnected&&
   delayForCareerAnimation(w,careerUiAnimation(w,'C14','review-'+arg),resume))return;
 }
 if(cmd==='notebook-tab'){
  if(!PHASE20_TABS.some(([id])=>id===arg))return;
  notebookTab=arg;
 }
 if(cmd==='notebook-career-mode'&&['timeline','rating','album'].includes(arg))careerOptions={...careerOptions,mode:arg};
 if(cmd==='notebook-career-stage'&&/^[0-5]$/.test(arg))careerOptions={...careerOptions,stageIndex:Number(arg)};
 if(cmd==='notebook-album-person'){
  const career=await fetchNotebook('career');
  if(!career.album?.some(row=>row.id===arg))return;
  careerOptions={...careerOptions,albumId:careerOptions.albumId===arg?null:arg};
 }
 if(cmd==='notebook-log-mode'&&['time','calendar'].includes(arg))journalOptions={...journalOptions,mode:arg};
 if(cmd==='notebook-log-date')journalOptions={...journalOptions,date:arg,month:arg.slice(0,7),eventKey:'',page:1};
 if(cmd==='notebook-log-month')journalOptions={...journalOptions,date:'',month:arg,eventKey:'',page:1};
 if(cmd==='notebook-log-page')journalOptions={...journalOptions,page:Number(arg)};
 if(cmd==='notebook-known-person'){
  const target=knownPersonDestination(await fetchNotebook('people'),arg);
  if(!target||!stillOpen())return;
  // Other known actors remain in the journal, without opening a hidden roster.
  if(target.tab==='events'){
   notebookTab='events';journalOptions={...freshJournal(),personId:target.id};
  }else{
   notebookTab='people';notebookPersonId=target.id;notebookPersonCategory=target.category;notebookPersonSearch='';rosterOpen=false;
  }
 }
 if(cmd==='notebook-roster-mode'){
  if(notebookTab!=='people'||!['list','cards'].includes(arg)||rosterMode===arg)return;
  const available=await fetchNotebook('people');
  if(!stillOpen())return;
  const list=existingOverlay.querySelector('.notebook-person-list');
  if(!list||!isRosterCategory(notebookPersonCategory))return;
  rememberRoster(list);rosterMode=arg;
  list.innerHTML=renderRosterLists(available,{selectedId:notebookPersonId,category:notebookPersonCategory,search:notebookPersonSearch,mode:arg});
  for(const button of existingOverlay.querySelectorAll('[data-action^="notebook-roster-mode:"]'))
   button.setAttribute('aria-pressed',String(button.dataset.action===action));
  restoreRoster(list);
  connectRosterArt({includeDetail:false});
  return;
 }
 if(cmd==='notebook-relation-metric'&&Object.hasOwn(RELATION_LABELS,arg))relationMetric=arg;
 if(cmd==='notebook-relation-sort')relationSort=!relationSort;
 if(cmd==='notebook-academic-from-person'){
  // Include former students only through the register’s published history.
  const academic=await notebookData('classSummary');
  if(!academic.students.some(row=>row.id===arg))throw new RangeError('這位學生尚無可查閱的班級成績。');
  notebookTab='academics';notebookAcademicStudent=arg;notebookAcademicTerm=null;
 }
 if(cmd==='notebook-events-from-person'||cmd==='notebook-person-event'){
  const personId=cmd==='notebook-person-event'?notebookPersonId:arg;
  const person=(await fetchNotebook('people')).people.find(p=>p.id===personId);
  if(!person||!stillOpen())return;
  if(cmd==='notebook-person-event'&&!person.recentKnown?.some(row=>row.eventKey===arg))return;
  notebookTab='events';journalOptions={...freshJournal(),personId,eventKey:cmd==='notebook-person-event'?arg:''};
 }
 if(cmd==='notebook-clear-event-filter')journalOptions={...journalOptions,eventKey:'',page:1};
 if(cmd==='notebook-person-category'){
   if(notebookTab!=='people'||!isRosterCategory(arg)||arg===notebookPersonCategory)return;
   notebookPersonCategory=arg;notebookPersonId=null;notebookPersonSearch='';rosterOpen=true;
  }
 let personInPlace=false;
  if(cmd==='notebook-person'){
  if(notebookTab!=='people')return;
  const active=document.activeElement;
  const available=await fetchNotebook('people');
  const target=available.people.find(p=>p.id===arg);
  if(!stillOpen())return;
  if(!target)throw new RangeError('Unknown notebook person');
  if(!isRosterCategory(target.kind))return;
  const sameRoster=rosterPeople(available,{category:notebookPersonCategory,search:notebookPersonSearch}).ordered.some(p=>p.id===arg);
  // A relation link may point outside the current category or search results.
  if(!sameRoster)notebookPersonSearch='';
  notebookPersonCategory=target.kind;
  notebookPersonId=arg;
  const rosterRoot=app.querySelector('.overlay .notebook .notebook-people');
  const details=sameRoster?rosterRoot?.querySelector('.notebook-person-details'):null;
  if(details&&current&&viewData()===w){
   const targetAction='notebook-person:'+arg;
   for(const btn of rosterRoot.querySelectorAll('[data-action^="notebook-person:"]'))
    btn.setAttribute('aria-pressed',String(btn.dataset.action===targetAction));
   for(const card of rosterRoot.querySelectorAll('.roster-identity-card'))
    card.toggleAttribute('data-selected',card.querySelector('[data-action]')?.dataset.action===targetAction);
   details.innerHTML=renderPhase20PersonDetails(available,{selectedId:notebookPersonId,portrait:notebookStudentPortrait(w,available),metric:relationMetric});
   details.scrollTop=0;
   const figure=details.querySelector('.notebook-student-portrait:not([hidden])');
   if(figure)void mountStoryPortraits(figure);
   if(narrowRoster()&&rosterOpen)setRosterOpen(rosterRoot,false);
   const nav=rosterRoot.querySelector('[data-person-navigation]');
   const step=active?.dataset.personStep??el?.dataset.personStep;
   if(nav)nav.innerHTML=renderPersonNavigation(available,{selectedId:arg,category:notebookPersonCategory,search:notebookPersonSearch,open:rosterOpen});
   if(step) (nav?.querySelector('[data-person-step="'+step+'"]:not([disabled])')??nav?.querySelector('[data-person-current]'))?.focus({preventScroll:true});
   else if(narrowRoster()||!active?.isConnected)nav?.querySelector('[data-person-current]')?.focus({preventScroll:true});
   else if(active.matches('button')&&rosterRoot.contains(active)&&document.activeElement===document.body)active.focus({preventScroll:true});
   personInPlace=true;
  }
 }
 if(cmd==='notebook-summary-kind'&&['exams','semester','gsat','ast','admissions'].includes(arg))classSummaryOptions={...classSummaryOptions,kind:arg};
 if(cmd==='notebook-summary-term')classSummaryOptions={...classSummaryOptions,termId:arg,examKey:null};
 if(cmd==='notebook-summary-exam')classSummaryOptions={...classSummaryOptions,examKey:arg};
 if(cmd==='notebook-academic-student'||cmd==='notebook-academic-term'){
  if(!['academics','classSummary'].includes(notebookTab))return;
  if(cmd==='notebook-academic-student'){
   const available=await fetchNotebook(notebookTab==='classSummary'?'classSummary':'academics',notebookTab==='academics'?notebookAcademicStudent:null);
   if(!available.students.some(s=>s.id===arg))throw new RangeError('Unknown academic student');
   notebookTab='academics';notebookAcademicStudent=arg;notebookAcademicTerm=null;
  }else{
   const available=await fetchNotebook('academics',notebookAcademicStudent);
   if(!available.terms.some(t=>t.id===arg))throw new RangeError('Unknown academic term');
   notebookAcademicTerm=arg;
  }
 }
 if(cmd==='notebook-person'&&!personInPlace&&narrowRoster())rosterOpen=false;
 if(!personInPlace)await paintNotebook({prefetched});
 if(epoch!==notebookActionEpoch||current!==opened||slot!==activeSlot)return;
 if(cmd==='notebook-tab')app.querySelector('[data-action="notebook-tab:'+notebookTab+'"]')?.focus({preventScroll:true});
 if(cmd==='notebook-known-person'&&notebookTab==='events'){
  app.querySelector('.overlay select[data-journal-filter="person"]')?.focus({preventScroll:true});
 }
 if((cmd==='notebook-known-person'&&notebookTab==='people')||(cmd==='notebook-person'&&narrowRoster())){
  const panel=app.querySelector('.overlay .phase20-notebook__content');
  if(panel)panel.scrollTop=0;
  if(!el?.dataset.personStep)panel?.querySelector('[data-person-current]')?.focus({preventScroll:true});
 }

 if(cmd.startsWith('notebook-summary-'))[...app.querySelectorAll('button[data-action]')].find(b=>b.dataset.action===action)?.focus({preventScroll:true});
 if(cmd==='notebook-album-person'){
  const figure=app.querySelector('.phase20-album-preview');
  if(figure){void mountStoryPortraits(figure);figure.scrollIntoView({block:'nearest'});}
 }
 return;}if(cmd==='menu'){
 if(!optionalDeskAllowed()&&!(current&&careerResult(gameData())&&!app.querySelector('.overlay')))return;
 const opened=viewData(),token=displayedToken;
 let summary=null,savedToken=null,failed=false;
 try{const record=await workerRead({slot,summary:true});summary=record.summary;savedToken=record.token;}catch{failed=true;}
 if(!current||viewData()!==opened||app.querySelector('.overlay'))return;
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
if(cmd==='export'||cmd==='export-gzip'){
 const gzip=cmd==='export-gzip';
 await storageAction('正在驗證並匯出完整存檔…',async()=>{
  const reply=await workerRead({slot:Number(arg),export:gzip?'gzip':'json'});
  // workerRead terminates the dedicated export worker before resolving.
  // An intermediate gzip Blob is never downloaded under a JSON filename.
  const blob=reply.stagedJSON?await stagedJSONDownload(reply.blob):reply.blob;
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`teacher-hell-slot-${arg}.json${gzip?'.gz':''}`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 return;
}
if(cmd==='import'){const input=document.createElement('input');input.type='file';input.accept=BACKUP_ACCEPT;input.onchange=async()=>{try{if(!input.files.length)return;await storageAction('正在驗證匯入存檔…',()=>importInSaveWorker(Number(arg),input.files[0]));}catch(e){alert(`匯入失敗：${e.message}`);}};input.click();}}

app.addEventListener('keydown',event=>{
 if(!gameDevice.allowed())return;
 handleNotebookTabKey(event,app.querySelector('.overlay .notebook'));
});
app.addEventListener('change',event=>{
 const field=event.target;
 if(field.matches('[data-student-appearance-auto]')){
  try{preferenceStorage()?.setItem(APPEARANCE_AUTO_KEY,String(field.checked));}catch{}
  appearanceRun?.view?.setAuto(field.checked);
 }else if(field.matches('[data-career-daily-animation]')){
  try{preferenceStorage()?.setItem(DAILY_ANIMATION_KEY,String(field.checked));}catch{}
 }
 else if(field.matches('[data-avg-text-size]'))setAvgTextSize(document.documentElement,field.value,preferenceStorage());
 else if(field.matches('[data-journal-filter]')){
  const prop=({term:'termFilter',person:'personId'})[field.dataset.journalFilter]??field.dataset.journalFilter;
  if(['date','termFilter','personId','search'].includes(prop)){
   journalOptions={...journalOptions,[prop]:field.value,eventKey:'',page:1};
   if(prop==='date'&&field.value)journalOptions.month=field.value.slice(0,7);
   void act('notebook-log-page:1').catch(error=>alert(error.message));
  }
 }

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
 if(kind==='people'){notebookActionEpoch++;notebookPersonSearch=field.value;}
 else return;
 try{
  await paintNotebook();
 }catch(error){alert('查詢失敗：'+error.message);}
});
app.addEventListener('click',async event=>{
 if(animationReturn||app.querySelector('[data-story-title-reveal]')&&
    !event.target.closest('.music-dock,.overlay,.rescue-layer')){event.preventDefault();return;}
 if(resourceBlocked||!gameDevice.allowed())return;
 const heat=event.target.closest('.roster-heat > summary')?.parentElement;
 if(heat&&!heat.open&&current&&screen==='game'){
  const w=viewData(),selection=careerUiAnimation(w,'C11',w.position.statisticsPeriodId,{title:'班級關係熱力圖'});
  if(delayForCareerAnimation(w,selection,()=>{if(heat.isConnected)heat.open=true;})){
   event.preventDefault();return;
  }
 }
 const chartPoint=event.target.closest('[data-chart-point]');
 if(chartPoint){
  const value=chartPoint.closest('figure')?.querySelector('.phase20-chart__point');
  if(value){value.textContent=chartPoint.dataset.chartPoint;value.hidden=false;}
  return;
 }
 if(appearanceRun&&event.target.closest('main.game .story,main.game .states'))return;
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
    if(endingPlayback&&app.querySelector('[data-phase22-ending]')){await turnEndingPage(action);return;}
    if(currentArchive())return;
    const w=gameData();
    if(app.querySelector('[data-phase21d-narration]')){
     const pending=pendingPhase21dNarration(w);
     if(pending&&['previous','next','finish'].includes(action))
      await executeProgress(makeRescueRequest(w,'phase21d-narration-page',
       {sourceId:pending.sourceId,page:pending.page+(action==='previous'?-1:1)}),
       {firstReveal:pending.kind==='opening'&&action==='finish'});
     return;
    }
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
     const replayRoot=(control??safeSurface)?.closest('[data-p-career-replay]');
     if(!replayRoot?.isConnected||!app.contains(replayRoot))return;
     const next=pAvgAction(pCareerReplay,action,record.pageCount);
     // A completed-story replay never sends a transaction. End it before
     // rendering so the current saved world supplies the normal controls.
     pCareerReplay=next.ended?null:{...pCareerReplay,...next};
     showGame();return;
    }
    if(!view&&!record)throw Error('沒有可操作的正式劇情');
    const request=record?makePCareerStoryRequest(w,record,action):makeStoryRequest(w,view.eventId,action,optionId);
    await executeProgress(request);
    if(record?.category==='P2'&&request.operations[0].type==='p-complete'&&screen==='game'&&current&&
       !app.querySelector('.overlay')&&currentPCareerStory(gameData())?.completed)
     await followVacation();
   }catch(error){console.error(error);alert('劇情操作未完成，請重新載入存檔後再試。');}
   finally{storyBusy=false;}
   return;
  }
 }
 if(storyBusy||pVacationRunning)return;
 const el=event.target.closest('[data-action]');if(!el)return;const action=el.dataset.action;if(action==='outside'&&event.target!==el)return;
 const deskOpening=!!appearanceRun&&['calendar','notebook','menu','panel'].includes(action);
 if(!event.target.closest('.overlay')&&!deskOpening&&['confirm-time-boundary','p23-roll','progress','p-vacation-run','p-vacation-open'].includes(action)&&maybeStudentAppearance())return;
 if(deskOpening)appearanceDeskPending=true;
 const restoreRosterFocus=action.startsWith('notebook-person:')&&document.activeElement===el;
 const expectedNotebookEpoch=notebookActionEpoch+1;
 try{el.disabled=true;await act(action,el);}
 catch(error){if(!['STALE','READ_CLOSED'].includes(error.code)){console.error(error);alert(`操作失敗：${error.message}`);}if(screen==='slots')await showSlots();}
 finally{
  el.disabled=false;if(deskOpening){appearanceDeskPending=false;resumeBackgroundProgress();}
  // The shared click lock may blur the focused button. Restore it only
  // after unlocking, with the original roster still attached and current.
  if(restoreRosterFocus&&notebookActionEpoch===expectedNotebookEpoch&&el.isConnected&&document.activeElement===document.body)
   el.focus({preventScroll:true});
 }
});
showHome();
