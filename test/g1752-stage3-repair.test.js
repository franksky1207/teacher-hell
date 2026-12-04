import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareStage3Repair,applyStage3Repair,recoverStage3Repair} from '../scripts/g1752-repair-stage3.js';
import {gBatchInfo,readStoryMetadata} from '../scripts/story-catalog.js';
import {parseReaderStory} from '../scripts/export-story-reader.mjs';
import {compileStoryPreview,storyOpeningPages} from '../src/runtime/story-preview-content.js';
import {preparePreview,storyPreviewProjection,renderStoryPerformancePreview} from '../web/story-performance-preview.js';
const hash=t=>createHash('sha256').update(t).digest('hex');
const assignments=JSON.parse(await fs.readFile('data/g1752-fixed-seed-assignments.json','utf8')).assignments;
const audit=JSON.parse(await fs.readFile('data/g1752-performance-audit.json','utf8'));
const paths=(root,id)=>{const dir=join(root,'content/events-v1/G',gBatchInfo(id).folder);return {md:join(dir,id+'.md'),ev:join(dir,'驗收紀錄/evidence',id+'.json'),lock:join(dir,id+'.avg-repair.lock')};};
async function source(id){const p=paths('.',id);return {mdText:await fs.readFile(p.md,'utf8'),evidenceText:await fs.readFile(p.ev,'utf8'),expectedAssignment:assignments.find(a=>a.storyId===id)};}
const raw=md=>JSON.parse(md.match(/```avg\r?\n([\s\S]*?)\r?\n```/)[1]);
const detail=(md,id)=>parseReaderStory(md,readStoryMetadata(md,id,id+'.md'));
function planFor(s,id,operations=[{type:'cue',group:'R2',from:1,to:1,set:{speaker:'teacher',presentation:'dialogue'}}]){
 return {schemaVersion:1,storyId:id,sourceSha256:hash(s.mdText),evidenceSha256:hash(s.evidenceText),reviewedBy:'tool-regression-fixture',reason:'Test only, never a semantic approval or real-story repair',operations};
}
async function tempRoot(t,ids=['G0001','G0002']){
 const root=await fs.mkdtemp(join(tmpdir(),'g1752-repair-test-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.mkdir(join(root,'data'),{recursive:true});await fs.writeFile(join(root,'data/g1752-fixed-seed-assignments.json'),JSON.stringify({assignments}));
 for(const id of ids){const s=await source(id),p=paths(root,id);await fs.mkdir(dirname(p.ev),{recursive:true});await fs.writeFile(p.md,s.mdText);await fs.writeFile(p.ev,s.evidenceText);}
 return root;
}
for(const id of ['G0001','G0565','G0721','G1108','G1457'])test(id+': same entry edits only R2 page1 and preserves all other content',async()=>{
 const s=await source(id),plan=planFor(s,id),out=prepareStage3Repair({...s,plan}),a=raw(s.mdText),b=raw(out.mdText);
 assert.equal(out.changed,true);
 assert.deepEqual(b.opening,a.opening);
 for(const rid of ['R1','R3','R4'])assert.deepEqual(b.results[rid],a.results[rid]);
 assert.deepEqual(b.results.R2.pages.slice(1),a.results.R2.pages.slice(1));
 assert.equal(b.results.R2.pages[0].text,a.results.R2.pages[0].text);
 const withoutAvg=md=>md.replace(/```avg\r?\n[\s\S]*?\r?\n```/,'');assert.equal(withoutAvg(out.mdText),withoutAvg(s.mdText));
 const ev=JSON.parse(s.evidenceText),updated=JSON.parse(out.evidenceText);
 assert.deepEqual(updated.stages.stage1,ev.stages.stage1);assert.deepEqual(updated.stages.stage2,ev.stages.stage2);
 assert.equal(updated.stages.stage3.sourceVersion,hash(out.mdText));assert.equal(updated.stages.stage3.semanticApproved,false);
 const again=prepareStage3Repair({...s,mdText:out.mdText,evidenceText:out.evidenceText,plan,now:'different-timestamp'});
 assert.equal(again.changed,false);assert.equal(again.mdText,out.mdText);assert.equal(again.evidenceText,out.evidenceText);
});
test('identity cue plan has no formatting or Evidence timestamp churn',async()=>{
 const s=await source('G1457'),page=raw(s.mdText).results.R2.pages[0],plan=planFor(s,'G1457',[{type:'cue',group:'R2',from:1,to:1,set:{speaker:page.speaker,presentation:page.presentation}}]);
 const out=prepareStage3Repair({...s,plan});assert.equal(out.changed,false);assert.equal(out.mdText,s.mdText);assert.equal(out.evidenceText,s.evidenceText);
});
test('R1 selected range repages exact original quotation; adjacent page and all other R stay intact',async()=>{
 const s=await source('G1457'),a=raw(s.mdText),selected=a.results.R1.pages.slice(0,2),text=selected.map(p=>p.text).join(''),quote=/「[^」]+」/.exec(text);
 const parts=[{end:quote.index,speaker:null,presentation:'narration'},{end:quote.index+quote[0].length,speaker:'teacher',presentation:'dialogue'},{end:text.length,speaker:null,presentation:'narration'}];
 const plan=planFor(s,'G1457',[{type:'repage',group:'R1',from:1,to:2,parts}]),out=prepareStage3Repair({...s,plan}),b=raw(out.mdText);
 assert.equal(b.results.R1.pages.slice(0,3).map(p=>p.text).join(''),text);assert.deepEqual(b.results.R1.pages.slice(3),a.results.R1.pages.slice(2));
 for(const r of ['R2','R3','R4'])assert.deepEqual(b.results[r],a.results[r]);assert.deepEqual(b.opening,a.opening);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,operations:[{...plan.operations[0],parts:[{end:text.length-1}]}]}}),/完整/);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,operations:[{...plan.operations[0],parts:[{end:text.length,text:'invented'}]}]}}),/未知/);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,operations:[{...plan.operations[0],parts:[{end:quote.index+2},{end:text.length}]}]}}),/引語/);
});
test('opening local repage preserves unrelated raw opening lines, result cues and text; explicit IDs do not renumber',async()=>{
 const s=await source('G1457'),d=detail(s.mdText,'G1457'),opening=storyOpeningPages(d.opening),text=opening[2].text;
 const plan=planFor(s,'G1457',[{type:'repage',group:'opening',from:3,to:3,parts:[{end:text.length,speaker:'teacher',presentation:'dialogue'}],pageIds:['P30']}]);
 const out=prepareStage3Repair({...s,plan}),b=raw(out.mdText),a=raw(s.mdText);
 assert.deepEqual(b.results,a.results);assert.equal(b.opening.P03,undefined);assert.equal(b.opening.P30.speaker,'teacher');
 for(const p of opening.filter(p=>p.id!=='P03')){assert.deepEqual(b.opening[p.id],a.opening[p.id]);assert.ok(out.mdText.includes(`- **${p.id}｜${p.label}**：${p.text}`));}
 assert.equal(compileStoryPreview(detail(out.mdText,'G1457')).pages.map(p=>p.text).join(''),opening.map(p=>p.text).join(''));
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,operations:[{...plan.operations[0],pageIds:['P01']}]}}),/衝突/);
});
test('multiple disjoint original-coordinate ranges and map updates preserve other cues',async()=>{
 const s=await source('G1457'),a=raw(s.mdText),text=a.results.R2.pages[0].text;
 const plan=planFor(s,'G1457',[
  {type:'repage',group:'R2',from:1,to:1,parts:[{end:1},{end:text.length}]},
  {type:'cue',group:'R2',from:3,to:3,set:{expression:{student_a:'happy'}}}
 ]);
 const out=prepareStage3Repair({...s,plan}),b=raw(out.mdText);
 assert.equal(b.results.R2.pages[3].expression.student_a,'happy');assert.deepEqual(b.results.R2.pages[2],a.results.R2.pages[1]);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,operations:[...plan.operations,{type:'cue',group:'R2',from:1,to:2,set:{}}]}}),/重疊/);
});
test('audit ID, group, page, JSON location and SHA can locate an explicitly reviewed repair',async()=>{
 const s=await source('G1457'),entry=audit.stories.find(s=>s.id==='G1457'),finding=entry.findings.find(f=>f.group==='R2'&&f.page===2);
 const {group,page,location}=finding,plan=planFor(s,'G1457',[{type:'cue',group,from:page,to:page,set:{speaker:'teacher',presentation:'dialogue'}}]);
 plan.audit={id:entry.id,sha256:entry.sha256,targets:[{group,page,location}]};
 assert.equal(prepareStage3Repair({...s,plan}).changed,true);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,audit:{...plan.audit,sha256:'0'.repeat(64)}}}),/稽核來源SHA/);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,audit:{...plan.audit,targets:[{group,page,location:'wrong'}]}}}),/位置不符/);
});
test('SHA/evidence/stage version drift, unknown fields and approved sources fail closed',async()=>{
 const s=await source('G1457'),plan=planFor(s,'G1457');
 for(const field of ['sourceSha256','evidenceSha256'])assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,[field]:'0'.repeat(64)}}),/SHA/);
 const ev=JSON.parse(s.evidenceText);ev.stages.stage3.sourceVersion='0'.repeat(64);const stale={...s,evidenceText:JSON.stringify(ev)};
 assert.throws(()=>prepareStage3Repair({...stale,plan:planFor(stale,'G1457')}),/來源版本過期/);
 ev.stages.stage3.semanticApproved=true;const approved={...s,evidenceText:JSON.stringify(ev)};
 assert.throws(()=>prepareStage3Repair({...approved,plan:planFor(approved,'G1457')}),/語意核准/);
 assert.throws(()=>prepareStage3Repair({...s,plan:{...plan,avg:{}}}),/未知/);
 assert.throws(()=>prepareStage3Repair({...s,plan:planFor(s,'G1457',[{type:'cue',group:'R2',from:1,to:1,set:{text:'invented'}}])}),/未知/);
 const out=prepareStage3Repair({...s,plan}),drift=JSON.parse(out.evidenceText);drift.stages.stage3.checkedAt='externally changed';
 assert.throws(()=>prepareStage3Repair({...s,mdText:out.mdText,evidenceText:JSON.stringify(drift),plan}),/重跑記錄/);
});
test('dual display-only actors, expressions/poses, exit, phone/chat and independent R render via existing projection',async()=>{
 const s=await source('G1752'),plan=planFor(s,'G1752',[
  {type:'cue',group:'opening',from:1,to:1,set:{enter:['parent_a','context_student'],expression:{context_student:'happy'},pose:{parent_a:'gesture'}}},
  {type:'cue',group:'R2',from:1,to:1,set:{exit:['context_student'],speaker:'context_student',presentation:'phone'}},
  {type:'cue',group:'R3',from:1,to:1,set:{exit:['context_student'],speaker:'context_student',presentation:'chat'}}
 ]);
 plan.visualActors={context_student:{kind:'student',label:'本班學生'}};
 const out=prepareStage3Repair({...s,plan}),preview=preparePreview(detail(out.mdText,'G1752'));
 assert.deepEqual([...preview.numericSlots.keys()],['parent_a']);assert.equal(preview.pages[0].cast.length,2);
 const state={preview,page:0,showingResult:false,resultPage:0,resultId:'R1',selected:null};
 const view=storyPreviewProjection(preview,state);assert.equal(view.view.sceneView.cast.length,2);assert.equal(view.view.sceneView.cast[1].expression,'happy');
 assert.equal((renderStoryPerformancePreview(state).html.match(/<canvas/g)||[]).length,2);
 for(const [rid,mode]of [['R2','phone'],['R3','chat']]){
  const result=storyPreviewProjection(preview,{...state,showingResult:true,resultId:rid});assert.equal(result.page.presentation,mode);assert.equal(result.view.sceneView.cast.length,0);
  assert.ok(renderStoryPerformancePreview({...state,showingResult:true,resultId:rid}).html.includes(mode==='phone'?'story-phone':'story-chat'));
 }
 assert.ok(preview.resultPages[0][0].cast.some(p=>p.role==='context_student'));
 const illegal=structuredClone(plan);illegal.operations[1].set.presentation='dialogue';assert.throws(()=>prepareStage3Repair({...s,plan:illegal}),/說話者未登場/);
 const third=structuredClone(plan);third.visualActors.context_other={kind:'student',label:'學生'};third.operations[0].set.enter.push('context_other');assert.throws(()=>prepareStage3Repair({...s,plan:third}),/超過兩位/);
 const invented=structuredClone(plan);invented.visualActors.context_student.label='不存在的人物';assert.throws(()=>prepareStage3Repair({...s,plan:invented}),/既有人物/);
 const unknown=planFor(s,'G1752',[{type:'cue',group:'R2',from:1,to:1,set:{speaker:'invented',presentation:'chat'}}]);assert.throws(()=>prepareStage3Repair({...s,plan:unknown}),/未知說話者/);
});
test('dry-run writes nothing; transaction updates only selected temp story and is byte-idempotent',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),plan=planFor(s,'G0001'),p=paths(root,'G0001'),other=paths(root,'G0002');
 const dry=await applyStage3Repair({root,plan});assert.equal(dry.written,false);assert.equal(await fs.readFile(p.md,'utf8'),s.mdText);assert.equal(await fs.readFile(p.ev,'utf8'),s.evidenceText);
 const written=await applyStage3Repair({root,plan,write:true});assert.equal(written.written,true);
 const again=await applyStage3Repair({root,plan,write:true});assert.equal(again.written,false);assert.equal(again.evidenceText,written.evidenceText);
 const untouched=await source('G0002');assert.equal(await fs.readFile(other.md,'utf8'),untouched.mdText);assert.equal(await fs.readFile(other.ev,'utf8'),untouched.evidenceText);
 await assert.rejects(fs.stat(p.lock),{code:'ENOENT'});
});
test('invalid repair never starts a write transaction',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),plan=planFor(s,'G0001');plan.operations[0].set.speaker='unknown';
 await assert.rejects(applyStage3Repair({root,plan,write:true}),/未知說話者/);
 const p=paths(root,'G0001');assert.equal(await fs.readFile(p.md,'utf8'),s.mdText);assert.equal(await fs.readFile(p.ev,'utf8'),s.evidenceText);await assert.rejects(fs.stat(p.lock),{code:'ENOENT'});
});
test('second rename failure rolls back both originals and cleans journal',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),p=paths(root,'G0001');let failed=false;
 const io={...fs,rename:async(a,b)=>{if(b===p.md&&!failed){failed=true;throw Error('injected second rename failure');}return fs.rename(a,b);}};
 await assert.rejects(applyStage3Repair({root,plan:planFor(s,'G0001'),write:true,io}),/injected/);
 assert.equal(await fs.readFile(p.md,'utf8'),s.mdText);assert.equal(await fs.readFile(p.ev,'utf8'),s.evidenceText);await assert.rejects(fs.stat(p.lock),{code:'ENOENT'});
});
test('retained crash journal recovers a recognized pair; lock blocks new work',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),p=paths(root,'G0001');let failed=false;
 const io={...fs,rename:async(a,b)=>{if(b===p.md||failed){failed=true;throw Error('simulated disk failure');}return fs.rename(a,b);}};
 await assert.rejects(applyStage3Repair({root,plan:planFor(s,'G0001'),write:true,io}),/人工復原/);
 await assert.rejects(applyStage3Repair({root,plan:planFor(s,'G0001')}),/施工鎖/);
 assert.equal((await recoverStage3Repair({root,storyId:'G0001'})).recovered,true);
 assert.ok(!(await fs.readdir(dirname(p.md))).some(f=>f.endsWith('.tmp')||f.endsWith('.lock')));
 assert.equal(await fs.readFile(p.md,'utf8'),s.mdText);assert.equal(await fs.readFile(p.ev,'utf8'),s.evidenceText);
});
test('concurrent changes before commit are not overwritten',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),p=paths(root,'G0001');let changed=false;
 const io={...fs,open:async(path,...args)=>{const file=await fs.open(path,...args);if(path===p.lock&&!changed){changed=true;await fs.writeFile(p.md,s.mdText+'\n');}return file;}};
 await assert.rejects(applyStage3Repair({root,plan:planFor(s,'G0001'),write:true,io}),/來源已變更/);
 assert.equal(await fs.readFile(p.md,'utf8'),s.mdText+'\n');assert.equal(await fs.readFile(p.ev,'utf8'),s.evidenceText);
});
test('repage retains entry/look cues and refuses silent removal of acting boundaries',async()=>{
 const s=await source('G1457'),a=raw(s.mdText),opening=storyOpeningPages(detail(s.mdText,'G1457').opening);
 const single=planFor(s,'G1457',[{type:'repage',group:'opening',from:1,to:1,parts:[{end:opening[0].text.length,speaker:null,presentation:'narration'}]}]);
 const out=prepareStage3Repair({...s,plan:single});assert.deepEqual(raw(out.mdText).opening.P01.enter,a.opening.P01.enter);assert.deepEqual(raw(out.mdText).opening.P01.expression,a.opening.P01.expression);
 const merged=planFor(s,'G1457',[{type:'repage',group:'opening',from:1,to:2,parts:[{end:opening[0].text.length+opening[1].text.length,speaker:null,presentation:'narration'}]}]);
 assert.throws(()=>prepareStage3Repair({...s,plan:merged}),/演出邊界/);
 merged.operations[0].discardCues=[2];assert.equal(prepareStage3Repair({...s,plan:merged}).changed,true);
});
test('recovery refuses to overwrite an unrelated newer edit',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),p=paths(root,'G0001');let failed=false;
 const io={...fs,rename:async(a,b)=>{if(b===p.md||failed){failed=true;throw Error('disk failure');}return fs.rename(a,b);}};
 await assert.rejects(applyStage3Repair({root,plan:planFor(s,'G0001'),write:true,io}),/人工復原/);
 await fs.writeFile(p.md,s.mdText+'external edit');
 await assert.rejects(recoverStage3Repair({root,storyId:'G0001'}),/外部修改/);
 assert.equal(await fs.readFile(p.md,'utf8'),s.mdText+'external edit');assert.ok(await fs.stat(p.lock));
});
test('new opening IDs remain traceable in the same audit format after local repaging',async()=>{
 const {auditStoryPerformance}=await import('../scripts/g1752-performance-audit.js');
 const s=await source('G1708'),opening=storyOpeningPages(detail(s.mdText,'G1708').opening);
 const plan=planFor(s,'G1708',[{type:'repage',group:'opening',from:2,to:2,pageIds:['P30'],parts:[{end:opening[1].text.length,speaker:null,presentation:'narration'}]}]);
 const out=prepareStage3Repair({...s,plan}),report=auditStoryPerformance(detail(out.mdText,'G1708'));
 assert.equal(report.findings.find(f=>f.group==='opening'&&f.page===2).location,'avg.opening.P30');
});
test('staging failure before renames preserves originals and cleans temporary files',async t=>{
 const root=await tempRoot(t),s=await source('G0001'),p=paths(root,'G0001');
 const io={...fs,open:async(path,...args)=>{if(path.startsWith(p.ev+'.')&&path.endsWith('.tmp'))throw Error('injected staging failure');return fs.open(path,...args);}};
 await assert.rejects(applyStage3Repair({root,plan:planFor(s,'G0001'),write:true,io}),/staging failure/);
 assert.equal(await fs.readFile(p.md,'utf8'),s.mdText);assert.equal(await fs.readFile(p.ev,'utf8'),s.evidenceText);
 assert.ok(!(await fs.readdir(dirname(p.md))).some(f=>f.endsWith('.tmp')||f.endsWith('.lock')));
});
