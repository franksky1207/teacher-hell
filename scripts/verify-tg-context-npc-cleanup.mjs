/** Read-only verification of the numeric-only migration and the active catalog. */
import {readTOwnerQualificationSourceSync,restoreOwnerQualificationSource} from './tg-owner-qualification-source-sync.js';
import {historicalGSource} from './tg-historical-source.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {syncTGCareerCatalog} from './tg-career-catalog.mjs';
import {numericSourcePins,numericEvidencePath} from './tg-numeric-source-pins.mjs';
import {validateStoryDraft,seedCodesFromMarkdown} from './story-draft-validator.js';
import {validateG1752Stage3Story} from './g1752-stage3.js';
import {readTopicWindows} from './story-windows.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFile(join(root,p),'utf8');
const load=p=>read(p).then(JSON.parse);
const auditPath='docs/情境NPC數值清理盤點/';
const rows=gunzipSync(await readFile(join(root,auditPath,'sources.ndjson.gz'))).toString('utf8').trim().split('\n').map(s=>JSON.parse(s));
const audit=new Map(rows.map(r=>[r.storyId,r]));
const files=await syncTGCareerCatalog();
assert.equal(files.length,2400);
assert.equal(audit.size,2400);
assert.equal(Object.keys(TG_ACTIVE_QUALIFICATIONS).length,2400);
const pin=numericSourcePins(root);
const ownerRevisions=await readTOwnerQualificationSourceSync(root);
const seeds=seedCodesFromMarkdown(await read('docs/事件四數值三層平衡種子2400組.md'));
const windows=readTopicWindows(await read('docs/T1-T6-特定故事20主題與觸發日期.md'));
const topics=new Set(windows.topics.keys());
const fixed=new Map((await load('data/g1752-fixed-seed-assignments.json')).assignments.map(a=>[a.storyId,a]));
const sum={T:0,G:0,migratedT:0,migratedG:0,results:0,keptEntries:0};
for(const story of files){
 const md=await read(story.sourcePath);
 const checks=audit.get(story.id);
 assert.equal(checks.path,story.sourcePath,story.id);
 if(story.type==='G'&&checks.afterSHA256!==story.sha256){
  assert.equal((await historicalGSource(root,story,checks.afterSHA256)).sha256,checks.afterSHA256,story.id);
 }else if(checks.afterSHA256!==story.sha256&&ownerRevisions.has(story.sourcePath)){
  const restored=restoreOwnerQualificationSource(md,ownerRevisions.get(story.sourcePath));
  assert.equal(createHash('sha256').update(restored).digest('hex'),checks.afterSHA256,story.id);
 }else assert.equal(checks.afterSHA256,story.sha256,story.id);
 assert.equal(createHash('sha256').update(md).digest('hex'),story.sha256,story.id);
 assert.equal(TG_ACTIVE_QUALIFICATIONS[story.id]?.sha256,story.sha256,story.id);
 if(checks.beforeSHA256!==checks.afterSHA256){
  assert.equal((await pin(story))?.beforeSHA256,checks.beforeSHA256,story.id);
  sum['migrated'+story.type]++;
 }
 if(story.type==='T'){
  const r=validateStoryDraft(md,{seeds,topics,windows});
  assert.deepEqual(r.errors,[],story.id);
 }else{
  const r=validateG1752Stage3Story({mdText:md,evidence:await load(numericEvidencePath(story)),filePath:story.sourcePath,expectedAssignment:fixed.get(story.id)});
  assert.deepEqual(r.errors,[],story.id);
  assert.equal(r.state,'stage3-passed',story.id);
 }
 sum[story.type]++;
 const deltas=[...md.matchAll(/^- \*\*合法底層增減\*\*：([^\r\n]*)/gm)].map(r=>r[1]);
 assert.equal(deltas.length,story.type==='T'?8:4,story.id);
 sum.results+=deltas.length;
 for(const d of deltas)sum.keptEntries+=d.trim()==='無'?0:d.split(/[；;]/).length;
}
assert.deepEqual(sum,{T:648,G:1752,migratedT:17,migratedG:472,results:12192,keptEntries:39404});
console.log(JSON.stringify(sum));
