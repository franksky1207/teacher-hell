import test from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
import {isUnfinishedGStory} from '../scripts/story-catalog.js';
import {validateG1752Stage3Story} from '../scripts/g1752-stage3.js';
import {readTOwnerQualificationSourceSync,restoreOwnerQualificationSource} from '../scripts/tg-owner-qualification-source-sync.js';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const meta=id=>TG_CAREER_CATALOG.find(row=>row.id===id);
const evidencePath='content/events-v1/G/G0889-G0912/驗收紀錄/evidence/G0904.json';
const sha=content=>createHash('sha256').update(content).digest('hex');
const affected=['T6-013','T6-015','T6-035','T6-039','T6-101','T6-105','T6-144','G0904'];
const load=async(id,source)=>{
 const row=meta(id);
 const text=source??await read(row.sourcePath);
 const entry=readStoryMetadata(text,id,fileURLToPath(new URL(row.sourcePath,root)));
 const detail=parseReaderStory(text,entry);
 return {row,text,entry,detail,avg:compileStoryPreview(detail)};
};
test('19-F eight approved originals feed the same reader and AVG input with current career hashes',async()=>{
 for(const id of affected){
  const {row,text,entry,detail,avg}=await load(id);
  assert.equal(sha(text),row.sha256,id);
  assert.equal(detail.sourceMarkdown,text,id);
  assert.equal(entry.requiredConditions,row.requiredConditions,id);
  assert.equal(detail.options.length,4,id);
  assert.deepEqual(detail.fourCodes,row.fourCodes,id);
  assert.equal(detail.results.length,id[0]==='T'?8:4,id);
  assert.ok(avg.hasAnnotations&&avg.pages.every(x=>x.annotated),id);
  assert.ok(avg.resultPages.flat().every(x=>x.annotated),id);
 }
});
test('19-F G0904 updates rank threshold, preserving five laps, original choices, AVG cues, outcomes, and numeric changes',async()=>{
 const {row,text,entry,detail,avg}=await load('G0904');
 const evidence=JSON.parse(await read(evidencePath));
 const historical=execFileSync('git',['show','2a2b65775dbc4f9c54842ba25d71d970925610ca:'+row.sourcePath],{encoding:'utf8',cwd:root});
 assert.equal(sha(historical),evidence.directStateBalanceMigration.beforeSHA256);
 const older=restoreOwnerQualificationSource(historical,evidence.owner19FQualificationSourceSync);
 assert.equal(sha(older),evidence.stages.stage3.sourceVersion);
 const before=await load('G0904',older);
 assert.equal(await isUnfinishedGStory(entry),false);
 assert.equal(await isUnfinishedGStory({...entry,markdown:text.replace('陪你在操場跑五圈','陪你在操場跑六圈')}),true);
 const validator=validateG1752Stage3Story({mdText:text,filePath:row.sourcePath,evidence});
 assert.deepEqual(validator.errors,[]);
 assert.equal(validator.state,'stage3-passed');
 assert.equal(validator.ownerSourceRevalidated,false);
 assert.match(detail.requiredConditions,/可比較的連續兩次段考，班排或年排至少一項進步五名/);
 assert.doesNotMatch(text,/進步(?:十|10)名/);
 assert.match(detail.summary.事件起因,/進步五名，老師就陪你在操場跑五圈/);
 assert.ok(avg.pages.some(page=>page.text.includes('排名進步達到五名')));
 assert.deepEqual(detail.options,before.detail.options);
 assert.deepEqual(detail.results.map(({playerStates,...r})=>r),before.detail.results.map(({playerStates,...r})=>r));
 assert.equal(text.match(/```avg[\s\S]+?```/u)?.[0],older.match(/```avg[\s\S]+?```/u)?.[0]);
});
test('19-F T text fixes retain technical result and option weights; no invented admission facts',async()=>{
 const t=await readTOwnerQualificationSourceSync(fileURLToPath(root));
 assert.equal(t.size,2);
 for(const proof of t.values()){
  const {detail,text,avg}=await load(proof.storyId);
  const old=await load(proof.storyId,restoreOwnerQualificationSource(text,proof));
  assert.deepEqual(detail.results,old.detail.results,proof.storyId);
  assert.deepEqual(detail.matrix,old.detail.matrix,proof.storyId);
  assert.deepEqual(detail.fourCodes,old.detail.fourCodes,proof.storyId);
  assert.deepEqual(avg.resultPages,old.avg.resultPages,proof.storyId);
  if(proof.storyId==='T6-015'){
   assert.match(detail.requiredConditions,/各科級分差距均不超過2/);
   assert.match(detail.options[1].text,/考得差不多/);
   assert.doesNotMatch(detail.opening,/一致的分數/);
  }else{
   assert.match(detail.requiredConditions,/不檢查個別升學進度/);
   assert.match(detail.opening,/無權轉述/);
   assert.doesNotMatch(detail.opening,/資訊還沒經過正式確認/);
  }
 }
});
