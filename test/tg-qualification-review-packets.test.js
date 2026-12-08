import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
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
 assert.equal((await compileReviewRecord(root,s,row)).rule.sha256,s.sha256);
 await assert.rejects(compileReviewRecord(root,s,{...row,quotes:{...row.quotes,opening:'不在本篇正文的證據'}}),/approved opening/);
 await assert.rejects(compileReviewRecord(root,s,{...row,profile:'auto-tag-G11'}),/approved profile/);
 await assert.rejects(compileReviewRecord(root,s,{...row,evidencePath:'docs/t648-owner-acceptance-20261129.json'}),/out of scope/);
 await assert.rejects(compileReviewRecord(root,s,{...row,state:'engineering',reason:'沒有既有權威欄位可核實'}),/unresolved entry cannot emit/);
 assert.doesNotMatch(reviewSections('## 4｜X\n正文可用\n```avg\n機器 cue\n```\n### 四個最終教師選項\n選項不算開場').opening,/cue|選項不算開場/);
});
