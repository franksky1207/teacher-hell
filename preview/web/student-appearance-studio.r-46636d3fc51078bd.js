// Independent workbench control state. No career/store/Worker dependencies.
import {
 createStudentAppearanceView,STUDENT_APPEARANCE_IDS,STUDENT_APPEARANCE_OUTFITS,STUDENT_APPEARANCE_EXPRESSIONS,
 appearanceCombination,appearanceCombinationIndex
} from "./student-appearance-view.r-46636d3fc51078bd.js";

export const APPEARANCE_STUDIO_COUNT=STUDENT_APPEARANCE_IDS.length*STUDENT_APPEARANCE_OUTFITS.length*STUDENT_APPEARANCE_EXPRESSIONS.length;
const oneStudent=STUDENT_APPEARANCE_OUTFITS.length*STUDENT_APPEARANCE_EXPRESSIONS.length;
const modes=[['specific','指定展示'],['random','隨機展示'],['continuous','連續展示']];
const ranges=[['student','目前學生的全部24種組合'],['wear','全部學生的指定服裝（264組）'],['expression','全部學生的指定表情（176組）'],['all','全部1,056種組合']];
export function makeAppearanceStudioState(){
 return {index:0,mode:'specific',range:'student',campus:true,auto:true};
}
export function appearanceStudioRange(index,range){
 const choice=appearanceCombination(index);
 if(!choice||!ranges.some(([id])=>id===range))throw RangeError('無效的展示範圍');
 const students=STUDENT_APPEARANCE_IDS.length,wears=STUDENT_APPEARANCE_OUTFITS.length,
  expressions=STUDENT_APPEARANCE_EXPRESSIONS.length;
 const studentIndex=Math.floor(index/oneStudent),wearIndex=Math.floor(index/expressions)%wears,expressionIndex=index%expressions;
 const queue=[];
 for(let s=0;s<students;s++){
  if(range==='student'&&s!==studentIndex)continue;
  for(let w=0;w<wears;w++){
   if(range==='wear'&&w!==wearIndex)continue;
   for(let e=0;e<expressions;e++){
    if(range==='expression'&&e!==expressionIndex)continue;
    queue.push(s*oneStudent+w*expressions+e);
   }
  }
 }
 return queue;
}
export function appearanceStudioNeighbor(index,range,direction){
 const queue=range?appearanceStudioRange(index,range):Array.from({length:APPEARANCE_STUDIO_COUNT},(_,i)=>i);
 const next=queue.indexOf(index)+Math.sign(direction);
 return next>=0&&next<queue.length?queue[next]:index;
}
export function appearanceStudioStudentNeighbor(index,direction){
 const next=Math.floor(index/oneStudent)+Math.sign(direction);
 return next>=0&&next<STUDENT_APPEARANCE_IDS.length?next*oneStudent+(index%oneStudent):index;
}
export function randomAppearanceStudioIndex(random=Math.random){
 // The injected source here is presentation-only; normal Studio uses its own
 // browser random stream, never a live game's world state or journal.
 const value=random();
 if(!Number.isFinite(value)||value<0||value>=1)throw RangeError('展示亂數超出範圍');
 return Math.floor(value*APPEARANCE_STUDIO_COUNT);
}
const optionRows=rows=>rows.map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('');
const field=(label,key,rows)=>'<label>'+label+' <select data-appearance-studio-field="'+key+'">'+optionRows(rows)+'</select></label>';
const action=(label,id,additional='')=>'<button type="button" data-appearance-studio-action="'+id+'" '+additional+'>'+label+'</button>';
const studentOptions=STUDENT_APPEARANCE_IDS.map((id,i)=>[id,id+(i>=40?'（轉入學生）':'（原班學生）')]);
const choiceFor=(index,campus)=>{
 const choice=appearanceCombination(index),n=STUDENT_APPEARANCE_IDS.indexOf(choice.artId)+1;
 return {...choice,seat:n,name:'展示用學生',campus};
};
export function appearanceStudioMarkup(){
 return '<main class="appearance-studio-workbench">'+
  '<nav class="appearance-studio-tools" aria-label="瀏覽學生組合">'+action('上一組','previous')+
  '<output data-appearance-studio-position aria-live="polite"></output>'+action('下一組','next')+
  '<output data-appearance-studio-range-progress hidden></output>'+
  '</nav><div class="appearance-studio-stage" data-appearance-studio-stage></div></main>';
}
function sidebarMarkup(){
 return '<fieldset><legend>展示方式</legend>'+
 field('模式','mode',modes)+
 '<div data-appearance-studio-random hidden>'+action('隨機抽選','random')+'</div>'+
 '<div data-appearance-studio-continuous hidden>'+field('播放範圍','range',ranges)+
 '<p data-appearance-studio-range-description></p></div></fieldset>'+
 '<fieldset><legend>人物與背景</legend>'+
 '<label>學生 <span class="appearance-studio-stepper">'+action('‹','student-previous','aria-label="上一位學生"')+
 '<select aria-label="選擇學生" data-appearance-studio-field="student">'+optionRows(studentOptions)+'</select>'+
 action('›','student-next','aria-label="下一位學生"')+'</span></label>'+
 '<small>座號與姓名僅供展示，與正式生涯身分無關。</small>'+
 field('服裝','wear',STUDENT_APPEARANCE_OUTFITS)+field('表情','expression',STUDENT_APPEARANCE_EXPRESSIONS)+
 field('背景','background',[['campus','校園背景'],['neutral','中性背景']])+'</fieldset>'+
 '<fieldset><legend>播放控制</legend>'+field('播放方式','auto',[['auto','自動播放'],['manual','手動播放']])+
 '<div class="appearance-studio-actions">'+action('播放','play')+action('暫停','pause')+
 action('繼續','resume')+action('略過','skip')+action('停止','stop')+action('重播','replay')+'</div>'+
 '<p data-appearance-studio-status role="status"></p></fieldset>';
}
/** The shared renderer owns exactly one stage, reading clock and resource
 * lifecycle. This controller supplies only an independent choice and finite queue. */
