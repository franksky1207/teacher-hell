/** Automatically derive the post-1752 player-zero exception index from original Evidence. */
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isCodeEligible} from './g1752-stage2.js';
export const beginMarker='<!-- G1752-ZERO-EXCEPTIONS:AUTO-BEGIN -->';
export const endMarker='<!-- G1752-ZERO-EXCEPTIONS:AUTO-END -->';
const root=fileURLToPath(new URL('../',import.meta.url));
export async function collectZeroExceptions(base=root){
  const dir=join(base,'content/events-v1/G'),rows=[];
  for(const batch of (await readdir(dir,{withFileTypes:true})).filter(d=>d.isDirectory()&&/^G\d{4}-G\d{4}$/.test(d.name)).sort((a,b)=>a.name.localeCompare(b.name))){
    const evidenceDir=join(dir,batch.name,'驗收紀錄/evidence');
    let files;try{files=await readdir(evidenceDir)}catch(e){if(e.code==='ENOENT')continue;throw e}
    for(const file of files.filter(x=>/^G\d{4}\.json$/.test(x)).sort()){
      const e=JSON.parse(await readFile(join(evidenceDir,file),'utf8')),p=e.stages?.stage2?.playerZeroException;
      if(!p)continue;
      if(p.type!=='user-approved-single-story-player-zero'||p.approvedBy!=='user')throw Error(file+': 未知或未獲使用者授權的全零例外');
      const id=file.slice(0,-5),rs=['R1','R2','R3','R4'];
      if(e.storyId!==id||!/^S\d{4}$/.test(e.seedId??'')||!Array.isArray(e.codes)||!e.codes.includes(p.code)||!isCodeEligible('teacher',p.code)||e.codes.filter(c=>isCodeEligible('teacher',c)).length!==1||(p.actor&&p.actor!=='teacher')||JSON.stringify(p.results)!==JSON.stringify(rs)||!String(p.reason??'').trim())throw Error(file+': 例外故事、種子、四碼、理由或結果不一致');
      rows.push({id,seed:e.seedId,batch:'B'+String(Math.floor((Number(id.slice(1))-1)/24)+1).padStart(2,'0'),code:p.code,status:e.status==='stage2-passed'&&e.stages.stage2.status==='passed'?'已正式核准':'已授權、待獨立驗收',path:'../../content/events-v1/G/'+batch.name+'/驗收紀錄/evidence/'+id+'.json'});
    }
  }
  return rows.sort((a,b)=>a.id.localeCompare(b.id));
}
export function makeIndex(rows){
  const t=[beginMarker,'- **Evidence 自動清單：'+rows.length+'篇、'+(rows.length*4)+'R**（由原始 Evidence 產生；此區禁止手動編修）。','','| 批次 | 故事／種子 | 玩家全零碼 | 狀態 | 原始 Evidence |','|---|---|---|---|---|'];
  for(const r of rows)t.push('| '+r.batch+' | '+r.id+'／'+r.seed+' | teacher:'+r.code+(r.code==='7-1'?' 家庭支持':r.code==='7-2'?' 家庭負擔':'')+' | '+r.status+' | [授權明細]('+r.path+') |');
  t.push('',endMarker);return t.join('\n');
}
export function updateLedger(s,rows){
  const b=s.indexOf(beginMarker),e=s.indexOf(endMarker),gen=makeIndex(rows);
  if(b>=0||e>=0){if(b<0||e<b)throw Error('全零例外自動區塊標記損毀');return s.slice(0,b)+gen+s.slice(e+endMarker.length)}
  const start=s.indexOf('## 1752篇全部完成後的專項待辦｜玩家全零例外統一檢視'),end=s.indexOf('## 第二階段逐批紀錄',start),old=s.indexOf('- **2026-12-01初始清單：',start),next=s.indexOf('- **現行授權維持**：',start);
  if(start<0||end<start||old<start||next<old||next>end)throw Error('找不到安全可轉換的舊版進度帳全零清單');
  return s.slice(0,old)+gen+'\n'+s.slice(next);
}
export async function syncZeroIndex(base=root,write=false){
  const rows=await collectZeroExceptions(base),p=join(base,'docs/G1752-SOP/G1752-第二階段B01-B73批次進度帳.md'),old=await readFile(p,'utf8'),next=updateLedger(old,rows);
  if(next!==old){if(!write)throw Error('全零例外清單過期！執行 npm run g1752:zero-index:update');await writeFile(p,next);console.log('UPDATED 全零例外清單 '+rows.length+'篇／'+(rows.length*4)+'R')}
  else console.log('PASS 全零例外清單 '+rows.length+'篇／'+(rows.length*4)+'R');
  return rows;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{await syncZeroIndex(root,process.argv.includes('--write'))}catch(e){console.error(e.message);process.exitCode=1}
}
