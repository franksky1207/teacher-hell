#!/usr/bin/env node
/** Build the static reader snapshot from the checked-out Markdown. */
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
import {mkdir, writeFile, rm, rename, readFile} from 'node:fs/promises';
import {readStoryCatalog, isUnfinishedGStory, resolveGStoryRange} from './story-catalog.js';
import {dirname, resolve, relative, join, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseReaderStory,readerRecord} from '../src/runtime/story-manuscript.js';
export {parseReaderStory};

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const DEFAULT_OUTPUT='work/story-reader-data';
function outputDirectory(value){
 const abs=resolve(ROOT,value);
 if(!abs.startsWith(ROOT+sep)||abs===ROOT)throw Error('輸出須位於專案內');
 if(!relative(ROOT,abs).startsWith('work'+sep))throw Error('第一批只允許寫入git忽略的work/目錄');
 return abs;
}
async function isStage3PreviewEligible(entry,previewIdSet){
 if(!previewIdSet||!previewIdSet.has(entry.storyId))return false;
 if(/【待填/.test(entry.markdown??''))return false;
 if(!/^[ \t]*```avg[ \t]*$/m.test(entry.markdown??''))return false;
 try{
  const evidencePath=join(dirname(entry.path),'驗收紀錄','evidence',entry.storyId+'.json');
  const evidence=JSON.parse(await readFile(evidencePath,'utf8'));
  return evidence?.stages?.stage3?.avgValidated===true;
 }catch{
  return false;
 }
}
/** Build to a temporary sibling directory and replace the output only after complete success. */
export async function exportReaderData({storyRoot=join(ROOT,'content/events-v1'),output=DEFAULT_OUTPUT,sourceCommit,sourceBranch,previewGMajorBatch=null}={}){
 let previewIdSet=null;
 if(previewGMajorBatch!==null&&previewGMajorBatch!==undefined){
  if(!['1','2','3','4','5'].includes(String(previewGMajorBatch)))throw Error('隔離預覽匯出僅限已承接的第一、二、三、四、五大批（--preview-g-major-batch 1|2|3|4|5）');
  previewGMajorBatch=Number(previewGMajorBatch);
  previewIdSet=new Set(resolveGStoryRange(`major:${previewGMajorBatch}`).storyIds);
 }
 const entries=await readStoryCatalog(storyRoot),dir=outputDirectory(output);
 const generated=[],index=[],ids=new Set(),warnings=[];
 const counts=new Map();
 for(const {storyId} of entries)counts.set(storyId,(counts.get(storyId)??0)+1);
 for(const entry of entries){
  // Explicit isolation also excludes any approved G outside the selected batch.
  if(previewIdSet&&entry.type==='G'&&!previewIdSet.has(entry.storyId))continue;
  const unfinished=await isUnfinishedGStory(entry);
  let previewOnly=false;
  if(unfinished){
   if(await isStage3PreviewEligible(entry,previewIdSet))previewOnly=true;
   else continue;
  }
  const {storyId,markdown}=entry;
  if(counts.get(storyId)>1){
   if(!ids.has(storyId))warnings.push(storyId+'：檔名重複，請檢查故事目錄');
   ids.add(storyId);
   continue;
  }
  let story;
  try{
   story=parseReaderStory(markdown,entry);
   if(entry.type==='G'){
    const performance=compileStoryPreview(story);
    if(!performance.hasAnnotations||performance.pages.some(p=>!p.annotated))
     throw Error('G故事缺少完整AVG開場標記');
   }
  }catch(error){
   if(entry.type==='G')throw Error(storyId+' 匯出失敗：'+error.message,{cause:error});
   story={...readerRecord(entry),sourceMarkdown:markdown,previewIssue:error.message};
  }
  const filename='stories/'+storyId+'.json';
  // Bind each detail to the exact release snapshot that produced the index.
  generated.push([filename,JSON.stringify({...story,sourceCommit,sourceBranch,...(previewOnly?{previewOnly:true}:{})})]);
  index.push({...readerRecord(entry),detail:filename,...(previewOnly?{previewOnly:true}:{})});
 }
 const staging=dir+'.staging-'+process.pid;
 await rm(staging,{recursive:true,force:true});
 try{
  await mkdir(join(staging,'stories'),{recursive:true});
  for(const [file,data] of generated)await writeFile(join(staging,file),data,'utf8');
  await writeFile(join(staging,'index.json'),JSON.stringify({
   schemaVersion:1,sourceCommit,sourceBranch,count:index.length,warnings,stories:index,
   ...(previewIdSet?{previewMode:`unofficial-g1752-batch${previewGMajorBatch}-test`,previewMajorBatch:previewGMajorBatch}:{})
  }), 'utf8');
  await rm(dir,{recursive:true,force:true});
  await rename(staging,dir);
 }catch(error){await rm(staging,{recursive:true,force:true});throw error}
 return {count:index.length,output:relative(ROOT,dir),previewMode:previewIdSet?`unofficial-g1752-batch${previewGMajorBatch}-test`:null};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const argv=process.argv.slice(2);
 let output=DEFAULT_OUTPUT,previewGMajorBatch=null,badArgs=false;
 for(let i=0;i<argv.length;i++){
  if(argv[i]==='--output'&&argv[i+1]){output=argv[++i];}
  else if(argv[i]==='--preview-g-major-batch'&&argv[i+1]){previewGMajorBatch=argv[++i];}
  else{badArgs=true;break;}
 }
 if(badArgs){
  console.error('用法：node scripts/export-story-reader.mjs [--output work/story-reader-data] [--preview-g-major-batch 1|2|3|4|5]');
  process.exitCode=2;
 }else{
  exportReaderData({output,sourceCommit:process.env.STORY_SOURCE_COMMIT,sourceBranch:process.env.STORY_SOURCE_BRANCH,previewGMajorBatch}).then(result=>console.log(JSON.stringify(result)))
   .catch(error=>{console.error('故事閱讀資料產生失敗：'+error.message);process.exitCode=1});
 }
}