export function mountAppearanceStudio(root,sidebar,{state=makeAppearanceStudioState(),readAsset,active=()=>true,
 playable=()=>true,onPlay=()=>{},random=Math.random}={}){
 const scope=new AbortController(),signal=scope.signal;
 sidebar.innerHTML=sidebarMarkup();
 const stage=root.querySelector('[data-appearance-studio-stage]');
 let disposed=false,epoch=0,pendingNext=null,queue=null,playing=false,loading=false,ready=false;
 let status='',selected;
 const current=()=>!disposed&&active();
 const controls=[root,sidebar];
 const write=(selector,value)=>{for(const host of controls)host.querySelectorAll(selector).forEach(node=>{if(node.textContent!==value)node.textContent=value;});};
 const fieldValue=(key,value)=>{const node=sidebar.querySelector('[data-appearance-studio-field="'+key+'"]');if(node)node.value=value;};
 const disable=(id,value)=>{for(const host of controls)host.querySelectorAll('[data-appearance-studio-action="'+id+'"]').forEach(node=>{node.disabled=!!value;});};
 const visibleRange=()=>state.mode==='continuous'?queue??appearanceStudioRange(state.index,state.range):null;
 function sync(){
  if(disposed)return;
  const c=appearanceCombination(state.index);
  fieldValue('mode',state.mode);fieldValue('range',state.range);fieldValue('student',c.artId);
  fieldValue('wear',c.wear);fieldValue('expression',c.expression);fieldValue('background',state.campus?'campus':'neutral');
  fieldValue('auto',state.auto?'auto':'manual');
  sidebar.querySelector('[data-appearance-studio-random]').hidden=state.mode!=='random';
  sidebar.querySelector('[data-appearance-studio-continuous]').hidden=state.mode!=='continuous';
  const range=visibleRange(),position=range?.indexOf(state.index)??-1;
  write('[data-appearance-studio-position]',(state.index+1)+' / '+APPEARANCE_STUDIO_COUNT);
  write('[data-appearance-studio-range-progress]',range?'本次範圍 '+(position+1)+' / '+range.length:'');
  write('[data-appearance-studio-range-description]',range?'本次範圍 '+(position+1)+' / '+range.length:'');
  root.querySelector('[data-appearance-studio-range-progress]').hidden=!range;
  write('[data-appearance-studio-status]',status);
  disable('previous',range?position<=0:state.index===0);
  disable('next',range?position>=range.length-1:state.index===APPEARANCE_STUDIO_COUNT-1);
  disable('student-previous',state.index<oneStudent);
  disable('student-next',state.index>=APPEARANCE_STUDIO_COUNT-oneStudent);
  disable('pause',!ready||!playing);disable('resume',!ready||!playing);
  disable('skip',!ready||!playing);disable('stop',!playing&&!loading&&!queue);
  // Selection/navigation remains available during I/O. Only the newest
  // epoch may update controls or prefetch its finite queue's next image.
 }
 function cancelNext(){if(pendingNext!==null){clearTimeout(pendingNext);pendingNext=null;}}
 function invalidate(){++epoch;cancelNext();ready=false;loading=false;playing=false;queue=null;view.stop();}
 function preloadNext(owner){
  if(!current()||owner!==epoch||!queue||!playing)return;
  const n=queue.indexOf(state.index)+1;
  if(n<=0||n>=queue.length)return;
  const a=appearanceCombination(state.index),b=appearanceCombination(queue[n]);
  if(a.artId===b.artId&&a.wear===b.wear)return;
  // At most one next combination, and never fetch the same six-cell sheet twice.
  void Promise.resolve(view.preload(choiceFor(queue[n],state.campus))).catch(()=>{});
 }
 const view=createStudentAppearanceView(stage,{readAsset,retainAfterComplete:true,auto:state.auto,
  playable:()=>current()&&playable(),
  onReady:choice=>{
   if(!current()||!selected||appearanceCombinationIndex(choice)!==state.index)return;
   ready=true;loading=false;status=playing?'正在播放':'已載入目前組合';sync();
  },
  onError:(error,choice)=>{
   if(!current()||!selected||appearanceCombinationIndex(choice)!==state.index)return;
   playing=false;ready=false;loading=false;queue=null;cancelNext();
   status='無法載入這組圖文，請重播或選擇其他組合。';sync();
  },
  onComplete:({choice})=>{
   if(!current()||appearanceCombinationIndex(choice)!==state.index)return;
   playing=false;status='播放完成';sync();
   if(!queue)return;
   const index=queue.indexOf(state.index),next=queue[index+1],owner=epoch;
   if(index<0||next===undefined){queue=null;status='已完成指定播放範圍';sync();return;}
   // Defer until the shared renderer has committed its completed/static visual
   // state. This is the sole scheduled queue callback and is always cancellable.
   cancelNext();
   pendingNext=setTimeout(()=>{
    pendingNext=null;
    if(!current()||owner!==epoch||!queue)return;
    state.index=next;void display(true);
   },0);
  }
 });
 async function display(play){
  if(!current())return;
  cancelNext();const owner=++epoch;ready=false;loading=true;playing=play;
  selected=choiceFor(state.index,state.campus);status='正在載入圖文…';sync();
  try{
   const result=await view.show(selected,{auto:state.auto,paused:!play});
   if(!current()||owner!==epoch)return;
   loading=false;ready=result===true;
   if(!ready){playing=false;queue=null;if(result===false)status='無法載入這組圖文，請重播或選擇其他組合。';}
   else {status=playing?'正在播放':'已載入目前組合';preloadNext(owner);}
  }catch{
   if(!current()||owner!==epoch)return;
   loading=false;ready=false;playing=false;queue=null;status='無法載入這組圖文，請重播或選擇其他組合。';
  }
  sync();
 }
 function choose(index){
  invalidate();state.index=index;void display(false);
 }
 function move(direction,student=false){
  const range=visibleRange();
  // For an active continuous range, navigate its fixed original queue;
  // manually changing the Student field cancels it instead.
  const result=student?appearanceStudioStudentNeighbor(state.index,direction):
   range?(range[range.indexOf(state.index)+direction]??state.index):appearanceStudioNeighbor(state.index,null,direction);
  if(result===state.index)return;
  if(!student&&queue){++epoch;cancelNext();view.stop();state.index=result;void display(true);}
  else choose(result);
 }
 function setField(key,value){
  if(key==='auto'){
   state.auto=value==='auto';
   if(ready)view.setAuto(state.auto);sync();return;
  }
  if(key==='mode'){
   if(!modes.some(([id])=>id===value))return;
   state.mode=value;choose(state.index);return;
  }
  if(key==='range'){
   if(!ranges.some(([id])=>id===value))return;
   state.range=value;choose(state.index);return;
  }
  if(key==='background'){state.campus=value==='campus';choose(state.index);return;}
  const c=appearanceCombination(state.index);
  const updated={...c,...(key==='student'?{artId:value}:key==='wear'?{wear:value}:key==='expression'?{expression:value}:{})};
  let i;try{i=appearanceCombinationIndex(updated);}catch{return;}
  if(Number.isInteger(i)&&i>=0&&i<APPEARANCE_STUDIO_COUNT)choose(i);
 }
 function actionEvent(id){
  if(!current())return;
  if(id==='next'||id==='previous'){move(id==='next'?1:-1);return;}
  if(id==='student-next'||id==='student-previous'){move(id==='student-next'?1:-1,true);return;}
  if(id==='random'){choose(randomAppearanceStudioIndex(random));return;}
  if(id==='stop'){invalidate();void display(false);return;}
  if(id==='play'){
   invalidate();
   if(state.mode==='continuous'){
    queue=appearanceStudioRange(state.index,state.range);state.index=queue[0];
   }
   onPlay();void display(true);return;
  }
  if(id==='replay'){
   ++epoch;cancelNext();view.stop();onPlay();void display(true);return;
  }
  if(id==='pause'){view.pause();status='已暫停';sync();return;}
  if(id==='resume'){onPlay();view.resume();status='正在播放';sync();return;}
  if(id==='skip'){onPlay();view.skip();return;}
 }
 for(const host of controls){
  host.addEventListener('click',event=>{
   const node=event.target.closest('[data-appearance-studio-action]');
   if(!node||node.disabled||!host.contains(node))return;
   event.preventDefault();actionEvent(node.dataset.appearanceStudioAction);
  },{signal});
 }
 sidebar.addEventListener('change',event=>{
  const input=event.target.closest('[data-appearance-studio-field]');
  if(input)setField(input.dataset.appearanceStudioField,input.value);
 },{signal});
 void display(false);
 return {dispose(){if(disposed)return;disposed=true;++epoch;cancelNext();scope.abort();queue=null;view.dispose();},
  // Allow test/studio to inspect only this local queue, never a formal save.
  state:()=>({...state,queueLength:queue?.length??0,playing,loading,ready})};
}
