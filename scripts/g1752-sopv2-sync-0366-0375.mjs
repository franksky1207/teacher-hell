#!/usr/bin/env node
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'..'),records={};
for(let n=366;n<=375;n++){
 const id='G'+String(n).padStart(4,'0'),path=join(root,'content','events-v1','G','G0361-G0384',id+'.md');
 const md=await readFile(path,'utf8');
 const avgBlock=md.match(/^\x60\x60\x60avg\r?\n([\s\S]*?)^\x60\x60\x60[ \t]*$/m);
 const music=md.match(/^\|[ \t]*\x60?music\x60?｜事件配樂[ \t]*\|[ \t]*([^|\r\n]+)/m)?.[1].trim();
 if(!avgBlock||!music)throw Error(id+'：已編排稿缺少AVG或配樂');
 const avg=JSON.parse(avgBlock[1]);
 if(Object.keys(avg.results??{}).sort().join(',')!=='R1,R2,R3,R4')throw Error(id+'：缺結果');
 records[id]={music,avg};
}
const temp=await mkdtemp(join(tmpdir(),'g1752-sopv2-'));
try{
 const payload=join(temp,'payload.json');
 await writeFile(payload,JSON.stringify(records));
 execFileSync(process.execPath,[join(root,'scripts','g1752-apply-stage3-avg.mjs'),payload],{cwd:root,stdio:'inherit'});
 execFileSync(process.execPath,[join(root,'scripts','g1752-verify-stage3.mjs'),'--major-batch','2'],{cwd:root,stdio:'inherit'});
}finally{await rm(temp,{recursive:true,force:true});}
for(let n=366;n<=375;n++){
 const id='G'+String(n).padStart(4,'0'),e=JSON.parse(await readFile(join(root,'content','events-v1','G','G0361-G0384','驗收紀錄','evidence',id+'.json'),'utf8'));
 if(e.stages.stage3.status!=='validated'||!e.stages.stage3.avgValidated||e.stages.stage3.semanticApproved!==false)throw Error(id+'：Stage3 Evidence不合格');
}
console.log('SOP_V2_G0366_G0375_STAGE3_VALIDATED');
