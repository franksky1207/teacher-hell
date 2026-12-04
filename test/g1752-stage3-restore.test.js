import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareStage3Repair} from '../scripts/g1752-repair-stage3.js';
import {parseReaderStory} from '../scripts/export-story-reader.mjs';
import {readStoryMetadata} from '../scripts/story-catalog.js';
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
const sha=t=>createHash('sha256').update(t).digest('hex');
const id='G0001',path='content/events-v1/G/G0001-G0024/G0001.md';
const mdText=await readFile(path,'utf8'),evidenceText=await readFile('content/events-v1/G/G0001-G0024/驗收紀錄/evidence/G0001.json','utf8');
const expectedAssignment=JSON.parse(await readFile('data/g1752-fixed-seed-assignments.json','utf8')).assignments.find(a=>a.storyId===id);
const detail=t=>parseReaderStory(t,readStoryMetadata(t,id,path));
const raw=t=>JSON.parse(t.match(/```avg\n([\s\S]*?)```/)[1]);
const old=raw(mdText),text=detail(mdText).results.find(r=>r.id==='R2').text;
const split=text.indexOf('值日生');
const operation={type:'restoreResult',group:'R2',from:1,to:old.results.R2.pages.length,cueMap:old.results.R2.pages.map(()=>null),parts:[{end:split,presentation:'narration',speaker:null},{end:text.length,presentation:'narration',speaker:null}]};
const plan={schemaVersion:1,storyId:id,sourceSha256:sha(mdText),evidenceSha256:sha(evidenceText),reviewedBy:'regression fixture',reason:'test restoration isolation and guardrails',operations:[operation]};
const run=p=>prepareStage3Repair({mdText,evidenceText,expectedAssignment,plan:p});
test('restoreResult uses only approved section 5 text, isolates unspecified R and synchronizes Evidence',()=>{
 const out=run(plan),a=raw(out.mdText),ev=JSON.parse(out.evidenceText);
 assert.equal(a.results.R2.pages.map(p=>p.text).join(''),text);
 for(const r of ['R1','R3','R4'])assert.deepEqual(a.results[r],old.results[r]);
 assert.deepEqual(a.opening,old.opening);
 assert.equal(out.mdText.replace(/```avg\n[\s\S]*?```/,''),mdText.replace(/```avg\n[\s\S]*?```/,''));
 for(const s of ['stage1','stage2'])assert.deepEqual(ev.stages[s],JSON.parse(evidenceText).stages[s]);
 assert.equal(ev.stages.stage3.sourceVersion,sha(out.mdText));assert.equal(ev.stages.stage3.semanticApproved,false);
 const again=prepareStage3Repair({mdText:out.mdText,evidenceText:out.evidenceText,expectedAssignment,plan});
 assert.equal(again.changed,false);assert.equal(again.evidenceText,out.evidenceText);
 assert.throws(()=>run({...plan,sourceSha256:'0'.repeat(64)}),/來源SHA/);
 assert.throws(()=>run({...plan,evidenceSha256:'0'.repeat(64)}),/Evidence SHA/);
});
test('restoration rejects invented text, truncation, partial coverage, implicit cue loss and single-page collapse',()=>{
 for(const change of [{cueMap:[]},{from:2},{parts:[{end:text.length,text:'invented'}]},{parts:[{end:text.length-1}]},{parts:[{end:text.length}]}])assert.throws(()=>run({...plan,operations:[{...operation,...change}]}));
});
test('restoration explicitly preserves mapped existing acting cues',()=>{
 const cueMap=operation.cueMap.map(()=>null);cueMap[1]=2;
 const out=run({...plan,operations:[{...operation,cueMap,parts:[{end:split},{end:text.length}]}]});
 const page=raw(out.mdText).results.R2.pages[1];
 assert.equal(page.presentation,old.results.R2.pages[1].presentation);
 assert.equal(page.speaker,old.results.R2.pages[1].speaker);
});
test('context actor can anchor to approved prose without changing section 3 or numeric slots',()=>{
 const source={section:'R2',text:'你畫完第二張配置，發起的同學指著第一張說：'};
 const actor={kind:'student',label:'發起的同學',source};
 const out=run({...plan,operations:[],visualActors:{context_review:actor}});
 const compiled=compileStoryPreview(detail(out.mdText));
 assert.equal(compiled.slots.get('context_review'),'student');assert.equal(compiled.numericSlots.has('context_review'),false);
 for(const bad of [{...source,text:'不存在的發起的同學'}, {...source,section:'R1'}, {...source,extra:true}])assert.throws(()=>run({...plan,operations:[],visualActors:{context_review:{...actor,source:bad}}}),/原稿人物來源/);
 assert.throws(()=>run({...plan,operations:[],visualActors:{context_review:{...actor,codes:['1-1']}}}),/不得持碼/);
});
test('phone narration keeps the call interface without inventing an NPC utterance; dialogue/chat still require a speaker',()=>{
 const narrated={...plan,operations:[{type:'cue',group:'R2',from:1,to:1,set:{speaker:null,presentation:'phone'}}]};
 const out=run(narrated),compiled=compileStoryPreview(detail(out.mdText));
 assert.equal(compiled.resultPages[1][0].speaker,null);
 assert.equal(compiled.resultPages[1][0].presentation,'phone');
 assert.equal(compiled.resultPages[1][0].text,old.results.R2.pages[0].text);
 for(const presentation of ['dialogue','chat'])assert.throws(()=>run({...narrated,operations:[{...narrated.operations[0],set:{speaker:null,presentation}}]}),/需要說話者/);
});
