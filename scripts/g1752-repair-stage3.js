/** Five-batch targeted repair orchestration. No author heuristics or new AVG compiler. */
import * as fs from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {gBatchInfo,officialGStoryIdPattern,readStoryMetadata} from './story-catalog.js';
import {parseReaderStory} from './export-story-reader.mjs';
import {compileStoryPreview,storyOpeningPages} from '../src/runtime/story-preview-content.js';
import {validateG1752Stage3Story} from './g1752-stage3.js';
import {reviewedSourcePages} from './g1752-apply-stage3-avg.mjs';

const hash=text=>createHash('sha256').update(text).digest('hex');
const canonical=value=>JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a<b?-1:a>b?1:0)):item);
const need=(ok,message)=>{if(!ok)throw Error('AVG補修：'+message);};
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const keys=(value,allowed)=>need(record(value)&&Object.keys(value).every(k=>allowed.includes(k)),'未知或非法計畫欄位');
const cueKeys=['scene','speaker','presentation','enter','exit','expression','pose'];
const avgBlock=/^[ \t]*```avg[ \t]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*\r?$/m;
const openingBlock=/(^### 開場[^\r\n]*\r?\n)([\s\S]*?)(?=^### 四個最終教師選項)/m;
function detailOf(md,id){return parseReaderStory(md,readStoryMetadata(md,id,id+'.md'));}
function evidenceState(evidence){const copy=structuredClone(evidence);delete copy.stages.stage3.lastRepair;return hash(canonical(copy));}
function validate(md,evidence,id,assignment){
 const check=validateG1752Stage3Story({mdText:md,evidence,filePath:join('content/events-v1/G',gBatchInfo(id).folder,id+'.md'),expectedAssignment:assignment});
 need(!check.errors.length,JSON.stringify(check.errors));
 return check;
}
function bounds(op,length){need(Number.isInteger(op.from)&&Number.isInteger(op.to)&&op.from>=1&&op.to>=op.from&&op.to<=length,'頁面範圍越界');}
function mergeCue(page,op){
 const next=structuredClone(page);
 keys(op.set??{},cueKeys);
 need(Array.isArray(op.unset??[])&&(op.unset??[]).every(k=>cueKeys.includes(k)),'不可刪除文字或未知演出欄位');
 for(const key of op.unset??[])delete next[key];
 for(const [key,value] of Object.entries(op.set??{})){
  if(['expression','pose'].includes(key)){need(record(value),'表情／姿勢必須為對照表');next[key]={...next[key],...value};}
  else next[key]=structuredClone(value);
 }
 return next;
}

/** Pure preparation; callers must supply the exact original Markdown and Evidence bytes. */
export function prepareStage3Repair({mdText,evidenceText,plan,expectedAssignment,now=new Date().toISOString()}){
 keys(plan,['schemaVersion','storyId','sourceSha256','evidenceSha256','reviewedBy','reason','audit','visualActors','operations']);
 const id=plan.storyId;
 need(plan.schemaVersion===1&&officialGStoryIdPattern.test(id),'需要合法G0001～G1752及schemaVersion=1');
 need(expectedAssignment?.storyId===id,'缺少固定種子指派');
 need(typeof plan.reviewedBy==='string'&&plan.reviewedBy.trim()&&typeof plan.reason==='string'&&plan.reason.trim(),'需要核讀者與具體補修理由；稽核警報不是施工授權');
 need(/^[a-f0-9]{64}$/.test(plan.sourceSha256)&&/^[a-f0-9]{64}$/.test(plan.evidenceSha256),'需要Markdown與Evidence原始SHA-256');
 const evidence=JSON.parse(evidenceText),sourceSha=hash(mdText),planSha=hash(canonical(plan));
 need(evidence.storyId===id&&evidence.stages?.stage3?.semanticApproved===false,'Evidence身分不符或已語意核准');
 const receipt=evidence.stages.stage3.lastRepair;
 if(receipt?.planSha256===planSha){
  need(receipt.beforeSha256===plan.sourceSha256&&receipt.beforeEvidenceSha256===plan.evidenceSha256&&receipt.afterSha256===sourceSha&&receipt.evidenceStateSha256===evidenceState(evidence),'重跑記錄與目前來源／Evidence不符');
  validate(mdText,evidence,id,expectedAssignment);
  return {changed:false,mdText,evidenceText,sourceSha256:sourceSha,planSha256:planSha};
 }
 need(sourceSha===plan.sourceSha256,'來源SHA不符，拒絕過期計畫');
 need(hash(evidenceText)===plan.evidenceSha256,'Evidence SHA不符，拒絕過期計畫');
 need(evidence.stages.stage3.sourceVersion===sourceSha,'Stage3來源版本過期');
 validate(mdText,evidence,id,expectedAssignment);
 const detail=detailOf(mdText,id),before=compileStoryPreview(detail),avg=JSON.parse(mdText.match(avgBlock)[1]),next=structuredClone(avg);
 const opening=storyOpeningPages(detail.opening),operations=plan.operations===undefined?[]:plan.operations;
 need(Array.isArray(operations),'operations必須為陣列');
 if(plan.audit!==undefined){
  keys(plan.audit,['id','sha256','targets']);
  need(plan.audit.id===id&&plan.audit.sha256===sourceSha,'稽核來源SHA過期或故事不符');
  need(Array.isArray(plan.audit.targets)&&plan.audit.targets.length,'需要明確選取的稽核位置');
  for(const target of plan.audit.targets){
   keys(target,['group','page','location']);
   const pages=target.group==='opening'?opening:avg.results?.[target.group]?.pages;
   need(Array.isArray(pages)&&Number.isInteger(target.page)&&target.page>=1&&target.page<=pages.length,'稽核頁面越界');
   const location=target.group==='opening'?`avg.opening.${opening[target.page-1].id}`:`avg.results.${target.group}.pages[${target.page-1}]`;
   need(target.location===undefined||target.location===location,'稽核JSON位置不符');
   need(operations.some(op=>op.group===target.group&&target.page>=op.from&&target.page<=op.to),'稽核位置未在明確施工範圍內');
  }
 }
 if(plan.visualActors!==undefined)need(record(plan.visualActors),'visualActors必須為物件');
 if(plan.visualActors&&Object.keys(plan.visualActors).length){
  need(record(plan.visualActors),'visualActors必須為物件');
  next.visualActors??={};
  for(const [role,actor]of Object.entries(plan.visualActors)){
   need(!Object.hasOwn(next.visualActors,role)||isDeepStrictEqual(next.visualActors[role],actor),'不可覆寫既有情境人物');
   need(/^context_[a-z][a-z0-9_]*$/.test(role),'非法情境人物鍵');
   next.visualActors[role]=structuredClone(actor);
  }
 }
 const occupied=new Map();
 for(const op of operations){
  keys(op,['type','group','from','to','set','unset','parts','pageIds','discardCues','cueMap']);
  need(['cue','repage','restoreResult'].includes(op.type)&&(op.group==='opening'||/^R[1-4]$/.test(op.group)),'未知操作或頁面群組');
  need(op.type==='cue'?op.parts===undefined&&op.pageIds===undefined&&op.discardCues===undefined:op.set===undefined&&op.unset===undefined,'演出欄位調整與重新分頁不可混用');
  const pages=op.group==='opening'?opening:avg.results?.[op.group]?.pages;
  need(Array.isArray(pages),'需要既有多頁AVG');bounds(op,pages.length);
  if(op.type==='restoreResult'){
   need(op.group!=='opening'&&op.from===1&&op.to===pages.length,'恢復原稿須明確指定單一完整結果');
   need(op.pageIds===undefined&&op.discardCues===undefined,'恢復原稿使用cueMap逐頁交代既有演出');
   need(Array.isArray(op.cueMap)&&op.cueMap.length===pages.length,'恢復原稿須逐頁保留或明確取代舊演出');
  }else need(op.cueMap===undefined,'cueMap僅供恢復原稿');
  const used=occupied.get(op.group)??new Set();
  for(let p=op.from;p<=op.to;p++){need(!used.has(p),'同一計畫不可重疊施工範圍');used.add(p);}
  occupied.set(op.group,used);
 }
 let nextMd=mdText;
 const reserved=new Set(opening.map(p=>p.id));
 // All ranges address the original snapshot. Descending order avoids shifted cursors.
 for(const op of [...operations].sort((a,b)=>a.group.localeCompare(b.group)||b.from-a.from)){
  const selected=op.group==='opening'?opening.slice(op.from-1,op.to):avg.results[op.group].pages.slice(op.from-1,op.to);
  if(op.type==='cue'){
   if(op.group==='opening')for(const p of selected)next.opening[p.id]=mergeCue(next.opening[p.id],op);
   else for(let i=op.from-1;i<op.to;i++)next.results[op.group].pages[i]=mergeCue(next.results[op.group].pages[i],op);
   continue;
  }
  if(op.type==='restoreResult'){
   const text=detail.results.find(r=>r.id===op.group).text;
   need(Array.isArray(op.parts),'需要核讀原稿分頁');
   for(const part of op.parts)keys(part,['end',...cueKeys]);
   const parts=reviewedSourcePages(text,op.parts);
   // Every previous page is explicitly mapped to a reviewed new page, or null
   // when the reviewer has rebuilt its cues. No inferred text/cue matching.
   for(const [index,target]of op.cueMap.entries()){
    need(target===null||(Number.isInteger(target)&&target>=1&&target<=parts.length),'無效舊演出對應');
    if(target!==null){
     const {text:_old,...cue}=selected[index],{text:fragment,...acting}=parts[target-1];
     parts[target-1]={...mergeCue(cue,{set:acting}),text:fragment};
    }
   }
   need(parts.length>1||selected.length===1&&selected[0].text===text,'恢復不一致結果不可退化為單頁');
   next.results[op.group].pages=parts;
   continue;
  }
  const text=selected.map(p=>p.text).join('');
  const canonicalSource=op.group==='opening'?opening.map(p=>p.text).join(''):detail.results.find(r=>r.id===op.group).text;
  need(canonicalSource.includes(text),'選定AVG文字無法逐字對齊原稿；需核讀來源，不可正規化消除差異');
  need(Array.isArray(op.parts),'parts必須為來源切片陣列');
  for(const part of op.parts)keys(part,['end',...cueKeys]);
  const parts=reviewedSourcePages(text,op.parts);
  const discard=op.discardCues??[];
  need(Array.isArray(discard)&&discard.every(p=>Number.isInteger(p)&&p>=op.from&&p<=op.to),'discardCues只能指定選定的舊頁碼');
  let oldOffset=0,newOffset=0;
  const starts=parts.map(p=>{const start=newOffset;newOffset+=p.text.length;return start;});
  for(let index=0;index<selected.length;index++){
   const original=op.group==='opening'?avg.opening[selected[index].id]:selected[index];
   const {text:_text,...cue}=original;
   const target=starts.indexOf(oldOffset);
   const meaningful=Object.entries(cue).some(([key,value])=>!(key==='speaker'&&value===null)&&!(key==='presentation'&&value==='narration')&&!(Array.isArray(value)&&value.length===0)&&!(record(value)&&Object.keys(value).length===0));
   if(!discard.includes(op.from+index)){
    need(target>=0||!meaningful,'重分頁移除既有演出邊界：保留邊界或明確指定discardCues');
    if(target>=0){const {text:fragment,...acting}=parts[target];parts[target]={...mergeCue(cue,{set:acting}),text:fragment};}
   }
   oldOffset+=selected[index].text.length;
  }
  if(op.group!=='opening'){need(op.pageIds===undefined,'結果頁不可指定開場頁碼');next.results[op.group].pages.splice(op.from-1,op.to-op.from+1,...parts);continue;}
  const ids=op.pageIds??parts.map((_p,i)=>selected[i]?.id??'P'+String(Math.max(...[...reserved].map(id=>Number(id.slice(1))))+i+1).padStart(2,'0'));
  need(Array.isArray(ids)&&ids.length===parts.length&&new Set(ids).size===ids.length,'開場頁碼必須完整且互異');
  need(!selected.some(p=>p.id==='P01')||ids[0]==='P01','開場必須保留P01作為首個來源頁');
  const selectedIds=new Set(selected.map(p=>p.id));
  for(const id of ids){need(/^P\d{2,}$/.test(id)&&(!reserved.has(id)||selectedIds.has(id)),'開場頁碼與未修改頁衝突');reserved.add(id);}
  for(const p of selected)delete next.opening[p.id];
  for(let i=0;i<ids.length;i++){const {text:_text,...cue}=parts[i];next.opening[ids[i]]=cue;}
  const block=nextMd.match(openingBlock),body=block[2];
  const markers=[...body.matchAll(/^[ \t]*-[ \t]*\*\*(P\d{2,})｜[^\r\n]+?\*\*：[ \t]?/gm)];
  const first=markers.findIndex(m=>m[1]===selected[0].id),last=markers.findIndex(m=>m[1]===selected.at(-1).id);
  need(first>=0&&last>=first,'開場來源位置遺失');
  const start=markers[first].index,end=markers[last+1]?.index??body.length,eol=mdText.includes('\r\n')?'\r\n':'\n';
  const lines=parts.map((part,i)=>`- **${ids[i]}｜旁白**：${part.text}${eol}`).join('');
  const replacement=body.slice(0,start)+lines+(end===body.length?eol:'')+body.slice(end);
  nextMd=nextMd.replace(openingBlock,(_all,heading)=>heading+replacement);
 }
 if(isDeepStrictEqual(avg,next)&&nextMd===mdText)return {changed:false,mdText,evidenceText,sourceSha256:sourceSha,planSha256:planSha};
 const eol=mdText.includes('\r\n')?'\r\n':'\n';
 nextMd=nextMd.replace(avgBlock,block=>block.replace(mdText.match(avgBlock)[1],()=>JSON.stringify(next,null,2).replace(/\n/g,eol)+eol));
 const after=compileStoryPreview(detailOf(nextMd,id));
 need(before.pages.map(p=>p.text).join('')===after.pages.map(p=>p.text).join(''),'開場文字遺失或改寫');
 for(let i=0;i<4;i++){
  const restored=operations.some(op=>op.type==='restoreResult'&&op.group===detail.results[i].id);
  const expected=restored?detail.results[i].text:before.resultPages[i].map(p=>p.text).join('');
  need(expected===after.resultPages[i].map(p=>p.text).join(''),'結果文字遺失或未逐字恢復原稿');
 }
 const updated=structuredClone(evidence),afterSha=hash(nextMd);
 updated.status='stage3-validated';
 Object.assign(updated.stages.stage3,{status:'validated',sourceVersion:afterSha,checkedAt:now,avgValidated:true,semanticApproved:false});
 delete updated.stages.stage3.lastRepair;
 updated.stages.stage3.lastRepair={planSha256:planSha,beforeSha256:sourceSha,beforeEvidenceSha256:hash(evidenceText),afterSha256:afterSha,evidenceStateSha256:evidenceState(updated)};
 validate(nextMd,updated,id,expectedAssignment);
 return {changed:true,mdText:nextMd,evidenceText:JSON.stringify(updated,null,2)+'\n',sourceSha256:afterSha,planSha256:planSha};
}

function paths(root,id){
 need(officialGStoryIdPattern.test(id),'非法故事ID');
 const dir=join(resolve(root),'content/events-v1/G',gBatchInfo(id).folder);
 return {md:join(dir,id+'.md'),ev:join(dir,'驗收紀錄/evidence',id+'.json'),lock:join(dir,id+'.avg-repair.lock')};
}
async function stageFile(io,path,text){
 const temp=path+'.'+randomUUID()+'.tmp',mode=(await io.stat(path)).mode;
 const file=await io.open(temp,'wx',mode);
 try{await file.writeFile(text,'utf8');await file.sync();}catch(error){await file.close();await io.rm(temp,{force:true});throw error;}
 await file.close();return temp;
}
async function syncDirectory(io,path){const dir=await io.open(dirname(path),'r');try{await dir.sync();}finally{await dir.close();}}
async function restore(io,p,journal){
 const [md,ev]=await Promise.all([io.readFile(p.md,'utf8'),io.readFile(p.ev,'utf8')]);
 need([journal.beforeMdSha,journal.afterMdSha].includes(hash(md))&&[journal.beforeEvSha,journal.afterEvSha].includes(hash(ev)),'復原遇到外部修改，保留鎖與原始備份，拒絕覆寫');
 for(const [path,text]of [[p.md,journal.mdText],[p.ev,journal.evidenceText]]){const temp=await stageFile(io,path,text);try{await io.rename(temp,path);await syncDirectory(io,path);}finally{await io.rm(temp,{force:true});}}
}

/** Dry-run by default. One story per transaction, all validation before any story write. */
export async function applyStage3Repair({root,plan,write=false,io=fs}){
 const p=paths(root,plan.storyId);
 try{await io.stat(p.lock);throw Error('AVG補修：施工鎖存在，拒絕施工；請先檢查／復原');}catch(error){if(error.code!=='ENOENT')throw error;}
 const assignments=JSON.parse(await io.readFile(join(resolve(root),'data/g1752-fixed-seed-assignments.json'),'utf8')).assignments;
 const [mdText,evidenceText]=await Promise.all([io.readFile(p.md,'utf8'),io.readFile(p.ev,'utf8')]);
 const prepared=prepareStage3Repair({mdText,evidenceText,plan,expectedAssignment:assignments.find(a=>a.storyId===plan.storyId)});
 if(!write||!prepared.changed)return {...prepared,written:false};
 let lock;
 try{lock=await io.open(p.lock,'wx',0o600);}catch(error){throw Error('AVG補修：施工鎖存在或無法取得，請檢查／復原；'+error.message);}
 let journal=null,mdTemp=null,evTemp=null,committing=false,safeToUnlock=true;
 try{
  need(await io.readFile(p.md,'utf8')===mdText&&await io.readFile(p.ev,'utf8')===evidenceText,'寫入前來源已變更');
  mdTemp=await stageFile(io,p.md,prepared.mdText);evTemp=await stageFile(io,p.ev,prepared.evidenceText);
  journal={schemaVersion:1,storyId:plan.storyId,mdText,evidenceText,beforeMdSha:hash(mdText),beforeEvSha:hash(evidenceText),afterMdSha:hash(prepared.mdText),afterEvSha:hash(prepared.evidenceText),temps:[mdTemp,evTemp]};
  await lock.writeFile(JSON.stringify(journal),'utf8');await lock.sync();await syncDirectory(io,p.lock);
  need(await io.readFile(p.md,'utf8')===mdText&&await io.readFile(p.ev,'utf8')===evidenceText,'寫入前來源已變更');
  committing=true;
  await io.rename(evTemp,p.ev);await syncDirectory(io,p.ev);
  await io.rename(mdTemp,p.md);await syncDirectory(io,p.md);
  return {...prepared,written:true};
 }catch(error){
  if(committing)try{await restore(io,p,journal);}catch(recovery){safeToUnlock=false;throw new AggregateError([error,recovery],'補修失敗且需人工復原；保留施工鎖／備份');}
  throw error;
 }finally{
  await lock.close();
  if(safeToUnlock){for(const path of [mdTemp,evTemp])if(path)await io.rm(path,{force:true});await io.rm(p.lock,{force:true});await syncDirectory(io,p.lock);}
 }
}

/** Explicit crash recovery; only restores a recognized before/after pair, never newer edits. */
export async function recoverStage3Repair({root,storyId,io=fs}){
 const p=paths(root,storyId),journal=JSON.parse(await io.readFile(p.lock,'utf8'));
 need(journal.schemaVersion===1&&journal.storyId===storyId&&hash(journal.mdText)===journal.beforeMdSha&&hash(journal.evidenceText)===journal.beforeEvSha,'復原日誌損壞');
 need(Array.isArray(journal.temps)&&journal.temps.length===2&&journal.temps.every(temp=>typeof temp==='string'&&[p.md,p.ev].some(path=>temp.startsWith(path+'.')&&temp.endsWith('.tmp'))),'非法暫存路徑');
 await restore(io,p,journal);
 for(const temp of journal.temps)await io.rm(temp,{force:true});
 await io.rm(p.lock);await syncDirectory(io,p.lock);
 return {recovered:true,storyId};
}
