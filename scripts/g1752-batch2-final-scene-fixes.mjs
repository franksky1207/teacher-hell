#!/usr/bin/env node
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {gBatchInfo} from './story-catalog.js';
// Respect any story already corrected on the remote branch; apply only remaining cues.
const root=resolve(import.meta.dirname,'..'),payload={};
const fixes=[
 {id:'G0377',rid:'R1',end:'這件事並未因轉介就結案。',exit:'guardian_a'},
 {id:'G0538',rid:'R3',end:'衝突仍有下一步。',exit:'student_a'},
 {id:'G0676',rid:'R2',scene:'school:classroom'}
];
for(const f of fixes){
 const b=gBatchInfo(f.id),md=await readFile(join(root,'content/events-v1/G',b.folder,f.id+'.md'),'utf8');
 const match=md.match(/^\x60\x60\x60avg\r?\n([\s\S]*?)^\x60\x60\x60[ \t]*$/m);
 const music=md.match(/^\|[ \t]*\x60music\x60｜事件配樂[ \t]*\|[ \t]*([^|\r\n]+)/m)?.[1].trim();
 if(!match||!music)throw Error(f.id+': missing AVG/music');
 const avg=JSON.parse(match[1]),pages=avg.results[f.rid]?.pages;
 if(!pages)throw Error(f.id+': missing result '+f.rid);
 let changed=false;
 if(f.exit){
  if(!(pages.at(-1)?.exit??[]).includes(f.exit)){
   const last=pages[pages.length-1],idx=last.text?.lastIndexOf(f.end)??-1;
   if(idx<=0||idx+f.end.length!==last.text.length||last.presentation!=='narration')throw Error(f.id+': cannot place exit safely');
   last.text=last.text.slice(0,idx);
   pages.push({presentation:'narration',speaker:null,exit:[f.exit],text:f.end});
   changed=true;
  }
 }else if(pages[0].scene!==f.scene){pages[0].scene=f.scene;changed=true;}
 const result=md.match(new RegExp('^### '+f.rid+'｜[^\\r\\n]+\\r?\\n- \\*\\*對應選項\\*\\*：[^\\r\\n]+\\r?\\n- \\*\\*玩家可見結果\\*\\*：([^\\r\\n]+)','m'))?.[1];
 const recreated=pages.map(p=>p.presentation==='dialogue'||p.presentation==='phone'?'「'+p.text+'」':p.text).join('');
 if(recreated!==result)throw Error(f.id+': approved result text mismatch');
 if(changed)payload[f.id]={music,avg};
}
if(Object.keys(payload).length){
 const dir=await mkdtemp(join(tmpdir(),'g1752-target-scenes-'));
 try{
  const file=join(dir,'payload.json');
  await writeFile(file,JSON.stringify(payload));
  execFileSync(process.execPath,[join(root,'scripts/g1752-apply-stage3-avg.mjs'),file],{cwd:root,stdio:'inherit'});
 }finally{await rm(dir,{recursive:true,force:true});}
}
execFileSync(process.execPath,[join(root,'scripts/g1752-verify-stage3.mjs'),'--major-batch','2'],{cwd:root,stdio:'inherit'});
console.log('G1752_BATCH2_TARGET_SCENES_VALIDATED '+JSON.stringify({updated:Object.keys(payload)}));
