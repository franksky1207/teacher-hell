/* Run the current formal Stage 2 mechanical validator on isolated drafts, in memory.
 * No writer, approval, or formal evidence mutation. CLI args: repo, official corpus. */
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const P=dirname(fileURLToPath(import.meta.url));
const repo=resolve(process.argv[2]??'.');
const corpus=resolve(process.argv[3]??join(repo,'content/events-v1/G/G0001-G0024'));
const {validateG1752Stage2Story}=await import(pathToFileURL(join(repo,'scripts/g1752-stage2.js')).href);
const {validateG1752Stage1Story,replayChoiceSelection}=await import(pathToFileURL(join(repo,'scripts/g1752-stage1.js')).href);
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const draw=await json(join(P,'draw.json'));
const intake=async id=>{
 const e=await json(join(corpus,'驗收紀錄','evidence',id+'.json'));
 const mdText=await readFile(join(P,id+'-pilot.md'),'utf8');
 const f=await json(join(P,id+'-first.json'));
 const draft=await readFile(join(P,id+'-draft.md'),'utf8');
 const after=draft.split(/(?:^|\n)## R[1-4]｜/).slice(1);
 const stage2={status:'in_progress',semanticReviewed:false,reviewer:null,approvedAt:null,sourceVersion:null,
   resultCausality:Object.fromEntries(after.map((d,j)=>['R'+(j+1),d.split('客觀後果：')[1].trim()])),
   state58Combination:Object.fromEntries(f.selected.map((r,j)=>['R'+(j+1),r])),
   nonZeroDeltaReasons:Object.fromEntries(f.effects.flatMap((row,j)=>row.map(([who,code,,why])=>['R'+(j+1)+':'+who+':'+code,why])))};
 const s=draw.selection[id]; replayChoiceSelection(s);
 e.stages.stage1={status:'in_progress',semanticReviewed:false,reviewer:null,sourceVersion:null,ordinaryChoiceSelection:s,consequenceDirections:Object.fromEntries(Object.entries(s.choices).map(([letter,c])=>[letter,c.tradeoff]))};
 e.status='stage2-in-progress';
 e.stages.stage2=stage2;
 e.stages.stage3={status:'not_started',semanticApproved:false,avgValidated:false,reviewer:null,approvedAt:null};
 const args={mdText,evidence:e,filePath:join(corpus,id+'.md'),expectedAssignment:{storyId:id,seedId:e.seedId,folder:e.batch,codes:e.codes}};
 const stage1Args={...args,mdText:mdText.split(/^## 5｜/m)[0]+'## 5｜四個固定結果、結算與因果\n\n【待填：階段二】\n'};
 return {stage1:validateG1752Stage1Story(stage1Args),stage2:validateG1752Stage2Story(args)};
};
const results=Object.fromEntries(await Promise.all(['G0001','G0006','G0022'].map(async id=>[id,await intake(id)])));
const body=JSON.stringify(results,null,2)+'\n';
if(process.argv[4]==='--write')await writeFile(join(P,'official-mechanical.json'),body);
else if(body!==await readFile(join(P,'official-mechanical.json'),'utf8'))throw Error('Official draft validation did not reproduce');
console.log(body);
if(Object.values(results).some(x=>x.stage1.errors?.length||x.stage2.errors?.length))process.exitCode=1;
