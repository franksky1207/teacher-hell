import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {numericSourcePins} from '../scripts/tg-numeric-source-pins.mjs';
import {compileReviewRecord,reviewSections,syncReviewPackets} from '../scripts/tg-compile-qualification-reviews.mjs';
import {TG_BASE_QUALIFICATIONS,TG_REVIEWED_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {TG_REVIEW_PACKETS} from '../src/runtime/tg-qualification-reviews.generated.js';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';

const root=fileURLToPath(new URL('../',import.meta.url));

test('review packets reproduce all continuation states, do not overwrite the historical 194 or lose an ID',async()=>{
 const m=await syncReviewPackets();
 assert.equal(m.summary.total,2400);
 assert.equal(m.summary.baseline,194);
 assert.equal(m.summary.executable,m.summary.baseline+m.summary.added);
 assert.equal(m.summary.executable+m.summary.engineering+m.summary.conflicts+m.summary.pending,2400);
 assert.equal(m.summary.added,Object.keys(TG_REVIEW_PACKETS).length);
 assert.deepEqual(Object.keys(m.reviewed),Object.keys(TG_REVIEW_PACKETS));
 const ids=[...Object.keys(TG_BASE_QUALIFICATIONS),...Object.keys(m.reviewed),...Object.keys(m.engineering),...Object.keys(m.conflicts),...m.next];
 assert.equal(new Set(ids).size,2400);
 assert.ok(ids.every(id=>tgCareerStory(id)));
 assert.ok(m.next.every(id=>!TG_REVIEWED_QUALIFICATIONS[id]));
 assert.ok([...Object.keys(m.engineering),...Object.keys(m.conflicts)].every(id=>!TG_REVIEWED_QUALIFICATIONS[id]));
 for(const [id,rule] of Object.entries(TG_BASE_QUALIFICATIONS))assert.equal(TG_REVIEWED_QUALIFICATIONS[id],rule);
 for(const row of [...Object.values(m.reviewed),...Object.values(m.engineering),...Object.values(m.conflicts)])assert.match(row.evidence.sha256,/^[a-f0-9]{64}$/);
});

test('review compiler denies forged opening anchors, unsupported profiles and unsourced evidence',async()=>{
 const m=JSON.parse(await readFile(join(root,'docs/19-B-資格續工進度.json')));
 const [id,p]=Object.entries(m.reviewed).find(([id])=>id.startsWith('G'));
 const row=JSON.parse((await readFile(join(root,p.packet),'utf8')).split('\n')[p.line-1]),s=tgCareerStory(id);
 assert.equal((await compileReviewRecord(root,s,row)).rule.sha256,row.sha256); // Reproduce the authentic historical packet, not current broad rules.
 await assert.rejects(compileReviewRecord(root,s,{...row,quotes:{...row.quotes,opening:'不在本篇正文的證據'}}),/approved opening/);
 await assert.rejects(compileReviewRecord(root,s,{...row,profile:'auto-tag-G11'}),/approved profile/);
 await assert.rejects(compileReviewRecord(root,s,{...row,evidencePath:'docs/t648-owner-acceptance-20261129.json'}),/out of scope/);
 await assert.rejects(compileReviewRecord(root,s,{...row,state:'engineering',reason:'沒有既有權威欄位可核實'}),/unresolved entry cannot emit/);
 assert.doesNotMatch(reviewSections('## 4｜X\n正文可用\n```avg\n機器 cue\n```\n### 四個最終教師選項\n選項不算開場').opening,/cue|選項不算開場/);
});

test('T sibling-phase review requires same topic, exact approved ID, assigned pool, quota and seed',async()=>{
 const s=tgCareerStory('T4-001');
 const raw=await readFile(join(root,s.sourcePath),'utf8');
 const sections=reviewSections(raw);
 // Evidence gate test only. Real per-story qualification is in the review packet.
 const row={id:s.id,sha256:s.sha256,state:'engineering',reason:'僅驗證核准原件定位',
  local:'去年曾逛展是當篇敘事',external:'仍必須依正式活動前日期',
  quotes:Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,v.trim().split('\n')[0]]))};
 const other=s.sourcePath.replace('/活動前/T4-001.md','/活動後/驗收紀錄/evidence/T4-001.json');
 row.evidencePath=other;
 assert.equal((await compileReviewRecord(root,s,row)).evidence.path,other);
 await assert.rejects(compileReviewRecord(root,s,{...row,evidencePath:other.replace('T4-001.json','T4-002.json')}),/not approved/);
 for(const changes of [{poolId:'T4-1:after'},{seedId:'S0743'},{quotaDate:'2028-03-10'}]){
  await assert.rejects(compileReviewRecord(root,{...s,...changes},row),/not approved/);
 }
});

