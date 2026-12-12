import test from 'node:test';
import {execFileSync} from 'node:child_process';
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
 const evPath='content/events-v1/G/G0001-G0024/驗收紀錄/evidence/G0005.json';
 const old=path=>execFileSync('git',['show','2a2b65775dbc4f9c54842ba25d71d970925610ca:'+path],{encoding:'utf8',cwd:root});
 const current=old(path), ev=JSON.parse(old(evPath));
 const migrated=read(path), migration=JSON.parse(read(evPath)).directStateBalanceMigration;
 assert.equal(sha(current),migration.beforeSHA256);
 assert.equal(sha(migrated),migration.afterSHA256);
 const entry={...readStoryMetadata(current,'G0005',root+path),markdown:current};
 const proof=ev.contextualNpcNumericMigration;
 assert.equal(sha(current),proof.afterSHA256);
 assert.equal(ev.stages.stage3.sourceVersion,proof.beforeSHA256);
 assert.notEqual(ev.stages.stage3.sourceVersion,sha(current));
 assert.equal(hasContextualNumericOnlyGApproval(entry,ev,sha(current)),true);
 assert.equal(await isUnfinishedGStory(entry),true);
 assert.equal(hasContextualNumericOnlyGApproval(entry,{...ev,contextualNpcNumericMigration:undefined},sha(current)),false);
 const tampered={...entry,markdown:current.replace('## 2｜','## 2｜ altered')};
 assert.equal(await isUnfinishedGStory(tampered),true);
});

test('authorized G balance pins new source; unrelated prose or numeric edits are denied',async()=>{
 const path='content/events-v1/G/G0001-G0024/G0005.md';
 const markdown=read(path), entry=readStoryMetadata(markdown,'G0005',root+path);
 assert.equal(await isUnfinishedGStory(entry),false);
 const numeric=markdown.replace(/(玩家四狀態\*\*（精神、熱忱、情緒、掌控）：\s*`?)[+-]?[0-2]/u, (_,p)=>p+'+2');
 assert.notEqual(numeric,markdown);
 for(const altered of [markdown+String.fromCharCode(10)+'未核准的文字',numeric]){
  assert.equal(await isUnfinishedGStory({...entry,markdown:altered}),true);
 }
});
