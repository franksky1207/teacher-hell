import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {historicalGSource} from '../scripts/tg-historical-source.mjs';
import {verifyCurrentStories} from '../scripts/verify-current-story-content.mjs';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {numericSourcePins} from '../scripts/tg-numeric-source-pins.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
test('current corpus gate routes each format, keeps current qualification and exact count',async()=>{
 const ids=['T1-001','G0001','G0904','P1-001','P6-012'];
 const r=await verifyCurrentStories({ids});
 assert.equal(r.total,ids.length);assert.equal(r.passed,ids.length);assert.equal(r.failed,0);
 assert.deepEqual(r.reports.map(x=>x.id).sort(),ids.sort());assert.match(r.sourceCommit,/^[a-f0-9]{40}$/);
 await assert.rejects(verifyCurrentStories({ids:['G9999']}),/Unknown formal story/);
});
test('historical source authenticates exact balance and contextual chain without changing its signed proof',async()=>{
 const s=tgCareerStory('G0041'),path=join(dirname(s.sourcePath),'驗收紀錄','evidence',s.id+'.json');
 const evidence=JSON.parse(await readFile(join(root,path),'utf8'));
 const p=await numericSourcePins(root)(s);
 assert.deepEqual(p,evidence.contextualNpcNumericMigration);
 const old=await historicalGSource(root,s,p.beforeSHA256);assert.equal(sha(old.raw),p.beforeSHA256);
 await assert.rejects(historicalGSource(root,s,'0'.repeat(64)),/authenticated migration chain/);
 const temp=await mkdtemp(join(tmpdir(),'story-lineage-'));
 try{
  await mkdir(join(temp,dirname(s.sourcePath)),{recursive:true});await mkdir(join(temp,dirname(path)),{recursive:true});
  await writeFile(join(temp,s.sourcePath),await readFile(join(root,s.sourcePath)));
  const broken=structuredClone(evidence);broken.directStateBalanceMigration.beforeSHA256='0'.repeat(64);
  await writeFile(join(temp,path),JSON.stringify(broken));
  await assert.rejects(historicalGSource(temp,s,p.beforeSHA256),/G balance migration/);
 }finally{await rm(temp,{recursive:true,force:true});}
});
test('obsolete writers reject without touching official generated modules',async()=>{
 const files=['src/runtime/tg-compiled-g.generated.js','src/runtime/tg-qualification-reviews.generated.js'];
 const before=await Promise.all(files.map(f=>readFile(join(root,f),'utf8')));
 for(const script of ['tg-compile-g-eligibility.mjs','tg-compile-qualification-reviews.mjs']){
  const r=spawnSync(process.execPath,['scripts/'+script,'--write'],{cwd:root,encoding:'utf8'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/retired|read-only/);
 }
 assert.deepEqual(await Promise.all(files.map(f=>readFile(join(root,f),'utf8'))),before);
});
