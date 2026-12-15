/** 15-D: per-surface background loading with small, bounded decode cache.
 * Each target has its own revision so a stale preview cannot alter the game.
 * The only gradient fallback is for missing/invalid artwork.
 */
import {studioMediaSource} from "./studio-media.r-3167398ef2bdbf6b.js";
import {sceneImageUrls} from './scene-context.js';
import {evictPresentationCache} from "./player-preload.r-7d1563d9b090e183.js";
const query=window.matchMedia('(max-width:650px), (orientation:portrait)');
const widthQuery=window.matchMedia('(max-width:650px)');
const neutralDesktop='linear-gradient(135deg,#263a52,#121f34)';
const neutralMobile='linear-gradient(180deg,#30445b,#131f33)';
const surfaces=new Map();
const decoded=new Map();
let sceneLimit=6;
let protectedScenes=new Set();
export function preparePlayerBackground(entry,profile){
 const url=sceneImageUrls(entry,document.baseURI)?.[profile.background];
 return url ? imageFor(url,null) : Promise.resolve();
}
export function keepPlayerBackground(entry,profile,limit){
 const url=sceneImageUrls(entry,document.baseURI)?.[profile.background];
 protectedScenes=new Set(url?[url]:[]);
 sceneLimit=limit;
 evictPresentationCache(decoded,sceneLimit,protectedScenes);
}
function imageFor(url,sha){
 if(decoded.has(url)){const found=decoded.get(url);decoded.delete(url);decoded.set(url,found);return found;}
 const img=new Image();
 const task=new Promise((resolve,reject)=>{
  img.onload=()=>resolve(img);
  img.onerror=()=>{decoded.delete(url);reject(new Error('Background unavailable'));};
 });
 decoded.set(url,task);
 evictPresentationCache(decoded,sceneLimit,protectedScenes);
 if(!sha)img.src=url;
 else void (async()=>{
  const r=await fetch(url,{cache:'force-cache',mode:'same-origin',redirect:'error'});
  if(!r.ok)throw new Error('Trial background unavailable');
  const bytes=await r.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(digest!==sha)throw new Error('Trial background differs from approved revision');
  // Same cache-busted URL was just fetched and verified; CSS uses that URL too.
  img.src=url;
 })().catch(()=>img.onerror());
 return task;
}
export function clearSceneImageCache(){decoded.clear();}
function update(target,item){
 if(!target.isConnected||item.signal?.aborted)return;
 item.cancel?.();
 item.cancel=null;
 const token=++item.revision;
 const game=!!item.device,profile=item.device;
 const prefix=item.prefix??(item.preview?'--scene-preview-':'--current-scene-');
 const neutral = () => {
  if(game)target.style.setProperty('--game-scene-art',profile.background==='mobile'?neutralMobile:neutralDesktop);
 };
 // Retain the visible frame while the next approved background decodes.
 if(game){if(!target.style.getPropertyValue('--game-scene-art'))neutral();}
 else{target.style.setProperty(prefix+'desktop',neutralDesktop);target.style.setProperty(prefix+'mobile',neutralMobile);}
 const fail=()=>{
  if(item.revision!==token||!target.isConnected)return;
  neutral();
  target.dataset.sceneAsset='neutral';
  if(item.caption)item.caption.textContent='背景素材無法使用，已改為中性背景；遊戲進度不受影響。';
 };
 if(!item.entry){fail();return;}
 target.dataset.sceneAsset='loading';
 if(item.simulateMissing){fail();return;}
 const orientation=game?profile.background:(item.widthOnly?widthQuery:query).matches?'mobile':'desktop';
 const proof=item.entry.p2Proof?.[orientation] ?? item.entry.p3Proof?.[orientation] ?? item.entry.p4Proof?.[orientation];
 // Archived previews have their own explicitly pinned overlay; V1 always loads its local assets.
 const base=document.baseURI;
 const urls=sceneImageUrls(item.entry,base);
 if(!urls?.[orientation]){fail();return;}
 const assetUrl=new URL(urls[orientation]);
 if(proof)assetUrl.searchParams.set('sha256',proof);
 const url=assetUrl.href;
 // Archived trial proofs retain the original verify-before-display path.
 const job=item.readAsset&&!game&&!proof ? (async()=>{
  const controller=new AbortController();
  const {signal}=controller;
  let urlLease;
  const img=new Image();
  const cancel=()=>{controller.abort();urlLease?.release();img.removeAttribute('src');};
  item.cancel=cancel;
  const source=await studioMediaSource(url,item.readAsset,signal);
  if(!source)return null;
  if(signal.aborted){source.release();return null;}
  urlLease=source;
  const ready=await new Promise((resolve,reject)=>{
   signal.addEventListener('abort',()=>resolve(null),{once:true});
   img.onload=()=>resolve(img);
   img.onerror=()=>reject(Error('Background unavailable'));
   img.src=source.url;
  }).catch(error=>{cancel();throw error;});
  return ready&&{img:ready,displayUrl:source.url};
 })() : imageFor(url,proof).then(img=>({img,displayUrl:url}));
 return job.then(result=>{
  if(!result||item.signal?.aborted||item.revision!==token||!target.isConnected)return;
  const {img,displayUrl}=result;
  const ratio=orientation==='mobile'?9/16:16/9;
  if(!img.naturalWidth||!img.naturalHeight||Math.abs(img.naturalWidth/img.naturalHeight-ratio)>.015){item.cancel?.();fail();return;}
  target.style.setProperty(game?'--game-scene-art':prefix+orientation,'url("'+displayUrl+'")');
  target.dataset.sceneAsset='ready';
  if(item.caption)item.caption.textContent='背景已成功載入（'+(orientation==='mobile'?'直式':'橫式')+'）。';
 }).catch(fail);
}
function refreshPreviews(widthOnly){
 for(const [target,item] of surfaces){
  if(!target.isConnected){item.cleanup?.();surfaces.delete(target);continue;}
  if(!item.device&&Boolean(item.widthOnly)===widthOnly)update(target,item);
 }
}
for(const [media,widthOnly] of [[query,false],[widthQuery,true]]){
 const resize=()=>refreshPreviews(widthOnly);
 if(media.addEventListener)media.addEventListener('change',resize);else media.addListener?.(resize);
}
export function mountSceneBackground(target,entry,{preview=false,simulateMissing=false,caption=null,device=null,readAsset,signal,prefix,widthOnly}={}){
 if(!target)throw new TypeError('Missing scene background target');
 const previous=surfaces.get(target);
 previous?.cleanup?.();
 const item={entry,preview,simulateMissing,caption,device,readAsset,signal,prefix,widthOnly,revision:previous?.revision??0};
 item.cleanup=()=>{item.revision++;item.cancel?.();signal?.removeEventListener('abort',item.cleanup);if(surfaces.get(target)===item)surfaces.delete(target);};
 signal?.addEventListener('abort',item.cleanup,{once:true});
 surfaces.set(target,item);
 // Preview nodes are replaced frequently; clean dead nodes now.
 for(const node of surfaces.keys())if(!node.isConnected)surfaces.get(node)?.cleanup();
 return update(target,item);
}
