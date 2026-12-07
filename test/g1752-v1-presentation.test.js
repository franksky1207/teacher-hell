import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {exportReaderData,parseReaderStory} from '../scripts/export-story-reader.mjs';
import {readStoryMetadata} from '../scripts/story-catalog.js';
import {validateReaderDetail,validateReaderIndex} from '../story-reader/reader-core.js';
import {preparePreview,adjacentAvgResultId,renderStoryPerformancePreview} from '../web/story-performance-preview.js';

const hash=md=>createHash('sha256').update(md).digest('hex');
const src=await readFile('test/fixtures/17d-draft-sample-s0451.md','utf8');
const tStory=src.replace('G-0001','T1-001').replace('| G |','| T |');
function gStory(id){
 const md=src.replace('G-0001',id).split(/^### R5｜/m)[0]
  .replace('## 5｜R1～R8共用結果、結算與4×8因果矩陣','## 5｜四個固定結果')
  .replace(/^(### R([1-4])｜.*)$/gm,(_,h,n)=>h+'\n\n- **對應選項**：'+'ABCD'[Number(n)-1])
  .replace('## 2｜四欄創意摘要','| `music`｜事件配樂 | school |\n\n## 2｜四欄創意摘要')
  .replace(/^- \*\*P(\d+)｜student_a\*\*：/mg,'- **P$1｜旁白**：');
 const opening=Object.fromEntries([...md.matchAll(/^- \*\*(P\d+)｜/mg)].map(([_,id],i)=>[id,{...(i===0?{scene:'school:classroom'}:{}),speaker:null,presentation:'narration'}]));
 const results=Object.fromEntries([...md.matchAll(/^- \*\*玩家可見結果\*\*：(.+)$/gm)].map(([_,text],i)=>['R'+(i+1),{pages:[{speaker:null,presentation:'narration',text}]}]));
 return md.replace('### 開場','```avg\n'+JSON.stringify({opening,results})+'\n```\n\n### 開場');
}
test('正式匯出保留 T 八結局及四碼，G 僅接受此版已核准的四結局',async t=>{
 await mkdir('work',{recursive:true});
 const tmp=await mkdtemp('work/g1752-v1-present-');t.after(()=>rm(tmp,{recursive:true,force:true}));
 const storyRoot=join(tmp,'stories'),output=join(tmp,'output'),g=join(storyRoot,'G/G0001-G0024'),ev=join(g,'驗收紀錄/evidence');
 const get=p=>readFile(join(output,p),'utf8').then(JSON.parse);
 await mkdir(ev,{recursive:true});await mkdir(join(storyRoot,'T'),{recursive:true});
 await writeFile(join(storyRoot,'T/T1-001.md'),tStory);
 for(let n=1;n<=5;n++){
  const id='G000'+n,md=gStory(id);
  const stored=n===5?md.replace('**對應選項**：A','**對應選項**：B'):md;
  await writeFile(join(g,id+'.md'),stored);
  if(n===5)continue;
  const semanticApproved=n!==1, version=n===2?'0'.repeat(64):hash(md), storyId=n===3?'G0001':id;
  await writeFile(join(ev,id+'.json'),JSON.stringify({storyId,seedId:'S0451',status:semanticApproved?'stage3-passed':'stage3-validated',stages:{stage3:{status:semanticApproved?'passed':'validated',avgValidated:true,semanticApproved,sourceVersion:version,reviewer:'test only',approvedAt:'2026-01-01T00:00:00Z'}}}));
 }
 const opts={storyRoot,output,sourceBranch:'test',sourceCommit:'snapshot'};
 await exportReaderData(opts);
 const index=await get('index.json'),records=validateReaderIndex(index);
 assert.deepEqual(records.map(x=>x.storyId),['G0004','T1-001']);
 assert.ok(!index.previewMode&&records.every(x=>!x.previewOnly));
 const gd=validateReaderDetail(await get('stories/G0004.json'),records[0]);
 const td=validateReaderDetail(await get('stories/T1-001.json'),records[1]);
 assert.deepEqual(gd.results.map(x=>x.id),['R1','R2','R3','R4']);
 assert.equal(gd.matrix,null);
 assert.equal(td.results.length,8);
 assert.equal(td.fourCodes.length,4);
 assert.equal(Object.values(td.matrix).flat().length,32);
 const gp=preparePreview(gd),tp=preparePreview(td);
 assert.equal(adjacentAvgResultId(gp,'R4',1),'R1');
 assert.equal(adjacentAvgResultId(tp,'R8',1),'R1');
 for(const [preview,count] of [[gp,4],[tp,8]]){
  const html=renderStoryPerformancePreview({preview,showingResult:true,resultId:'R1',page:0,resultPage:0,castSelection:{}}).html;
  assert.match(html,new RegExp('切換 R1～R'+count+' 結果'));
 }
 const bad=await readFile(join(g,'G0005.md'),'utf8');
 assert.throws(()=>parseReaderStory(bad,readStoryMetadata(bad,'G0005','G0005.md')),/R1對應選項須為A/);
 await writeFile(join(ev,'G0005.json'),JSON.stringify({storyId:'G0005',seedId:'S0451',status:'stage3-passed',stages:{stage3:{status:'passed',avgValidated:true,semanticApproved:true,sourceVersion:hash(bad),reviewer:'test only',approvedAt:'2026-01-01T00:00:00Z'}}}));
 await assert.rejects(exportReaderData(opts),/G0005 匯出失敗/);
 assert.deepEqual(await get('index.json'),index);
});
