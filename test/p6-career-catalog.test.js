import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compileP6CareerCatalog,p6CareerGeneratedPath,renderP6CareerCatalog} from '../scripts/p-event-stage-a/p6-career-catalog.mjs';
import {inputsFrom} from '../scripts/p-event-stage-a/release.mjs';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';

const sourcePath=new URL('../content/events-v1/P/',import.meta.url);
const input=async()=>inputsFrom(sourcePath.pathname,'production',['P6']);

test('formal P6 career catalog exactly matches all twelve verified sources without entering P606',async()=>{
 assert.equal(await readFile(p6CareerGeneratedPath,'utf8'),await renderP6CareerCatalog());
 const rows=await compileP6CareerCatalog();
 assert.deepEqual(rows,P6_CAREER_STORIES);
 assert.equal(P_CAREER_STORIES.length,606);
 assert.ok(P_CAREER_STORIES.every(story=>story.category!=='P6'));
 for(let i=0;i<4;i++)assert.deepEqual(rows.slice(i*3,i*3+3).map(row=>row.trigger.poolRef),Array(3).fill('week-'+(i+1)));
 const revised=rows.find(row=>row.id==='P6-012');
 assert.equal(revised.title,'和平常一樣的傍晚');
 assert.deepEqual(revised.trigger,rows.find(row=>row.id==='P6-010').trigger);
 assert.deepEqual(revised.trigger,rows.find(row=>row.id==='P6-011').trigger);
 assert.deepEqual(rows.find(row=>row.id==='P6-007').trigger.dates,['2029-06-16','2029-06-17']);
 assert.ok(rows.every(row=>!Object.hasOwn(row,'teacherDelta')));
});

test('P6 student role metadata carries presence requirements, never preview identities or clothing',()=>{
 const onsite={art:{kind:'student'},onsite:true};
 const remote={art:{kind:'student'},onsite:false};
 const withStudents=P6_CAREER_STORIES.filter(row=>Object.keys(row.participants).length);
 assert.deepEqual(withStudents.map(row=>[row.id,row.participants]),[
  ['P6-003',{a:onsite,b:onsite}],
  ['P6-004',{a:remote,b:remote,c:remote}],
  ['P6-006',{a:onsite,b:onsite}]
 ]);
});

test('P6 compiler refuses missing or repeated entries and stale or unverified AVG evidence',async()=>{
 const files=await input();
 await assert.rejects(compileP6CareerCatalog(files.slice(1)),/missing formal story: P6-001/);
 await assert.rejects(compileP6CareerCatalog([...files,files[0]]),/unexpected or duplicate story P6-001/);
 await assert.rejects(compileP6CareerCatalog([{bytes:files[0].bytes},...files.slice(1)]),/missing independent Evidence/);
 const stale=structuredClone(files[0]);stale.evidence.storySha256='0'.repeat(64);
 await assert.rejects(compileP6CareerCatalog([stale,...files.slice(1)]),/wrong or stale story version/);
 const mismatched=structuredClone(files[0]);mismatched.evidence.actualPages[0].speaker='teacher';
 await assert.rejects(compileP6CareerCatalog([mismatched,...files.slice(1)]),/unresolved differences/);
});
