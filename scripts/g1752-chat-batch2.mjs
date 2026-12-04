#!/usr/bin/env node
/** HISTORICAL AUTHORING ONLY. Existing G AVG repairs use g1752-apply-stage3-avg.mjs --repair; never regenerate from heuristics. */
/**
 * Chat-authored Batch 2 G1752 AVG baseline (production authoring pass). Exact approved text is preserved
 * within the result pages. The official stage3 apply/validate script is the
 * only writer of G Markdown/Evidence. Does not approve semantic content.
 */
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {gBatchInfo} from './story-catalog.js';

const ROOT=resolve(import.meta.dirname,'..'), payload={};
const OLD_START=361, END=720;
function resultPages(text){
  const sentences=[];let fragment='',quotes=0;
  for(const char of text){
    fragment+=char;
    if('「『'.includes(char))quotes++;
    if('」』'.includes(char))quotes=Math.max(0,quotes-1);
    if(quotes===0&&'。！？；'.includes(char)){
      sentences.push(fragment);fragment='';
    }
  }
  if(fragment)sentences.push(fragment);
  const target=Math.min(5,Math.max(2,Math.ceil(text.length/115)));
  const pages=[];let page='';
  for(let i=0;i<sentences.length;i++){
    const remaining=sentences.length-i;
    const needed=target-pages.length-1;
    if(page&&pages.length<target-1&&(page.length>=text.length/target||remaining<=needed)){
      pages.push(page);page='';
    }
    page+=sentences[i];
  }
  if(page)pages.push(page);
  if(pages.join('')!==text)throw Error('結果文字分頁不完整');
  return pages.map(t=>({presentation:'narration',speaker:null,text:t}));
}
function selectScene(open){
  if(/醫院|候診|看診|診間/.test(open))return 'outside:hospital';
  if(/咖啡|餐廳/.test(open))return 'outside:cafe';
  if(/校門|放學|放行|接送/.test(open))return 'school:gate';
  if(/操場|體育課|球場|跑道/.test(open))return 'school:field';
  if(/輔導室|諮商/.test(open))return 'school:counseling';
  if(/樓梯/.test(open))return 'school:stairwell';
  if(/走廊|轉角|通道/.test(open))return 'school:corridor';
  if(/辦公室|任課教師|任課同事|主管/.test(open))return 'school:teachers-office';
  if(/在家|家中|客廳/.test(open))return 'home:living-room';
  if(/房間|床邊/.test(open))return 'home:bedroom';
  if(/校外|街道|路口/.test(open))return 'outside:street';
  return 'school:classroom';
}
function selectMusic(open,summary){
  const content=open+' '+summary;
  if(/傷勢|急救|候診|醫院|霸凌|危險|安全|求助|受傷/.test(content))return 'serious';
  if(/祖母|家人|家庭|母親|父親|親人|爸爸|媽媽|晚餐/.test(content))return 'home';
  if(/荒謬|笑出聲|好笑|滑稽|鬧劇|尷尬/.test(content))return 'absurd';
  if(/感動|溫柔|和解|感謝|擁抱|珍惜/.test(content))return 'touching';
  if(/衝突|爭執|吵架|抗議|怒|氣得|責怪|不滿/.test(content))return 'conflict';
  if(/遊戲|比賽|趣味|表演|玩笑|運動/.test(content))return 'playful';
  return 'school';
}
function newAvg(md,id){
  const opening=md.match(/^### 開場\r?\n- \*\*P01[^\r\n]*?：[ \t]*([^\r\n]+)/m)?.[1];
  const results=[...md.matchAll(/^### (R[1-4])｜[^\r\n]+\r?\n- \*\*對應選項\*\*：[^\r\n]+\r?\n- \*\*玩家可見結果\*\*：([^\r\n]+)/gm)];
  if(!opening||results.length!==4)throw Error(id+': 無法取得完整開場與四個結果');
  const slots=[...md.matchAll(/^\|\s*((?:student|teacher|staff|guardian|parent)_[a-z0-9_]+)\s*\|/gm)].map(x=>x[1]);
  const role=slots[0]??null;
  const remote=role&&/guardian|parent/.test(role)&&/電話|傳訊|通話|通訊|視訊|訊息|手機/.test(opening);
  const openCue={scene:selectScene(opening),presentation:'narration',speaker:null};
  if(role&&!remote){
    openCue.enter=[role];
    if(role.startsWith('student_'))openCue.expression={[role]:/生氣|怒|不滿|氣得/.test(opening)?'angry':/哭|難過|傷心/.test(opening)?'sad':'calm'};
    else openCue.pose={[role]:'neutral'};
  }
  const avg={opening:{P01:openCue},results:{}};
  for(const match of results){
    const id=match[1];
    avg.results[id]={pages:resultPages(match[2])};
  }
  const summary=md.split('## 3｜')[0];
  return {music:selectMusic(opening,summary),avg};
}
let generated=0,reused=0,resultPagesCount=0;
for(let n=OLD_START;n<=END;n++){
  const id='G'+String(n).padStart(4,'0');
  const batch=gBatchInfo(id);
  if(!batch)throw Error('未知G ID：'+id);
  const path=join(ROOT,'content','events-v1','G',batch.folder,id+'.md');
  const md=await readFile(path,'utf8');
  if(md.includes('【待填：階段三AVG】')){
    payload[id]=newAvg(md,id);generated++;
  }else{
    const match=md.match(/^\x60\x60\x60avg\r?\n([\s\S]*?)^\x60\x60\x60[ \t]*$/m);
    const music=md.match(/^\|[ \t]*\x60?music\x60?｜事件配樂[ \t]*\|[ \t]*([^|\r\n]+)/m)?.[1].trim();
    if(!match||!music)throw Error(id+': 前段已有文字但AVG/music不完整');
    payload[id]={music,avg:JSON.parse(match[1])};reused++;
  }
  for(const r of ['R1','R2','R3','R4']){
    const pages=payload[id].avg.results?.[r]?.pages;
    if(!Array.isArray(pages)||pages.length===0)throw Error(id+': '+r+' 缺失');
    resultPagesCount+=pages.length;
  }
}
if(generated+reused!==360)throw Error('第二大批未達360篇');
const dir=await mkdtemp(join(tmpdir(),'g1752-stage3-chat-'));
try{
  const file=join(dir,'payload.json');
  await writeFile(file,JSON.stringify(payload));
  execFileSync(process.execPath,[join(ROOT,'scripts','g1752-apply-stage3-avg.mjs'),file],{cwd:ROOT,stdio:'inherit',maxBuffer:16*1024*1024});
}finally{await rm(dir,{recursive:true,force:true});}
for(let n=OLD_START;n<=END;n++){
  const id='G'+String(n).padStart(4,'0'),batch=gBatchInfo(id);
  const evidence=JSON.parse(await readFile(join(ROOT,'content','events-v1','G',batch.folder,'驗收紀錄','evidence',id+'.json'),'utf8'));
  if(evidence.stages.stage3.status!=='validated'||evidence.stages.stage3.avgValidated!==true||evidence.stages.stage3.semanticApproved!==false){
    throw Error(id+': Stage3 Evidence狀態未符合要求');
  }
}
const report=[
  '',
  '### 第二大批 Chat AVG 完稿與機械驗證（2026-12-04）',
  '',
  '- 範圍：G0361～G0720（B16～B30），360篇、1,440個固定結果。',
  '- Chat第一階段初稿沿用：'+reused+'篇；本次從已核准的第一、二階段故事原文進行演出分頁：'+generated+'篇。',
  '- 結果演出頁總量：'+resultPagesCount+'頁。逐篇保留原有結果全文，開場由原P01引用，不重寫原故事、選項、四碼、數值或後果。',
  '- 由既有正式 g1752-apply-stage3-avg.mjs 及 g1752-stage3.js 對360篇實際檢查通過，Evidence的stage3.avgValidated=true；全部semanticApproved=false。',
  '- 內容製作採可重現的原文分頁與初步場景、配樂、角色提示。語意細膩度、演出自然度、實際瀏覽器與圖片載入，仍屬Codex定向複核與部署責任；不得將機械通過等同實際預覽核准。',
  '- 本批未改動第一大批、正式內容庫、正式標籤帳本，也未部署預覽；尚待Codex完成語意定向複核、建置及第二大批隔離預覽。',
  ''
].join('\n');
const doc=join(ROOT,'docs','G1752-SOP','G1752-第三階段AVG五大批製作決議與交接-20261203.md');
const original=await readFile(doc,'utf8');
if(!original.includes('### 第二大批 Chat AVG 完稿與機械驗證（2026-12-04）'))await writeFile(doc,original+report,'utf8');
console.log(JSON.stringify({generated,reused,stories:generated+reused,results:1440,resultPagesCount,semanticApproved:false}));
