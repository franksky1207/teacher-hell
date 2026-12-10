import assert from 'node:assert/strict';
import {readFile,unlink,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const [root,current,...approvedUpdatedIds]=process.argv.slice(2);
const digest=b=>createHash('sha256').update(b).digest('hex');
async function text(p){return readFile(join(root,p),'utf8')}
async function put(p,s){await unlink(join(root,p));await writeFile(join(root,p),s)}
async function rep(p,a,b){const s=await text(p);assert.equal(s.split(a).length,2,p+' '+a);await put(p,s.replace(a,b))}
const base=await readFile(current), old=JSON.parse(base);
const path='stories/formal-data/index.json', want=JSON.parse(await text(path));
assert.equal(old.count,want.count);
assert.deepEqual(new Set(old.stories.map(s=>s.storyId)),new Set(want.stories.map(s=>s.storyId)));
const oldMap=new Map(old.stories.map(s=>[s.storyId,s]));
const pins=want.stories.map(s=>[s.storyId,s.sourceSHA256]);
const records=want.stories.map(({sourceSHA256,...s})=>s);
const changed=records.filter(s=>JSON.stringify(s)!==JSON.stringify(oldMap.get(s.storyId)));
assert.deepEqual(changed.map(s=>s.storyId).sort(),[...new Set(approvedUpdatedIds)].sort());
const overrides=Object.fromEntries(changed.map(s=>[s.storyId,s]));
const reconstructed=old.stories.map(s=>overrides[s.storyId]??s);
assert.deepEqual(reconstructed,records);
const out={schemaVersion:1,sourceMode:'sha256-pinned-markdown',baseIndexSHA256:digest(base),catalogPinsSHA256:digest(JSON.stringify(pins)),catalogRecordsSHA256:digest(JSON.stringify(records)),sourceCommit:want.sourceCommit,sourceBranch:want.sourceBranch,warnings:want.warnings,count:want.count,overrides};
const bytes=JSON.stringify(out);
await put(path,bytes);
const p='three-page-release.json', common=JSON.parse(await text(p));
common.tgIndexSHA256=digest(bytes);common.tgBaseIndexSHA256=out.baseIndexSHA256;common.tgCatalogPinsSHA256=out.catalogPinsSHA256;
await put(p,JSON.stringify(common,null,2)+'\n');
for(const page of ['preview','stories','studio'])
 await rep(page+'/candidate-entry.js',"const loads=[['../stories/formal-data/index.json',r.tgIndexSHA256]", "const loads=[['../stories/data/index.json',r.tgBaseIndexSHA256],['../stories/formal-data/index.json',r.tgIndexSHA256]");
const adapter='preview/web/pinned-tg-story.js';
const loader=String.raw`
const indexCache=new Map();
export function loadPinnedStoryIndex(base,{fetcher=fetch}={}){
 const key=base.href;
 if(!indexCache.has(key))indexCache.set(key,(async()=>{
  async function bytes(url){
   const r=await fetcher(url,{cache:'no-store',mode:'same-origin',redirect:'error'});
   if(!r.ok)throw Error('無法取得正式故事索引（'+r.status+'）');
   return new Uint8Array(await r.arrayBuffer());
  }
  const decode=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
  const common=decode(await bytes(new URL('../../three-page-release.json',base)));
  const delta=await bytes(new URL('index.json',base));
  if(await sha256(delta)!==common.tgIndexSHA256)throw Error('正式故事索引與發布不符');
  const config=decode(delta);
  const oldBytes=await bytes(new URL('../data/index.json',base));
  if(common.sourceCommit!==config.sourceCommit||common.tgBaseIndexSHA256!==config.baseIndexSHA256||await sha256(oldBytes)!==config.baseIndexSHA256)throw Error('正式故事索引基底錯誤');
  const old=decode(oldBytes);
  const rows=old.stories.map(s=>Object.hasOwn(config.overrides,s.storyId)?config.overrides[s.storyId]:s);
  const enc=new TextEncoder();
  if(rows.length!==config.count||await sha256(enc.encode(JSON.stringify(rows)))!==config.catalogRecordsSHA256)throw Error('正式故事索引重建錯誤');
  const pins=rows.map(s=>[s.storyId,tgCareerStory(s.storyId)?.sha256]);
  if(common.tgCatalogPinsSHA256!==config.catalogPinsSHA256||await sha256(enc.encode(JSON.stringify(pins)))!==config.catalogPinsSHA256)throw Error('故事目錄指紋不符');
  return {...config,stories:rows.map((s,i)=>({...s,sourceSHA256:pins[i][1]}))};
 })().catch(error=>{indexCache.delete(key);throw error}));
 return indexCache.get(key);
}
`;
await put(adapter,(await text(adapter))+loader);
await rep('preview/web/story-performance-preview.js','import {loadPinnedStoryDetail}', 'import {loadPinnedStoryDetail,loadPinnedStoryIndex}');
await rep('preview/web/story-performance-preview.js',"const index=await readJson(new URL('index.json',base));","const index=base.pathname.endsWith('/formal-data/')?await loadPinnedStoryIndex(base):await readJson(new URL('index.json',base));");
await rep('stories/reader.js','import {loadPinnedStoryDetail}', 'import {loadPinnedStoryDetail,loadPinnedStoryIndex}');
await rep('stories/reader.js',` const response=await fetch(new URL('./formal-data/index.json',import.meta.url),{cache:'no-store'});
 if(!response.ok)throw Error('索引 HTTP '+response.status+'；目前尚未發布閱讀資料');
 const index=await response.json();`," const index=await loadPinnedStoryIndex(new URL('./formal-data/',import.meta.url));");
console.log('changed index entries',changed.map(s=>s.storyId).join(' '),'delta bytes',Buffer.byteLength(bytes));
