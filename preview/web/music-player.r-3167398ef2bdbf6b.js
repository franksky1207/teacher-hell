/** 15-E background music. Playback is a nonblocking, save-independent UI effect.
 * Browser user gesture controls playback (especially iOS Safari).
 */
import {studioMediaSource} from "./studio-media.r-3167398ef2bdbf6b.js";
import {MUSIC_TRACKS,MUSIC_KEYS} from '../src/runtime/story-music.js';
export {MUSIC_TRACKS,MUSIC_KEYS};
export const MUSIC_STORE_KEY='teacher-hell:music:v1';
export function parseMusicSettings(text){
 try {const data=JSON.parse(text);return {
  enabled:typeof data.enabled==='boolean'?data.enabled:true,
  volume:Number.isFinite(data.volume)?Math.max(0,Math.min(1,data.volume)):0.65
 };} catch {return {enabled:true,volume:0.65};}
}
// Silent PCM: keep the user-activated media element while the local lookup resolves.
const STUDIO_GESTURE_AUDIO='data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA';
export class MusicPlayer {
 constructor({doc=document,store=globalThis.localStorage,AudioClass=globalThis.Audio,readAsset,assetBase=new URL('./web/assets/music/',document.baseURI).href}={}){
  this.doc=doc;this.store=store;this.AudioClass=AudioClass;this.assetBase=assetBase;this.readAsset=readAsset;
  let saved=null;try{saved=store?.getItem(MUSIC_STORE_KEY)}catch{}
  this.settings=parseMusicSettings(saved);this.unlocked=false;this.mood='school';
  this.active=null;this.incoming=null;this.token=0;this.frame=0;this.expanded=false;this.suspensions=0;
  this.context=null;this.contextFailed=false;
  this.mount();
 }
 save(){try{this.store?.setItem(MUSIC_STORE_KEY,JSON.stringify(this.settings));}catch{}}
 mount(){
  const el=this.doc.createElement('aside');el.className='music-dock';el.setAttribute('aria-label','音樂快速控制');
  el.innerHTML=`<button type="button" class="music-dock__toggle" data-music-toggle aria-label="關閉背景音樂" title="背景音樂開關">♪</button><button type="button" class="music-dock__expand" data-music-expand aria-expanded="false" aria-label="展開背景音量" title="調整音量">⌄</button><div class="music-dock__panel" data-music-panel hidden><label>音量 <input type="range" data-music-volume min="0" max="100" value="65"><output data-music-volume-label>45%</output></label></div>`;
  this.doc.body.append(el);this.dock=el;
  this.doc.addEventListener('click',e=>{
   if(e.target.closest('[data-music-toggle]')){e.stopPropagation();this.setEnabled(!this.settings.enabled);if(e.isTrusted&&this.settings.enabled)this.unlock();}
   else if(e.target.closest('[data-music-expand]')){e.stopPropagation();this.expanded=!this.expanded;this.sync();}
  },true);
  this.doc.addEventListener('input',e=>{
   if(e.target.matches('[data-music-volume]')){e.stopPropagation();if(e.isTrusted)this.unlock();this.setVolume(Number(e.target.value)/100);}
  },true);
  this.doc.addEventListener('change',e=>{
   if(e.target.matches('[data-music-enabled]')){e.stopPropagation();this.setEnabled(e.target.checked);if(e.isTrusted&&this.settings.enabled)this.unlock();}
  },true);
  // Wake the shared graph only from a trusted gesture, never from select().
  const gesture=e=>{if(e.isTrusted&&!e.target.closest?.('[data-music-toggle],[data-music-enabled]'))this.unlock();};
  this.doc.addEventListener('pointerdown',gesture,{capture:true});
  this.doc.addEventListener('keydown',gesture,{capture:true});
  this.doc.defaultView?.addEventListener('pagehide',()=>{
   ++this.token;
   if(this.frame)cancelAnimationFrame(this.frame);
   this.frame=0;
   this.stopChannel(this.active);this.stopChannel(this.incoming);
   this.active=this.incoming=null;this.unlocked=false;
   const context=this.context;this.context=null;
   if(context&&context.state!=='closed')void context.close().catch(()=>{});
  });
  this.sync();
 }
 sync(){
  const enabled=this.settings.enabled;
  for(const b of this.doc.querySelectorAll('[data-music-toggle]')){b.textContent=enabled?'♫':'♪̸';b.setAttribute('aria-label',enabled?'關閉背景音樂':'開啟背景音樂');b.title=enabled?'關閉背景音樂':'開啟背景音樂';b.setAttribute('aria-pressed',String(enabled));}
  for(const b of this.doc.querySelectorAll('[data-music-enabled]'))b.checked=enabled;
  for(const b of this.doc.querySelectorAll('[data-music-volume]'))b.value=String(Math.round(this.settings.volume*100));
  for(const b of this.doc.querySelectorAll('[data-music-volume-label]'))b.textContent=Math.round(this.settings.volume*100)+'%';
  const panel=this.dock.querySelector('[data-music-panel]');panel.hidden=!this.expanded;
  this.dock.querySelector('[data-music-expand]').setAttribute('aria-expanded',String(this.expanded));
 }
 unlock(){
  if(!this.settings.enabled||this.suspensions)return;
  if(!this.unlocked){
   const win=this.doc.defaultView;
   const Context=win?.AudioContext??win?.webkitAudioContext;
   if(Context&&!this.contextFailed){try{this.context=new Context();}catch{this.contextFailed=true;}}
   this.unlocked=true;this.wakeContext();this.apply();return;
  }
  this.wakeContext();
  const channel=this.incoming??this.active;
  if(channel?.audio.paused)this.tryPlay(channel);
 }
 wakeContext(){
  const context=this.context;
  if(context&&context.state!=='running'&&context.state!=='closed')void context.resume().catch(()=>{});
 }
 setEnabled(enabled){this.settings.enabled=!!enabled;this.save();this.apply();this.sync();}
 setVolume(volume){this.settings.volume=Math.max(0,Math.min(1,Number(volume)||0));this.save();this.applyVolume();this.sync();}
 select(key){const next=MUSIC_KEYS.has(key)?key:'school';if(this.mood===next)return;this.mood=next;this.apply();}
 stopChannel(channel){
  if(!channel)return;
  channel.controller?.abort();channel.audio.pause();
  channel.node?.disconnect();channel.media?.disconnect();
  if(channel.audio.removeAttribute&&channel.audio.load){channel.audio.removeAttribute('src');channel.audio.load();}
  else channel.audio.src='';
  channel.source?.release();
 }
 newChannel(key){
  const track=MUSIC_TRACKS.find(t=>t.key===key);
  const url=this.assetBase+key+'.ogg';
  const createAudio=()=>{
   const audio=new this.AudioClass(this.readAsset?STUDIO_GESTURE_AUDIO:url);
   audio.loop=true;audio.preload='auto';return audio;
  };
  let audio=createAudio();
  let node,media;
  if(this.context){
   try{
    node=this.context.createGain();node.gain.value=0;
    media=this.context.createMediaElementSource(audio);
    media.connect(node);node.connect(this.context.destination);
   }catch{
    media?.disconnect();node?.disconnect();node=null;
    // An element bound to MediaElementSource no longer has native output.
    if(media){audio.pause();audio.removeAttribute('src');audio.load();audio=createAudio();media=null;}
   }
  }
  if(!node){audio.volume=0;audio.muted=true;}
  audio.addEventListener('error',()=>{console.warn('背景音樂無法載入：'+track.title);},{once:true});
  const channel={key,audio,gain:0,node,media};
  if(this.readAsset){
   const controller=new AbortController();
   channel.controller=controller;
   const {signal}=controller;
   void studioMediaSource(url,this.readAsset,signal).then(source=>{
    if(!source)return;
    if(signal.aborted){source.release();return;}
    channel.source=source;
    audio.src=source.url;
    if(this.settings.enabled&&!this.suspensions)this.tryPlay(channel);
   }).catch(()=>{
    if(signal.aborted)return;
    audio.src=url;
    if(this.settings.enabled&&!this.suspensions)this.tryPlay(channel);
   });
  }
  return channel;
 }
 /** Mute and pause the background channels while a cutscene owns audio.
  * Unlike the settings button, a lease never alters or persists preferences. */
 suspend(){
  this.suspensions++;this.apply();
  let released=false;
  return ()=>{if(released)return;released=true;this.suspensions--;this.apply();};
 }
 applyVolume(){
  for(const ch of [this.active,this.incoming])if(ch){
   const gain=Math.min(1,Math.max(0,ch.gain*this.settings.volume));
   if(ch.node)ch.node.gain.value=gain;
   else {ch.audio.volume=gain;ch.audio.muted=gain===0;}
  }
 }
 // 650 ms crossfade. Same channel never restarts on a normal re-render.
 apply(){
  ++this.token;const token=this.token;
  if(this.frame)cancelAnimationFrame(this.frame);
  if(!this.unlocked||!this.settings.enabled||this.suspensions){
   if(this.active)this.active.audio.pause();
   if(this.incoming){this.stopChannel(this.incoming);this.incoming=null;}
   return;
  }
  if(this.active?.key===this.mood){
   if(this.incoming){this.stopChannel(this.incoming);this.incoming=null;}
   if(this.active.audio.paused)this.tryPlay(this.active);this.active.gain=1;this.applyVolume();return;
  }
  const next=this.incoming?.key===this.mood?this.incoming:this.newChannel(this.mood);
  if(this.incoming&&this.incoming!==next)this.stopChannel(this.incoming);
  // A failed Web Audio attachment must not leave two potentially
  // uncontrolled native outputs on devices that ignore element volume.
  if(this.context&&this.active&&(!this.active.node||!next.node)){
   this.stopChannel(this.active);this.active=null;
  }
  this.incoming=next;this.tryPlay(next);
  const prior=this.active,from=prior?.gain??0,start=performance.now();
  const tick=now=>{
   if(token!==this.token)return;
   const p=Math.min(1,(now-start)/650);
   if(prior&&prior!==next)prior.gain=from*(1-p);
   next.gain=p;this.applyVolume();
   if(p<1)this.frame=requestAnimationFrame(tick);
   else{if(prior&&prior!==next)this.stopChannel(prior);this.active=next;this.incoming=null;this.frame=0;this.applyVolume();}
  };this.frame=requestAnimationFrame(tick);
 }
 tryPlay(ch){try{const promise=ch.audio.play();promise?.catch(()=>{/* Safari permits silent fallback until a later gesture. */});}catch{}}
}
