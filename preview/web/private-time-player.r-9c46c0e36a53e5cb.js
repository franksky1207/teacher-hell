/** P-23 canvas and sound clock, shared by the game and the studio.
 * Neither storage nor any host's chrome belong to this module. */
export function createPrivateTimePlayer({
 canvas,load,settings=()=>({enabled:true,volume:1}),allowed=()=>true,
 onState=()=>{},onEnded=()=>{},onError=()=>{},
}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas 2D is unavailable');
 // Both hosts reuse this element. Keep its layout but never expose an old or
 // partially drawn bitmap while a verified replacement is loading.
 canvas.style.visibility='hidden';
 let shot=null,raf=null,closed=false,audio=null,gain=null,voice=null;
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 const time=()=>win.performance.now()/1000;
 const active=s=>!closed&&shot===s&&!s.controller.signal.aborted;
 const prefs=s=>{
  const {enabled,volume}=settings()??{};
  return s.silent||enabled===false?0:typeof volume==='number'&&Number.isFinite(volume)?clamp(volume,0,1):1;
 };
 const admissible=()=>!doc.hidden&&allowed();
 function publish(s,phase=s.phase){
  if(!active(s))return;
  s.phase=phase;onState({id:s.id,phase,time:s.elapsed,seconds:s.scene?.seconds??0});
 }
 function muteVoice(){
  if(!voice)return;
  const v=voice;voice=null;
  try{v.stop();}catch{}
  try{v.disconnect();}catch{}
 }
 function cancelClock(){
  if(raf!==null){win.cancelAnimationFrame(raf);raf=null;}
  muteVoice();
 }
 function elapsed(s){return s.origin===null?s.elapsed:clamp(time()-s.origin,0,s.scene.seconds);}
 function hold(s,{checkpoint=true,publishState=true}={}){
  if(checkpoint)s.elapsed=elapsed(s);
  s.origin=null;cancelClock();
  if(publishState)publish(s,'paused');
 }
 function report(s,kind,error){
  if(!active(s))return;
  if(kind==='audio'&&s.audioError)return;
  hold(s,{publishState:false});
  if(kind==='audio')s.audioError=true;else s.intent=false;
  publish(s,'error');
  if(active(s))onError({id:s.id,kind,error});
 }
 function paint(s,t){
  if(ctx.reset)ctx.reset();
  else{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);}
  s.variant.paint(ctx,s.image,t);
 }
 function prepareAudio(s){
  if(!s.preparing&&s.scene.sound){
   const Offline=win.OfflineAudioContext??win.webkitOfflineAudioContext;
   s.preparing=(async()=>{
    if(!Offline)throw Error('內建音效無法準備。');
    const rate=44100,offline=new Offline(2,Math.ceil(rate*s.scene.seconds),rate);
    let dispose;
    try{
     dispose=s.scene.sound(offline,0,offline.destination);
     const buffer=await offline.startRendering();
     if(active(s))s.buffer=buffer;
    }finally{dispose?.();}
   })().catch(error=>{
    if(active(s)){
     s.bufferError=error;
     if(s.intent&&admissible()&&prefs(s)>0)report(s,'audio',error);
    }
   }).finally(()=>{if(active(s))sync();});
  }
 }
 function sound(s){
  const volume=prefs(s);
  if(gain&&audio?.state==='running')gain.gain.setValueAtTime(volume,audio.currentTime);
  if(!s.scene.sound||!volume)return true;
  if(s.bufferError){report(s,'audio',s.bufferError);return false;}
  if(audio?.state!=='running'){
   // Try one automatic recovery per interruption of an already unlocked
   // context. A blocked native resume must not leave the overlay hung.
   if(audio&&hasRun&&!unlocking&&!s.triedResume){
    s.triedResume=true;void resumeAudio();
   }
   if(!unlocking)report(s,'audio',Error('需要恢復內建音效才能繼續播放。'));
   return false;
  }
  s.triedResume=false;
  if(!s.buffer){prepareAudio(s);return false;}
  if(!voice){
   const v=audio.createBufferSource();
   try{
    v.buffer=s.buffer;v.connect(gain);
    const offset=elapsed(s);
    if(offset<s.buffer.duration){v.start(0,offset);voice=v;}
    else v.disconnect();
   }catch(error){try{v.disconnect();}catch{}report(s,'audio',error);return false;}
  }
  return true;
 }
 function frame(s){
  if(!active(s)||s.origin===null)return;
  raf=null;
  if(!s.intent||!admissible()){hold(s);return;}
  try{
   if(!sound(s)){if(active(s)&&s.origin!==null)hold(s);return;}
   const t=elapsed(s);paint(s,t);s.elapsed=t;
   if(t>=s.scene.seconds){
    s.origin=null;s.intent=false;cancelClock();publish(s,'ended');
    if(active(s)&&s.phase==='ended')onEnded({id:s.id,time:t,seconds:s.scene.seconds});
   }else{
    publish(s,'playing');
    if(active(s)&&s.origin!==null&&raf===null)raf=win.requestAnimationFrame(()=>frame(s));
   }
  }catch(error){report(s,'resource',error);}
 }
 function sync(){
  const s=shot;
  if(!s?.scene||!active(s))return;
  if(!s.intent||!admissible()){
   if(s.origin!==null)hold(s);
   return;
  }
  if(s.audioError){
   if(prefs(s)>0)return;
   s.audioError=false;
  }
  try{
   if(!sound(s)){if(s.origin!==null)hold(s);return;}
   if(!active(s)||!s.intent)return;
   if(s.origin===null)s.origin=time()-s.elapsed;
   if(s.phase!=='playing')publish(s,'playing');
   if(active(s)&&s.origin!==null&&raf===null)raf=win.requestAnimationFrame(()=>frame(s));
  }catch(error){report(s,'audio',error);}
 }
 let unlocking=null,hasRun=false;
 function resumeAudio(){
  const context=audio;
  // Install the in-flight marker first: resume may synchronously dispatch
  // statechange before returning, especially under a test/mock.
  let finish;
  const task=new Promise(resolve=>{finish=resolve;});
  unlocking=task;
  let settled=false,timer;
  function settle(ok){
   if(settled)return;
   settled=true;if(timer!==undefined)win.clearTimeout(timer);
   if(unlocking===task)unlocking=null;
   if(ok&&context===audio){
    hasRun=true;
    if(shot&&!shot.bufferError)shot.audioError=false;
   }
   sync();finish(ok);
  }
  if(win.setTimeout)timer=win.setTimeout(()=>settle(false),1600);
  try{Promise.resolve(context.resume()).then(()=>settle(context.state==='running'),()=>settle(false));}
  catch{settle(false);}
  return task;
 }
 function unlock(){
  if(closed)return Promise.resolve(false);
  // Must run before the host awaits a resource read or an authoritative write.
  // This context belongs exclusively to P-23; never resume/suspend the BGM graph.
  try{
   if(!audio){
    const Audio=win.AudioContext??win.webkitAudioContext;
    if(!Audio)return Promise.resolve(false);
    audio=new Audio();gain=audio.createGain();gain.connect(audio.destination);
    audio.addEventListener?.('statechange',sync);
   }
   if(audio.state==='running'){
    hasRun=true;
    if(shot&&!shot.bufferError)shot.audioError=false;
    sync();return Promise.resolve(true);
   }
   if(shot)shot.triedResume=true;
   return resumeAudio();
  }catch{return Promise.resolve(false);}
 }
 function stop(){
  const s=shot;shot=null;cancelClock();
  canvas.style.visibility='hidden';
  if(s){
   canvas.width=canvas.width; // reset the backing store, including any paint state
   s.controller.abort();
   s.release?.();
  }
  if(!closed)onState({phase:'idle',time:0,seconds:0});
 }
 async function open({id,dice,orientation,mode='play'}){
  if(closed)return false;
  if(!['desktop','mobile'].includes(orientation)||!['play','paused','tail'].includes(mode))
   throw Error('Unknown P-23 player orientation or mode');
  stop();
  const s={id,phase:'loading',elapsed:0,origin:null,intent:mode==='play',
   controller:new AbortController()};
  shot=s;publish(s);
  let resource;
  try{
   resource=await load({id,dice,orientation,signal:s.controller.signal});
   if(!active(s)){resource?.release?.();return false;}
   const {scene,variant,image,release}=resource;
   s.release=release;
   if(!Number.isFinite(scene?.seconds)||scene.seconds<=0||typeof variant?.paint!=='function'||!image)
    throw Error('Invalid P-23 scene');
   Object.assign(s,{scene,variant,image});
   canvas.width=orientation==='desktop'?1600:900;
   canvas.height=orientation==='desktop'?900:1600;
   s.elapsed=mode==='tail'?scene.seconds:0;paint(s,s.elapsed);
   if(!active(s))return false;
   canvas.style.visibility='';
   publish(s,mode==='tail'?'ended':'paused');
   if(active(s))sync();
   return active(s);
  }catch(error){
   if(active(s))report(s,'resource',error);
   return false;
  }
 }
 function play(){
  const s=shot;
  if(!s?.scene||!active(s)||s.elapsed>=s.scene.seconds)return;
  s.intent=true;sync();
 }
 function pause(){
  const s=shot;if(!s||!active(s))return;
  s.intent=false;
  if(s.scene&&s.phase!=='ended')hold(s);
 }
 function seek(t){
  const s=shot;
  if(!s?.scene||!active(s)||!Number.isFinite(t))return;
  hold(s,{checkpoint:false,publishState:false});
  s.elapsed=clamp(t,0,s.scene.seconds);
  if(s.elapsed===s.scene.seconds)s.intent=false;
  try{paint(s,s.elapsed);publish(s,s.elapsed===s.scene.seconds?'ended':'paused');sync();}
  catch(error){report(s,'resource',error);}
 }
 function useSilent(){
  const s=shot;if(!s?.scene||!active(s))return;
  s.silent=true;s.audioError=false;sync();
 }
 const events=[[doc,'visibilitychange'],[win,'focus'],[win,'blur'],[win,'resize'],[win,'orientationchange'],[win,'pageshow'],[win.screen?.orientation,'change']];
 for(const [target,name] of events)target?.addEventListener?.(name,sync);
 const hide=()=>{if(shot?.scene&&active(shot)&&shot.origin!==null)hold(shot);};
 win.addEventListener('pagehide',hide);
 function destroy(){
  if(closed)return;
  closed=true;stop();
  for(const [target,name] of events)target?.removeEventListener?.(name,sync);
  win.removeEventListener('pagehide',hide);
  audio?.removeEventListener?.('statechange',sync);
  gain?.disconnect();if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});
  audio=null;gain=null;
 }
 return Object.freeze({open,unlock,play,pause,seek,sync,useSilent,stop,destroy});
}