test('T independent Markdown ledger needs an exact scoped row, not just a whole-batch approval',async()=>{
 const s=tgCareerStory('T5-017');
 const sections=reviewSections(await readFile(join(root,s.sourcePath),'utf8'));
 const evidencePath=s.sourcePath.replace('T5-017.md','驗收紀錄/T5-013-042-獨立驗收報告-20261124.md');
 const row={id:s.id,sha256:s.sha256,evidencePath,state:'engineering',reason:'僅驗證逐篇核准驗收表',
   local:'原文的活動前對話',external:'仍由合法窗口與本人角色驗證',
   quotes:Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,v.trim().split('\n')[0]]))};
 assert.equal((await compileReviewRecord(root,s,row)).evidence.path,evidencePath);
 for(const change of [{poolId:'T5-2:after'},{seedId:'S0943'},{quotaDate:'2028-12-01'}]){
  await assert.rejects(compileReviewRecord(root,{...s,...change},row),/exact ID, pool, seed and quota/);
 }
 await assert.rejects(compileReviewRecord(root,s,{...row,evidencePath:evidencePath.replace('/驗收紀錄/','/')}),/out of scope/);
});

test('the pinned T5 combined approval covers the named sibling topic only',async()=>{
 const story=tgCareerStory('T5-031');
 const sections=reviewSections(await readFile(join(root,story.sourcePath),'utf8'));
 const evidencePath='content/events-v1/T/T5-高三上/T5-2-最後一次運動會/活動前/驗收紀錄/T5-013-042-獨立驗收報告-20261124.md';
 const row={id:story.id,sha256:story.sha256,evidencePath,state:'engineering',reason:'僅驗證跨主題核准原件',
   local:'同行段落可見開場',external:'只採合法本池日期和角色',
   quotes:Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,v.trim().split('\n')[0]]))};
 assert.equal((await compileReviewRecord(root,story,row)).evidence.sha256,'c48818e3f3912b80f8a2bc7441d481bcd2a844b182bc743ea9ba1457b5dec32d');
 await assert.rejects(compileReviewRecord(root,{...story,poolId:'T5-3:after'},row),/out of scope/);
 const another=evidencePath.replace('20261124','20261125');
 await assert.rejects(compileReviewRecord(root,story,{...row,evidencePath:another}),/out of scope/);
});

test('the pinned T5-5 archive must approve the original ID and all official dates',async()=>{
 const s=tgCareerStory('T5-051');
 const sections=reviewSections(await readFile(join(root,s.sourcePath),'utf8'));
 const evidencePath='content/events-v1/T/T5-高三上/T5-5-學測前最後階段特殊安排/驗收紀錄/T5-049-138-Codex獨立驗收證據.json';
 const row={id:s.id,sha256:s.sha256,evidencePath,state:'engineering',reason:'僅確認逐篇核准記錄',
   local:'現版可見原文已覆核',external:'仍須既有正式考前窗口',
   quotes:Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,v.trim().split('\n')[0]]))};
 assert.equal((await compileReviewRecord(root,s,row)).evidence.path,evidencePath);
 await assert.rejects(compileReviewRecord(root,{...s,window:{...s.window,dates:s.window.dates.slice(1)}},row),/exact story and official window/);
});

test('review compiler shares the bounded cardinality contract for unbound group participants',async()=>{
 const m=JSON.parse(await readFile(join(root,'docs/19-B-資格續工進度.json')));
 const s=tgCareerStory('G0454'),p=m.reviewed[s.id];
 const source=JSON.parse((await readFile(join(root,p.packet),'utf8')).split('\n')[p.line-1]);
 const rule=minimum=>({...source,checks:[{kind:'other-present-home-student',role:'student_a',minimum}]});
 assert.equal((await compileReviewRecord(root,s,rule(8))).rule.checks[0].minimum,8);
 for(const n of [0,1.5,42,'8'])await assert.rejects(compileReviewRecord(root,s,rule(n)),/integer between one and 41/);
});

