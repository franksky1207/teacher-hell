/** Formal and developer preview use identical image sources and body-height rules.
 * Visual loads never read or mutate saves. Four outfit sheets have expressions;
 * the casual sheet has six fixed event costumes, not facial expressions.
 */
import {PORTRAIT_PREVIEW_STAGE,portraitDestination,analyzePortraitSheet,portraitExpressionScales} from './student-portrait-layout.js';
import {loadPortraitCalibration,calibrationEntry,calibratedPortraitLayout} from "./student-portrait-calibration.r-3167398ef2bdbf6b.js";
import {fullSheetCrop,fullSheetAssetUrl,FULL_SHEET_EXPRESSIONS,FULL_SHEET_CASUAL_SCENES,STUDENT_ART_OUTFITS} from "./full-sheet-preview.r-3167398ef2bdbf6b.js";
import {NPC_SILHOUETTE_IDS,NPC_SILHOUETTE_POSES,npcSilhouetteAssetUrl} from "./npc-silhouette-preview.r-3167398ef2bdbf6b.js";

import {setStudioImageSource} from "./studio-media.r-3167398ef2bdbf6b.js";
import {evictPresentationCache} from "./player-preload.r-7d1563d9b090e183.js";
let imageLimit=10;
let protectedImages=new Set();
const images=new Map();
const adultLayouts=new Map();
function cachedImage(key,url,readAsset,signal){
 if(signal?.aborted)return Promise.reject(new DOMException("Aborted","AbortError"));
 if(images.has(key)){
  const cached=images.get(key);images.delete(key);images.set(key,cached);return cached;
 }
 const image=new Image();
 const task=new Promise((resolve,reject)=>{
  const cleanup=()=>signal?.removeEventListener('abort',abort);
  const discard=()=>{if(images.get(key)===task)images.delete(key);};
  const abort=()=>{cleanup();discard();image.removeAttribute('src');reject(new DOMException('Aborted','AbortError'));};
  image.onload=()=>{cleanup();resolve(image);};
  image.onerror=()=>{cleanup();discard();reject(new Error('Art unavailable'));};
  signal?.addEventListener('abort',abort,{once:true});
 });
 images.set(key,task);
 evictPresentationCache(images,imageLimit,protectedImages);
 setStudioImageSource(image,url,{readAsset,signal});
 return task;
}
export function clearStoryArtCache(){images.clear();adultLayouts.clear();protectedImages.clear();keepRevision++;}
const artKey = (id,wear,entry) => 'student/'+id+'/'+wear+'/'+entry.sha256;
async function actorAsset(actor,{readAsset,signal}={}){
 const id=actor.artId,wear=actor.wear??'uniform-summer';
 if(isStudent(id)&&legalWear.has(wear)){
  const entry=calibrationEntry(await loadPortraitCalibration(document.baseURI,{readAsset,signal}),id,wear);
  return entry?[artKey(id,wear,entry),fullSheetAssetUrl(id,wear,document.baseURI,entry.sha256)]:null;
 }
 if(NPC_SILHOUETTE_IDS.some(row=>row.id===id))
  return ['adult/'+id,npcSilhouetteAssetUrl(id,document.baseURI,'formal')];
 return null;
}
export async function preparePlayerActor(actor,options={}){
 const asset=await actorAsset(actor,options);
 if(asset&&!options.signal?.aborted)await cachedImage(...asset,options.readAsset,options.signal);
}
let keepRevision=0;
export async function keepPlayerActors(cast,limit){
 const revision=++keepRevision;
 const assets=await Promise.all(cast.map(actorAsset));
 if(revision!==keepRevision)return;
 protectedImages=new Set(assets.filter(Boolean).map(a=>a[0]));
 imageLimit=limit;
 evictPresentationCache(images,imageLimit,protectedImages);
}
export function transferReadyPortraits(oldRoot,newRoot){
 const selector='.story-actor canvas';
 const fingerprint=c=>JSON.stringify([c.dataset.storyPortrait,c.dataset.storyAdult,
  c.dataset.expression,c.dataset.storyWear,c.dataset.storyCell,c.dataset.adultPose]);
 const ready=new Map();
 for(const canvas of oldRoot.querySelectorAll(selector)){
  if(canvas.closest('.story-actor--art-ready'))ready.set(fingerprint(canvas),canvas);
 }
 for(const canvas of newRoot.querySelectorAll(selector)){
  const key=fingerprint(canvas), previous=ready.get(key);
  if(!previous)continue;
  canvas.closest('.story-actor').classList.add('story-actor--art-ready');
  canvas.replaceWith(previous);
  ready.delete(key);
 }
}
// Studio replaces its whole stage when paging. Keep only a matching actor's
// pixels while its next expression is drawn; never borrow another cast member.
const carriedStudioPortraits=new WeakSet();
const temporaryStudioPortraits=new WeakSet();
const studioIdentity=c=>JSON.stringify([
 c.dataset.storyPortrait,c.dataset.storyAdult,c.dataset.storyWear,
 c.closest('.story-actor')?.getAttribute('aria-label'),
]);
const studioPose=c=>JSON.stringify([studioIdentity(c),c.dataset.expression,c.dataset.storyCell,c.dataset.adultPose]);
export function carryStudioPortraits(oldRoot,newRoot){
 const selector='.story-actor canvas[data-story-portrait],.story-actor canvas[data-story-adult]';
 const ready=[...oldRoot.querySelectorAll(selector)].filter(c=>c.closest('.story-actor--art-ready'));
 const targets=[...newRoot.querySelectorAll(selector)];
 const matched=new Set();
 const consume=(target,source,exact)=>{
  const actor=target.closest('.story-actor');
  if(exact){
   target.replaceWith(source);carriedStudioPortraits.add(source);
  }else{
   const ctx=target.getContext('2d');
   if(!ctx)return;
   target.width=source.width;target.height=source.height;
   ctx.drawImage(source,0,0);temporaryStudioPortraits.add(target);
  }
  actor.classList.add('story-actor--art-ready');
  matched.add(target);ready.splice(ready.indexOf(source),1);
 };
 for(const target of targets){
  const source=ready.find(c=>!temporaryStudioPortraits.has(c)&&studioPose(c)===studioPose(target));
  if(source)consume(target,source,true);
 }
 for(const target of targets){
  if(matched.has(target))continue;
  const source=ready.find(c=>studioIdentity(c)===studioIdentity(target));
  if(source)consume(target,source,false);
 }
}
function isStudent(id){return /^student-0(?:[0-3][0-9]|4[0-4])$/.test(id);}
const legalWear=new Set(STUDENT_ART_OUTFITS.map(([key])=>key));
const legalCasual=new Set(FULL_SHEET_CASUAL_SCENES.map(([key])=>key));
const expressionKeys=FULL_SHEET_EXPRESSIONS.map(([key])=>key);
function indexFor(wear,expression,cell){
 if(wear==='casual')return FULL_SHEET_CASUAL_SCENES.findIndex(([key])=>key===cell);
 return expressionKeys.indexOf(expression);
}
/** Notebook portraits crop to the approved alpha bounds in one source-to-canvas pass.
 * Unlike the wide 1152-square dialogue stage, a vertical identity portrait does
 * not waste pixels on transparent stage margins and stays clear when displayed small.
 */
