import {createPrivateTimePlayer} from "./private-time-player.r-9c46c0e36a53e5cb.js";
import {loadPrivateTimeScene} from "./private-time-assets.r-5840387379504759.js";

const descriptors=Object.freeze({
 dice:['play','p23-dice-finish'],
 'awaiting-confirm':['tail',null],
 scene:['play','p23-scene-finish'],
 finished:['tail',null],
 replay:['play','p23-replay-finish'],
});
const sceneOf=state=>state.phase==='dice'||state.phase==='awaiting-confirm'?'P23-00-01':state.sceneId;
const button=(doc,text,action)=>{
 const node=doc.createElement('button');node.type='button';node.textContent=text;node.dataset.p23Action=action;return node;
};

/** Formal surface only. The shared player owns no world, Worker or navigation. */
export function createPrivateTimeFlow(app,{music,device,readAsset,allowed,commit,onLeave,onRepair}){
 const doc=app.ownerDocument,root=doc.documentElement,owner=doc.defaultView;
 const layer=doc.createElement('div'),canvas=doc.createElement('canvas');
 const stage=doc.createElement('section'),controls=doc.createElement('fieldset');
 const note=doc.createElement('p'),row=doc.createElement('div');
 layer.className='overlay career-animation-layer p23-animation-layer';layer.tabIndex=-1;
 layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','私人時間動畫');
 stage.className='p23-animation-stage';
 canvas.setAttribute('aria-label','私人時間動畫畫面');note.setAttribute('role','status');
 controls.setAttribute('aria-label','私人時間動畫操作');controls.hidden=true;
 row.className='p23-animation-controls';controls.append(note,row);stage.append(canvas);layer.append(stage,controls);
 let current=null,key=null,busy=false,ended=false,ready=false,error=null,failedAction=null,siblings=[],priorFocus=null;
 let musicInert=false;

 const player=createPrivateTimePlayer({canvas,
  load:input=>loadPrivateTimeScene({...input,readAsset}),
  settings:()=>music.settings,
  allowed:()=>layer.isConnected&&allowed(),
  onState(event){
   if(event.phase==='ended'&&!ended){ready=true;render();}
   if(event.phase==='playing'&&error==='audio'){error=null;render();}
  },
  onEnded(){
   if(!layer.isConnected||!current)return;
   const next=descriptors[current.phase]?.[1];
   if(next){ended=true;void submit(next);}
  },
  onError(problem){
   if(!layer.isConnected||!current)return;
   error=problem.kind==='audio'?'audio':'resource';ready=false;render(true);
  },
 });
 function render(focus=false){
  const actions=[];
  if(busy){
   note.textContent='';controls.hidden=true;row.replaceChildren();return;
  }
  if(error==='audio'){
   note.textContent='音效無法開始。可重新啟用音效，或完整靜音觀看。';
   actions.push(['繼續播放','unlock'],['靜音觀看這一段','silent'],['返回主選單','home']);
  }else if(error==='resource'){
   note.textContent='暫時無法讀取這段動畫。擲骰結果和進度已保留。';
   actions.push(['重新嘗試','retry-resource'],['修復下載資源','repair'],['返回主選單','home']);
  }else if(error==='write'){
   note.textContent='尚未確認保存。請重新檢查後再試，原結果不會重抽。';
   actions.push(['再試一次','retry-write'],['返回主選單','home']);
  }else{
   note.textContent='';
   if(ready&&current?.phase==='awaiting-confirm')actions.push(['觀看動畫','p23-confirm']);
   if(ready&&current?.phase==='finished')actions.push(['重播','p23-replay'],['繼續遊戲','p23-return']);
  }
  controls.hidden=!actions.length;
  row.replaceChildren(...actions.map(([text,action])=>button(doc,text,action)));
  if(focus||actions.length&&doc.activeElement===layer)row.querySelector('button')?.focus({preventScroll:true});
 }
 async function show(next,force=false){
  const descriptor=descriptors[next?.phase];
  if(!descriptor){close();return;}
  const nextKey=next.nightId+':'+next.phase;
  if(current&&key===nextKey&&!force){player.sync();return;}
  // A confirmed stage can keep the exact tail it just played. A different
  // night, outcome, scene, retry or newly mounted layer must paint afresh.
  const previous=current;
  const sameTail=!force&&ended&&layer.isConnected&&descriptor[0]==='tail'&&
   previous?.nightId===next.nightId&&sceneOf(previous)===sceneOf(next)&&
   (previous.phase==='dice'&&next.phase==='awaiting-confirm'||
    ['scene','replay'].includes(previous.phase)&&next.phase==='finished')&&
   previous.dice.length===next.dice.length&&previous.dice.every((die,i)=>die===next.dice[i]);
  current=next;key=nextKey;ready=!!sameTail;ended=false;error=failedAction=null;
  if(!layer.isConnected){
   priorFocus=doc.activeElement;
   siblings=[...app.children].map(node=>[node,node.inert]);
   for(const [node] of siblings)node.inert=true;
   musicInert=music.dock.inert;music.dock.inert=true;
   app.append(layer);layer.focus({preventScroll:true});
  }
  render();
  if(!sameTail)await player.open({id:sceneOf(next),dice:next.dice,orientation:device.background,mode:descriptor[0]});
 }
 async function submit(type){
  if(!current||!layer.isConnected||busy||!allowed())return;
  const before=key;
  busy=true;error=null;render();
  try{
   const result=await commit(type,current);
   if(key===before&&result!=='confirmed'){error='write';failedAction=type;}
  }catch{
   if(key===before){error='write';failedAction=type;}
  }finally{busy=false;if(layer.isConnected)render(!!error);}
 }
 function close(){
  if(!current&&!layer.isConnected)return;
  current=null;key=null;busy=false;error=null;
  player.stop();layer.remove();
  for(const [node,was] of siblings)if(node.isConnected)node.inert=was;
  siblings=[];music.dock.inert=musicInert;
  if(priorFocus?.isConnected&&!app.inert)priorFocus.focus({preventScroll:true});
  priorFocus=null;
 }
 layer.addEventListener('click',event=>{
  const action=event.target.closest('[data-p23-action]')?.dataset.p23Action;
  if(!action||!allowed()||busy)return;
  event.stopPropagation();
  if(action==='home'){close();onLeave();return;}
  if(action==='repair'){close();onRepair();return;}
  if(action==='unlock'){void player.unlock().then(ok=>{if(ok&&layer.isConnected&&error==='audio')player.play();});return;}
  if(action==='silent'){player.useSilent();player.play();return;}
  if(action==='retry-resource'){player.unlock();void show(current,true);return;}
  if(action==='retry-write'){player.unlock();void submit(failedAction);return;}
  player.unlock();void submit(action);
 });
 layer.addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const items=[...row.querySelectorAll('button')];
  if(!items.length||controls.hidden){event.preventDefault();layer.focus({preventScroll:true});return;}
  const i=items.indexOf(doc.activeElement),step=event.shiftKey?-1:1;
  event.preventDefault();items[(i+step+items.length)%items.length].focus({preventScroll:true});
 });
 const sync=()=>{if(layer.isConnected){player.sync();if(ended&&current&&!busy&&!error&&allowed()&&descriptors[current.phase]?.[1])void submit(descriptors[current.phase][1]);}};
 const observer=new MutationObserver(()=>{if(current&&!layer.isConnected)close();else sync();});
 observer.observe(app,{childList:true});
 observer.observe(root,{attributes:true,attributeFilter:['data-game-direction-blocked']});
 owner?.addEventListener('pagehide',()=>player.sync());
 return Object.freeze({show,close,sync,unlock:()=>player.unlock(),active:()=>layer.isConnected});
}
