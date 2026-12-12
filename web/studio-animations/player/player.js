'use strict';
const audio=new Audio();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu=$('#scene'), choices=$('#variant'), statusButton=$('#status');
const range=$('input'), sound=$('#sound');
const career=frameElement?.careerAnimationOptions??null;
const web=career?new URL(career.assetWeb):new URL('./web/',parent.document.baseURI);
if(career)mode=career.mode;
const finish=$('#continue');
const displayTitle=()=>career?.title??program[index].title;
let calibration;
const getCalibration=()=>calibration??=fetch(new URL('portrait-calibration.json',web)).then(r=>{
 if(!r.ok)throw Error('Portrait calibration unavailable');
 return r.json();
}).catch(error=>{calibration=null;throw error;});
let index=0,variant=0,versionData,shots=[],ticket=0,ready=false,muted=false;
let clipStart=0,clipEnd=0,clock=null,playEpoch=0,blockedResume=false,viewResume=false;
function paint(t){
  time=t;
  const {start:begin,end}=cutAt(t);
  const at=!reduced?t:!index?duration:Math.min(clipEnd,begin+(end-begin)*.88);
  if(index===0)classroom(at);
  else if(program[index].moment)momentScene(at);
  else if(program[index].art)encounter(at);
  else montage(at);
  range.value=t;
  $('output').value=(t-clipStart).toFixed(1)+' / '+(clipEnd-clipStart).toFixed(1)+' s';
  audio.volume=(career?.volume??.52)*Math.max(0,Math.min(1,(t-clipStart)*3,(clipEnd-t)*2));
}
function pause(){
  ++playEpoch;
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
    if(!audio.paused&&a>clock.last+.001){
      clock.last=a;clock.moved=now;next=a;
    }else if(now-clock.moved>1200||audio.ended||audio.error){
      silentClock(now,time);
    }else next=time;
  }
  if(clock.kind==='silent')next=clock.at+(now-clock.start)/1000;
  paint(Math.min(clipEnd,Math.max(time,next)));
  if(time===clipEnd){
    pause();
    if(career){
      if(career.important){finish.hidden=false;finish.focus({preventScroll:true});}
      else career.onFinish();
    }
  }else frame=requestAnimationFrame(tick);
}
function soundLabel(){
  sound.textContent=muted?'開啟音樂':'關閉音樂';
  sound.setAttribute('aria-pressed',!muted);
}
function play(from){
  pause();if(!ready||career&&!career.allowed())return;
  if(finish)finish.hidden=true;
  const epoch=playEpoch,now=performance.now();time=from;
  $('#play').textContent='暫停';
  if(muted) silentClock(now,from);
  else {
    clock={kind:'audio',last:from,moved:now};
    // Some engines reject a seek before metadata exists. Only fall back
    // for this play request; a stale promise never revives a stopped clip.
    const fallback=()=>{
     if(epoch===playEpoch&&clock?.kind==='audio')silentClock(performance.now(),time);
    };
    try {
      audio.currentTime=from;
      Promise.resolve(audio.play()).catch(fallback);
    }catch{fallback();}
  }
  tick(now);
}
async function prepare(){
  const id=++ticket;
  pause();ready=false;shots=[];
  $('fieldset').disabled=true;
  statusButton.hidden=false;statusButton.disabled=true;statusButton.textContent='載入中…';
  index=menu.selectedIndex;variant=career?.version??choices.selectedIndex;
  const item=program[index];
  versionData=item.versions[variant];
  duration=item.seconds;clipStart=career?.clip?.[0]??0;clipEnd=career?.clip?.[1]??duration;
  if(career?.date)versionData={...versionData,date:career.date.replaceAll('-','.')};
  range.min=clipStart;range.max=clipEnd;
  const source=new URL('assets/music/'+item.music+'.ogg',web).href;
  audio.preload='auto';
  if(audio.src!==source)audio.src=source;
  // Buffer alongside image decoding, never block a silent preview indefinitely.
  const musicReady=muted||audio.readyState>=3?null:new Promise(resolve=>{
    const done=()=>{
      clearTimeout(timeout);
      audio.removeEventListener('canplay',done);
      audio.removeEventListener('error',done);
      resolve();
    };
    const timeout=setTimeout(done,1800);
    audio.addEventListener('canplay',done);
    audio.addEventListener('error',done);
  });
  const cache=new Map();
  function get(path){
    if(!cache.has(path))cache.set(path,load(path));
    return cache.get(path);
  }
  try{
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
    await musicReady;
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
    $('#wide').setAttribute('aria-pressed',mode==='desktop');
    $('#tall').setAttribute('aria-pressed',mode==='mobile');
    $('fieldset').disabled=false;statusButton.hidden=true;ready=true;
    if(resume&&!document.hidden&&(!career||career.allowed()))play(time);
    else {if(resume&&career)blockedResume=true;paint(time);}
    if(career&&!resume&&reduced){
      paint(clipEnd);
      if(career.important)finish.hidden=false;
      else if(career.allowed())career.onFinish();
      else blockedResume=true;
    }
  }catch(error){
    if(id!==ticket)return;
    console.error(error);statusButton.disabled=false;statusButton.textContent='載入失敗，點此重試';
  }
}
let resume;
function select(){
  time=career?.clip?.[0]??0;resume=!reduced;prepare();
}
function changeMenu(){
  choices.replaceChildren(...program[menu.selectedIndex].versions.map(v=>new Option(v.name)));
  choices.disabled=choices.length===1;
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
$('#again').onclick=()=>play(clipStart);
$('#skip').onclick=()=>{if(career){career.onFinish();return;}pause();paint(clipEnd)};
if(finish)finish.onclick=()=>career.onFinish();
$('#play').onclick=()=>frame?pause():play(time===clipEnd?clipStart:time);
range.oninput=()=>{pause();paint(Number(range.value))};
sound.onclick=()=>{
  muted=!muted;soundLabel();
  if(ready&&frame)play(time);
  else if(!muted&&ready)play(time===clipEnd?clipStart:time);
};
statusButton.onclick=()=>career?prepare():parent.location.reload();
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){viewResume=!!frame;pause();}
 else if(career&&viewResume){viewResume=false;play(time);}
});
if(career){
 muted=career.muted;
 window.addEventListener('career-direction',()=>{
  if(!career.allowed()){blockedResume||=!!frame;pause();}
  else if(blockedResume&&ready&&!document.hidden){
   blockedResume=false;
   if(reduced&&time===clipEnd&&!career.important)career.onFinish();
   else play(time);
  }
 });
}
window.addEventListener('gallery-close',()=>{++ticket;pause();audio.removeAttribute('src');audio.load()},{once:true});
soundLabel();changeMenu();
