import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {FIXED_SYSTEM_ROWS,ZERO_ASSETS,zeroSystemRows,endingPreviewPages,systemPreviewState,renderSystemPreview,updateSystemPreview} from '../web/system-performance-preview.js';
import {pDay} from '../src/runtime/p-career.js';
import {P_ZERO_POOLS} from '../src/runtime/p-career-catalog.generated.js';
import {zeroPreviewContexts,systemEntryContexts,narrationPreviewContexts} from '../web/system-preview-context.js';
import {PHASE21D_NARRATION_COPY} from '../src/runtime/phase21d-narration-copy.js';
import {selectScene} from '../web/scene-context.js';
import {systemSceneContext} from '../web/system-calendar-view.js';
import {projectPhase20AvgScene} from '../web/phase20-avg-view.js';

const record=id=>FIXED_SYSTEM_ROWS.find(row=>row.id==='system/'+id);
const view=(row,extra={})=>renderSystemPreview(row,{...systemPreviewState(row.id),...extra});
const sourcePacks=ZERO_ASSETS.map(u=>JSON.parse(readFileSync(u,'utf8')));
const zeroRows=zeroSystemRows(sourcePacks);
const assets=e=>['mobile','desktop'].every(dir=>existsSync(new URL('../web/assets/backgrounds/'+dir+'/'+e.filename,import.meta.url)));
const forbidden=/data-action="(?:summer-advance|ending-seal|ending-open|p-vacation-start|phase20-retry|progress|notebook-task-story)(?:["|:])/;

