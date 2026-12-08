import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readTContextualNumericMigrations,restorePreCleanupSource,hasContextualNumericOnlyGApproval} from '../scripts/tg-contextual-numeric-migration.js';
import {isUnfinishedGStory,readStoryMetadata} from '../scripts/story-catalog.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=text=>createHash('sha256').update(text).digest('hex');
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('T648 numeric-only evidence authenticates changed source and refuses protected text or forged removals',async()=>{
 const migrations=await readTContextualNumericMigrations(root);
 assert.ok(migrations.size>0);
 for(const [path,proof] of migrations){
  const current=read(path);
  const prior=restorePreCleanupSource(current,proof);
  assert.equal(sha(prior),proof.beforeSHA256);
  const altered=current.replace('## 3｜','## 3｜ altered');
  assert.throws(()=>restorePreCleanupSource(altered,{...proof,afterSHA256:sha(altered)}),/numeric-only migration/);
  const forged=structuredClone(proof);
  forged.results[0].removed[0].slot='teacher';
  assert.throws(()=>restorePreCleanupSource(current,forged),/numeric-only migration/);
 }
});

test('G numeric-only evidence admits the scoped revision without changing the original Stage 3 approval',async()=>{
 const path='content/events-v1/G/G0001-G0024/G0005.md';
 const current=read(path);
 const ev=JSON.parse(read('content/events-v1/G/G0001-G0024/驗收紀錄/evidence/G0005.json'));
 const entry={...readStoryMetadata(current,'G0005',root+path),markdown:current};
 const proof=ev.contextualNpcNumericMigration;
 assert.equal(sha(current),proof.afterSHA256);
 assert.equal(ev.stages.stage3.sourceVersion,proof.beforeSHA256);
 assert.notEqual(ev.stages.stage3.sourceVersion,sha(current));
 assert.equal(hasContextualNumericOnlyGApproval(entry,ev,sha(current)),true);
 assert.equal(await isUnfinishedGStory(entry),false);
 assert.equal(hasContextualNumericOnlyGApproval(entry,{...ev,contextualNpcNumericMigration:undefined},sha(current)),false);
 const tampered={...entry,markdown:current.replace('## 2｜','## 2｜ altered')};
 assert.equal(await isUnfinishedGStory(tampered),true);
});
