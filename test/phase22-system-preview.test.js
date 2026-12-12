import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {FIXED_SYSTEM_ROWS,SYSTEM_GROUPS,ZERO_ASSETS,zeroSystemRows,endingPreviewPages,renderSystemPreview,systemPreviewState,updateSystemPreview} from '../web/system-performance-preview.js';
import {PHASE21D_NARRATION_COPY} from '../src/runtime/phase21d-narration-copy.js';
import {PHASE20_AVG_TEXT} from '../src/runtime/phase20-avg-text.js';
import {SUPPLY_COPY,USE_COPY} from '../web/rescue-card-copy.js';
import {pickSystemPreviews,renderAvgStoryPicker} from '../web/story-preview-picker.js';

const zeros=ZERO_ASSETS.map(p=>JSON.parse(readFileSync(p,'utf8')));
const rows=[...FIXED_SYSTEM_ROWS,...zeroSystemRows(zeros)];
const get=id=>rows.find(row=>row.id==='system/'+id);

test('system catalog uses exactly the 504 original lines from 14 distinct pools and keeps their presentation',()=>{
 const packs=zeroSystemRows(zeros);
 assert.equal(packs.length,14);
 assert.equal(packs.reduce((n,row)=>n+row.lines.length,0),504);
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 const original=zeros.flatMap(s=>s.pools);
 for(const [i,row] of packs.entries()){
  assert.deepEqual(row.lines,original[i].lines);
  assert.equal(row.presentation,original[i].presentation);
  for(let n=0;n<row.lines.length;n++)assert.ok(renderSystemPreview(row,{...systemPreviewState(row.id),page:n}).html.includes(row.lines[n]),row.id);
 }
 assert.throws(()=>zeroSystemRows(zeros.slice(1)),/來源/);
});

test('system rehearsal credits name the source and version without exposing development labels',()=>{
 for(const row of rows){
  const state=systemPreviewState(row.id),source=row.source;
  const {html}=renderSystemPreview(row,state,undefined,'6808d906964b');
  const credit=html.match(/<small>來源：([^<]+)<\/small>/)?.[1];
  assert.ok(credit,row.id);
  assert.doesNotMatch(credit,/\d{2}-[A-Z]|\.js|src\/|web\/|content\//,row.id);
  assert.match(credit,/^[^・]+・版本 6808d906964b$/,row.id);
  assert.ok(html.includes(row.status+'｜僅試演，不寫入遊戲。'),row.id);
  assert.ok(source&&row.source===source);
 }
 const ending=get('ending-full');
 assert.match(renderSystemPreview(ending,systemPreviewState(ending.id)).html,/來源：三年終局回憶與學生謝幕・版本未標示/);
});

test('studio fourth tab remains separate from T/G/P and is searchable, filterable and pageable',()=>{
 const sy={rows,groups:SYSTEM_GROUPS};
 for(const kind of ['T','G','P','system'])assert.match(renderAvgStoryPicker([],{kind},'',null,sy),/avg-kind:system/);
 assert.equal(pickSystemPreviews(rows,{query:'system/rescue-use'}).length,4);
 assert.equal(pickSystemPreviews(rows,{systemGroup:'ending',query:'謝幕'}).length,2);
 assert.match(renderAvgStoryPicker([],{kind:'system',page:1},'',null,sy),/2／2/);
});

test('system playback points to all approved opening/semester/award and three special AVG pages',()=>{
 for(const [id,key] of [['opening','opening'],['semester-a','semesterA'],['semester-b','semesterB'],['year2-a','year2A'],['year2-b','year2B'],['year3-a','year3A'],['year3-b','year3B']])assert.deepEqual(get(id).pages,PHASE21D_NARRATION_COPY[key]);
 for(const [id,key] of [['transfer-out','out'],['transfer-in','in'],['semester-failure','failure']]){
  assert.equal(get(id).pages.length,10);
  assert.deepEqual(get(id).pages.flat(),PHASE20_AVG_TEXT[key].pages);
 }
});

test('rescue UI reproduces each use line and all ten full pre-reveal/success/failure variants locally',()=>{
 for(const [i,copy] of SUPPLY_COPY.entries()){
  const entry=get('rescue-luck-'+(i+1)),state={...systemPreviewState(entry.id),lines:999};
  for(const [key,revealed,success] of [['opening',false,true],['success',true,true],['failure',true,false]]){
   const {html}=renderSystemPreview(entry,{...state,revealed,success});
   for(const p of copy[key])assert.ok(html.includes(p),entry.id+':'+key);
  }
  assert.equal(updateSystemPreview(entry,state,'rescue-reveal').revealed,true);
 }
 Object.values(USE_COPY).forEach((text,i)=>{
  const entry=get('rescue-use-'+i);
  assert.ok(renderSystemPreview(entry,systemPreviewState(entry.id)).html.includes(text));
 });
 const card=get('rescue-reminder'),s=systemPreviewState(card.id);
 assert.equal(updateSystemPreview(card,s,'rescue-select').optionMode,'choice');
 assert.equal(s.used,null);
 const epilogue=get('ending-afterword');
 const july=systemPreviewState(epilogue.id),august=updateSystemPreview(epilogue,july,'next'),last=updateSystemPreview(epilogue,august,'next');
 assert.match(renderSystemPreview(epilogue,july).html,/三年的導師生涯已經結束/);
 assert.match(renderSystemPreview(epilogue,august).html,/最後一份學生去向紀錄/);
 assert.match(renderSystemPreview(epilogue,last).html,/究竟是一位怎樣的導師/);
 assert.doesNotMatch(renderSystemPreview(epilogue,last).html,/ending-seal|summer-advance/);
});

test('approved ending preview is pinned to the document, covers all 40–44 names once and plays formal afterword order',()=>{
 execFileSync(process.execPath,['scripts/phase22-ending-preview.mjs','--check']);
 for(let count=40;count<=44;count++){
  const pages=endingPreviewPages('system/ending-full',count),groups=Math.ceil(count/2);
  const cast=pages.slice(6,6+groups);
  assert.equal(cast.flatMap(p=>p.cast).length,count);
  assert.equal(new Set(cast.flatMap(p=>p.cast.map(a=>a.id))).size,count);
  if(count%2)assert.equal(cast.at(-1).cast[0].position,'center');
  assert.ok(cast.every(p=>p.cast.every(a=>a.wear==='uniform-summer'&&a.expression==='happy')));
  assert.equal(pages[6+groups].background,'school-auditorium-graduation-day.webp');
  assert.equal(pages.findLast(page=>page.act==='classroom').background,'school-classroom-dusk.webp');
  assert.deepEqual(pages.slice(-5).map(page=>page.act),['july','august','destinations','last-narration','rating']);
  assert.ok(pages.slice(6+groups).every(p=>p.cast===undefined));
  for(const p of pages.filter(p=>p.background))for(const orientation of ['mobile','desktop']){
   assert.ok(existsSync(new URL('../web/assets/backgrounds/'+orientation+'/'+p.background,import.meta.url)),p.background);
  }
 }
});
