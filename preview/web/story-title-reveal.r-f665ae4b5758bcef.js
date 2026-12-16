// Visual opening queue only: callers supply identities from confirmed authority.
export function storyTitleTransition(before,after,operation){
 if(!after?.opening)return false;
 if(after.kind==='P')return before?.key!==after.key;
 return operation==='tg-career-start'&&before?.key===after.key&&!before.opening;
}
export function storyTitleText({id,kind,title}){
 const prefix=id+'｜';
 if(kind==='T'&&/^T[1-6]-\d{3}$/.test(id)&&title.startsWith(prefix))
  return title.slice(prefix.length)||title;
 return title;
}
export function storyTitleTime(title,lines=1,reduced=false){
 const hold=Math.max(1400,650+60*[...title].length,950+550*(lines-1));
 return Math.min(4300,hold+(reduced?0:500));
}
export function createStoryTitleReveal(doc){
 const view=doc.defaultView;
 let intent=null,stage=null;
 function detach(){
  if(!stage)return;
  const old=stage;stage=null;
  view.cancelAnimationFrame(old.frame);old.layer.remove();
  old.main.inert=old.inert;
  if(old.oldAria===null)old.main.removeAttribute('aria-hidden');
  else old.main.setAttribute('aria-hidden',old.oldAria);
  old.main.removeAttribute('data-story-title-covered');
 }
 function clear(){detach();intent=null;}
 function observe(before,after,operation){
  if(intent&&intent.key!==after?.key)clear();
  if(storyTitleTransition(before,after,operation))intent={key:after.key,waited:0,shown:0,mode:null};
 }
 function pending(key){return !!key&&intent?.key===key;}
 function mount({meta,main,scene,current,playable,presented}){
  if(!main||!pending(meta?.key))return false;
  detach();
  const active=intent,layer=doc.createElement('section'),textArea=doc.createElement('div'),
   title=doc.createElement('h1'),skip=doc.createElement('button');
  layer.className='story-title-reveal';layer.dataset.storyTitleReveal='';
  layer.setAttribute('aria-label','故事開場');
  textArea.className='story-title-reveal__body';textArea.tabIndex=0;
  title.textContent=storyTitleText(meta);
  skip.type='button';skip.textContent='略過標題';
  textArea.append(title);layer.append(textArea,skip);
  const run={layer,main,frame:0,inert:main.inert,oldAria:main.getAttribute('aria-hidden')};
  main.inert=true;main.setAttribute('aria-hidden','true');main.dataset.storyTitleCovered='';
  // A sibling of the game main so the music dock remains outside the lock.
  main.after(layer);stage=run;
  layer.dataset.scene=active.mode??'waiting';skip.focus({preventScroll:true});
  let last=null,sceneReady=null;
  Promise.resolve(scene).then(()=>{sceneReady=main.parentElement?.dataset.sceneAsset==='ready'?'ready':'fallback';},
   ()=>{sceneReady='fallback';});
  const finish=()=>{
   if(stage!==run||!current()||!playable())return;
   const focus=layer.contains(doc.activeElement);
   clear();
   // Do not focus a story button: Enter/Space repeat belongs to the skip.
   if(focus){main.tabIndex=-1;main.focus({preventScroll:true});}
   presented();
  };
  skip.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();finish();});
  layer.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();finish();}
  });
  const motion=view.matchMedia('(prefers-reduced-motion: reduce)');
  const tick=now=>{
   if(stage!==run)return;
   if(!layer.isConnected||!current()){detach();return;}
   const mayAdvance=playable();
   const delta=mayAdvance&&last!==null&&now-last<200?now-last:0;
   last=mayAdvance?now:null;
   if(mayAdvance&&!active.mode){
    active.waited+=delta;
    active.mode=sceneReady??(active.waited>=1200?'fallback':null);
    if(active.mode)layer.dataset.scene=active.mode;
   }
   if(mayAdvance&&active.mode){
    const style=view.getComputedStyle(title),lineHeight=parseFloat(style.lineHeight);
    const padding=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
    const lines=lineHeight?Math.max(1,Math.round((title.getBoundingClientRect().height-padding)/lineHeight)):1;
    const scrollable=textArea.scrollHeight>textArea.clientHeight+1;
    const duration=storyTitleTime(title.textContent,lines,motion.matches);
    if(!scrollable)active.shown+=delta;
    else active.shown=Math.min(active.shown,duration-280);
    const alpha=motion.matches||scrollable?1:Math.max(0,Math.min(1,active.shown/220,(duration-active.shown)/280));
    title.style.opacity=String(alpha);
    if(!scrollable&&active.shown>=duration){finish();return;}
   }
   run.frame=view.requestAnimationFrame(tick);
  };
  run.frame=view.requestAnimationFrame(tick);
  return true;
 }
 return {observe,pending,mount,detach,clear};
}

