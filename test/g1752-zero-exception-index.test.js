import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {collectZeroExceptions,makeIndex,updateLedger,syncZeroIndex,beginMarker,endMarker} from '../scripts/g1752-zero-exception-index.mjs';

test('Evidence 授權新增一篇即自動新增清單；改核准狀態時同步更新',async()=>{
 const root=await mkdtemp(join(tmpdir(),'g1752-zero-index-'));
 try{
  const p=join(root,'content/events-v1/G/G0745-G0768/驗收紀錄/evidence');
  const ledger=join(root,'docs/G1752-SOP/G1752-第二階段B01-B73批次進度帳.md');
  await mkdir(p,{recursive:true});await mkdir(join(root,'docs/G1752-SOP'),{recursive:true});
  await writeFile(ledger,'# 測試進度帳\n\n## 1752篇全部完成後的專項待辦｜玩家全零例外統一檢視\n- **2026-12-01初始清單：共7篇**：\n  - 手動舊名單\n- **現行授權維持**：不放寬NPC\n\n## 第二階段逐批紀錄\n');
  const e={storyId:'G0745',seedId:'S1200',codes:['5-1','7-2','10-4','12-1'],status:'stage1-passed',stages:{stage2:{status:'in_progress',playerZeroException:{type:'user-approved-single-story-player-zero',approvedBy:'user',code:'7-2',results:['R1','R2','R3','R4'],reason:'只有家長的家庭負擔，沒有玩家教師本人變化'}}}};
  const ep=join(p,'G0745.json');await writeFile(ep,JSON.stringify(e));
  let rows=await collectZeroExceptions(root);
  assert.equal(rows.length,1);assert.equal(rows[0].status,'已授權、待獨立驗收');
  await assert.rejects(syncZeroIndex(root,false),/過期/);
  await syncZeroIndex(root,true);
  let first=await readFile(ledger,'utf8');assert.match(first,/G0745／S1200/);assert.match(first,/1篇、4R/);
  assert.equal(updateLedger(first,rows),first);
  e.status='stage2-passed';e.stages.stage2.status='passed';await writeFile(ep,JSON.stringify(e));
  await assert.rejects(syncZeroIndex(root,false),/過期/);
  await syncZeroIndex(root,true);
  const second=await readFile(ledger,'utf8');assert.match(second,/已正式核准/);assert.notEqual(first,second);
  e.stages.stage2.playerZeroException.approvedBy='agent';await writeFile(ep,JSON.stringify(e));
  await assert.rejects(collectZeroExceptions(root),/授權/);
  delete e.stages.stage2.playerZeroException;await writeFile(ep,JSON.stringify(e));
  await syncZeroIndex(root,true);
  assert.match(await readFile(ledger,'utf8'),/0篇、0R/);
 }finally{await rm(root,{recursive:true,force:true})}
});

test('自動區塊只替換索引，不覆蓋既有進度與討論事項',()=>{
 const s='開頭\n'+beginMarker+'\n舊內容\n'+endMarker+'\n其他事項\n';
 const next=updateLedger(s,[{id:'G0240',seed:'S0359',batch:'B10',code:'7-1',status:'已正式核准',path:'../../evidence.json'}]);
 assert.match(next,/G0240／S0359/);assert.ok(next.startsWith('開頭\n'));assert.ok(next.endsWith('\n其他事項\n'));
 assert.throws(()=>updateLedger('無區塊亦無指定標題',[]),/找不到/);
});
