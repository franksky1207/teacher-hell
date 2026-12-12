import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {TG_CAREER_CATALOG,TG_CAREER_CATALOG_VERSION,tgCareerStory,loadTGCareerManuscript} from '../src/runtime/tg-career-catalog.js';
import {syncTGCareerCatalog} from '../scripts/tg-career-catalog.mjs';

const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const repoRoot=new URL('../',import.meta.url);
const readBytes=path=>readFile(new URL(path,repoRoot));
const io={readBytes,sha256};

test('official career catalog regenerates from approved originals, T tree and G evidence', async()=>{
 const rows=await syncTGCareerCatalog();
 assert.deepEqual(TG_CAREER_CATALOG,rows);
 assert.equal(TG_CAREER_CATALOG_VERSION,sha256(JSON.stringify(rows)));
 assert.equal(rows.filter(row=>row.type==='T').length,648);
 assert.equal(rows.filter(row=>row.type==='G').length,1752);
 assert.equal(new Set(rows.map(row=>row.id)).size,2400);
 assert.equal(new Set(rows.map(row=>row.seedId)).size,2400);
});

test('T20 is not quota date; T6-3 stays phase-unconfirmed and G carries no T dates',()=>{
 const first=tgCareerStory('T1-001');
 assert.equal(first.quotaDate,'2026-07-20');
 assert.ok(first.window.dates.includes('2026-07-21'));
 assert.equal(first.window.grade,1);
 assert.equal(first.roleSlots[0].key,'student_a');
 assert.equal(first.roleSlots[0].qualification,'現任本班學生');
 assert.ok(Object.isFrozen(first.roleSlots[0]));
 const interviews=TG_CAREER_CATALOG.filter(row=>row.topicId==='T6-3');
 assert.equal(interviews.length,36);
 assert.ok(interviews.every(row=>row.window.dates.length===9&&!row.window.phaseConfirmed));
 for(const id of ['G0001','G1752']) assert.equal(tgCareerStory(id).window,null);
 assert.equal(tgCareerStory('P4-071'),null);
 assert.equal(tgCareerStory('G1753'),null);
});

test('career adapter returns the exact original and rejects stale or unavailable IDs',async()=>{
 for(const id of ['T1-001','T6-150','G0001','G1752']){
  const row=tgCareerStory(id),bytes=await readBytes(row.sourcePath);
  const manuscript=await loadTGCareerManuscript(id,io);
  assert.deepEqual(Buffer.from(manuscript),bytes);
  const changed=Buffer.concat([bytes,Buffer.from('\n')]);
  await assert.rejects(loadTGCareerManuscript(id,{...io,readBytes:async()=>changed}),/digest mismatch/);
 }
 await assert.rejects(loadTGCareerManuscript('P3-001',io),/Unknown official T\/G/);
});

test('catalog metadata cannot itself play, qualify or settle a candidate',()=>{
 const row=tgCareerStory('G0001');
 assert.ok(row.requiredConditions.includes('本班合法G上課日'));
 assert.equal(Object.hasOwn(row,'opening'),false);
 assert.equal(Object.hasOwn(row,'results'),false);
 assert.equal(Object.hasOwn(row,'eligible'),false);
 assert.equal(Object.hasOwn(row,'settlement'),false);
});
