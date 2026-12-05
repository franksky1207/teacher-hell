#!/usr/bin/env node
/** Build the static reader snapshot from the checked-out Markdown. */
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
import {mkdir, writeFile, rm, rename, readFile} from 'node:fs/promises';
import {readStoryCatalog, isUnfinishedGStory, resolveGStoryRange, storyMetadataHeading, summaryLabels, tableRows} from './story-catalog.js';
import {dirname, resolve, relative, join, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const DEFAULT_OUTPUT='work/story-reader-data';
function sections(markdown){
 const headings=[...markdown.matchAll(/^## ([1-5])｜[^\r\n]+/gm)];
 if(headings.length!==5||headings.some((h,i)=>Number(h[1])!==i+1)||headings[0][0].trimEnd()!==storyMetadataHeading)
  throw Error('故事須有依序排列的五個正式區塊');
 return headings.map((h,i)=>markdown.slice(h.index,headings[i+1]?.index??markdown.length));
}
function requireValue(value,label){
 if(!value||/【待填】/.test(value))throw Error('缺少完整欄位：'+label);
 return value;
}
/** Extract without rewriting any player-facing words. The original manuscript is also retained. */
export function parseReaderStory(markdown,entry){
 const [,,s3,s4,s5]=sections(markdown);
 const title=entry.title;
 for(const label of summaryLabels)requireValue(entry.summary[label],label);
 const fourCodesLine=s3.split(/\r?\n/).find(x=>x.includes('**本篇四碼**'))??'';
 const fourCodes=fourCodesLine.slice(fourCodesLine.indexOf('：')+1).replaceAll('`','').split(/[／/,，、]/).map(x=>x.trim()).filter(Boolean);
 const openingMatch=s4.match(/### 開場[^\r\n]*\r?\n([\s\S]*?)(?=### 四個最終教師選項)/);
 if(!openingMatch)throw Error('缺少開場／選項分段：'+entry.storyId);
 const opening=openingMatch[1].trim();
 const options=tableRows(s4).filter(row=>/^[ABCD]$/.test(row[0])).map(row=>({
  id:row[0],text:requireValue(row[1],row[0]+'選項'),
  emotional:row[2]==='true',action:row[3]??'',tradeoff:row[4]??''
 }));
 if(options.length!==4||options.map(x=>x.id).join('')!=='ABCD')throw Error('四選項缺漏：'+entry.storyId);
 const isG=entry.type==='G'||/^G\d{4}$/.test(entry.storyId);
 const expectedCount=isG?4:8;
 const resultHeads=[...s5.matchAll(/^### (R[1-8])｜([^\r\n]+)/gm)];
 if(resultHeads.length!==expectedCount||resultHeads.some((m,i)=>m[1]!=='R'+(i+1)))
  throw Error((isG?'四':'八')+'結果缺漏：'+entry.storyId);
 const matrixStart=s5.indexOf('### 四選項對八共用結果的權重');
 if(isG&&matrixStart>=0)throw Error('G故事不得含4×8矩陣：'+entry.storyId);
 const results=resultHeads.map((m,i)=>{
  const end=Math.min(resultHeads[i+1]?.index??s5.length,matrixStart<0?s5.length:matrixStart);
  const part=s5.slice(m.index,end);
  const field=label=>part.match(new RegExp('^\\s*-\\s*\\*\\*'+label+'\\*\\*[^：\\r\\n]*：([^\\r\\n]*)','m'))?.[1]?.trim()??'';
  if(isG&&field('對應選項')!=='ABCD'[i])throw Error(m[1]+'對應選項須為'+'ABCD'[i]+'：'+entry.storyId);
  return {id:m[1],title:m[2],text:requireValue(field('玩家可見結果'),m[1]+'結果文字'),
   consequence:field('客觀後果'),deltas:field('合法底層增減'),playerStates:field('玩家四狀態')};
 });
 if(isG){
  return {
   ...readerRecord(entry),fourCodes,opening,options,results,
   matrix:null,
   seedId:entry.seedId??null,
   sourceMarkdown:markdown
  };
 }
 if(matrixStart<0)throw Error('缺少4×8矩陣：'+entry.storyId);
 const matrixRows=tableRows(s5.slice(matrixStart)).filter(row=>/^[ABCD]$/.test(row[0]));
 if(matrixRows.length!==4||matrixRows.some((row,i)=>row[0]!=='ABCD'[i]||row.length!==9||row.slice(1).some(v=>!['0','1','2','4'].includes(v))))
  throw Error('4×8矩陣無效：'+entry.storyId);
 return {
  ...readerRecord(entry),fourCodes,opening,options,results,
  matrix:Object.fromEntries(matrixRows.map(r=>[r[0],r.slice(1).map(Number)])),
  seedId:entry.seedId??null,
  // Complete exact source: supports later full-fidelity reading even if presentation parsing evolves.
  sourceMarkdown:markdown
 };
}
function readerRecord(entry){
 const {storyId,type,topicId,poolId,date,title,tags,summary,requiredConditions,seedId}=entry;
 return {storyId,type,topicId,poolId,quotaDate:date,title,tags,summary,requiredConditions,seedId};
}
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