test('all 504 original zero rows are independently rendered with a legal scene; all 14 pools preserve formal timing',()=>{
 assert.equal(zeroRows.length,14);
 for(const row of zeroRows){
  const official=P_ZERO_POOLS[row.category].find(x=>x.id===row.poolId);
  const contexts=zeroPreviewContexts(row.category,row.poolId);
  assert.deepEqual(row.lines,official.lines);
  assert.ok(contexts.length);
  for(const {date,day,slotId,context,entry} of contexts){
   const schedule=pDay(date);
   assert.equal(schedule.category,row.category);
   assert.equal(schedule.zeroPool,row.poolId);
   assert.ok(official.grades.includes(schedule.grade),date);
   if(official.date)assert.equal(date,official.date);
   if(row.category==='TG')assert.equal(day.slots.at(-1).id,slotId);
   assert.deepEqual(entry,selectScene(systemSceneContext(day,slotId,{grade:schedule.grade})));
   assert.deepEqual(context,systemSceneContext(day,slotId,{grade:schedule.grade}));
   assert.ok(assets(entry),entry.filename);
  }
  for(const [page,text] of row.lines.entries()){
   const output=view(row,{page});
   assert.equal(output.entry.filename,contexts[0].entry.filename);
   const textBlock=output.html.match(/<p class="story-text">([^<]+)<\/p>/g);
   assert.equal(textBlock.length,1,'one line only');
   assert.match(output.html,/data-system-zero-line/);
   assert.equal(textBlock[0],'<p class="story-text">'+text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</p>');
   assert.doesNotMatch(output.html,forbidden);
  }
 }
 const holiday=zeroPreviewContexts('P1','general-holiday');
 assert.ok(holiday.some(m=>m.entry.filename==='home-living-room-day.webp'));
 assert.ok(holiday.some(m=>m.entry.filename==='home-living-room-night.webp'));
 for(const id of ['gsat-day1','gsat-day2','gsat-day3']){
  const examples=zeroPreviewContexts('P4',id);
  assert.ok(examples.every(m=>m.entry.scene==='home-living-room'));
  assert.ok(examples.some(m=>m.context.activityKinds.includes('formal-gsat')));
 }
});

test('opening always has the same school gate; six branching narratives use legal scenes without altering copy',()=>{
 const opening=record('opening');
 for(let page=0;page<5;page++)assert.equal(view(opening,{page}).entry.filename,'school-gate-day.webp');
 for(const id of ['semester-a','semester-b','year2-a','year2-b','year3-a','year3-b']){
  const row=record(id),contexts=narrationPreviewContexts(row.narrationKey);
  assert.deepEqual(row.pages,PHASE21D_NARRATION_COPY[row.narrationKey]);
  for(let context=0;context<contexts.length;context++)assert.equal(view(row,{context}).entry.filename,contexts[context].entry.filename);
  if(id.startsWith('semester'))assert.ok(new Set(contexts.map(m=>m.entry.filename)).size>1);
 }
});

test('transfer and failure use the shared projection and marked seasonal sample actors',()=>{
 for(const [id,page,asset] of [
  ['transfer-in',3,'school-classroom-day.webp'],['transfer-out',3,'school-classroom-day.webp'],
  ['transfer-out',6,'school-classroom-dusk.webp'],['semester-failure',7,'school-teachers-office-day.webp']
 ]){
  const row=record(id),result=view(row,{page});
  assert.equal(result.entry.filename,asset);
  assert.equal(projectPhase20AvgScene(row.scenario,page).background.filename,asset);
  if(row.scenario!=='failure')assert.match(result.html,/示範學生/);
  if(row.scenario!=='failure'&&page===3){
   assert.match(result.html,/號/);
   assert.match(result.html,/data-expression="calm"/);
   assert.match(result.html,/data-story-wear="(?:uniform|sports)-winter"/);
  }
 }
});

test('eight studio system surfaces are readable with their own presentation, not player operations',()=>{
 for(const [id,key] of [
  ['daily-context','當日正式校曆時段'],['vacation-progress','正式校曆情境'],
  ['festival-recap','春節六日回顧'],['student-procedures','目前沒有符合條件的待辦事項'],
  ['graduation-live','不顯示代表學生'],['aftercare','尚無可展示的正式善後週摘要'],
  ['senior-results','尚無已公布的個人成績'],['completion','三年完成・唯讀']
 ]){
  const row=record(id),result=view(row);
  assert.match(result.html,new RegExp(key));
  assert.doesNotMatch(result.html,/待正式來源|尚未製作|未接線/);
  assert.doesNotMatch(result.html,forbidden);
 }
 const vegas=systemEntryContexts('vacation-progress');
 const holiday=view(record('vacation-progress'),{context:vegas.findIndex(m=>m.day.kind==='long-vacation')});
 assert.match(holiday.html,/data-vacation-weeks/);
 assert.doesNotMatch(holiday.html,forbidden);
 const ceremony=view(record('graduation-live'));
 assert.equal(ceremony.entry.filename,'school-auditorium-shared.webp');
 assert.doesNotMatch(ceremony.html,/data-story-portrait/);
 const june=systemEntryContexts('aftercare');
 const boundary=view(record('aftercare'),{context:june.length-1});
 assert.match(boundary.html,/已到六月教師結算邊界/);
 assert.equal(boundary.entry.filename,'school-teachers-office-day.webp');
 const seniorContexts=systemEntryContexts('senior-results');
 const end=view(record('senior-results'),{context:seniorContexts.length-1});
 for(const title of ['分科測驗','分科成績公布','志願登記截止','分發放榜','分發確認','缺額補錄','最後分發確認','單席補強確認','普通校系末段確認'])
  assert.match(end.html,new RegExp(title));
 assert.doesNotMatch(end.html,/undefined/);
 assert.doesNotMatch(end.html,forbidden);
 const completion=record('completion'),s=systemPreviewState(completion.id);
 assert.match(renderSystemPreview(completion,updateSystemPreview(completion,s,'notebook-career-mode:album')).html,/畢業紀念冊/);
 assert.match(renderSystemPreview(completion,updateSystemPreview(completion,s,'notebook-career-mode:rating')).html,/87\.95/);
});

test('ending stage uses all approved pages then returns read-only, not fake completion or summer writes',()=>{
 const row=record('ending-full');
 for(let count=40;count<=44;count++){
  const pages=endingPreviewPages(row.id,count);
  const farewells=pages.filter(page=>page.act==='farewell');
  assert.equal(farewells.length,Math.ceil(count/2));
  assert.equal(farewells.at(-1).cast.length,count%2?1:2);
  assert.deepEqual(pages.slice(-5).map(p=>p.act),['july','august','destinations','last-narration','rating']);
  for(const [page,formal] of pages.entries()){
   const {entry,html}=view(row,{count,page});
   assert.equal(entry.filename,formal.background??'school-classroom-day.webp');
   assert.ok(assets(entry));
   assert.doesNotMatch(html,forbidden);
   assert.doesNotMatch(html,/未接線/);
   if(formal.act==='rating')assert.match(html,/87\.95/);
  }
 }
});
