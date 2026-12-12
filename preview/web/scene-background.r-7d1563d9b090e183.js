/** 15-D: per-surface background loading with small, bounded decode cache.
 * Each target has its own revision so a stale preview cannot alter the game.
 * The only gradient fallback is for missing/invalid artwork.
 */
import {sceneImageUrls} from './scene-context.js';
import {evictPresentationCache} from "./player-preload.r-7d1563d9b090e183.js";
const query=window.matchMedia('(max-width:650px), (orientation:portrait)');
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
 if(!target.isConnected)return;
 const token=++item.revision;
 const game=!!item.device,profile=item.device;
 const prefix=item.preview?'--scene-preview-':'--current-scene-';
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
 const orientation=game?profile.background:query.matches?'mobile':'desktop';
 const proof=item.entry.p2Proof?.[orientation] ?? item.entry.p3Proof?.[orientation] ?? item.entry.p4Proof?.[orientation];
 // Archived previews have their own explicitly pinned overlay; V1 always loads its local assets.
 const base=document.baseURI;
 const urls=sceneImageUrls(item.entry,base);
 if(!urls?.[orientation]){fail();return;}
 const assetUrl=new URL(urls[orientation]);
 if(proof)assetUrl.searchParams.set('sha256',proof);
 const url=assetUrl.href;
 return imageFor(url,proof).then(img=>{
  if(item.revision!==token||!target.isConnected)return;
  const ratio=orientation==='mobile'?9/16:16/9;
  if(!img.naturalWidth||!img.naturalHeight||Math.abs(img.naturalWidth/img.naturalHeight-ratio)>.015){fail();return;}
  target.style.setProperty(game?'--game-scene-art':prefix+orientation,'url("'+url+'")');
  target.dataset.sceneAsset='ready';
  if(item.caption)item.caption.textContent='背景已成功載入（'+(orientation==='mobile'?'直式':'橫式')+'）。';
 }).catch(fail);
}
function refreshPreviews(){
 for(const [target,item] of surfaces){
  if(!target.isConnected){surfaces.delete(target);continue;}
  if(!item.device)update(target,item);
 }
}
if(query.addEventListener)query.addEventListener('change',refreshPreviews);else query.addListener?.(refreshPreviews);
export function mountSceneBackground(target,entry,{preview=false,simulateMissing=false,caption=null,device=null}={}){
 if(!target)throw new TypeError('Missing scene background target');
 const previous=surfaces.get(target);
 const item={entry,preview,simulateMissing,caption,device,revision:previous?.revision??0};
 surfaces.set(target,item);
 // Preview nodes are replaced frequently; clean dead nodes now.
 for(const node of surfaces.keys())if(!node.isConnected)surfaces.delete(node);
 return update(target,item);
}
