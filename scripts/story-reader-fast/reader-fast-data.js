import {parseReaderStory,readStoryMetadata,readerRecord} from '../preview/src/runtime/story-manuscript.js';
const C=/*RELEASE-CONFIG*/null;
const decode=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const checked=new Map();
async function bytes(url,mode){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),12000);
 try{
  const res=await fetch(url,{cache:mode,signal:controller.signal,mode:'same-origin',redirect:'error'});
  if(!res.ok)throw Error('HTTP '+res.status);
  return await res.arrayBuffer();
 }catch(e){if(e.name==='AbortError')throw Error('讀取逾時，請重新整理再試');throw e;}
 finally{clearTimeout(timer);}
}
export function readVerified(input,h){
 const url=new URL(input,import.meta.url);
 url.searchParams.set('sha256',h);
 const key=url.href;
 if(!checked.has(key))checked.set(key,(async()=>{
  const b=await bytes(url,'force-cache');
  if(await hex(b)===h)return b;
  const fresh=await bytes(url,'reload');
  if(await hex(fresh)!==h)throw Error('來源指紋不符，未顯示混版內容');
  return fresh;
 })().catch(e=>{checked.delete(key);throw e;}));
 const value=checked.get(key);
 if(checked.size>32){for(const k of checked.keys()){if(k!==key){checked.delete(k);break;}}}
 return value;
}
export async function loadFastIndex(){
 const [m, data]=await Promise.all([
  readVerified('../three-page-release.json',C.commonSHA256).then(decode),
  readVerified('./reader-index-'+C.indexSHA256.slice(0,16)+'.json',C.indexSHA256).then(decode)
 ]);
 if(m.releaseId!==C.releaseId||m.status!=='verified-source-public-layout'||m.sourceCommit!==C.sourceCommit||
  data.releaseId!==m.releaseId||data.sourceCommit!==m.sourceCommit||data.schema!==1||data.count!==2400)throw Error('故事目錄與正式發布版本不符');
 const stories=data.rows.map(([storyId,title,topicId,poolId,seedId,dir,sourceSHA256])=>{
  const p=data.dirs[dir];
  if(!/^(?:T[1-6]-\d{3}|G\d{4})$/.test(storyId)||typeof p!=='string'||!/^content\/events-v1\/[TG]\//.test(p)||p.includes('..')||!/^[a-f0-9]{64}$/.test(sourceSHA256))throw Error('正式故事路徑不符');
  return {storyId,title,topicId,poolId,seedId,sourceSHA256,type:storyId[0],sourcePath:p+'/'+storyId+'.md',detail:'stories/'+storyId+'.json'};
 });
 return {...data,schemaVersion:1,stories};
}
export async function loadFastStory(row,preview){
 const md=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await readVerified(new URL(row.sourcePath,preview),row.sourceSHA256));
 const entry=readStoryMetadata(md,row.storyId,row.sourcePath);
 if(entry.declaredId!==row.storyId||entry.type!==row.type||entry.seedId!==row.seedId)throw Error('正式故事基本資料不符');
 const stamp={sourceCommit:C.sourceCommit,sourceBranch:'work/phase19-22-integration'};
 try{return {...parseReaderStory(md,entry),...stamp};}
 catch(error){if(entry.type==='G')throw error;return {...readerRecord(entry),sourceMarkdown:md,previewIssue:error.message,...stamp};}
}
export async function loadFastSummaries(){
 const [base, delta]=await Promise.all([readVerified('./data/index.json',C.tgBaseIndexSHA256).then(decode),readVerified('./formal-data/index.json',C.tgIndexSHA256).then(decode)]);
 return base.stories.map(row=>Object.hasOwn(delta.overrides,row.storyId)?delta.overrides[row.storyId]:row);
}
export async function loadPinnedPResponse(url,init){
 if(url.pathname.endsWith('/p-data/index.json'))return new Response(await readVerified(url,C.pIndexSHA256));
 return fetch(url,init);
}
