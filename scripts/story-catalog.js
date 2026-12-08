import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {basename, dirname, join, relative, sep} from 'node:path';
import {hasContextualNumericOnlyGApproval} from './tg-contextual-numeric-migration.js';

export const officialGStoryIdPattern=/^G(?:000[1-9]|00[1-9]\d|0[1-9]\d{2}|1[0-6]\d{2}|17[0-4]\d|175[0-2])$/;
export const storyIdPattern=/^(?:T[1-6]-\d{3,}|G(?:000[1-9]|00[1-9]\d|0[1-9]\d{2}|1[0-6]\d{2}|17[0-4]\d|175[0-2])|P[1-5]-\d{3,})$/;
export const G_TOTAL_STORIES=1752;
export const G_BATCH_SIZE=24;
export const G_TOTAL_BATCHES=73;
export const G_MAJOR_BATCHES=Object.freeze([
 Object.freeze({majorBatch:1,label:'第1大批',batchStart:1,batchEnd:15,startNum:1,endNum:360,startId:'G0001',endId:'G0360'}),
 Object.freeze({majorBatch:2,label:'第2大批',batchStart:16,batchEnd:30,startNum:361,endNum:720,startId:'G0361',endId:'G0720'}),
 Object.freeze({majorBatch:3,label:'第3大批',batchStart:31,batchEnd:45,startNum:721,endNum:1080,startId:'G0721',endId:'G1080'}),
 Object.freeze({majorBatch:4,label:'第4大批',batchStart:46,batchEnd:60,startNum:1081,endNum:1440,startId:'G1081',endId:'G1440'}),
 Object.freeze({majorBatch:5,label:'第5大批',batchStart:61,batchEnd:73,startNum:1441,endNum:1752,startId:'G1441',endId:'G1752'})
]);
export function gStoryNumber(storyId){
 if(typeof storyId!=='string'||!officialGStoryIdPattern.test(storyId))return null;
 return Number(storyId.slice(1));
}
export function gBatchInfo(input){
 let batchIndex=null;
 if(typeof input==='number'&&Number.isInteger(input)&&input>=1&&input<=G_TOTAL_BATCHES){
  batchIndex=input;
 }else if(typeof input==='string'){
  const s=input.trim();
  const num=gStoryNumber(s);
  if(num!==null){
   batchIndex=Math.floor((num-1)/G_BATCH_SIZE)+1;
  }else{
   const bMatch=s.match(/^B(\d{2})$/i);
   if(bMatch){
    const n=Number(bMatch[1]);
    if(n>=1&&n<=G_TOTAL_BATCHES)batchIndex=n;
   }else{
    const fMatch=s.match(/^G(\d{4})-G(\d{4})$/);
    if(fMatch){
     const start=Number(fMatch[1]),end=Number(fMatch[2]);
     if(start>=1&&end<=G_TOTAL_STORIES&&start%G_BATCH_SIZE===1&&end===Math.min(G_TOTAL_STORIES,start+G_BATCH_SIZE-1)){
      batchIndex=Math.floor((start-1)/G_BATCH_SIZE)+1;
     }
    }
   }
  }
 }
 if(!batchIndex)return null;
 const startNum=(batchIndex-1)*G_BATCH_SIZE+1;
 const endNum=Math.min(G_TOTAL_STORIES,batchIndex*G_BATCH_SIZE);
 const startId='G'+String(startNum).padStart(4,'0');
 const endId='G'+String(endNum).padStart(4,'0');
 const major=G_MAJOR_BATCHES.find(m=>batchIndex>=m.batchStart&&batchIndex<=m.batchEnd);
 return {
  batchIndex,batchCode:'B'+String(batchIndex).padStart(2,'0'),
  folder:`${startId}-${endId}`,startNum,endNum,startId,endId,
  majorBatch:major.majorBatch,majorLabel:major.label
 };
}
export function resolveGStoryRange(spec){
 if(typeof spec!=='string'||!spec.trim())return null;
 const s=spec.trim();
 const majorMatch=s.match(/^(?:major:?|M)?([1-5])$/i);
 if(majorMatch){
  const m=G_MAJOR_BATCHES[Number(majorMatch[1])-1];
  return rangeFromNums(m.startNum,m.endNum);
 }
 const singleNum=gStoryNumber(s);
 if(singleNum!==null)return rangeFromNums(singleNum,singleNum);
 const batch=gBatchInfo(s);
 if(batch)return rangeFromNums(batch.startNum,batch.endNum);
 const rangeMatch=s.match(/^(G\d{4})-(G\d{4})$/);
 if(rangeMatch){
  const start=gStoryNumber(rangeMatch[1]),end=gStoryNumber(rangeMatch[2]);
  if(start!==null&&end!==null&&start<=end)return rangeFromNums(start,end);
 }
 return null;
}
function rangeFromNums(startNum,endNum){
 const storyIds=[];
 const folderSet=new Set();
 for(let n=startNum;n<=endNum;n++){
  const id='G'+String(n).padStart(4,'0');
  storyIds.push(id);
  folderSet.add(gBatchInfo(id).folder);
 }
 return {startNum,endNum,storyIds,folders:[...folderSet]};
}
export const storyMetadataHeading='## 1｜故事基本資料';
export const storyMetadataKeys=new Set([
 'story_id','seed_id','event_type','t_topic_id','tags','required_window','quota_date',
 'required_conditions','state_rules_version','music'
]);
export const seedIdPattern=/^S\d{4}$/;
export const summaryLabels=['事件起因','核心衝突','導師困境','故事獨特性'];
export const tableRows=text=>text.split(/\r?\n/).filter(line=>/^\s*\|.*\|\s*$/.test(line))
 .map(line=>line.trim().slice(1,-1).split('|').map(cell=>cell.trim()));

