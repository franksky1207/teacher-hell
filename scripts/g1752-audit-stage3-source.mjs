#!/usr/bin/env node
/** Compare immutable Stage2 content and historical Evidence against a Git baseline.
 * Opening page boundaries/labels, music and AVG cues may change; visible words may not.
 * This is a source-integrity audit, never a semantic-review or delivery approval.
 */
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {gBatchInfo,resolveGStoryRange} from './story-catalog.js';
const args=process.argv.slice(2),param=k=>args[args.indexOf(k)+1];
if(!args.includes('--baseline')||!args.includes('--major-batch'))throw Error('Usage: --baseline <commit> --major-batch <1..5>');
const baseline=execFileSync('git',['rev-parse','--verify',param('--baseline')+'^{commit}'],{encoding:'utf8'}).trim();
const range=resolveGStoryRange('major:'+param('--major-batch'));
if(!range)throw Error('Invalid major batch');
const digest=text=>createHash('sha256').update(text).digest('hex');
function opening(md){return [...md.matchAll(/^- \*\*P\d+｜[^\n]*?\*\*：([^\n]*)$/gm)].map(m=>m[1]).join('');}
function immutable(md){
 return md.replace(/^\| `music`[^\n]*$/m,'MUSIC')
  .replace(/```avg\n[\s\S]*?\n```/,'【待填：階段三AVG】')
  .replace(/(### 開場\r?\n)[\s\S]*?(?=### 四個最終教師選項)/,(_match,heading)=>heading+opening(md)+'\n');
}
function history(ev){const copy=structuredClone(ev);delete copy.status;delete copy.stages.stage3;return copy;}
const errors=[];let authored=0,resultCount=0,openingPages=0,resultPages=0;
for(const id of range.storyIds){
 const p=`content/events-v1/G/${gBatchInfo(id).folder}/${id}.md`,ep=`content/events-v1/G/${gBatchInfo(id).folder}/驗收紀錄/evidence/${id}.json`;
 const before=execFileSync('git',['show',`${baseline}:${p}`],{encoding:'utf8'}),now=await readFile(p,'utf8');
 const oldEv=JSON.parse(execFileSync('git',['show',`${baseline}:${ep}`],{encoding:'utf8'})),ev=JSON.parse(await readFile(ep,'utf8'));
 if(immutable(before)!==immutable(now))errors.push({id,kind:'immutable-source-changed'});
 if(!isDeepStrictEqual(history(oldEv),history(ev)))errors.push({id,kind:'historical-evidence-changed'});
 if(ev.stages.stage3.semanticApproved!==false)errors.push({id,kind:'unexpected-semantic-approval'});
 const block=now.match(/```avg\n([\s\S]*?)\n```/);
 if(block){
  authored++;const avg=JSON.parse(block[1]);openingPages+=Object.keys(avg.opening).length;
  const results=[...now.matchAll(/^- \*\*玩家可見結果\*\*：(.+)$/gm)].map(m=>m[1]);
  for(let r=1;r<=4;r++){
   const pages=avg.results['R'+r]?.pages??[];resultCount++;resultPages+=pages.length;
   if(pages.map(p=>p.text).join('')!==results[r-1])errors.push({id,r,kind:'result-text-mismatch'});
  }
  if(ev.stages.stage3.sourceVersion!==digest(now))errors.push({id,kind:'stage3-sha-mismatch'});
 }
}
console.log(JSON.stringify({baseline,scope:range.storyIds.length,authored,notStarted:range.storyIds.length-authored,resultCount,openingPages,resultPages,totalPages:openingPages+resultPages,errors,ok:errors.length===0},null,2));
if(errors.length)process.exitCode=1;
