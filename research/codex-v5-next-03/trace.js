(()=>{
const now=()=>performance.now(),epoch=performance.timeOrigin;
const t=window.trace={jobs:[],images:[],draws:[],long:[],dom:[],memory:[],seen:[]};
new PerformanceObserver(l=>{for(const x of l.getEntries())t.long.push([x.startTime,x.duration])}).observe({type:'longtask'});
setInterval(()=>t.memory.push([now(),performance.memory.usedJSHeapSize]),100);
const Native=Worker;
window.Worker=class extends Native{
 constructor(...args){
  super(...args);
  let sent;
  const post=this.postMessage.bind(this);
  this.postMessage=(v,...a)=>{sent=now();return post(v,...a)};
  this.addEventListener('message',e=>{
   const arrival=now(),v=e.data,parsed=now();
   if(v.trace){
    const x=v.trace;
    t.jobs.push({sent,incoming:x.incoming-epoch,posting:x.posting-epoch,arrival,parsed,mode:x.mode,count:x.count,projectMs:x.count?x.projectMs:null});
    if(x.count&&!window.sample)window.sample=new WeakRef(v.projection);
   }
  });
 }
};
const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(v){
 const row={start:now(),url:String(v).split('/').pop()};t.images.push(row);
 for(const kind of ['load','error'])this.addEventListener(kind,()=>row[kind]=now(),{once:true});
 src.set.call(this,v);
}});
const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(img,...a){
 const at=now(),v=draw.call(this,img,...a),end=now(),c=this.canvas;
 if(c.dataset.storyPortrait)t.draws.push({at,end,art:c.dataset.storyPortrait,tile:c.hasAttribute('data-phase20-lazy-portrait'),width:c.width,height:c.height,src:img.src?.split('/').pop(),a});
 return v;
};
const html=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
Object.defineProperty(Element.prototype,'innerHTML',{...html,set(v){
 const start=now();html.set.call(this,v);
 if(this.matches('.notebook-person-details,template,.notebook,.phase20-notebook__content'))t.dom.push([start,now()]);
}});
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(now())));
const buttons=()=>[...document.querySelectorAll('.roster-card-person')];
const canvas=()=>document.querySelector('.notebook-student-portrait canvas');
const showing=c=>{if(!c)return false;const b=c.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return b.width>0&&b.height>0&&document.elementFromPoint(x,y)===c};
window.step=async (i,busy=false)=>{
 const tab=i<0,b=tab?document.querySelector('[data-action="notebook-tab:people"]'):buttons()[i];
 if(!b||b.disabled)throw Error('missing control '+i);
 const old=canvas(),art=b.closest('li')?.querySelector('canvas')?.dataset.storyPortrait;
 const start=now(),r={i,start,busy,art};
 b.click();
 if(busy)while(now()-start<35){}
 for(;;){
  const f=await frame();r.firstRAF??=f;
  const c=canvas(),dom=tab?buttons().length>0:c&&c!==old&&c.dataset.storyPortrait===art;
  if(dom){
   r.domFrame??=f;
   if(buttons().some(x=>!x.disabled))r.enabled??=f;
   if(tab||c.closest('.notebook-student-portrait--art-ready')&&showing(c)){
    r.ready=f;
    r.visible=await frame();
    if(!tab&&(!showing(c)||canvas()!==c||!buttons()[i].matches('[aria-pressed=true]')))throw Error('identity');
    if(r.enabled)return r;
   }
  }
  if(f-start>15000)throw Error('timeout '+JSON.stringify([r,c?.outerHTML,c?.getBoundingClientRect(),document.body.innerText.slice(-150)]));
 }
};
window.audit=async()=>{
 const c=canvas(),d=document.querySelector('.notebook-person-details');
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 if(!data.some(x=>x))throw Error('empty portrait');
 return {pixels:await hash(data),markup:await hash(new TextEncoder().encode(d.innerHTML)),art:{...c.dataset},rect:c.getBoundingClientRect().toJSON()};
};
})();
{
const html=Object.getOwnPropertyDescriptor(Element.prototype,'outerHTML');
Object.defineProperty(Element.prototype,'outerHTML',{...html,set(v){
 const tracked=this.matches('.notebook'),start=performance.now();html.set.call(this,v);
 if(tracked)trace.dom.push([start,performance.now()]);
}});
}
