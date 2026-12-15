// Standalone comparison only: does not import the player's MusicPlayer,
// register a service worker, or read/write player preferences or saves.
const $ = id => document.getElementById(id);
const root = $('bench');
const FADE = .650;
let tracks = [], selected = 0, mode = 'native', volume = .5;
let current, side, ctx, master, transition, timer, suspension, action = 0, cue = null;

let playIntent=false;

const label = t => t ? t.label + '｜' + t.title : '無';
const active = ch => !!ch && !ch.audio.paused && !ch.audio.ended;
const each = f => { if (current) f(current); if (side) f(side); };
const notice = message => { $('notice').textContent = message; };
const error = message => { $('error').textContent = message; };
const modeName = () => mode === 'gain' ? 'Web Audio GainNode' : 'HTML Audio';
const playing = () => active(current) || active(side);

function render(){
 $('selected').textContent = label(tracks[selected]);
 const live = [current,side].filter(active);
 $('audible').textContent = live.length ? live.map(ch => ch.track.title).join(' ＋ ') : '無';
 $('state').textContent = transition ? '交叉淡入淡出' :
   (side && !live.includes(side) ? '正在準備下一首' :
   (live.length ? (ctx && mode==='gain' && ctx.state!=='running' ? '輸出暫停，請重新解鎖' : '播放中') :
   (current && !current.audio.ended ? '已暫停／待播放' : '未播放')));
 $('active-mode').textContent = Math.round(volume*100)+'%／'+modeName();
 $('percent').textContent = Math.round(volume*100)+'%';
 $('context-state').textContent = ctx ? ctx.state : '尚未初始化';
 const ch = side && !transition ? side : current;
 $('file-state').textContent = !ch ? '尚未載入' :
   (ch.audio.error ? '載入／解碼失敗' : (ch.audio.readyState>=2 ? '已載入並可解碼' : '載入中…'));
 const enabled = $('enabled').checked;
 $('track').disabled = tracks.length===0;
 $('play').disabled = !enabled || !tracks.length;
 $('pause').disabled = !current && !side;
 $('stop').disabled = !current && !side && !ctx && !cue;
 $('crossfade').disabled = !enabled || mode!=='gain' || !active(current) || ctx?.state!=='running';
}
function setVolume(v){
 volume = v;
 $('volume').value = String(Math.round(v*100));
 if (master) master.gain.setValueAtTime(v,ctx.currentTime);
 each(ch => {
  if (ch.gain) return;
  // Safari may ignore non-zero native volume writes. A zero uses the
  // separately supported element mute switch, disclosed in the UI.
  ch.audio.volume = v;
  ch.audio.muted = v===0;
 });
 render();
}
function drop(ch){
 if (!ch) return;
 ch.events.abort();
 ch.audio.pause();
 if (ch.gain){
  ch.gain.gain.cancelScheduledValues(0);
  ch.gain.gain.value=0;
  ch.source.disconnect();
  ch.gain.disconnect();
 }
 ch.audio.removeAttribute('src');
 ch.audio.load();
}
function level(ch,value){
 if (!ch?.gain) return;
 const p=ch.gain.gain, now=ctx.currentTime;
 p.cancelScheduledValues(now);
 p.setValueAtTime(value,now);
}
function clearSide({normalize=true}={}){
 const old=side;
 side=null;
 if (timer) clearTimeout(timer);
 timer=undefined;
 if (transition && current?.gain){
  const {started,length,initial}=transition;
  const t=Math.max(0,Math.min(1,(ctx.currentTime-started)/length));
  level(current,normalize ? 1 : initial+(1-initial)*t);
 }
 transition=undefined;
 drop(old);
 if (normalize) level(current,1);
}
function finishFade(){
 clearSide();
 render();
}
function settleFade(){
 if (!transition) return;
 // Poll only while needed; a suspended audio clock is not elapsed audio.
 timer=undefined;
 if (ctx.currentTime>=transition.started+transition.length-.001) finishFade();
 else if(ctx.state==='running')timer=setTimeout(settleFade,60);
}
function getContext(){
 if (ctx) return ctx;
 const C=window.AudioContext || window.webkitAudioContext;
 if (!C) throw new Error('這個瀏覽器不支援 Web Audio');
 const c=new C();
 try {
  const g=c.createGain();
  g.gain.value=volume;
  g.connect(c.destination);
  ctx=c; master=g;
  c.addEventListener('statechange',()=>{
   if(ctx!==c)return;
   if(c.state==='running'&&transition&&!timer)settleFade();
   render();
  });
  return c;
 } catch(e) {
  void c.close().catch(()=>{});
  throw e;
 }
}
function makeChannel(index,weight){
 const track=tracks[index], audio=new Audio(), events=new AbortController();
 const ch={index,track,audio,events,source:null,gain:null};
 try{
  audio.preload='auto';
  audio.loop=$('loop').checked;
  if (mode==='gain'){
   const c=getContext();
   ch.gain=c.createGain();
   ch.gain.gain.value=weight;
   ch.source=c.createMediaElementSource(audio);
   ch.source.connect(ch.gain);
   ch.gain.connect(master);
  } else {
   audio.volume=volume;
   audio.muted=volume===0;
  }
  for(const event of ['loadeddata','waiting','playing','pause','ended','error']){
   audio.addEventListener(event,()=>{
    if(current!==ch&&side!==ch)return;
    if(event==='ended'&&current===ch&&!side)playIntent=false;
    if(event==='error'){
     error('無法載入或解碼 '+track.title+'（音訊錯誤 '+(audio.error?.code??'未知')+'）。可按「停止測試」後再試。');
     if(side===ch)clearSide();
     else if(current===ch)playIntent=false;
    }
    render();
   },{signal:events.signal});
  }
  audio.src=new URL(track.key+'.ogg',new URL(root.dataset.audio,document.baseURI)).href;
  return ch;
 } catch(e) {
  events.abort();
  try{ch.source?.disconnect();ch.gain?.disconnect();}catch{}
  audio.pause();audio.removeAttribute('src');audio.load();
  throw e;
 }
}
function tryStart(ch,token,ready){
 // Call both synchronously from the same user gesture; do not await either
 // before invoking the other. Safari can otherwise lose user activation.
 const seek=cue?.index===ch.index ? cue.time : null;
 if(seek>0){
  const restore=()=>{
   if(token===action&&current===ch){
    const end=Number.isFinite(ch.audio.duration) ? Math.max(0,ch.audio.duration-.01) : seek;
    try{ch.audio.currentTime=Math.min(seek,end);}catch{}
   }
  };
  if(ch.audio.readyState>=1)restore();
  else ch.audio.addEventListener('loadedmetadata',restore,{once:true,signal:ch.events.signal});
 }
 // While switching on a running graph there is nothing to wake. An explicit
 // stop or return from interruption can still need resume in this gesture,
 // including a stop whose suspend promise has not settled yet.
 const resume=ch.gain && (ctx.state!=='running' || suspension?.context===ctx) ? ctx.resume() : undefined;
 const playback=ch.audio.play();
 void Promise.all([resume,playback]).then(()=>{
  if(token!==action || (current!==ch&&side!==ch))return;
  cue=null;
  ready?.();
  render();
 }).catch(e=>{
  if(token!==action || (current!==ch&&side!==ch))return;
  if(side===ch)clearSide();
  else {ch.audio.pause();playIntent=false;}
  error('播放或音訊解鎖失敗：'+(e.name||'音訊錯誤')+'。請再按一次「播放／解鎖」，或用 A 模式比較。');
  render();
 });
}
function play(){
 if(!$('enabled').checked || !tracks.length)return;
 playIntent=true;
 const token=++action;
 error('');
 clearSide();
 try{
  if(current?.index!==selected || current?.audio.error){
   const old=current;current=null;
   drop(old);
   current=makeChannel(selected,1);
  }
  tryStart(current,token,()=>notice('音訊已開始。可調整滑桿，播放不會重新載入。'));
 }catch(e){
  playIntent=false;
  error('無法初始化音訊：'+e.message+'。可切回 A 模式。');
 }
 render();
}
function pause(){
 playIntent=false;
 ++action;
 current?.audio.pause();
 clearSide();
 notice('已暫停；按播放／解鎖可接續。');
 render();
}
function release({close=false,suspend=false}={}){
 playIntent=false;
 ++action;
 clearSide();
 const old=current;current=null;drop(old);
 if(ctx){
  const c=ctx;
  if(close){
   ctx=null;suspension=null;master.disconnect();master=null;
   void c.close().catch(()=>{});
  }else if(suspend && c.state!=='closed'){
   const pending={context:c};
   suspension=pending;
   void c.suspend().catch(()=>{}).finally(()=>{
    if(suspension===pending)suspension=null;
   });
  }
 }
}
function stop(){
 release({suspend:true});
 cue=null;
 error('');
 notice('已停止並移除播放通道；再次播放會從頭開始。');
 render();
}
function changeMode(next){
 if(next===mode)return;
 const seek=current?.index===selected ? current.audio.currentTime : null;
 release({suspend:next==='native'});
 if(seek!==null)cue={index:selected,time:seek};
 mode=next;
 error('');
 notice('已切換模式及釋放前一條輸出。請按播放／解鎖接續。');
 render();
}
function choose(i){
 if(i===selected || !tracks[i])return;
 // A pending play() is also play intent: the media paused flag may lag.
 const wasLive=playIntent||playing();
 selected=i; $('track').value=String(i);cue=null;
 // Retire media nodes, not the shared audio clock, on ordinary track changes.
 release();
 error('');
 if(wasLive&&$('enabled').checked)play();
 else {
  notice('已選取 '+tracks[i].title+'；按播放／解鎖開始。');
  render();
 }
}
function crossfade(){
 if(mode!=='gain' || !active(current) || ! $('enabled').checked || ctx?.state!=='running')return;
 const token=++action;
 clearSide({normalize:false});
 selected=(selected+1)%tracks.length;
 $('track').value=String(selected);cue=null;
 error('');
 try{
  side=makeChannel(selected,0);
  const incoming=side;
  tryStart(incoming,token,()=>{
   side=current;current=incoming;
   const started=ctx.currentTime, length=FADE;
   // Complementary envelopes guarantee sum <= 1 even after a rapid
   // replacement of an in-progress fade. Global volume sits after both.
   const previous=Math.max(0,Math.min(1,side.gain.gain.value));
   side.gain.gain.setValueAtTime(previous,started);
   side.gain.gain.linearRampToValueAtTime(0,started+length);
   current.gain.gain.setValueAtTime(0,started);
   current.gain.gain.linearRampToValueAtTime(1,started+length);
   transition={started,length,initial:0};
   timer=setTimeout(settleFade,Math.ceil(length*1000));
   notice('交叉淡入淡出：前曲降至 0，後曲逐步提升。');
  });
 } catch(e){clearSide();error('無法開始交叉淡入淡出：'+e.message);}
 render();
}
$('play').addEventListener('click',play);
$('pause').addEventListener('click',pause);
$('stop').addEventListener('click',stop);
$('track').addEventListener('change',e=>choose(Number(e.target.value)));
$('previous').addEventListener('click',()=>{if(tracks.length)choose((selected+tracks.length-1)%tracks.length);});
$('next').addEventListener('click',()=>{if(tracks.length)choose((selected+1)%tracks.length);});
$('loop').addEventListener('change',()=>each(ch=>{ch.audio.loop=$('loop').checked;}));
$('enabled').addEventListener('change',()=>{
 if(!$('enabled').checked){
  pause();notice('音樂已關閉。');
 }else notice('音樂已開啟，按播放／解鎖接續。');
 render();
});
$('volume').addEventListener('input',e=>setVolume(Number(e.target.value)/100));
for(const el of document.querySelectorAll('[data-volume]'))el.addEventListener('click',()=>setVolume(Number(el.dataset.volume)/100));
for(const el of document.querySelectorAll('[name=mode]'))el.addEventListener('change',()=>changeMode(el.value));
$('crossfade').addEventListener('click',crossfade);
addEventListener('pagehide',()=>{
 release({close:true});cue=null;render();
});
render();
try{
 const {MUSIC_TRACKS}=await import(new URL(root.dataset.catalog,document.baseURI).href);
 if(!Array.isArray(MUSIC_TRACKS)||!MUSIC_TRACKS.length)throw new Error('沒有可播放曲目');
 tracks=MUSIC_TRACKS;
 for(const [i,track] of tracks.entries())$('track').add(new Option(label(track),String(i)));
}catch(e){error('無法載入正式曲目名冊：'+e.message);}
render();
