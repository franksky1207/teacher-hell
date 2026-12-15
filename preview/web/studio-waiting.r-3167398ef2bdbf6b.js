import {createWaitingOverlay} from "./loading-overlay.r-3167398ef2bdbf6b.js";
import {fullSheetAssetUrl,fullSheetCrop} from "./full-sheet-preview.r-3167398ef2bdbf6b.js";
import {analyzePortraitSheet} from './student-portrait-layout.js';

export async function mountStudioWaiting(root,{base,signal,readAsset}){
 const styles=[new URL("./loading-overlay.r-3167398ef2bdbf6b.css",import.meta.url),new URL("./studio-waiting.r-3167398ef2bdbf6b.css",import.meta.url)].map(url=>{
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=url.href;
  return new Promise((resolve,reject)=>{
   css.onload=resolve;css.onerror=()=>reject(new Error('等待展示樣式無法載入'));
   signal.addEventListener('abort',()=>{css.remove();resolve();},{once:true});
   document.head.append(css);
  });
 });
 await Promise.all(styles);
 if(signal.aborted)return;
 root.innerHTML=`
  <div class="demo-controls">
   <button type="button" data-wait-start disabled>開始測試</button>
   <button type="button" data-wait-end disabled>結束測試</button>
   <span data-wait-status aria-live="polite">正在準備靜態場景</span>
  </div>
  <div class="demo-stage">
   <div class="demo-underlay game--story">
    <section class="story-view story-view--avg demo-avg" aria-label="靜態 AVG 示範">
     <div class="demo-background"><img alt="白天的教室"></div>
     <div class="demo-uniforms">
      <canvas data-uniform="student-001" aria-hidden="true"></canvas>
      <canvas data-uniform="student-002" aria-hidden="true"></canvas>
     </div>
     <div class="story-bottom-frame demo-dialog">
      <span class="story-speaker story-speaker--floating">學生</span>
      <div class="story-reader"><p class="story-text">老師，我們先在教室等一下。</p></div>
     </div>
    </section>
   </div>
  </div>`;
 const get=sel=>root.querySelector(sel);
 const underlay=get('.demo-underlay'),stage=get('.demo-stage');
 const start=get('[data-wait-start]'),end=get('[data-wait-end]'),status=get('[data-wait-status]');
 const overlay=createWaitingOverlay({stage,underlay,base,readAsset,avoid:[get('.demo-dialog'),get('.story-speaker')]});
 let job;
 const orientation=matchMedia('(orientation: portrait)');
 let backgroundScope;
 signal.addEventListener('abort',()=>{
  overlay.destroy();
  backgroundScope?.abort();
  root.replaceChildren();
 },{once:true});
 // Hold one temporary image URL only for the decode and drawing lifetime.
 async function loadImage(img,url,owner){
  let blob;
  try{blob=await readAsset?.(url,{signal:owner});}catch{owner.throwIfAborted();}
  owner.throwIfAborted();
  const local=blob?URL.createObjectURL(blob):null;
  const abort=()=>img.removeAttribute('src');
  owner.addEventListener('abort',abort,{once:true});
  try{img.src=local??url;await img.decode();owner.throwIfAborted();}
  finally{owner.removeEventListener('abort',abort);if(local)URL.revokeObjectURL(local);}
 }
 const target=get('.demo-background img');
 const background=()=>{
  backgroundScope?.abort();
  const current=backgroundScope=new AbortController();
  return loadImage(target,new URL('web/assets/backgrounds/'+(orientation.matches?'mobile':'desktop')+'/school-classroom-day.webp',base).href,
   AbortSignal.any([signal,current.signal]));
 };
 orientation.addEventListener('change',()=>{void background().catch(()=>{});},{signal});
 const results=await Promise.allSettled([background(),...Array.from(root.querySelectorAll('[data-uniform]'),async canvas=>{
  const img=new Image();
  await loadImage(img,fullSheetAssetUrl(canvas.dataset.uniform,'uniform-summer',base),signal);
  const crop=fullSheetCrop('calm',img.naturalWidth,img.naturalHeight);
  const bounds=analyzePortraitSheet(img).bounds[0];
  if(!bounds)throw new Error('靜態人物裁切失敗');
  canvas.width=bounds.width;canvas.height=bounds.height;
  canvas.getContext('2d').drawImage(img,crop.sx+bounds.x,crop.sy+bounds.y,bounds.width,bounds.height,0,0,bounds.width,bounds.height);
 })]);
 if(signal.aborted)return;
 start.disabled=false;
 status.textContent=results.some(v=>v.status==='rejected')?'部分場景素材無法顯示，仍可測試等待層':'就緒';
 start.addEventListener('click',()=>{
  if(job)return;
  job=overlay.begin();
  start.disabled=true;end.disabled=false;
  status.textContent='測試進行中';end.focus({preventScroll:true});
  root.scrollIntoView({block:'start',behavior:'instant'});
 },{signal});
 end.addEventListener('click',()=>{
  if(!job)return;
  job.finish();job=null;
  start.disabled=false;end.disabled=true;
  status.textContent='測試已結束';start.focus({preventScroll:true});
 },{signal});
}
