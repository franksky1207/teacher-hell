#!/usr/bin/env node
/** HISTORICAL AUTHORING ONLY. Existing G AVG repairs use g1752-apply-stage3-avg.mjs --repair; never regenerate from heuristics. */
/** Batch 3 only: source-preserving event/voice staging; never replaces existing AVG.
 * Automatic decisions are audit candidates, not a claim of manual semantic review.
 */
import{readFile,writeFile,mkdir}from'node:fs/promises';
import{createHash}from'node:crypto';
import{gBatchInfo}from'./story-catalog.js';
import{validateG1752Stage3Story}from'./g1752-stage3.js';
import{storyPreviewSlots}from'../src/runtime/story-preview-content.js';
const hash=t=>createHash('sha256').update(t).digest('hex');
const writing=process.argv.includes('--write');
const assignments=new Map(JSON.parse(await readFile('data/g1752-fixed-seed-assignments.json','utf8')).assignments.map(a=>[a.storyId,a]));
const report={mode:writing?'write-new-only':'dry-run',entries:[],preserved:[],failures:[]};
import {units,stage,remoteMode,initialScene,music} from './g1752-author-performance.js';
for(let number=721;number<=1080;number++){
 const id='G'+String(number).padStart(4,'0'),folder=gBatchInfo(id).folder,path=`content/events-v1/G/${folder}/${id}.md`,ep=`content/events-v1/G/${folder}/驗收紀錄/evidence/${id}.json`;
 try{
  const md=await readFile(path,'utf8'),ev=JSON.parse(await readFile(ep,'utf8'));
  if(/```avg/.test(md)){report.preserved.push(id);continue;}
  if(number<769||ev.stages.stage2.status!=='passed')throw Error('unexpected unfinished/Stage2 state');
  const sha=hash(md),opening=[...md.matchAll(/^- \*\*P\d+[^\n]*?：(.+)$/gm)].map(m=>m[1]).join(''),results=[...md.matchAll(/^- \*\*玩家可見結果\*\*：(.+)$/gm)].map(m=>m[1]);
  if(!opening||results.length!==4)throw Error('source extraction');
  const condition=md.match(/^\| `required_conditions`[^\n]*\| ([^|]+) \|$/m)?.[1]??'';
  const roles=storyPreviewSlots(md),[actor,kind]=roles.entries().next().value??[null,null];
  // Never silently discard a second legal actor. Use reviewed resultPlans in the shared apply tool.
  if(roles.size>1)throw Error('多角色需要已核讀編排：請使用 g1752-apply-stage3-avg.mjs --repair，不可只取第一槽位');
  const flags=[];
  const sceneOverrides={G0783:'school:field',G0787:'school:field',G0793:'school:classroom',G0804:'outside:cafe',G0818:'outside:neutral',G0826:'school:teachers-office',G0832:'home:living-room',G0842:'outside:hospital',G0846:'home:living-room',G0851:'outside:neutral',G0892:'home:living-room',G0917:'school:classroom',G0920:'outside:neutral',G0937:'outside:neutral',G0941:'home:living-room',G0985:'school:corridor',G0989:'school:classroom',G0995:'home:living-room',G1002:'school:counseling',G1005:'school:health-room',G1013:'outside:neutral',G1022:'home:living-room',G1044:'outside:neutral',G1066:'home:living-room',G1079:'school:classroom'};
  const scene=sceneOverrides[id]??initialScene(condition,opening,kind),track=music(md.split('\n')[0]+condition.split('所有分支')[0]+opening,scene);
  const originals=[...md.matchAll(/^- \*\*P\d+｜([^\n]*?)\*\*：(.+)$/gm)];
  const remote=remoteMode(opening)||originals.some(m=>/訊息|私訊|電話|簡訊/.test(m[1]));
  const op=originals.length>1?originals.flatMap(m=>{
   const label=m[1],text=m[2];let speaker=null;
   if(/導師|玩家/.test(label))speaker='teacher';
   else if(roles.has(label))speaker=label;
   else if(actor&&((kind==='student'&&/學生|股長|班長|幹部/.test(label))||(kind==='guardian'&&/家長|父親|母親|爸爸|媽媽/.test(label))||(kind==='staff'&&/同事|科任|任課教師|職員|工友|校護|館員|組員|主任|校安/.test(label))))speaker=actor;
   const mode=/電話/.test(label)?'phone':/訊息|私訊|簡訊/.test(label)?'chat':'dialogue';
   return speaker?[{text,speaker,mode}]:units(text,actor,kind,flags,id,'P');
  }):units(opening,actor,kind,flags,id,'P');
  const st=stage(op,{actor,kind,scene,present:Boolean(actor&&!remote)},flags,'P');
  if(actor&&!remote){const first=st.pages[0];first.enter=[actor];first[kind==='student'?'expression':'pose']??={[actor]:kind==='student'?'calm':'neutral'};}
  // Rebuild opening with original text only; every cue has its matching Pxx.
  const avg={opening:{},results:{}},lines=[];
  st.pages.forEach((page,i)=>{const pid='P'+String(i+1).padStart(2,'0'),{text,...cue}=page;lines.push(`- **${pid}｜旁白**：${text}`);avg.opening[pid]=cue;});
  for(let i=0;i<4;i++)avg.results['R'+(i+1)]={pages:stage(units(results[i],actor,kind,flags,id,'R'+(i+1)),st.state,flags,'R'+(i+1)).pages};
  let next=md.replace(/(### 開場\r?\n)[\s\S]*?(?=### 四個最終教師選項)/,(_match,heading)=>heading+lines.join('\n')+'\n\n').replace(/^\| `music`[^\n]*$/m,`| \`music\`｜事件配樂 | ${track} |`).replace('【待填：階段三AVG】','```avg\n'+JSON.stringify(avg,null,2)+'\n```');
  const check=validateG1752Stage3Story({mdText:next,evidence:{...ev,stages:{...ev.stages,stage3:{status:'in_progress',avgValidated:false,semanticApproved:false}}},filePath:path,expectedAssignment:assignments.get(id)});
  if(check.errors.length){report.failures.push({id,errors:check.errors});continue;}
  if(writing){
   if(hash(await readFile(path,'utf8'))!==sha)throw Error('concurrent source edit');
   ev.status='stage3-validated';ev.stages.stage3={status:'validated',sourceVersion:hash(next),checkedAt:new Date().toISOString(),avgValidated:true,semanticApproved:false,reviewer:null,approvedAt:null};
   await writeFile(path,next);await writeFile(ep,JSON.stringify(ev,null,2)+'\n');
  }
  report.entries.push({id,baselineSha256:sha,sourceSha256:hash(next),method:'automated-event-voice-staging-not-manual-semantic-review',actor,kind,scene,music:track,flags,openingPages:st.pages.length,resultPages:Object.values(avg.results).map(r=>r.pages.length)});
 }catch(error){report.failures.push({id,error:error.message});}
}
await mkdir('work/g1752-batch3',{recursive:true});await writeFile('work/g1752-batch3/automated-authoring-report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({mode:report.mode,authored:report.entries.length,preserved:report.preserved.length,failures:report.failures,flagCounts:report.entries.reduce((acc,e)=>{for(const f of e.flags)acc[f.kind]=(acc[f.kind]??0)+1;return acc;},{})},null,2));
if(report.failures.length)process.exitCode=1;
