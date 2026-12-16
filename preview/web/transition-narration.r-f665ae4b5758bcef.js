import {transitionNarrationCount,narrationDuration} from "./ordinary-progression.r-f665ae4b5758bcef.js";

// Exact reviewed source bytes. These relative URLs are also static leaves
// in the existing player resource graph and its sealed offline cache.
const sources={
 weekday:[new URL('./assets/narration/transitions/weekday.json',import.meta.url),'f1067c6189baba54e44c99d7a729600800c4a4e50b72125f31d1ecbdd0f60f4d'],
 'holiday-morning':[new URL('./assets/narration/transitions/holiday-morning.json',import.meta.url),'74695aceb4737810b3bf999fcb0d5213286b07429f154c7c44b345403d9c66b1'],
 'holiday-afternoon':[new URL('./assets/narration/transitions/holiday-afternoon.json',import.meta.url),'240a016c189236a6f599b12edb8a20fb32118375279df9ab0b4627008644d4fa'],
 'holiday-evening':[new URL('./assets/narration/transitions/holiday-evening.json',import.meta.url),'f7530f84929d8596ecaa6d3fde72e19855acdc90e55f434af7d433940dbf30a1'],
 'p5-teachers-day':[new URL('./assets/narration/transitions/p5/teachers-day.json',import.meta.url),'68eb8e74738c704598dde417943a7650ea88d18fe2b512b5307067827a5fa5e8', 'teachers-day'],
 'p5-halloween':[new URL('./assets/narration/transitions/p5/halloween.json',import.meta.url),'762e60a5f3d913cffdc6ab7e0de7aa554171dedac3b0b5ac2fa52d8d6e51e0ad', 'halloween'],
 'p5-clubs':[new URL('./assets/narration/transitions/p5/clubs.json',import.meta.url),'51afa305445c742857e598708fb4335fd5ef28f197344f5519fe7f5c9ea657c9', 'clubs'],
 'p5-university-fair':[new URL('./assets/narration/transitions/p5/university-fair.json',import.meta.url),'514e291c4bf79283fdc8f83077f9da9b136a08958da2eefea9a8d0f42691b2c1', 'university-fair'],
 'p5-class-song':[new URL('./assets/narration/transitions/p5/class-song.json',import.meta.url),'7c04c140ce70dd68cda1a871f0d0ddea9a4a8a3246068ba2c6c90a063bee5138', 'class-song'],
 'p5-english-song':[new URL('./assets/narration/transitions/p5/english-song.json',import.meta.url),'3c5f036eb25ed87c56aca7c3b732ff1cf40ca3fb9bdebe95e3a5582bcdcc76c3', 'english-song']
};
const pending=new Map();
export function loadTransitionNarration(id){
 if(!Object.hasOwn(sources,id))throw new Error('不明的旁白池。');
 if(!pending.has(id))pending.set(id,(async()=>{
  const [url,expected,activity]=sources[id];
  const response=await fetch(url);
  if(!response.ok)throw Error('本機旁白資源缺漏。');
  const bytes=await response.arrayBuffer();
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(expected!==actual)throw Error('旁白版本不符，請重新檢查遊戲資源。');
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  // Preserve the exact approved P5 draft bytes. Adapt source metadata here;
  // the signed allowlist, not an editable 'status' field, grants installation.
  const validHeader=activity?
   data.schema==='p5-transition-narration-draft-v1'&&data.status==='draft-not-integrated'&&data.activity===activity:
   data.id===id&&data.version===1&&data.lineCount===transitionNarrationCount(id)&&
    data.selection?.mode==='sequential-cycle'&&data.selection.random===false&&data.selection.shuffle===false;
  if(!validHeader||!Array.isArray(data.lines)||data.lines.length!==transitionNarrationCount(id)||
   !data.lines.every(line=>typeof line==='string'&&narrationDuration(line)!==null))throw Error('旁白格式錯誤。');
  return Object.freeze(data.lines);
 })().catch(error=>{pending.delete(id);throw error;}));
 return pending.get(id);
}
