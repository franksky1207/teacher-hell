'use strict';
const audio=new Audio();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu=$('#scene'), choices=$('#variant'), statusButton=$('#status');
const range=$('input'), sound=$('#sound');
const web=new URL('./web/',parent.document.baseURI);
const gallery=frameElement?.galleryAnimationOptions;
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
function paint(t){
  time=t;
  // Reduced motion uses stills at each cut, including all three travel days.
  const {start:begin,end}=cutAt(t);
  const at=!reduced?t:!index?duration:begin+(end-begin)*.88;
  if(index===0) classroom(at);
  else if(program[index].moment) momentScene(at);
  else if(program[index].art) encounter(at);
  else montage(at);
  range.value=t;
  $('output').value=t.toFixed(1)+' / '+duration+' s';
  audio.volume=.52*Math.min(1,t*3,(duration-t)*2);
}
function pause(){
  cancelAnimationFrame(frame);
  frame=null;
  audio.pause();
  $('#play').textContent='播放';
}
function tick(){
  paint(Math.min(duration,(performance.now()-start)/1000));
  if(time===duration) pause();
  else frame=requestAnimationFrame(tick);
}
function soundLabel(){
  sound.textContent=muted?'開啟音樂':'關閉音樂';
  sound.setAttribute('aria-pressed',!muted);
}
function sync(){
  if(muted||!ready)return;
  audio.currentTime=time;
  const id=ticket;
  audio.play().catch(error=>{
    if(id!==ticket||error.name==='AbortError')return;
    muted=true;soundLabel();
    if(error.name!=='NotAllowedError')sound.textContent='重試音樂';
  });
}
function play(from){
  pause();time=from;
  start=performance.now()-time*1000;
  $('#play').textContent='暫停';
  tick();if(frame)sync();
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
 if(audio.dataset.source===source)return;
 const blob=await sharedAsset(new URL(source));
 if(id!==ticket)return;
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
  for(const person of cast)delete person.image;
  for(const layout of Object.values(layouts))delete layout.bg;
  $('fieldset').disabled=true;
  statusButton.hidden=false;statusButton.disabled=true;statusButton.textContent='載入中…';
  index=menu.selectedIndex;variant=choices.selectedIndex;
  const item=program[index];
  versionData=item.versions[variant];
  duration=item.seconds;range.max=duration;
  const source=new URL('assets/music/'+item.music+'.ogg',web).href;
  audio.preload='auto';
  const musicReady=muted?null:selectMusic(source,id).then(()=>id===ticket?awaitMusic():null);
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
    const {sheets}=await getCalibration();
    if(id!==ticket)return;
    const result=await Promise.all(versionData.shots.map(async shot=>{
      const people=await Promise.all((shot.students??pairs[shot.group]).map(async num=>{
        const key='student-'+String(num).padStart(3,'0');
        const meta=sheets[key+'/'+shot.wear];
        const image=await get('characters/students/'+key+'/'+key+'-full-sheet-'+shot.wear+'.png');
        if(!meta||image.naturalWidth!==meta.width||image.naturalHeight!==meta.height)throw Error(key);
        return {image,meta,num};
      }));
      const image=await get('backgrounds/'+mode+'/'+shot.bg+'.webp');
      return {...shot,image,people};
    }));
    if(id!==ticket)return;
    shots=result;
    const view=layouts[mode];
    canvas.width=view.w;canvas.height=view.h;
    if(!index){
      view.bg=shots[0].image;
      const people=shots.flatMap(s=>s.people);
      for(const student of cast)student.image=people.find(p=>p.num===Number(student[0])).image;
    }else{
      for(const student of cast)delete student.image;
      for(const layout of Object.values(layouts))delete layout.bg;
    }
    $('#wide').setAttribute('aria-pressed',mode==='desktop');
    $('#tall').setAttribute('aria-pressed',mode==='mobile');
    rememberImages(outgoing,loaded);
    paint(time);
    statusButton.hidden=true;
    await musicReady;
    if(id!==ticket)return;
    $('fieldset').disabled=false;ready=true;
    if(resume&&!document.hidden)play(time);else paint(time);
  }catch(error){
    if(id!==ticket)return;
    console.error(error);statusButton.hidden=false;statusButton.disabled=false;statusButton.textContent='載入失敗，點此重試';
  }
}
let resume;
function select(){
  time=0;resume=!reduced;
  if(ready&&index===menu.selectedIndex&&variant===choices.selectedIndex){
   if(resume&&!document.hidden)play(time);else{pause();paint(time);}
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
$('#wide').onclick=()=>switchMode('desktop');
$('#tall').onclick=()=>switchMode('mobile');
$('#again').onclick=()=>play(0);
$('#skip').onclick=()=>{pause();paint(duration)};
$('#play').onclick=()=>frame?pause():play(time===duration?0:time);
range.oninput=()=>{pause();paint(Number(range.value))};
sound.onclick=async ()=>{
  const id=ticket;muted=!muted;soundLabel();
  if(!muted){
   await selectMusic(new URL('assets/music/'+program[index].music+'.ogg',web).href,id);
   if(id!==ticket||muted)return;
  }
  if(muted){stopMusic?.();audio.pause();}
  else if(ready&&!frame)play(time===duration?0:time);
  else sync();
};
statusButton.onclick=()=>prepare();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('gallery-close',()=>{++ticket;pause();stopMusic?.();audio.removeAttribute('src');audio.load();
 if(musicBlob)URL.revokeObjectURL(musicBlob);activeImages.clear();warmImages.clear();decodedBytes=0;
},{once:true});
soundLabel();changeMenu(gallery?.version??0);
