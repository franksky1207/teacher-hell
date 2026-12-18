// Purely visual single-student impression. No save, story, RNG or time dependencies.
// Both the formal game and the AVG studio mount this same component.
import {STUDENT_ART_IDS,STUDENT_ART_OUTFITS,FULL_SHEET_EXPRESSIONS} from "./full-sheet-preview.r-3167398ef2bdbf6b.js";
import {mountStoryPortraits,preparePlayerActor} from "./story-portraits.r-46636d3fc51078bd.js";
import {sceneEntry} from './scene-context.js';

export const STUDENT_APPEARANCE_IDS=STUDENT_ART_IDS;
export const STUDENT_APPEARANCE_OUTFITS=Object.freeze(STUDENT_ART_OUTFITS.filter(([key])=>key!=='casual'));
export const STUDENT_APPEARANCE_EXPRESSIONS=FULL_SHEET_EXPRESSIONS;
export const STUDENT_APPEARANCE_COMBINATIONS=44*4*6;
const appearanceIds=new Set(STUDENT_APPEARANCE_IDS);
const outfits=new Set(STUDENT_APPEARANCE_OUTFITS.map(([key])=>key));
const expressions=new Set(STUDENT_APPEARANCE_EXPRESSIONS.map(([key])=>key));
function validateCombination({artId,wear,expression}={}){
 if(!appearanceIds.has(artId)||!outfits.has(wear)||!expressions.has(expression))
  throw new RangeError('無效的學生、服裝或表情組合');
}
export function appearanceCombination(index){
 if(!Number.isInteger(index)||index<0||index>=STUDENT_APPEARANCE_COMBINATIONS)
  throw new RangeError('無效的立繪組合位置');
 return {artId:STUDENT_APPEARANCE_IDS[Math.floor(index/24)],
  wear:STUDENT_APPEARANCE_OUTFITS[Math.floor(index/6)%4][0],
  expression:STUDENT_APPEARANCE_EXPRESSIONS[index%6][0]};
}
export function appearanceCombinationIndex(choice){
 validateCombination(choice);
 return STUDENT_APPEARANCE_IDS.indexOf(choice.artId)*24+
  STUDENT_APPEARANCE_OUTFITS.findIndex(([key])=>key===choice.wear)*6+
  STUDENT_APPEARANCE_EXPRESSIONS.findIndex(([key])=>key===choice.expression);
}
export const countAppearanceHan=text=>(String(text).match(/\p{Script=Han}/gu)??[]).length;
export const appearanceReadingMs=text=>countAppearanceHan(text)*1000/6.5;
export const APPEARANCE_FADE_MS=400;
// A slow foreground frame may make progress but never catch up arbitrarily.
// Browser blur/visibility and owner pause reset the anchor, not the read time.
export const appearanceFrameDelta=(previous,now,allowed)=>allowed&&previous!==null?Math.max(0,Math.min(250,now-previous)):0;
export function studentAppearanceNarrationUrl(id,base=document.baseURI){
 if(!appearanceIds.has(id))throw new RangeError('無效的學生立繪');
 return new URL('./web/assets/characters/students/'+id+'/'+id+'-narrations.json',base).href;
}
export function validateAppearanceNarrations(value,artId){
 if(!appearanceIds.has(artId)||value?.studentId!==artId||
    !value.narrations||Object.keys(value.narrations).length!==4||
    Object.keys(value.narrations).some(key=>!outfits.has(key)))
  throw Error('學生敘述資料不完整');
 for(const [wear] of STUDENT_APPEARANCE_OUTFITS){
  const lines=value.narrations[wear];
  if(!lines||Object.keys(lines).length!==6||Object.keys(lines).some(key=>!expressions.has(key)))
   throw Error('學生敘述資料服裝或表情不完整');
  for(const [expression] of STUDENT_APPEARANCE_EXPRESSIONS){
   const text=lines[expression];
   if(typeof text!=='string'||countAppearanceHan(text)<45||countAppearanceHan(text)>65||
      text.trim()!==text||/[\r\n]/.test(text))throw Error('學生敘述資料文字不完整');
  }
 }
 return value.narrations;
}
const abortException=()=>new DOMException('已停止載入','AbortError');
const abortable=(promise,signal)=>{
 if(!signal)return promise;
 if(signal.aborted)return Promise.reject(abortException());
 return new Promise((resolve,reject)=>{
  const abort=()=>reject(abortException());
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve(promise).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
 });
};
// Bounded text cache is per view, never shared across independently sealed readers.
function createNarrationReader(doc,readNarration){
 const cache=new Map(),LIMIT=4;
 async function read(id,signal){
  if(signal?.aborted)throw abortException();
  if(cache.has(id)){const value=cache.get(id);cache.delete(id);cache.set(id,value);return value;}
  const url=studentAppearanceNarrationUrl(id,doc.baseURI);
  let blob;
  if(readNarration){
   // The sealed reader may reject or return null. Never fall through to an
   // unpinned fetch in a published session.
   blob=await readNarration(url,{signal});
   if(!blob||typeof blob.text!=='function')throw Error('無法載入已驗證的學生敘述');
  }else{
   // Source/dev only; published HTML must install studentAppearanceAsset.
   if(doc.documentElement.dataset.releaseId)throw Error('學生敘述資源版本尚未確認');
   const response=await doc.defaultView.fetch(url,{cache:'force-cache',mode:'same-origin',redirect:'error',signal});
   if(!response.ok)throw Error('無法載入學生敘述');
   blob=response;
  }
  const data=validateAppearanceNarrations(JSON.parse(await blob.text()),id);
  if(signal?.aborted)throw abortException();
  cache.set(id,data);
  while(cache.size>LIMIT)cache.delete(cache.keys().next().value);
  return data;
 }
 return {read,clear:()=>cache.clear()};
}
function element(doc,tag,cls,text){
 const node=doc.createElement(tag);if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
}
function control(doc,key,text){
 const node=element(doc,'button','student-appearance__control',text);
 node.type='button';node.dataset.studentAppearanceControl=key;return node;
}
function portrait(doc,choice){
 const actor=element(doc,'div','student-appearance__person story-actor');
 actor.setAttribute('role','img');actor.setAttribute('aria-label',choice.name);
 const canvas=element(doc,'canvas','student-appearance__portrait');
 canvas.width=1152;canvas.height=1152;
 canvas.setAttribute('aria-hidden','true');
 canvas.dataset.storyPortrait=choice.artId;
 canvas.dataset.storyWear=choice.wear;
 canvas.dataset.expression=choice.expression;
 actor.append(canvas);
 return actor;
}
function validChoice(choice){
 validateCombination(choice);
 if(typeof choice.name!=='string'||!choice.name.trim()||
    !Number.isSafeInteger(Number(choice.seat))||Number(choice.seat)<=0||
    typeof choice.campus!=='boolean')throw TypeError('學生識別資料不完整');
 return {...choice,seat:Number(choice.seat),name:choice.name.trim()};
}
function approvedCampusScene(choice){
 // A scene entry must be from the known campus category. Callers may supply
 // real approved classroom/office/corridor etc.; never show home/travel assets.
 const scene=choice.scene;
 if(typeof scene?.scene==='string'&&scene.scene.startsWith('school-'))
  return sceneEntry(scene.scene,scene.variant)??sceneEntry('school-classroom','day');
 return sceneEntry('school-classroom','day');
}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
/**
 * Stable, owner-scoped presentation. show() resolves after resources and
 * onDisplayed authorization succeed; only onComplete signals a finished view.
 * onDisplayed must confirm the caller's authoritative visibility receipt;
 * returning false cancels (no successful callback). The component never writes it.
 */
