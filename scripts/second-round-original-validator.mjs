#!/usr/bin/env node
// 已完稿 T648：執行專案現行 validateStoryDraft。
// 此檢查器固定要求八R與T主題欄，不能拿來審四R的G；G使用獨立數值專項檢查。
import fs from 'node:fs';
import path from 'node:path';
import {validateStoryDraft,seedCodesFromMarkdown,topicIdsFromMarkdown} from './story-draft-validator.js';
import {readTopicWindows} from './story-windows.js';
const args=process.argv.slice(2);
const at=args.indexOf('--output');
const output=at>=0?args[at+1]:'work/second-round-original-validator.json';
const stage='full';
const seedText=fs.readFileSync('docs/事件四數值三層平衡種子2400組.md','utf8');
const topicText=fs.readFileSync('docs/T1-T6-特定故事20主題與觸發日期.md','utf8');
const opts={stateRulesVersion:3,stage,seeds:seedCodesFromMarkdown(seedText),topics:topicIdsFromMarkdown(topicText),windows:readTopicWindows(topicText)};
let checked=0,pass=0,failed=0,issues=[],warnings=0;
function walk(folder){
 if(!fs.existsSync(folder))return;
 for(const e of fs.readdirSync(folder,{withFileTypes:true})){
  const full=path.join(folder,e.name);
  if(e.isDirectory())walk(full);
  if(!e.isFile()||!/^(?:T[1-6]-\d{3}|G\d{4})\.md$/.test(e.name))continue;
  const id=path.basename(e.name,'.md');
  if(id.startsWith('G')&&Number(id.slice(1))>144)continue;
  checked++;
  try{
   const review=validateStoryDraft(fs.readFileSync(full,'utf8'),opts);
   warnings+=(review.warnings||[]).length;
   if(review.mechanicalPass)pass++;
   else{failed++;issues.push({id,path:full,errors:review.errors});}
  }catch(error){failed++;issues.push({id,path:full,errors:[{code:'EXCEPTION',detail:String(error.message)}]});}
 }
}
walk('content/events-v1/T');
const report={checked,pass,failed,warnings,scope:'T648 only; G 4-result stories use separate numeric acceptance',source:'scripts/story-draft-validator.js',stage,failedExamples:issues.slice(0,35),allFailures:issues};
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({checked,pass,failed,warnings,firstFailures:issues.slice(0,5)},null,2));
if(failed)process.exitCode=1;