test('signed T6-1 approval is confined to the exact scoped story, seed and official dates',async()=>{
 const story=tgCareerStory('T6-002');
 const sections=reviewSections(await readFile(join(root,story.sourcePath),'utf8'));
 const evidencePath=story.sourcePath.replace('活動後/T6-002.md','驗收紀錄/T6-001-048-第二階段獨立驗收證據/T6-002.json');
 const row={id:story.id,sha256:story.sha256,evidencePath,state:'engineering',reason:'僅驗證 T6 簽署證據範圍',
   local:'仍以本篇可見開場認定分享方式',external:'須核對實際發布與當期學籍',
   quotes:Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,v.trim().split('\n')[0]]))};
 assert.equal((await compileReviewRecord(root,story,row)).evidence.path,evidencePath);
 await assert.rejects(compileReviewRecord(root,{...story,seedId:'S0001'},row),/exact ID, seed/);
 await assert.rejects(compileReviewRecord(root,{...story,window:{...story.window,dates:story.window.dates.slice(1)}},row),/exact ID, seed/);
});

test('the exact player_teacher slot compiles only when the formal cast identifies the player as homeroom teacher',async()=>{
 for(const id of ['G1700','G1708']){
  const story=tgCareerStory(id),packet=join(root,'scripts/tg-qualification-reviews/20261208-n-g03.jsonl');
  const row=(await readFile(packet,'utf8')).trim().split('\n').map(JSON.parse).find(x=>x.id===id);
  const {rule}=await compileReviewRecord(root,story,row);
  assert.deepEqual(rule.roles,[{key:'player_teacher',kind:'player',mode:'onsite'}]);
  assert.deepEqual(rule.slotIds,['private']);
  const wrong={...story,roleSlots:story.roleSlots.map(s=>({...s,qualification:'不是玩家的其他角色'}))};
  await assert.rejects(compileReviewRecord(root,wrong,row),/only the original player role/);
 }
});

test('scoped P-stage evidence verifies exact family-day, exchange, and signed first-stage rows',async()=>{
 const packet=id=>id.startsWith('T6-')?'t6':Number(id.slice(3))<88?'t1a':'t1b';
 for(const id of ['T1-061','T1-075','T1-087','T1-115','T6-049']){
  const s=tgCareerStory(id);
  const lines=await readFile(join(root,'scripts/tg-qualification-reviews/20261208-p-'+packet(id)+'.jsonl'),'utf8');
  const row=lines.trim().split('\n').map(JSON.parse).find(x=>x.id===id);
  assert.ok(row,id);
  assert.equal((await compileReviewRecord(root,s,row)).evidence.path,row.evidencePath);
  await assert.rejects(compileReviewRecord(root,{...s,poolId:'T6-4:after'},row),/exact|match/);
  if(['T1-075','T1-087','T6-049'].includes(id))
   await assert.rejects(compileReviewRecord(root,{...s,seedId:'S9999'},row),/exact|match/);
 }
});

test('named school subjects cannot be invented or added to an unassigned cast slot',async()=>{
 const m=JSON.parse(await readFile(join(root,'docs/19-B-資格續工進度.json')));
 const id='G1092',p=m.reviewed[id],story=tgCareerStory(id);
 const row=JSON.parse((await readFile(join(root,p.packet),'utf8')).split('\n')[p.line-1]);
 const cleanup=await numericSourcePins(root)(story);
 await assert.rejects(compileReviewRecord(root,story,{...row,sha256:'0'.repeat(64)}),/authenticated migration chain/);
 assert.equal((await compileReviewRecord(root,story,row,cleanup)).rule.roles[0].teachingSubject,'國文');
 await assert.rejects(compileReviewRecord(root,story,{...row,cast:[{...row.cast[0],teachingSubject:'藝能'}]},cleanup),/specific subject/);
 await assert.rejects(compileReviewRecord(root,story,{...row,cast:[{...row.cast[0],teachesHome:false}]},cleanup),/specific subject/);
 await assert.rejects(compileReviewRecord(root,story,{...row,checks:[{kind:'has-school-subject-teacher',subject:'健康教育'}]},cleanup),/formal school subject/);
});

test('review compiler refuses unattributed records or a same-child handover with unqualified contacts',async()=>{
 const m=JSON.parse(await readFile(join(root,'docs/19-B-資格續工進度.json')));
 const get=async id=>{const p=m.reviewed[id];return JSON.parse((await readFile(join(root,p.packet),'utf8')).split('\n')[p.line-1]);};
 const vote=await get('T1-070'),change=await get('T1-081');
 const go=(row,patch)=>compileReviewRecord(root,tgCareerStory(row.id),{...row,...patch});
 assert.equal((await go(vote,{})).rule.roles[1].mode,'opening-record');
 await assert.rejects(go(vote,{checks:[]}),/verified household pairing/);
 await assert.rejects(go(change,{cast:[change.cast[0],{...change.cast[1],contactPriority:'primary'}]}),/exact contact modes/);
 await assert.rejects(go(change,{checks:[{...change.checks[0],other:'guardian_a'}]}),/distinct paired cast/);
});
