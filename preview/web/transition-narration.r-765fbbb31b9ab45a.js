import {narrationCounts,narrationDuration} from "./ordinary-progression.r-765fbbb31b9ab45a.js";

// Exact reviewed source bytes. These relative URLs are also static leaves
// in the existing player resource graph and its sealed offline cache.
const sources={
 weekday:[new URL('./assets/narration/transitions/weekday.json',import.meta.url),'f1067c6189baba54e44c99d7a729600800c4a4e50b72125f31d1ecbdd0f60f4d'],
 'holiday-morning':[new URL('./assets/narration/transitions/holiday-morning.json',import.meta.url),'74695aceb4737810b3bf999fcb0d5213286b07429f154c7c44b345403d9c66b1'],
 'holiday-afternoon':[new URL('./assets/narration/transitions/holiday-afternoon.json',import.meta.url),'240a016c189236a6f599b12edb8a20fb32118375279df9ab0b4627008644d4fa'],
 'holiday-evening':[new URL('./assets/narration/transitions/holiday-evening.json',import.meta.url),'f7530f84929d8596ecaa6d3fde72e19855acdc90e55f434af7d433940dbf30a1']
};
const pending=new Map();
export function loadTransitionNarration(id){
 if(!Object.hasOwn(sources,id))throw new Error('不明的旁白池。');
 if(!pending.has(id))pending.set(id,(async()=>{
  const [url,expected]=sources[id];
  const response=await fetch(url);
  if(!response.ok)throw Error('本機旁白資源缺漏。');
  const bytes=await response.arrayBuffer();
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(expected!==actual)throw Error('旁白版本不符，請重新檢查遊戲資源。');
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(data.id!==id||data.version!==1||data.lineCount!==narrationCounts[id]||data.lines?.length!==data.lineCount||
   data.selection?.mode!=='sequential-cycle'||data.selection.random!==false||data.selection.shuffle!==false||
   !data.lines.every(line=>typeof line==='string'&&narrationDuration(line)!==null))throw Error('旁白格式錯誤。');
  return Object.freeze(data.lines);
 })().catch(error=>{pending.delete(id);throw error;}));
 return pending.get(id);
}
