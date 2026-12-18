'use strict';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu=$('#scene'), choices=$('#variant'), statusButton=$('#status');
const range=$('input'), sound=$('#sound');
const career=frameElement?.careerAnimationOptions??null;
const audio=career?.audio??new Audio();
const gallery=career?null:frameElement?.galleryAnimationOptions;
const web=career?new URL(career.assetWeb):new URL('./web/',parent.document.baseURI);
if(career)mode=career.mode;
const finish=$('#continue');
const displayTitle=()=>career?.title??program[index].title;
const sharedAsset=async url=>{
 try{return await gallery?.read?.(url.href)??null;}catch{return null;}
};
let calibration;
const getCalibration=()=>calibration??=(async()=>{
 const url=new URL('portrait-calibration.json',web);
 const blob=await sharedAsset(url);
 if(blob)try{return JSON.parse(await blob.text());}catch{/* Retry by URL. */}
 const r=await fetch(url);
 if(!r.ok)throw Error('Portrait calibration unavailable');
 return r.json();
})().catch(error=>{calibration=null;throw error;});
let index=0,variant=0,versionData,shots=[],ticket=0,ready=false,muted=gallery?.muted??false;
let clipStart=0,clipEnd=0,clock=null,playEpoch=0,blockedResume=false;
let galleryAudioState='idle',careerSilent=false,careerSeekCleanup=null;
const careerPlay=$('#play'),careerSilentButton=$('#career-watch-silent'),careerAudioStatus=$('#career-audio-status');
const again=$('#again'), controls=$('fieldset');
let careerPhase='loading', audioRetryAt=null;
function setCareerPhase(phase){
 if(!career)return;
 careerPhase=phase;
 controls.hidden=phase!=='ended'&&phase!=='audio';
 again.hidden=finish.hidden=phase!=='ended';
 careerPlay.hidden=careerSilentButton.hidden=phase!=='audio';
 if(phase!=='audio')showCareerAudio('');
}
function finishCareerClip(){
 setCareerPhase('ended');
 finish.focus({preventScroll:true});
}
function showCareerAudio(state,notice=''){
 if(!career)return;
 careerAudioStatus.dataset.audioState=state;
 careerAudioStatus.textContent=notice;careerAudioStatus.hidden=!notice;

}
function stopForCareerAudio(state,notice){
 pause();
 if(!paintSafely(time))return;
 audioRetryAt=time;setCareerPhase('audio');
 showCareerAudio(state,notice);
 careerPlay.textContent=time===clipStart?'開始有聲動畫':'繼續有聲動畫';
 careerPlay.focus({preventScroll:true});
 careerSilentButton.hidden=false;
}
function careerAudioFailure(error,seek=false){
 if(error?.name==='NotAllowedError'){
  stopForCareerAudio('blocked','瀏覽器需要你點一下，才能開始有聲播放。');
 }else if(seek){
  stopForCareerAudio('seek','音訊播放位置尚未準備好。你可以重試或選擇無聲觀看。');
 }else if(audio.error||error?.name==='NotSupportedError'){
  stopForCareerAudio('failed',audio.error?.code===3?'音檔無法解碼。你可以重試或選擇無聲觀看。':'音檔無法載入。你可以重試或選擇無聲觀看。');
 }else{
  stopForCareerAudio('stalled','音樂尚未開始或已中斷。你可以重試或選擇無聲觀看。');
 }
}
function showGalleryAudio(state){
 if(!gallery)return;
 galleryAudioState=state;
 const labels={muted:'開啟音樂',preparing:'音樂準備中',starting:'音樂啟動中',playing:'關閉音樂',
  paused:'關閉音樂',armed:'關閉音樂',blocked:'點一下開啟音樂',failed:'重試音樂',stalled:'重試音樂',idle:'關閉音樂'};
 const detail={preparing:'正在準備音樂',blocked:'瀏覽器未允許自動播放，請點一下開啟音樂。',
  stalled:'音樂未開始播放，動畫仍可觀看。',armed:'音樂已開啟，下次播放時生效。',failed:'音檔無法載入或解碼，動畫仍可觀看。'}[state];
 const note=$('#gallery-audio-status');
 sound.textContent=labels[state];sound.dataset.audioState=state;
 sound.setAttribute('aria-pressed',state==='playing'||state==='paused'||state==='armed');
 sound.disabled=state==='preparing'||state==='starting';
 note.textContent=detail??'';note.hidden=!detail;
}
const gallerySource=()=>new URL('assets/music/'+program[index].music+'.ogg',web).href;
function galleryPlayError(error){
 if(error?.name==='NotAllowedError')return 'blocked';
 if(error?.name==='NotSupportedError'||audio.error)return 'failed';
 return 'stalled';
}
function paint(t){
  time=t;
  const {start:begin,end}=cutAt(t);
  const at=!reduced?t:!index?duration:Math.min(clipEnd,begin+(end-begin)*.88);
  if(index===0)classroom(at);
  else if(program[index].moment)momentScene(at);
  else if(program[index].art)encounter(at);
  else montage(at);
  if(range)range.value=t;
  if(!career)$('output').value=(t-clipStart).toFixed(1)+' / '+(clipEnd-clipStart).toFixed(1)+' s';
  audio.volume=(career?.volume??.52)*Math.max(0,Math.min(1,(t-clipStart)*3,(clipEnd-t)*2));
}
function paintSafely(t){
 try{paint(t);return true;}
 catch(error){if(!career)throw error;pause();career.onError();return false;}
}
function pause(){
  ++playEpoch;
  careerSeekCleanup?.();
  cancelAnimationFrame(frame);
  frame=null;clock=null;
  audio.pause();
  $('#play').textContent='播放';
}
function silentClock(now,at){
  audio.pause();
  clock={kind:'silent',start:now,at};
}
function tick(now){
  if(!clock)return;
  if(career&&!career.allowed()){blockedResume=true;pause();return;}
  let next;
  if(clock.kind==='audio'){
    // Audio clocks drive the visible playhead after playback is accepted.
    // Decode/network stalls stop the image too; permanently stalled or
    // blocked music falls back once to a monotonic, silent clock.
    const a=audio.currentTime;
    if(!clock.pendingSeek&&!audio.paused&&a>clock.last+.001){
      clock.last=a;clock.moved=now;next=a;
      if(career&&!clock.hasStarted){clock.hasStarted=true;showCareerAudio('playing');}
      if(gallery&&galleryAudioState!=='playing')showGalleryAudio('playing');
    }else if(now-clock.moved>(career&&!clock.hasStarted?4000:1200)||audio.ended||audio.error){
      if(career){careerAudioFailure(null,clock.pendingSeek&&!audio.error);return;}
      if(gallery)showGalleryAudio(audio.error?'failed':'stalled');
      silentClock(now,time);
    }else next=time;
  }
  if(clock.kind==='silent')next=clock.at+(now-clock.start)/1000;
  if(!paintSafely(Math.min(clipEnd,Math.max(time,next))))return;
  if(time===clipEnd){
    pause();
    if(career)finishCareerClip();
  }else frame=requestAnimationFrame(tick);
  if(gallery&&time===clipEnd&&galleryAudioState==='playing')showGalleryAudio('paused');
}
function soundLabel(){
  if(gallery){showGalleryAudio(muted?'muted':'idle');return;}
  sound.textContent=muted?'開啟音樂':'關閉音樂';
  sound.setAttribute('aria-pressed',!muted);
}
function play(from){
  pause();if(!ready||career&&!career.allowed())return;
  setCareerPhase('playing');
  const epoch=playEpoch,now=performance.now();time=from;
  $('#play').textContent='暫停';
  if(muted||careerSilent){
    showCareerAudio(muted?'muted':'silent',careerSilent?'本段以無聲模式播放。':'');
    silentClock(now,from);
  }
  else if(gallery&&audio.error){showGalleryAudio('failed');silentClock(now,from);}
  else {
    clock={kind:'audio',last:from,moved:now};
    if(gallery)showGalleryAudio('starting');
    showCareerAudio('starting');
    // Some engines reject a seek before metadata exists. Only fall back
    // for this play request; a stale promise never revives a stopped clip.
    const fallback=error=>{
     if(epoch===playEpoch&&clock?.kind==='audio'){
      if(career){careerAudioFailure(error);return;}
      if(gallery)showGalleryAudio(galleryPlayError(error));
      silentClock(performance.now(),time);
     }
    };
    try {
      if(career&&audio.error)audio.load();
      if(career&&audio.readyState===0){
       // Do not await metadata before calling play() in a trusted click.
       const seek=()=>{
        careerSeekCleanup?.();
        if(epoch!==playEpoch||clock?.kind!=='audio')return;
        try{audio.currentTime=from;clock.pendingSeek=false;}
        catch(error){careerAudioFailure(error,true);}
       };
       clock.pendingSeek=true;
       careerSeekCleanup=()=>{audio.removeEventListener('loadedmetadata',seek);careerSeekCleanup=null;};
       audio.addEventListener('loadedmetadata',seek);
      }else if(gallery&&audio.readyState===0){
       // Seek on metadata if this engine cannot seek yet. Do not wait for
       // metadata to call play() in the recovery click's user gesture.
       audio.addEventListener('loadedmetadata',()=>{
        if(epoch===playEpoch&&clock?.kind==='audio')audio.currentTime=from;
       },{once:true});
      }else if(career){
       try{audio.currentTime=from;}catch(error){careerAudioFailure(error,true);return;}
      }else audio.currentTime=from;
      Promise.resolve(audio.play()).catch(fallback);
    }catch(error){fallback(error);}
  }
  tick(now);
}
// Hold at most one outgoing clip's reusable decoded images, excluding any
// pictures shared with the selected clip. Never accumulate a gallery of clips.
const decodedBudget=72*1024*1024;
let activeImages=new Map(),warmImages=new Map(),decodedBytes=0;
let decodeLanes=0,decodeWait=[],musicBlob,stopMusic;
const pending=new Map();
async function galleryImage(path,id){
 const use=result=>result.catch(error=>{
  if(id===ticket&&error.message==='Superseded animation')return galleryImage(path,id);
  throw error;
 });
 if(pending.has(path))return use(pending.get(path));
 const work=(async()=>{
  if(decodeLanes>=4)await new Promise(resolve=>decodeWait.push(resolve));
  else decodeLanes++;
  try{
   if(id!==ticket)throw Error('Superseded animation');
   const url=new URL('assets/'+path,web),blob=await sharedAsset(url);
   const objectURL=blob&&URL.createObjectURL(blob);
   try{return await load(path,objectURL);}
   catch(error){if(!objectURL||id!==ticket)throw error;return await load(path);}
   finally{if(objectURL)URL.revokeObjectURL(objectURL);}
  }finally{
   if(decodeWait.length)decodeWait.shift()();else decodeLanes--;
  }
 })();
 const result=work.finally(()=>{if(pending.get(path)===result)pending.delete(path);});
 pending.set(path,result);
 return use(result);
}
function rememberImages(outgoing,loaded){
 activeImages=loaded;
 warmImages=new Map();
 decodedBytes=0;
 for(const [path,image] of outgoing){
  if(loaded.has(path))continue;
  const size=image.naturalWidth*image.naturalHeight*4;
  if(decodedBytes+size>decodedBudget)continue;
  warmImages.set(path,image);decodedBytes+=size;
 }
}
if(gallery)audio.addEventListener('error',()=>{
 if(!musicBlob||audio.src!==musicBlob)return;
 URL.revokeObjectURL(musicBlob);musicBlob=null;
 audio.src=audio.dataset.source;
});
async function selectMusic(source,id){
 if(!gallery){if(audio.src!==source)audio.src=source;return;}
 if(audio.dataset.source===source)return;
 const blob=await sharedAsset(new URL(source));
 if(id!==ticket||audio.dataset.source===source)return;
 const previous=musicBlob;
 musicBlob=blob&&URL.createObjectURL(blob);
 audio.src=musicBlob||source;
 audio.dataset.source=source;
 if(previous)URL.revokeObjectURL(previous);
}
function awaitMusic(){
 if(muted||audio.readyState>=3||audio.error||gallery&&!audio.canPlayType('audio/ogg'))return null;
 return new Promise(resolve=>{
  const done=()=>{
   clearTimeout(timeout);
   audio.removeEventListener('canplay',done);
   audio.removeEventListener('error',done);
   if(stopMusic===done)stopMusic=null;
   resolve();
  };
  const timeout=setTimeout(done,1800);
  stopMusic=done;
  audio.addEventListener('canplay',done);
  audio.addEventListener('error',done);
 });
}
async function prepare(){
  const id=++ticket;
  pause();stopMusic?.();ready=false;shots=[];
  if(gallery){for(const person of cast)delete person.image;for(const layout of Object.values(layouts))delete layout.bg;}
  $('fieldset').disabled=true;
  statusButton.hidden=false;statusButton.disabled=true;statusButton.textContent='載入中…';
  index=menu.selectedIndex;variant=career?.version??choices.selectedIndex;
  const item=program[index];
  versionData=item.versions[variant];
  duration=item.seconds;clipStart=career?.clip?.[0]??0;clipEnd=career?.clip?.[1]??duration;
  if(career?.date)versionData={...versionData,date:career.date.replaceAll('-','.')};
  if(range){range.min=clipStart;range.max=clipEnd;}
  const source=new URL('assets/music/'+item.music+'.ogg',web).href;
  audio.preload='auto';
  if(gallery)showGalleryAudio(muted?'muted':'preparing');
  showCareerAudio(muted?'muted':'preparing');
  const musicReady=gallery
   ?muted?null:selectMusic(source,id).then(()=>id===ticket?awaitMusic():null)
   :muted?null:(audio.src!==source&&(audio.src=source),awaitMusic());
  const cache=new Map(),loaded=new Map();
  const outgoing=activeImages,reusable=warmImages;
  if(gallery){activeImages=new Map();warmImages=new Map();decodedBytes=0;}
  function get(path){
    if(!cache.has(path)){
     if(gallery){
      const hit=outgoing.get(path)??reusable.get(path);
      cache.set(path,(hit?Promise.resolve(hit):galleryImage(path,id)).then(image=>{
       loaded.set(path,image);return image;
      }));
     }else cache.set(path,load(path));
    }
    return cache.get(path);
  }
  try{
    if(gallery)for(const shot of versionData.shots){
     // Start background IO alongside calibration and portraits. Observe
     // errors here until the same promise joins the real shot below.
     get('backgrounds/'+mode+'/'+shot.bg+'.webp').catch(()=>{});
    }
    const {sheets}=career&&!career.actors?.length&&!career.actorsByShot?.some(row=>row.length)?{sheets:{}}:await getCalibration();
    if(id!==ticket)return;
    const result=await Promise.all(versionData.shots.map(async(original,shotIndex)=>{
      const shot=career?{...original,caption:career.caption??original.caption,bg:career.background??original.bg}:original;
      const castForShot=career
       ?career.actorsByShot?.[shotIndex]??(career.actors??[]).slice(!index?shotIndex*2:0,!index?shotIndex*2+2:2)
       :(shot.students??pairs[shot.group]).map(art=>({art,wear:shot.wear,cell:shot.cell}));
      const people=(await Promise.all(castForShot.map(async({art:num,wear,cell})=>{
        if(!/^student-0(?:[0-3][0-9]|4[0-4])$/.test('student-'+String(num).padStart(3,'0')))return null;
        const key='student-'+String(num).padStart(3,'0');
        const meta=sheets[key+'/'+wear];
        // Unknown/absent art never gets swapped to a different child.
        if(!meta)return null;
        const image=await get('characters/students/'+key+'/'+key+'-full-sheet-'+wear+'.png');
        if(image.naturalWidth!==meta.width||image.naturalHeight!==meta.height)throw Error(key);
        return {image,meta,num,cell};
      }))).filter(Boolean);
      const image=await get('backgrounds/'+mode+'/'+shot.bg+'.webp');
      return {...shot,image,people};
    }));
    if(id!==ticket)return;
    if(!gallery)await musicReady;
    if(id!==ticket)return;
    shots=result;
    const view=layouts[mode];
    canvas.width=view.w;canvas.height=view.h;
    if(!index){
      view.bg=shots[0].image;
      const people=shots.flatMap(s=>s.people);
      if(!career)for(const student of cast)student.image=people.find(p=>p.num===Number(student[0])).image;
    }else{
      for(const student of cast)delete student.image;
      for(const layout of Object.values(layouts))delete layout.bg;
    }
    $('#wide')?.setAttribute('aria-pressed',mode==='desktop');
    $('#tall')?.setAttribute('aria-pressed',mode==='mobile');
    if(gallery){
     rememberImages(outgoing,loaded);
     paint(time);
     statusButton.hidden=true;
     if(musicReady)await musicReady;
     if(id!==ticket)return;
    }
    controls.disabled=false;statusButton.hidden=true;ready=true;
    if(career){
      career.onReady();
      if(reduced){if(paintSafely(clipEnd))finishCareerClip();}
      else if(!document.hidden&&career.allowed())play(time);
      else {setCareerPhase('playing');blockedResume=true;paintSafely(time);}
    }else if(resume&&!document.hidden)play(time);
    else {paint(time);if(gallery&&!muted)showGalleryAudio(audio.error?'failed':'paused');}
  }catch(error){
    if(id!==ticket)return;
    if(career){career.onError();return;}
    console.error(error);statusButton.hidden=false;statusButton.disabled=false;statusButton.textContent='載入失敗，點此重試';
  }
}
let resume;
function select(){
  time=career?.clip?.[0]??0;resume=!reduced;
  if(gallery&&ready&&index===menu.selectedIndex&&variant===choices.selectedIndex){
   if(resume&&!document.hidden)play(time);
   else {pause();paint(time);}
   return;
  }
  prepare();
}
function changeMenu(initial=0){
  choices.replaceChildren(...program[menu.selectedIndex].versions.map(v=>new Option(v.name)));
  choices.disabled=choices.length===1;
  if(Number.isInteger(initial)&&initial>=0&&initial<choices.length)choices.selectedIndex=initial;
  select();
}
function switchMode(next){
  if(next===mode)return;
  resume=!!frame;mode=next;prepare();
}
// Keep published links stable while presenting one continuous menu.
const counts={A:0,B:0,C:0};
program.forEach((item,i)=>{
  const series=item.moment?'C':item.art?'B':'A';
  const key=series+String(++counts[series]).padStart(2,'0');
  menu.append(new Option(String(i+1).padStart(2,'0')+'　'+item.title,key));
});
if([...menu.options].some(o=>o.value===frameElement.dataset.scene))menu.value=frameElement.dataset.scene;
menu.onchange=changeMenu;
choices.onchange=select;
if(gallery){
 const prev=$('#scene-prev'),next=$('#scene-next');
 const syncSteps=()=>{
  prev.disabled=menu.selectedIndex<=0;
  next.disabled=menu.selectedIndex<0||menu.selectedIndex>=menu.options.length-1;
 };
 const step=offset=>{
  const target=menu.selectedIndex+offset;
  if(target<0||target>=menu.options.length)return;
  menu.selectedIndex=target;
  menu.dispatchEvent(new Event('change'));
 };
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);
 menu.addEventListener('change',syncSteps);
 // Catalog/search/share selection updates the menu and dispatches a version change.
 choices.addEventListener('change',syncSteps);
 syncSteps();
}
if(career){
 again.onclick=()=>{
  if(careerPhase!=='ended'||!career.allowed())return;
  careerSilent=false;audioRetryAt=null;
  if(reduced){
   // Respect the same reduced-motion policy as the initial presentation.
   setCareerPhase('playing');
   if(paintSafely(clipStart))frame=requestAnimationFrame(()=>{frame=null;if(paintSafely(clipEnd))finishCareerClip();});
  }else play(clipStart);
 };
 finish.onclick=()=>{if(careerPhase==='ended'&&career.allowed())career.onFinish();};
 careerPlay.onclick=()=>{if(careerPhase==='audio'&&career.allowed())play(audioRetryAt);};
 careerSilentButton.onclick=()=>{if(careerPhase==='audio'&&career.allowed()){careerSilent=true;play(audioRetryAt);}};
}else{
 $('#wide').onclick=()=>switchMode('desktop');
 $('#tall').onclick=()=>switchMode('mobile');
 again.onclick=()=>play(clipStart);
 $('#skip').onclick=()=>{pause();paint(clipEnd);if(gallery&&galleryAudioState==='playing')showGalleryAudio('paused');};
 $('#play').onclick=()=>{
  if(frame){pause();if(gallery&&galleryAudioState==='playing')showGalleryAudio('paused');}
  else play(time===clipEnd?clipStart:time);
 };
 range.oninput=()=>{pause();paint(Number(range.value));if(gallery&&galleryAudioState==='playing')showGalleryAudio('paused');};
}
if(sound)sound.onclick=()=>{
 if(!gallery){
  muted=!muted;soundLabel();
  if(muted)stopMusic?.();
  if(ready&&frame)play(time);
  else if(!muted&&ready)play(time===clipEnd?clipStart:time);
  return;
 }
 if(!ready)return;
 const recovery=['muted','blocked','failed','stalled'].includes(galleryAudioState);
 if(!recovery){
  muted=true;gallery.onMuteChange?.(true);showGalleryAudio('muted');stopMusic?.();
  if(frame)play(time);
  return;
 }
 muted=false;gallery.onMuteChange?.(false);
 const source=gallerySource();
 if(audio.error||audio.dataset.source!==source){
  const previous=musicBlob;musicBlob=null;
  audio.dataset.source=source;
  audio.src=source;if(previous)URL.revokeObjectURL(previous);
 }
 // A finished clip never starts again just because music was enabled.
 if(time>=clipEnd){showGalleryAudio('armed');return;}
 // No async work here: the iframe's own trusted click calls HTMLMediaElement.play().
 play(time);
};
if(!career)statusButton.onclick=()=>gallery?prepare():parent.location.reload();
function syncCareerPlayback(){
 if(!career.allowed()||document.hidden){
  if(careerPhase==='playing'){blockedResume=true;pause();}
 }else if(blockedResume&&ready&&careerPhase==='playing'){
  blockedResume=false;
  if(reduced){if(paintSafely(clipEnd))finishCareerClip();}
  else play(time);
 }
}
document.addEventListener('visibilitychange',()=>{
 if(career)syncCareerPlayback();
 else if(document.hidden)pause();
});
if(career){
 muted=career.muted;
 window.addEventListener('career-direction',syncCareerPlayback);
}
window.addEventListener('gallery-close',()=>{++ticket;pause();stopMusic?.();if(!career){audio.removeAttribute('src');audio.load();}
 if(musicBlob)URL.revokeObjectURL(musicBlob);activeImages.clear();warmImages.clear();decodedBytes=0;
},{once:true});
if(!career)soundLabel();changeMenu(gallery?.version??0);
