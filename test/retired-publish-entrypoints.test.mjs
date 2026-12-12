import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access,readdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('obsolete whole-page writers, npm command and only invoking workflow are retired together',async()=>{
 for(const path of ['scripts/deploy-preview.sh','scripts/deploy-story-reader.sh','.github/workflows/phase13-preview-publish.yml','delivery/teacher-hell-street-backgrounds-fixed.zip'])
  await assert.rejects(access(new URL(path,root)),{code:'ENOENT'});
 const pkg=JSON.parse(await read('package.json'));
 assert.equal(pkg.scripts['deploy:preview'],undefined);
 for(const name of await readdir(new URL('.github/workflows/',root))){
  const source=await read('.github/workflows/'+name);
  assert.doesNotMatch(source,/scripts\/deploy-(?:preview|story-reader)\.sh/);
 }
});

test('formal assets and isolated three-page tooling remain present',async()=>{
 for(const direction of ['desktop','mobile'])for(const time of ['day','night'])
  await access(new URL(`web/assets/backgrounds/${direction}/outside-street-${time}.webp`,root));
 for(const path of ['scripts/three-page-release.mjs','scripts/assemble-three-page-candidate.mjs','scripts/three-page-pages-delta/prepare.sh','scripts/verify-player-resources.mjs'])
  await access(new URL(path,root));
 for(const name of ['p-preview-publish.yml','story-avg-preview-publish.yml','story-reader-publish.yml']){
  const source=await read('.github/workflows/'+name);
  assert.match(source,/contents: read/);
  assert.doesNotMatch(source,/contents: write|git push|deploy-preview|deploy-story-reader/);
 }
});

test('current entry documents distinguish v3 logical saves and the complete P corpus',async()=>{
 const doc=await read('README.md');
 assert.match(doc,/`teacher-hell-save` v3/);
 assert.match(doc,/P618/);assert.match(doc,/3,018/);
 const storage=await read('src/storage/format.js');assert.match(storage,/SAVE_VERSION=3/);
 assert.match(await read('PREVIEW.md'),/公開舊目錄已依授權完成退役/);
});
