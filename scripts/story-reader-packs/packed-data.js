import {readVerified,loadFastStory} from /*FAST_DATA*/'./reader-fast-data.js';
const config=/*PACKS*/null;
const cached=new Map();
const packFor=id=>config.packs.find(p=>p.first<=id&&id<=p.last);
function load(p){
 if(cached.has(p.file)){
  const promise=cached.get(p.file);
  cached.delete(p.file);cached.set(p.file,promise);
  return promise;
 }
 const promise=(async()=>{
  const compressed=await readVerified(p.file,p.sha256);
  const stream=new Response(compressed).body.pipeThrough(new DecompressionStream('gzip'));
  const rows=await new Response(stream).json();
  if(!Array.isArray(rows)||rows.length<1||rows.length>40||rows[0].storyId!==p.first||rows.at(-1).storyId!==p.last)throw Error('故事資料包格式不符');
  return new Map(rows.map(row=>[row.storyId,row]));
 })().catch(e=>{cached.delete(p.file);throw e;});
 cached.set(p.file,promise);
 if(cached.size>6)cached.delete(cached.keys().next().value);
 return promise;
}
export async function loadPackedStory(row,preview){
 if(typeof DecompressionStream!=='function')return loadFastStory(row,preview);
 const p=packFor(row.storyId);
 if(!p)throw Error('故事未列入這次發布');
 const story=(await load(p)).get(row.storyId);
 if(!story||story.sourceCommit!==config.sourceCommit||story.sourceSHA256!==row.sourceSHA256||
  story.storyId!==row.storyId||story.seedId!==row.seedId||story.type!==row.type)throw Error('故事版本不符，未顯示混版內容');
 return story;
}
export function prefetchPackedStory(id,neighbors){
 if(typeof DecompressionStream!=='function')return;
 const current=packFor(id);
 const next=neighbors.map(packFor).find(p=>p&&p!==current&&!cached.has(p.file));
 if(next)void load(next).catch(()=>{});
}
