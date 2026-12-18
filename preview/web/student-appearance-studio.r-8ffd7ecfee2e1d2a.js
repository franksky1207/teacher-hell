// Independent workbench control state. No career/store/Worker dependencies.
import {
 createStudentAppearanceView,STUDENT_APPEARANCE_IDS,STUDENT_APPEARANCE_OUTFITS,STUDENT_APPEARANCE_EXPRESSIONS,
 appearanceCombination,appearanceCombinationIndex
} from "./student-appearance-view.r-8ffd7ecfee2e1d2a.js";

export const APPEARANCE_STUDIO_COUNT=STUDENT_APPEARANCE_IDS.length*STUDENT_APPEARANCE_OUTFITS.length*STUDENT_APPEARANCE_EXPRESSIONS.length;
const oneStudent=STUDENT_APPEARANCE_OUTFITS.length*STUDENT_APPEARANCE_EXPRESSIONS.length;
const modes=[['specific','指定展示'],['random','隨機連續展示'],['continuous','依序連續展示']];
const ranges=[['student','目前學生的全部24種組合'],['wear','全部學生的指定服裝（264組）'],['expression','全部學生的指定表情（176組）'],['all','全部1,056種組合']];
export function makeAppearanceStudioState(){
 return {index:0,mode:'specific',range:'student',campus:true};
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
export function appearanceStudioQueue(index,range,mode,random=Math.random){
 if(mode==='specific')return [index];
 if(mode!=='random'&&mode!=='continuous')throw RangeError('無效的展示方式');
 const queue=appearanceStudioRange(index,range);
 if(mode==='random')for(let i=queue.length-1;i>0;i--){
  const value=random();
  if(!Number.isFinite(value)||value<0||value>=1)throw RangeError('展示亂數超出範圍');
  const j=Math.floor(value*(i+1));
  [queue[i],queue[j]]=[queue[j],queue[i]];
 }
 return queue;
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
  '</nav><div class="appearance-studio-stage" data-appearance-studio-stage><p data-appearance-studio-stage-error role="alert" hidden></p></div></main>';
}
function sidebarMarkup(){
 return '<fieldset><legend>展示方式</legend>'+field('模式','mode',modes)+
 '<div data-appearance-studio-continuous hidden>'+field('播放範圍','range',ranges)+'</div>'+
 action('播放','play','class="appearance-studio-play"')+
 '<p data-appearance-studio-error role="alert" hidden></p></fieldset>'+
 '<fieldset><legend>人物與背景</legend>'+
 '<div data-appearance-studio-setting="student"><label>學生 <span class="appearance-studio-stepper">'+action('‹','student-previous','aria-label="上一位學生"')+
 '<select aria-label="選擇學生" data-appearance-studio-field="student">'+optionRows(studentOptions)+'</select>'+
 action('›','student-next','aria-label="下一位學生"')+'</span></label>'+
 '<small>座號與姓名僅供展示，與正式生涯身分無關。</small></div>'+
 '<div data-appearance-studio-setting="wear">'+field('服裝','wear',STUDENT_APPEARANCE_OUTFITS)+'</div>'+
 '<div data-appearance-studio-setting="expression">'+field('表情','expression',STUDENT_APPEARANCE_EXPRESSIONS)+'</div>'+
 field('背景','background',[['campus','校園背景'],['neutral','中性背景']])+'</fieldset>';
}
/** One shared renderer, one finite queue. Draft controls never mutate the live
 * selection; an open drawer gates all phases and any pending queue handoff. */
export function mountAppearanceStudio(root,sidebar,{state=makeAppearanceStudioState(),readAsset,active=()=>true,
 playable=()=>true,onPlay=()=>{},random=Math.random,drawerOpen=true}={}){
 const scope=new AbortController(),signal=scope.signal;
 sidebar.innerHTML=sidebarMarkup();
 const stage=root.querySelector('[data-appearance-studio-stage]');
 let disposed=false,epoch=0,pendingNext=null,queue=null,playing=false,loading=false,ready=false;
 let error='',selected=null,handoff=null,draft={...state};
 const current=()=>!disposed&&active();
 const controls=[root,sidebar];
 const fieldValue=(key,value)=>{sidebar.querySelector('[data-appearance-studio-field="'+key+'"]').value=value;};
 const disable=(host,id,value)=>{host.querySelectorAll('[data-appearance-studio-action="'+id+'"]').forEach(node=>{node.disabled=!!value;});};
 const write=(selector,value)=>{const node=root.querySelector(selector);if(node.textContent!==value)node.textContent=value;};
 function sync(){
  if(disposed)return;
  if(!drawerOpen)draft={...state};
  const c=appearanceCombination(draft.index),continuous=draft.mode!=='specific';
  fieldValue('mode',draft.mode);fieldValue('range',draft.range);fieldValue('student',c.artId);
  fieldValue('wear',c.wear);fieldValue('expression',c.expression);fieldValue('background',draft.campus?'campus':'neutral');
  sidebar.querySelector('[data-appearance-studio-continuous]').hidden=!continuous;
  for(const key of ['student','wear','expression'])
   sidebar.querySelector('[data-appearance-studio-setting="'+key+'"]').hidden=continuous&&draft.range!==key;
  const position=queue?.indexOf(state.index)??-1;
  write('[data-appearance-studio-position]',(state.index+1)+' / '+APPEARANCE_STUDIO_COUNT);
  write('[data-appearance-studio-range-progress]',queue?'本次播放進度 '+(position+1)+' / '+queue.length:'');
  root.querySelector('[data-appearance-studio-range-progress]').hidden=!queue;
  const errorNode=sidebar.querySelector('[data-appearance-studio-error]');
  errorNode.hidden=!error;errorNode.textContent=error;
  const stageError=root.querySelector('[data-appearance-studio-stage-error]');
  stageError.hidden=!error;stageError.textContent=error;
  disable(root,'previous',queue?position<=0:state.index===0);
  disable(root,'next',queue?position>=queue.length-1:state.index===APPEARANCE_STUDIO_COUNT-1);
  disable(sidebar,'student-previous',draft.index<oneStudent);
  disable(sidebar,'student-next',draft.index>=APPEARANCE_STUDIO_COUNT-oneStudent);
 }
 function cancelNext(){if(pendingNext!==null){clearTimeout(pendingNext);pendingNext=null;}handoff=null;}
 function invalidate(){++epoch;cancelNext();ready=false;loading=false;playing=false;queue=null;view.stop();}
 function preloadNext(owner){
  if(!current()||owner!==epoch||!queue||!playing)return;
  const n=queue.indexOf(state.index)+1;
  if(n<=0||n>=queue.length)return;
  const a=appearanceCombination(state.index),b=appearanceCombination(queue[n]);
  if(a.artId===b.artId&&a.wear===b.wear)return;
  void Promise.resolve(view.preload(choiceFor(queue[n],state.campus))).catch(()=>{});
 }
 function scheduleNext(){
  if(!handoff||drawerOpen||!current()||pendingNext!==null)return;
  pendingNext=setTimeout(()=>{
   pendingNext=null;
   if(!handoff||drawerOpen||!current())return;
   const {next,owner}=handoff;handoff=null;
   if(owner!==epoch||!queue)return;
   state.index=next;void display(true);
  },0);
 }
 const view=createStudentAppearanceView(stage,{readAsset,retainAfterComplete:true,auto:true,
  playable:()=>current()&&!drawerOpen&&playable(),
  onReady:choice=>{
   if(!current()||choice.artId!==selected?.artId||appearanceCombinationIndex(choice)!==state.index)return;
   ready=true;loading=false;sync();
  },
  onError:(failure,choice)=>{
   if(!current()||appearanceCombinationIndex(choice)!==state.index)return;
   playing=false;ready=false;loading=false;cancelNext();
   error='無法載入這組圖文，請重新播放或選擇其他組合。';sync();
  },
  onComplete:({choice})=>{
   if(!current()||appearanceCombinationIndex(choice)!==state.index)return;
   playing=false;sync();
   if(!queue)return;
   const next=queue[queue.indexOf(state.index)+1];
   if(next===undefined)return;
   handoff={next,owner:epoch};scheduleNext();
  }
 });
 async function display(play){
  if(!current())return;
  cancelNext();const owner=++epoch;ready=false;loading=true;playing=play;
  selected=choiceFor(state.index,state.campus);error='';sync();
  try{
   const result=await view.show(selected,{auto:true,paused:!play});
   if(!current()||owner!==epoch)return;
   loading=false;ready=result===true;
   if(!ready){playing=false;if(result===false)error='無法載入這組圖文，請重新播放或選擇其他組合。';}
   else preloadNext(owner);
  }catch{
   if(!current()||owner!==epoch)return;
   loading=false;ready=false;playing=false;error='無法載入這組圖文，請重新播放或選擇其他組合。';
  }
  sync();
 }
 function move(direction){
  if(drawerOpen)return;
  const result=queue?(queue[queue.indexOf(state.index)+direction]??state.index):
   appearanceStudioNeighbor(state.index,null,direction);
  if(result===state.index)return;
  state.index=result;void display(true);
 }
 function setField(key,value){
  if(!drawerOpen)return;
  if(key==='mode'){if(!modes.some(([id])=>id===value))return;draft.mode=value;}
  else if(key==='range'){if(!ranges.some(([id])=>id===value))return;draft.range=value;}
  else if(key==='background')draft.campus=value==='campus';
  else{
   const c=appearanceCombination(draft.index);
   const updated={...c,...(key==='student'?{artId:value}:key==='wear'?{wear:value}:key==='expression'?{expression:value}:{})};
   try{draft.index=appearanceCombinationIndex(updated);}catch{return;}
  }
  sync();
 }
 function setDrawerOpen(open){
  open=!!open;if(disposed||open===drawerOpen)return;
  drawerOpen=open;draft={...state};
  view.resetClock();
  if(open&&pendingNext!==null){clearTimeout(pendingNext);pendingNext=null;}
  sync();if(!open)scheduleNext();
 }
 function actionEvent(id){
  if(!current())return;
  if(id==='next'||id==='previous'){move(id==='next'?1:-1);return;}
  if(!drawerOpen)return;
  if(id==='student-next'||id==='student-previous'){
   draft.index=appearanceStudioStudentNeighbor(draft.index,id==='student-next'?1:-1);sync();return;
  }
  if(id==='play'){
   const settings={...draft};
   const nextQueue=appearanceStudioQueue(settings.index,settings.range,settings.mode,random);
   invalidate();Object.assign(state,settings);
   queue=settings.mode==='specific'?null:nextQueue;
   state.index=nextQueue[0];onPlay();setDrawerOpen(false);void display(true);
  }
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
 return {setDrawerOpen,dispose(){if(disposed)return;disposed=true;++epoch;cancelNext();scope.abort();queue=null;view.dispose();},
  state:()=>({...state,draft:{...draft},queueLength:queue?.length??0,playing,loading,ready,drawerOpen})};
}
