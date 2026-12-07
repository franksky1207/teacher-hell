import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalReleaseInfo, prepareV1P, verifyV1Backgrounds } from '../scripts/p-event-stage-a/v1-release.mjs';
import { verifyV1PagesShells } from '../scripts/p-event-stage-a/pages-plan.mjs';
import { sha256 } from '../scripts/p-event-stage-a/contract.mjs';
import { assertPPreviewAssetVersion, projectPPage } from '../web/p-story-avg.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFile(resolve(root,p));
const sourceCommit='1'.repeat(40);
test('V1 regenerates exact formal story data and replays all 4,596 AVG pages with intact original Evidence',async ()=>{
 const result=await prepareV1P({sourceCommit});
 assert.equal(result.manifest.stories.length,606);
 assert.equal(result.audits.length,606);
 assert.ok(result.audits.every(a=>a.eligibleForReleaseRequest));
 const counts={P1:[0,0],P2:[0,0],P3:[0,0],P4:[0,0],P5:[0,0]};
 for(const row of result.manifest.stories){
  const path='content/events-v1/P/'+row.category+'/';
  const source=await read(path+row.id+'.json');
  const evidence=JSON.parse(await read(path+'evidence/'+row.id+'.json'));
  assert.equal(row.sha256,sha256(source));
  assert.deepEqual(result.files.get(row.file),source);
  assert.equal(evidence.storySha256,row.sha256);
  assert.equal(new Set(evidence.reviews.map(review=>review.reviewerId)).size,2);
  const story=JSON.parse(source);
  counts[row.category][0]++;counts[row.category][1]+=story.pages.length;
  for(let i=0;i<story.pages.length;i++){
   const {scene}=projectPPage(story,i);
   if(scene.entry)assert.ok(!scene.entry.p2Proof&&!scene.entry.p3Proof&&!scene.entry.p4Proof,'must use formal V1 asset '+row.id);
  }
 }
 assert.deepEqual(counts,{P1:[243,1044],P2:[63,866],P3:[87,417],P4:[111,475],P5:[102,1794]});
 assert.equal(result.files.size,607,'Evidence is verified, never exported');
});
test('canonical asset integrity and Pages frontend compatibility are independent fail-closed gates',async ()=>{
 const canonical=await verifyV1Backgrounds();
 assert.equal(canonical.pictures,216);
 assert.equal(canonical.versions,108);
 await assert.rejects(verifyV1Backgrounds(p=>p.endsWith('background-scenes.js')?Buffer.alloc(0):read(p)),/catalogue bytes changed/);
 await assert.rejects(verifyV1Backgrounds(p=>p.endsWith('school-auditorium-christmas.webp')?Buffer.alloc(0):read(p)),/canonical bytes changed/);
 const verifiedShell={pIndexProtocol:'v1-canonical',sourceBranch:'content/events-production-v1',sourceCommit};
 const preview={...verifiedShell,canonicalBackgroundRelease:canonicalReleaseInfo()};
 assert.doesNotThrow(()=>verifyV1PagesShells(preview,verifiedShell,canonical));
 assert.throws(()=>verifyV1PagesShells({canonicalBackgroundRelease:canonical},verifiedShell,canonical),/AVG has not/);
 assert.throws(()=>verifyV1PagesShells(preview,{},canonical),/reader has not/);
 const legacy={main:'2'.repeat(40)};
 const release={mode:'production',backgroundCommit:canonical.main};
 assert.doesNotThrow(()=>assertPPreviewAssetVersion(release,{backgroundRelease:legacy,canonicalBackgroundRelease:canonical}));
 assert.throws(()=>assertPPreviewAssetVersion({...release,backgroundCommit:legacy.main},
  {backgroundRelease:legacy,canonicalBackgroundRelease:canonical}),/無法對應/);
 assert.doesNotThrow(()=>assertPPreviewAssetVersion({...release,backgroundCommit:legacy.main},{backgroundRelease:legacy}));
});
