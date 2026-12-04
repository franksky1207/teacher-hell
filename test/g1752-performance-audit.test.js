import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readStoryCatalog,readStoryMetadata,gBatchInfo} from '../scripts/story-catalog.js';
import {parseReaderStory} from '../scripts/export-story-reader.mjs';
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
import {auditStoryPerformance} from '../scripts/g1752-performance-audit.js';
import {reviewedSourcePages,prepareReviewedAvg} from '../scripts/g1752-apply-stage3-avg.mjs';
import {stage,units} from '../scripts/g1752-author-performance.js';
const g=async id=>{
 const path=`content/events-v1/G/${gBatchInfo(id).folder}/${id}.md`,md=await readFile(path,'utf8');
 return {md,detail:parseReaderStory(md,readStoryMetadata(md,id,path))};
};
test('specified G sources remain compilable; audit is unresolved evidence, not approval',async()=>{
 for(const id of ['G0565','G0721','G0773','G1108','G1441','G1457','G1708','G1750','G1752']){
  const {detail}=await g(id),compiled=compileStoryPreview(detail),audit=auditStoryPerformance(detail,compiled);
  assert.equal(compiled.resultPages.length,4);assert.ok(audit.pages>4);
  if(['G1708','G1750'].includes(id))assert.equal(compiled.slots.size,0);
  if(id==='G1752'){
   assert.deepEqual([...compiled.slots.keys()],['parent_a']);
   assert.ok(compiled.resultPages.flat().every(p=>!p.cast.length));
  }
 }
});
test('reviewed source ranges support exact quoted speech and refuse lost/split text',async()=>{
 const {md,detail}=await g('G1457'),raw=JSON.parse(md.match(/```avg\n([\s\S]*?)\n```/)[1]);
 const result=detail.results.find(r=>/[「]/.test(r.text)),quote=/「[^」]+」/.exec(result.text);
 const plans=[];
 if(quote.index)plans.push({end:quote.index,speaker:null,presentation:'narration'});
 plans.push({end:quote.index+quote[0].length,speaker:'teacher',presentation:'dialogue'});
 if(plans.at(-1).end<result.text.length)plans.push({end:result.text.length,speaker:null,presentation:'narration'});
 // G1457 R1 explicitly attributes this first quotation to the teacher.
 const avg=prepareReviewedAvg(md,'G1457',raw,{[result.id]:plans});
 assert.equal(avg.results[result.id].pages.map(p=>p.text).join(''),result.text);
 assert.equal(avg.results[result.id].pages.find(p=>p.speaker).text,quote[0]);
 assert.throws(()=>reviewedSourcePages('「原話」',[{end:2},{end:4}]),/引語/);
 assert.throws(()=>reviewedSourcePages('原文',[{end:1}]),/完整/);
 assert.throws(()=>prepareReviewedAvg(md,'G1457',raw,{R1:[{end:detail.results[0].text.length,speaker:'invented'}]}),/未知說話者/);
});
test('shared author retains phone mode and pending departure across independent results',()=>{
 const flags=[],opening=stage([{text:'家長來電',speaker:'parent_a',mode:'phone'}],{actor:'parent_a',kind:'guardian',scene:'school:teachers-office'},flags,'P');
 for(const r of ['R1','R2']){
  const result=stage([{text:'「原話」',speaker:'parent_a'}],opening.state,flags,r);
  assert.equal(result.pages[0].presentation,'phone');assert.equal(result.pages[0].enter,undefined);
 }
 const local=stage([{text:'家長離開',speaker:null}],{actor:'parent_a',kind:'guardian',scene:'school:gate',present:true},flags,'P');
 assert.equal(local.state.departing,true);
 assert.deepEqual(stage([{text:'你獨自整理',speaker:null}],local.state,flags,'R1').pages[0].exit,['parent_a']);
 const source='學生說：「完整原話，不能拆開。」你記下內容。';
 assert.equal(units(source,'student_a','student',flags,'G0773','R1').map(p=>p.text).join(''),source);
});
test('formal T regressions: single, two students, staff, expressions and remote group chat',async()=>{
 const catalog=await readStoryCatalog('content/events-v1');
 for(const id of ['T1-001','T1-018','T4-049']){
  const entry=catalog.find(x=>x.storyId===id),c=compileStoryPreview(parseReaderStory(entry.markdown,entry)),all=[...c.pages,...c.resultPages.flat()];
  if(id==='T1-001'){assert.ok(all.some(p=>p.speaker==='student_a'));assert.ok(all.some(p=>p.cast.some(a=>a.expression!=='calm')));}
  if(id==='T1-018'){assert.ok(all.some(p=>p.cast.length===2));assert.ok(all.some(p=>p.cast.some(a=>a.role==='subject_teacher_a')));}
  if(id==='T4-049')assert.ok(c.pages.some(p=>p.presentation==='chat'));
 }
});
test('source-anchored display-only context actors: zero numeric slots, two NPCs, remote and exits',async()=>{
 for(const [id,label,kind] of [['G1708','朋友','staff'],['G1750','同桌友人','staff'],['G1752','本班學生','student']]){
  const {md,detail}=await g(id),avg=JSON.parse(md.match(/```avg\n([\s\S]*?)\n```/)[1]);
  avg.visualActors={context_person:{label,kind}};
  const first=Object.values(avg.opening)[0];
  first.enter=[...(first.enter??[]),'context_person'];
  // Existing numeric parent plus context student exercises the shared two-NPC limit.
  const sourceMarkdown=md.replace(/```avg\n[\s\S]*?\n```/,()=> '```avg\n'+JSON.stringify(avg)+'\n```');
  const c=compileStoryPreview({...detail,sourceMarkdown});
  assert.equal(c.numericSlots.size,id==='G1752'?1:0);
  assert.equal(c.slots.get('context_person'),kind);
  assert.ok(c.pages[0].cast.some(a=>a.role==='context_person'));
  assert.equal(c.pages[0].cast.length,id==='G1752'?2:1);
  avg.visualActors.context_person.codes=['1-1'];
  assert.throws(()=>compileStoryPreview({...detail,sourceMarkdown:md.replace(/```avg\n[\s\S]*?\n```/,()=> '```avg\n'+JSON.stringify(avg)+'\n```')}),/不得持碼/);
 }
 const {md,detail}=await g('G1750'),avg=JSON.parse(md.match(/```avg\n([\s\S]*?)\n```/)[1]);
 avg.visualActors={context_friend:{kind:'staff',label:'同桌友人'},context_owner:{kind:'staff',label:'麵店老闆'}};
 avg.opening.P01.enter=['context_friend','context_owner'];
 avg.results.R1.pages[0].exit=['context_friend','context_owner'];
 avg.results.R1.pages[0].speaker='context_friend';avg.results.R1.pages[0].presentation='phone';
 const compile=()=>compileStoryPreview({...detail,sourceMarkdown:md.replace(/```avg\n[\s\S]*?\n```/,()=> '```avg\n'+JSON.stringify(avg)+'\n```')});
 const c=compile();assert.equal(c.pages[0].cast.length,2);assert.equal(c.resultPages[0][0].cast.length,0);assert.equal(c.resultPages[1][0].cast.length,2);
 avg.visualActors.context_third={kind:'staff',label:'店家'};avg.opening.P01.enter.push('context_third');
 assert.throws(compile,/超過兩位/);
 delete avg.visualActors.context_third;avg.opening.P01.enter.pop();
 avg.visualActors.context_friend.label='原稿沒有的人';assert.throws(compile,/既有人物/);
});
