#!/usr/bin/env node
/** Current complete corpus gate. Read-only: no generation, approvals or player transactions. */
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {syncTGCareerCatalog} from './tg-career-catalog.mjs';
import {validateStoryDraft,seedCodesFromMarkdown} from './story-draft-validator.js';
import {readTopicWindows} from './story-windows.js';
import {validateG1752Stage3Story} from './g1752-stage3.js';
import {readStoryMetadata} from './story-catalog.js';
import {prepareV1P} from './p-event-stage-a/v1-release.mjs';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {parseReaderStory} from '../src/runtime/story-manuscript.js';
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
const root=fileURLToPath(new URL('../',import.meta.url));
export async function verifyCurrentStories({ids=null}={}){
 const all=await syncTGCareerCatalog(), selected=ids?new Set(ids):null;
 const read=p=>readFile(join(root,p),'utf8');
 const seeds=seedCodesFromMarkdown(await read('docs/事件四數值三層平衡種子2400組.md'));
 const windows=readTopicWindows(await read('docs/T1-T6-特定故事20主題與觸發日期.md'));
 const assignments=new Map(JSON.parse(await read('data/g1752-fixed-seed-assignments.json')).assignments.map(x=>[x.storyId,x]));
 const reports=[];
 for(const story of all){
  if(selected&&!selected.has(story.id))continue;
  const markdown=await read(story.sourcePath);
  const report=story.type==='T'?validateStoryDraft(markdown,{seeds,topics:new Set(windows.topics.keys()),windows}):
   validateG1752Stage3Story({mdText:markdown,evidence:JSON.parse(await read(join(dirname(story.sourcePath),'驗收紀錄','evidence',story.id+'.json'))),filePath:story.sourcePath,expectedAssignment:assignments.get(story.id)});
  const errors=[...(report.errors??[])];
  if(story.type==='G'&&(report.state!=='stage3-passed'||report.staleApproval))errors.push({code:'approval',detail:'Current G Stage3 approval required'});
  if(TG_ACTIVE_QUALIFICATIONS[story.id]?.sha256!==story.sha256)errors.push({code:'qualification',detail:'Current active qualification SHA mismatch'});
  try{compileStoryPreview(parseReaderStory(markdown,readStoryMetadata(markdown,story.id,story.sourcePath)));}
  catch(e){errors.push({code:'runtime-avg',detail:e.message});}
  reports.push({id:story.id,type:story.type,passed:errors.length===0,errors});
 }
 const categories=['P1','P2','P3','P4','P5','P6'].filter(type=>!selected||[...selected].some(id=>id.startsWith(type+'-')));
 const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 const p=categories.length?await prepareV1P({sourceCommit,categories}):{audits:[]};
 for(const row of p.audits)if(!selected||selected.has(row.id))reports.push({id:row.id,type:row.id.slice(0,2),passed:row.eligibleForReleaseRequest,errors:row.error?[{code:'p-production',detail:row.error}]:[]});
 if(selected)for(const id of selected)if(!reports.some(r=>r.id===id))throw Error('Unknown formal story ID: '+id);
 const counts=Object.fromEntries(['T','G','P1','P2','P3','P4','P5','P6'].map(type=>[type,reports.filter(r=>r.type===type).length]));
 return {kind:'current-story-content-readonly-audit',sourceCommit,counts,total:reports.length,passed:reports.filter(r=>r.passed).length,failed:reports.filter(r=>!r.passed).length,reports};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args.some(a=>a.startsWith('--')))throw Error('Usage: node scripts/verify-current-story-content.mjs [formal-story-ID ...] (read-only; no write flag)');
 const report=await verifyCurrentStories({ids:args.length?args:null});
 console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;
}