export function createStudentAppearanceView(host,{
 readAsset,readNarration=host?.ownerDocument?.studentAppearanceAsset,
 playable=()=>true,onDisplayed=async()=>{},onComplete=async()=>{},
 onError=async()=>{},onReady=()=>{},auto=true,retainAfterComplete=false,
 timeoutMs=6000,retries=1
}={}){
 if(!host||!host.ownerDocument)throw TypeError('缺少學生亮相舞台');
 const doc=host.ownerDocument,win=doc.defaultView;
 const narration=createNarrationReader(doc,readNarration);
 const stage=element(doc,'section','student-appearance');
 stage.hidden=true;stage.dataset.studentAppearance='';
 stage.setAttribute('aria-label','學生立繪');host.append(stage);
 const status=element(doc,'p','student-appearance__loading','正在載入立繪…');status.setAttribute('role','status');
 const content=element(doc,'div','student-appearance__content');content.hidden=true;
 const background=element(doc,'div','student-appearance__background');
 const actorStage=element(doc,'div','student-appearance__actor-stage');
 const panel=element(doc,'section','student-appearance__panel');
 const identity=element(doc,'p','student-appearance__identity');
 const copy=element(doc,'div','student-appearance__copy');
 copy.tabIndex=0;copy.setAttribute('aria-live','off');copy.setAttribute('aria-label','學生觀察');
 const paragraph=element(doc,'p','student-appearance__text');copy.append(paragraph);
 const tools=element(doc,'div','student-appearance__tools');
 const pauseButton=control(doc,'pause','暫停'),skipButton=control(doc,'skip','略過'),
  finishButton=control(doc,'finish','繼續');
 const progress=element(doc,'progress','student-appearance__progress');
 progress.max=1;progress.value=0;progress.setAttribute('aria-label','閱讀進度');
 tools.append(pauseButton,finishButton,skipButton);
 panel.append(identity,copy,progress,tools);content.append(background,actorStage,panel);
 stage.append(status,content);
 let run=null,serial=0,disposed=false,preferredAuto=!!auto,preloadJob=null;
 const media=win.matchMedia('(prefers-reduced-motion: reduce)');
 const current=r=>!disposed&&run===r&&r.serial===serial&&!r.abort.signal.aborted&&host.isConnected;
 const permitted=()=>!doc.hidden&&doc.hasFocus()&&playable();
 const resetAnchor=()=>{if(run)run.last=null;};
 doc.addEventListener('visibilitychange',resetAnchor);
 win.addEventListener('blur',resetAnchor);
 win.addEventListener('focus',resetAnchor);
 win.addEventListener('pagehide',resetAnchor);
 win.addEventListener('pageshow',resetAnchor);
 const activeControls=r=>current(r)&&r.ready&&!r.finished&&!r.finishing;
 const canInteract=r=>activeControls(r)&&permitted();
 // The same owner-scoped clock drives every phase. Native foreground WebKit
 // can temporarily cease delivering rAF even with visible/focused state. A
 // bounded watchdog competes for the same scheduled tick; the loser is
 // canceled and its token invalidated. There is never a second reading clock.
 function cancelTick(r){
  r.ticket=(r.ticket??0)+1;
  win.cancelAnimationFrame(r.frame);win.clearTimeout(r.watchdog);
  r.frame=0;r.watchdog=0;
 }
 function scheduleTick(r){
  cancelTick(r);
  const ticket=r.ticket;
  const advance=()=>{
   if(!current(r)||r.ticket!==ticket)return;
   cancelTick(r);
   tick(r,win.performance.now());
  };
  r.frame=win.requestAnimationFrame(advance);
  r.watchdog=win.setTimeout(advance,125);
 }
 const releaseActors=()=>{for(const canvas of actorStage.querySelectorAll('canvas')){canvas.width=0;canvas.height=0;}actorStage.replaceChildren();};
 const stop=()=>{
  ++serial;const old=run;run=null;
  if(old){old.abort.abort();cancelTick(old);}
  preloadJob?.abort();preloadJob=null;
  releaseActors();background.style.removeProperty('--game-scene-art');
  background.style.removeProperty('--appearance-bg-desktop');background.style.removeProperty('--appearance-bg-mobile');
  paragraph.textContent='';identity.textContent='';stage.hidden=true;content.hidden=true;status.hidden=true;
  content.style.opacity='0';
 };
 function controls(r){
  const label=r.paused?'恢復播放':'暫停',pressed=String(r.paused);
  if(pauseButton.textContent!==label)pauseButton.textContent=label;
  if(pauseButton.getAttribute('aria-pressed')!==pressed)pauseButton.setAttribute('aria-pressed',pressed);
  finishButton.hidden=r.auto;
  pauseButton.disabled=!r.ready||r.finished||r.finishing;
  skipButton.disabled=finishButton.disabled=pauseButton.disabled||r.phase!=='reading';
  progress.value=r.duration?clamp(r.elapsedMs/r.duration,0,1):0;
  if(stage.dataset.phase!==r.phase)stage.dataset.phase=r.phase;
  if(stage.dataset.paused!==pressed)stage.dataset.paused=pressed;
 }
 function overflows(){
  return copy.scrollHeight>copy.clientHeight+2&&copy.scrollTop+copy.clientHeight<copy.scrollHeight-2;
 }
 function render(r,alpha){content.style.opacity=String(clamp(alpha,0,1));controls(r);}
 async function finish(r,outcome){
  if(!current(r)||r.finishing||r.finished)return;
  r.finishing=true;r.finished=true;r.phase='ended';cancelTick(r);
  render(r,0);content.hidden=true;
  try{
   await onComplete({choice:r.choice,outcome});
   if(current(r)&&retainAfterComplete){
    content.hidden=false;render(r,1); // static preview after the same fade
   }
  }catch(error){
   if(current(r))await onError(error,r.choice);
  }finally{
   if(current(r)&&!retainAfterComplete)stop();
  }
 }
 function finishIntent(r,outcome){
  if(!canInteract(r)||r.phase!=='reading')return;
  r.phase='fade-out';r.fadeMs=0;r.outcome=outcome;r.paused=false;r.last=null;r.finishing=true;
  controls(r);
 }
 function tick(r,now){
  if(!current(r)){if(run===r)stop();return;}
  const ok=permitted()&&!r.paused;
  const delta=appearanceFrameDelta(r.last,now,ok);
  r.last=ok?now:null;
  if(ok){
   const fadeDuration=media.matches?0:APPEARANCE_FADE_MS;
   if(r.phase==='fade-in'){
    r.fadeMs+=delta;render(r,fadeDuration?r.fadeMs/fadeDuration:1);
    if(r.fadeMs>=fadeDuration){r.phase='reading';r.fadeMs=0;render(r,1);}
   }else if(r.phase==='reading'){
    // Scrolling/dynamic font enlargement may leave unread text. No automatic
    // finish until the actual text area's bottom can be viewed.
    if(r.auto&&!overflows())r.elapsedMs+=delta;
    render(r,1);
    if(r.auto&&r.elapsedMs>=r.duration&&!overflows())finishIntent(r,'completed');
   }else if(r.phase==='fade-out'){
    r.fadeMs+=delta;render(r,fadeDuration?1-r.fadeMs/fadeDuration:0);
    if(r.fadeMs>=fadeDuration){r.finishing=false;void finish(r,r.outcome);return;}
   }
  }
  scheduleTick(r);
 }
 async function prepare(r){
  // One connected, hidden target; the formal renderer uses isConnected guards.
  releaseActors();const actor=portrait(doc,r.choice);actorStage.append(actor);
  const request=new AbortController();
  const abort=()=>request.abort();
  r.abort.signal.addEventListener('abort',abort,{once:true});
  const timeout=win.setTimeout(abort,timeoutMs);
  try{
   const {signal}=request;
   const work=[narration.read(r.choice.artId,signal),
    mountStoryPortraits(actorStage,{readAsset,signal,abortImageLoad:true})];
   if(r.choice.campus){
    background.dataset.sceneAsset='loading';
    work.push(import("./scene-background.r-3167398ef2bdbf6b.js").then(({mountSceneBackground})=>
     mountSceneBackground(background,approvedCampusScene(r.choice),r.choice.device?
      {device:r.choice.device,readAsset,signal}:{preview:true,widthOnly:true,readAsset,signal,prefix:'--appearance-bg-'})));
   }else{
    background.dataset.sceneAsset='neutral';
   }
   const [lines]=await abortable(Promise.all(work),signal);
   if(!current(r))throw abortException();
   if(!actor.classList.contains('story-actor--art-ready'))throw Error('學生立繪素材尚未就緒');
   // For the school variant an approved scene is required, not a substituted home.
   if(r.choice.campus&&background.dataset.sceneAsset!=='ready')throw Error('校園背景素材尚未就緒');
   return {line:lines[r.choice.wear][r.choice.expression],request};
  }catch(error){request.abort();throw error;}
  finally{win.clearTimeout(timeout);if(request.signal.aborted)r.abort.signal.removeEventListener('abort',abort);}
 }
 async function show(choice,options={}){
  choice=validChoice(choice);if(disposed)return null;
  stop();
  const r={choice,serial:++serial,abort:new AbortController(),frame:0,watchdog:0,ticket:0,ready:false,finishing:false,finished:false,
   phase:'loading',paused:!!options.paused,auto:options.auto??preferredAuto,fadeMs:0,elapsedMs:0,last:null,duration:0};
  run=r;stage.hidden=false;status.hidden=false;content.hidden=true;stage.dataset.phase='loading';
  stage.dataset.background=choice.campus?'campus':'neutral';controls(r);
  let loaded,lastError;
  for(let n=0;n<=retries&&current(r);n++){
   try{loaded=await prepare(r);break;}
   catch(error){lastError=error;if(!current(r))return null;}
  }
  if(!current(r))return null;
  if(!loaded){try{await onError(lastError??Error('學生立繪載入失敗'),choice);}finally{if(current(r))stop();}return false;}
  // Nothing is visible until the exact new portrait and matching narration are
  // both ready and the game authorizes its first displayed frame.
  try{
   const allowed=await onDisplayed(choice);
   if(!current(r))return null;
   if(allowed===false){stop();return null;}
  }catch(error){if(current(r)){try{await onError(error,choice);}finally{if(current(r))stop();}}return false;}
  paragraph.textContent=loaded.line;identity.textContent=String(choice.seat)+'號 '+choice.name;
  r.duration=appearanceReadingMs(loaded.line);
  if(options.resume){
   r.elapsedMs=clamp(Number(options.resume.elapsedMs)||0,0,r.duration);
   r.paused=!!options.resume.paused;
  }
  copy.scrollTop=0;status.hidden=true;content.hidden=false;r.ready=true;
  r.phase=r.paused?'reading':'fade-in';
  render(r,r.paused||media.matches?1:0);
  onReady(choice);
  if(current(r))scheduleTick(r);
  return true;
 }
 function pause(){if(run&&activeControls(run)){run.paused=true;run.last=null;controls(run);}}
 function resume(){if(run&&activeControls(run)){run.paused=false;run.last=null;controls(run);}}
 function skip(){if(run)finishIntent(run,'skipped');}
 function manualFinish(){if(run)finishIntent(run,'completed');}
 function setAuto(value){
  preferredAuto=!!value;if(run&&!run.finished&&!run.finishing){run.auto=preferredAuto;controls(run);}
 }
 async function preload(choice){
  validateCombination(choice);
  preloadJob?.abort();const job=new AbortController();preloadJob=job;
  const active=run?.choice;
  if(active?.artId===choice.artId&&active?.wear===choice.wear){preloadJob=null;return;}
  try{await Promise.all([narration.read(choice.artId,job.signal),
   preparePlayerActor({artId:choice.artId,wear:choice.wear},{readAsset,signal:job.signal})]);}
  catch{/* Speculation must not alter the visible selection. */}
  finally{if(preloadJob===job)preloadJob=null;}
 }
 stage.addEventListener('click',event=>{
  const button=event.target.closest('[data-student-appearance-control]');
  if(!button||!stage.contains(button))return;
  event.preventDefault();event.stopPropagation();
  if(button.dataset.studentAppearanceControl==='pause'){run?.paused?resume():pause();}
  else if(button.dataset.studentAppearanceControl==='skip')skip();
  else if(button.dataset.studentAppearanceControl==='finish')manualFinish();
 });
 return {show,pause,resume,skip,finish:manualFinish,stop,setAuto,preload,resetClock:resetAnchor,
  snapshot:()=>run?{phase:run.phase,elapsedMs:run.elapsedMs,paused:run.paused,auto:run.auto}:null,
  dispose(){if(disposed)return;stop();disposed=true;narration.clear();
   doc.removeEventListener('visibilitychange',resetAnchor);
   win.removeEventListener('blur',resetAnchor);
   win.removeEventListener('focus',resetAnchor);
   win.removeEventListener('pagehide',resetAnchor);
   win.removeEventListener('pageshow',resetAnchor);
   stage.remove();}};
}
