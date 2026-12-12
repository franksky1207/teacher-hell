'use strict';
const audio=new Audio();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu=$('#scene'), choices=$('#variant'), statusButton=$('#status');
const range=$('input'), sound=$('#sound');
const web=new URL(location.pathname.includes('/animation-preview/') ? '../../preview/web/' : '../../web/',location.href);
const calibration=fetch(new URL('portrait-calibration.json',web)).then(r=>r.json());
let index=0,variant=0,versionData,shots=[],ticket=0,ready=false,muted=false;
function paint(t){
  time=t;
  // Reduced motion uses stills at each cut, including all three travel days.
  const {start:begin,end}=cutAt(t);
  const at=!reduced?t:!index?duration:begin+(end-begin)*.88;
  if(index===0) classroom(at);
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
async function prepare(){
  const id=++ticket;
  pause();ready=false;shots=[];
  $('fieldset').disabled=true;
  statusButton.hidden=false;statusButton.disabled=true;statusButton.textContent='載入中…';
  index=menu.selectedIndex;variant=choices.selectedIndex;
  const item=program[index];
  versionData=item.versions[variant];
  duration=item.seconds;range.max=duration;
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
    const {sheets}=await calibration;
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
    await musicReady;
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
    $('fieldset').disabled=false;statusButton.hidden=true;ready=true;
    if(resume&&!document.hidden)play(time);else paint(time);
  }catch(error){
    if(id!==ticket)return;
    console.error(error);statusButton.disabled=false;statusButton.textContent='載入失敗，點此重試';
  }
}
let resume;
function select(){
  time=0;resume=!reduced;prepare();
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
const collections=['第一批・三年光景','第二批・校園片刻'].map(title=>{
  const group=document.createElement('optgroup');
  group.label=title;
  menu.append(group);
  return group;
});
program.forEach((item,i)=>{
  const batch=item.art?1:0;
  const number=String(collections[batch].children.length+1).padStart(2,'0');
  const key=(batch?'B':'A')+number;
  collections[batch].append(new Option(key+'　'+item.title,key));
});
if([...menu.options].some(o=>o.value===location.hash.slice(1)))menu.value=location.hash.slice(1);
menu.onchange=changeMenu;
choices.onchange=select;
$('#wide').onclick=()=>switchMode('desktop');
$('#tall').onclick=()=>switchMode('mobile');
$('#again').onclick=()=>play(0);
$('#skip').onclick=()=>{pause();paint(duration)};
$('#play').onclick=()=>frame?pause():play(time===duration?0:time);
range.oninput=()=>{pause();paint(Number(range.value))};
sound.onclick=()=>{
  muted=!muted;soundLabel();
  if(muted)audio.pause();
  else if(ready&&!frame)play(time===duration?0:time);
  else sync();
};
statusButton.onclick=()=>location.reload();
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
soundLabel();changeMenu();
