/** Gate the existing application without rebuilding its DOM or touching saves. */
import {allowedGameDirection,classifyGameDevice,gameDirection} from "./device-profile.r-5dc4b494a07ab653.js";

export function installGameDevice(owner,app,notice,{onResume=()=>{}}={}){
 const profile=classifyGameDevice(owner.navigator);
 const doc=app.ownerDocument,root=doc.documentElement,media=owner.matchMedia('(orientation: landscape)');
 root.dataset.gameDevice=profile.kind;root.dataset.gameInterface=profile.interface;
 const allowed=()=>allowedGameDirection(profile,gameDirection({screenType:owner.screen?.orientation?.type,
  legacyAngle:owner.orientation,viewportLandscape:media.matches}));
 let previous=null,focusBefore=null;
 function sync(){
  const blocked=!allowed();
  if(previous===blocked)return;
  const resuming=previous===true&&!blocked;
  previous=blocked;
  if(blocked)focusBefore=doc.activeElement?.closest('#app,.music-dock')?doc.activeElement:null;
  root.dataset.gameDirectionBlocked=String(blocked);
  app.inert=blocked;notice.hidden=!blocked;
  if(blocked){
   notice.querySelector('h2').textContent=profile.direction==='landscape'?'請轉回橫式':'請轉回直式';
   notice.focus({preventScroll:true});
  }else if(resuming){
   if(focusBefore?.isConnected)focusBefore.focus?.({preventScroll:true});
   focusBefore=null;onResume();
  }
 }
 function protect(event){
  if(allowed()||notice.contains(event.target))return;
  event.preventDefault();event.stopImmediatePropagation();
 }
 const events=['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click','dblclick','keydown','keyup','beforeinput','input','change','submit','dragover','drop','focusin'];
 for(const type of events)doc.addEventListener(type,protect,{capture:true,passive:false});
 for(const type of ['orientationchange','resize','pageshow'])owner.addEventListener(type,sync);
 if(media.addEventListener)media.addEventListener('change',sync);else media.addListener?.(sync);
 owner.screen?.orientation?.addEventListener?.('change',sync);
 sync();
 return Object.freeze({profile,allowed});
}