export async function isUnfinishedGStory(entry){
 if(!entry||!officialGStoryIdPattern.test(entry.storyId))return false;
 const markdown=entry.markdown??'';
 if(entry.type!=='G'||entry.declaredId!==entry.storyId||/【待填/.test(markdown)||
    !/^[ \t]*```avg[ \t]*$/m.test(markdown))return true;
 try{
  const evidencePath=join(dirname(entry.path),'驗收紀錄','evidence',entry.storyId+'.json');
  const evidence=JSON.parse(await readFile(evidencePath,'utf8'));
  const stage=evidence?.stages?.stage3;
  const digest=createHash('sha256').update(markdown).digest('hex');
  return evidence.storyId!==entry.storyId||evidence.status!=='stage3-passed'||evidence.seedId!==entry.seedId||
   stage?.status!=='passed'||stage.avgValidated!==true||stage.semanticApproved!==true||
   (stage.sourceVersion!==digest&&!hasContextualNumericOnlyGApproval(entry,evidence,digest))||!stage.reviewer?.trim()||!Number.isFinite(Date.parse(stage.approvedAt));
 }catch{
  return true;
 }
}

export function readStoryMetadata(markdown,storyId,path){
 const header=markdown.split(/^## 1｜故事基本資料[ \t]*\r?$/m)[1]?.split(/^## [2-5]｜/m,1)[0]??'';
 const info={};
 for(const [label,value] of tableRows(header)){
  const key=label.replaceAll('`','').match(/^([a-z_]+)｜/)?.[1];
  if(key)info[key]=value;
 }
 const summarySection=markdown.split(/^## 2｜[^\r\n]*/m)[1]?.split(/^## [3-5]｜/m,1)[0]??'';
 const summary=Object.fromEntries(tableRows(summarySection).filter(([key])=>summaryLabels.includes(key)));
 return {
  storyId,path,declaredId:info.story_id,type:info.event_type??storyId[0],
  title:markdown.match(/^# ([^\r\n]+)/m)?.[1]??storyId,
  topicId:info.t_topic_id==='無'?null:info.t_topic_id??null,
  poolId:info.required_window==='無'?null:info.required_window??null,
  date:info.quota_date==='無'?null:info.quota_date??null,
  seedId:seedIdPattern.test(info.seed_id)?info.seed_id:null,
  tags:(info.tags??'').split(/[、，,;\s／/]+/).filter(Boolean),
  requiredConditions:info.required_conditions??'',summary,markdown
 };
}

export async function readStoryCatalog(root){
 const entries=await readdir(root,{recursive:true,withFileTypes:true});
 const paths=entries.filter(entry=>entry.isFile()&&entry.name.endsWith('.md')&&storyIdPattern.test(entry.name.slice(0,-3)))
  .map(entry=>join(entry.parentPath,entry.name))
  .filter(path=>['T','G','P'].includes(relative(root,path).split(sep)[0]));
 const records=await Promise.all(paths.map(async path=>readStoryMetadata(
  await readFile(path,'utf8'),basename(path,'.md'),path
 )));
 return records.sort((a,b)=>a.storyId.localeCompare(b.storyId,'en',{numeric:true})||a.path.localeCompare(b.path));
}
