import {loadTGCareerManuscript,tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {parseReaderStory,readStoryMetadata,readerRecord} from '../src/runtime/story-manuscript.js';

const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function loadPinnedStoryDetail(summary,previewBase,{fetcher=fetch}={}){
 const meta=tgCareerStory(summary.storyId);
 if(!meta||summary.sourceMode!=='sha256-pinned-markdown'||meta.sha256!==summary.sourceSHA256)throw Error('正式故事索引與目錄不同版本');
 const md=await loadTGCareerManuscript(meta.id,{sha256, async readBytes(path){
  const url=new URL(path,previewBase);url.searchParams.set('sha256',meta.sha256);
  const r=await fetcher(url,{cache:'no-store',mode:'same-origin',redirect:'error'});
  if(!r.ok)throw Error('無法取得正式原稿（'+r.status+'）');
  return new Uint8Array(await r.arrayBuffer());
 }});
 const entry=readStoryMetadata(md,meta.id,meta.sourcePath);
 if(entry.declaredId!==meta.id||entry.type!==meta.type||entry.seedId!==meta.seedId)throw Error('正式故事基本資料不符');
 const stamp={sourceCommit:summary.sourceCommit,sourceBranch:summary.sourceBranch};
 try{return {...parseReaderStory(md,entry),...stamp};}
 catch(error){
  if(entry.type==='G')throw error;
  return {...readerRecord(entry),sourceMarkdown:md,previewIssue:error.message,...stamp};
 }
}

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