export function notebookPortraitCrop(entry,index,sourceWidth,sourceHeight){
 const b=entry?.bounds?.[index];
 if(!Array.isArray(b)||b.length!==4||b.some(v=>!Number.isFinite(v))||b[2]<=0||b[3]<=0)return null;
 const cw=sourceWidth/3,ch=sourceHeight/2;
 const padding=18;
 const sx=Math.max(0,Math.floor(b[0]-padding));
 const sy=Math.max(0,Math.floor(b[1]-padding));
 const right=Math.min(cw,Math.ceil(b[0]+b[2]+padding));
 const bottom=Math.min(ch,Math.ceil(b[1]+b[3]+padding));
 if(right<=sx||bottom<=sy)return null;
 const sw=right-sx,sh=bottom-sy;
 const width=640,height=900,margin=20;
 const scale=Math.min((width-2*margin)/sw,(height-2*margin)/sh);
 return {sx,sy,sw,sh,dx:(width-sw*scale)/2,dy:height-margin-sh*scale,
  dw:sw*scale,dh:sh*scale,width,height};
}
async function paintStudent(canvas,manifest,readAsset,signal,abortImageLoad){
 if(signal?.aborted)return;
 const id=canvas.dataset.storyPortrait;
 if(!isStudent(id))return;
 let wear=canvas.dataset.storyWear??'uniform-summer';
 if(!legalWear.has(wear))wear='uniform-summer';
 const rawExpression=canvas.dataset.expression??'calm',cell=canvas.dataset.storyCell??'';
 const expression=wear==='casual'?rawExpression:(expressionKeys.includes(rawExpression)?rawExpression:'calm');
 const index=indexFor(wear,expression,cell);
 if(index<0||wear==='casual'&&!legalCasual.has(cell))return;
 let entry=calibrationEntry(manifest,id,wear);
 // Missing outfit does NOT silently substitute a different outfit.
 if(!entry)return;
 try{
  const image=await cachedImage(artKey(id,wear,entry),
   fullSheetAssetUrl(id,wear,document.baseURI,entry.sha256),readAsset,abortImageLoad?signal:undefined);
  if(signal?.aborted||!canvas.isConnected)return;
  const tile=canvas.hasAttribute('data-phase20-lazy-portrait');
  const notebook=canvas.closest('.notebook-student-portrait');
  const layout=notebook||tile?null:calibratedPortraitLayout(image,entry);
  const crop=fullSheetCrop(wear==='casual'?cell:expression,image.naturalWidth,image.naturalHeight);
  const dest=notebook||tile?notebookPortraitCrop(entry,index,image.naturalWidth,image.naturalHeight):
   layout&&portraitDestination(layout,index);
  const ctx=canvas.getContext('2d');
  if(!ctx||!dest)return;
  const scale=tile ? .5 : 1;
  canvas.width=notebook||tile?Math.round(dest.width*scale):PORTRAIT_PREVIEW_STAGE.width;
  canvas.height=notebook||tile?Math.round(dest.height*scale):PORTRAIT_PREVIEW_STAGE.height;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(notebook||tile){
   ctx.drawImage(image,crop.sx+dest.sx,crop.sy+dest.sy,dest.sw,dest.sh,
    dest.dx*scale,dest.dy*scale,dest.dw*scale,dest.dh*scale);
  }else{
   ctx.drawImage(image,crop.sx,crop.sy,crop.sw,crop.sh,dest.dx,dest.dy,dest.dw,dest.dh);
  }
  if(canvas.isConnected){
   if(canvas.classList.contains('student-appearance__portrait')&&layout){
    // Keep the approved relative body height: fit the largest of this sheet's
    // six calibrated poses plus a margin, clipping only empty outer pixels.
    const safeWidth=Math.max(...layout.bounds.map((b,i)=>b.width*layout.scales[i]))+64;
    canvas.style.setProperty('--appearance-visible-fraction',String(Math.min(1,safeWidth/PORTRAIT_PREVIEW_STAGE.width)));
   }
   if(tile)canvas.dataset.rosterPainted='true';
   temporaryStudioPortraits.delete(canvas);
   canvas.closest('.story-actor')?.classList.add('story-actor--art-ready');
   canvas.closest('.notebook-student-portrait')?.classList.add('notebook-student-portrait--art-ready');
  }
 }catch(error){
  console.warn('Student portrait unavailable:',id,wear,error?.message??error);
  /* Keep existing neutral shape, never block game or saves. */
 }
}
async function paintAdult(canvas,readAsset,signal){
 if(signal?.aborted)return;
 const id=canvas.dataset.storyAdult,pose=canvas.dataset.adultPose??'neutral';
 const person=NPC_SILHOUETTE_IDS.find(a=>a.id===id);
 if(!person)return;
 const index=NPC_SILHOUETTE_POSES.findIndex(([key])=>key===pose);
 if(index<0)return;
 try{
  const image=await cachedImage('adult/'+id,npcSilhouetteAssetUrl(id,document.baseURI,'formal'),readAsset);
  if(signal?.aborted||!canvas.isConnected||image.naturalWidth!==1536||image.naturalHeight!==2304)return;
  let layout=adultLayouts.get(id);
  if(!layout){
   const scanned=analyzePortraitSheet(image,PORTRAIT_PREVIEW_STAGE);
   if(scanned.bounds.some(b=>!b))return;
   layout={...scanned,scales:portraitExpressionScales(scanned.bounds,PORTRAIT_PREVIEW_STAGE,person.ratio)};
   adultLayouts.set(id,layout);
  }
  const dest=portraitDestination(layout,index),ctx=canvas.getContext('2d');
  if(!dest||!ctx)return;
  canvas.width=PORTRAIT_PREVIEW_STAGE.width;canvas.height=PORTRAIT_PREVIEW_STAGE.height;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,(index%3)*512,Math.floor(index/3)*1152,512,1152,
   dest.dx,dest.dy,dest.dw,dest.dh);
  if(canvas.isConnected){
   temporaryStudioPortraits.delete(canvas);
   canvas.closest('.story-actor')?.classList.add('story-actor--art-ready');
  }
 }catch{ /* CSS fallback remains visible. */ }
}
export async function mountStoryPortraits(root,{readAsset,signal,reuseReady=false,abortImageLoad=false}={}){
 const unfinished=c=>!reuseReady||!carriedStudioPortraits.has(c);
 const studentTargets=[...root.querySelectorAll('canvas[data-story-portrait]')].filter(unfinished);
 const adultTargets=[...root.querySelectorAll('canvas[data-story-adult]')].filter(unfinished);
 if(!studentTargets.length&&!adultTargets.length)return;
 // Adults must not depend on the student manifest existing.
 const jobs=adultTargets.map(c=>paintAdult(c,readAsset,signal));
 if(studentTargets.length){
  jobs.push(loadPortraitCalibration(document.baseURI,{readAsset,signal}).then(manifest=>
   Promise.all(studentTargets.map(c=>paintStudent(c,manifest,readAsset,signal,abortImageLoad)))).catch(()=>{}));
 }
 await Promise.allSettled(jobs);
 if(reuseReady&&!signal?.aborted){
  for(const canvas of [...studentTargets,...adultTargets]){
   if(canvas.isConnected&&temporaryStudioPortraits.delete(canvas))canvas.closest('.story-actor')?.classList.remove('story-actor--art-ready');
  }
 }
}
