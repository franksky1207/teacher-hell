async (slot)=>{
 const roster=()=>[...document.querySelectorAll('.roster-list--cards .roster-card-person')];
 const canvas=()=>document.querySelector('.notebook-person-details canvas');
 const wait=async pred=>{
  const start=performance.now();
  while(!pred()){
   await new Promise(r=>requestAnimationFrame(r));
   if(performance.now()-start>12000)throw Error('wait for '+pred);
  }
 };
 const sheet=i=>roster()[i].closest('li').querySelector('canvas').dataset.storyPortrait;
 const {clearStoryArtCache}=await import('/web/story-portraits.js');
 const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
 const {renderPhase20PersonDetails,RELATION_LABELS}=await import('/web/phase20-people.js');
 const sample=window.captured;
 if(!sample)throw Error('missing projection');
 const out={slot,count:sample.people.length,roster:roster().length,fast:[],charts:[]};
 const normalized=sample.people.map(({historyJSON,history,...p})=>({...p,history:historyJSON?JSON.parse(historyJSON):history}));
 out.projection=await digest(JSON.stringify(normalized));
 for(const metric of Object.keys(RELATION_LABELS)){
  const all=sample.people.map(p=>renderPhase20PersonDetails(sample,{selectedId:p.id,metric}));
  out.charts.push(await digest(all.join('\n')));
 }
 // Force B to finish after A, without modifying the source sheet or the selected player.
 const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
 clearStoryArtCache();
 const late=sheet(1);let delayed=0;
 Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(v){
  if(String(v).includes(late)){delayed++;setTimeout(()=>src.set.call(this,v),500)}
  else src.set.call(this,v);
 }});
 for(let n=0;n<4;n++)for(const i of [0,1,0]){
  await wait(()=>!roster()[i].disabled);
  const old=canvas();
  roster()[i].click();
  await wait(()=>canvas()&&canvas()!==old&&canvas().dataset.storyPortrait===sheet(i));
  out.fast.push([i,canvas().dataset.storyPortrait]);
 }
 Object.defineProperty(HTMLImageElement.prototype,'src',src);
 await new Promise(r=>setTimeout(r,850));
 await wait(()=>canvas().closest('.notebook-student-portrait--art-ready'));
 out.last=await audit();out.delayed=delayed;
 if(!delayed||out.last.art.storyPortrait!==sheet(0))throw Error('rapid selection');
 // Exercise missing artwork. Keep the original caption, person and legal text.
 clearStoryArtCache();
 const fail=sheet(2);
 Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(v){
  src.set.call(this,String(v).includes(fail)?'data:image/png;base64,AAAA':v);
 }});
 roster()[2].click();
 await wait(()=>canvas()?.dataset.storyPortrait===fail&&trace.images.some(r=>r.error));
 Object.defineProperty(HTMLImageElement.prototype,'src',src);
 out.fallback=!canvas().closest('.notebook-student-portrait--art-ready')&&!!document.querySelector('.notebook-person-identity h3').textContent;
 await step(2);out.recovered=await audit();
 const worker=new Worker('/web/progress-worker.js',{type:'module'});
 const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
 const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 const {token,authority}=await db.inspect(slot,{readView:true});await db.close();
 out.stale=[];
 for(const q of [{token,authority:[...authority,'invalid']},{token:{...token,generation:token.generation+1},authority}]){
  const r=await new Promise(ok=>{worker.onmessage=e=>ok(e.data);worker.postMessage({checkViewToken:true,maintainReading:true,slot,...q})});
  out.stale.push(r.code);
 }
 worker.terminate();
 if(!out.fallback||out.stale.some(c=>c!=='STALE'))throw Error('safety');
 return out;
}
