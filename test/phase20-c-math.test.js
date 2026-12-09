import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ABILITY_NAMES} from '../src/player/panel.js';
import {TEACHER_STORY_CODES} from '../src/world/story-value-contract.js';
import {C_STORY_ABILITY_WEIGHTS as table,cStoryAbilityTransition as transition} from '../src/player/c-story-abilities.js';

const scores=n=>Object.fromEntries(ABILITY_NAMES.map(key=>[key,n]));
test('Approved C document is matched row by row: 65 weights across all 30 codes',()=>{
 const md=readFileSync(new URL('../docs/20-三年生涯與四狀態整合規劃.md',import.meta.url),'utf8').split('### 二、C方案65')[1].split('### 三、')[0];
 const groups=[...md.matchAll(/^### (\S+)（\d+碼）\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm)];
 assert.deepEqual(groups.map(g=>g[1]),ABILITY_NAMES);
 const counts=[];
 for(const [,name,block] of groups){
  const rows=[...block.matchAll(/\| `([\d-]+)` \| .*? \| ([正反])向 \| (\d+)% \|/g)].map(([,code,sign,w])=>[code,(sign==='正'?1:-1)*Number(w)]);
  counts.push(rows.length);
  assert.equal(new Set(rows.map(x=>x[0])).size,rows.length);
  assert.equal(rows.reduce((s,[,w])=>s+Math.abs(w),0),100);
  assert.deepEqual(table[name],Object.fromEntries(rows));
 }
 assert.deepEqual(counts,[9,10,9,12,11,14]);
 assert.deepEqual(new Set(Object.values(table).flatMap(Object.keys)),new Set(TEACHER_STORY_CODES));
 assert.equal(table.溝通協調['4-3'],3);assert.equal(table.危機處理['6-4'],-5);
});
test('Judgment +2 gives the six approved increments exactly',()=>{
 assert.deepEqual(Object.values(transition(scores(60),[{code:'3-2',delta:2}]).requested),[.28,.24,.18,.28,.42,.24]);
});
for(const code of TEACHER_STORY_CODES)test(`Teacher-only ${code} reacts to either sign and preserves zero`,()=>{
 for(const delta of [-2,0,2]){
  const t=transition(scores(60.12345),[{code,delta}]);
  for(const k of ABILITY_NAMES){
   const expected=((table[k][code]??0)*delta)/100||0;
   assert.equal(t.requested[k],expected);
   assert.equal(t.after[k],60.12345+expected);
  }
 }
});
test('Multiple codes sum before a single clamp, independent of input order',()=>{
 const raw=[{code:'3-2',delta:2},{code:'3-3',delta:-2}];
 const t=transition(scores(99.95),raw);
 assert.equal(t.requested.教學能力,0);assert.equal(t.after.教學能力,99.95);
 assert.deepEqual(t,transition(scores(99.95),raw.slice().reverse()));
 assert.equal(transition(scores(99.95),[raw[0]]).after.教學能力,100);
 assert.equal(transition(scores(.05),[raw[1]]).after.教學能力,0);
 assert.throws(()=>transition(scores(50),[{code:'5-1',delta:1}]),/Invalid/);
 assert.throws(()=>transition(scores(50),[raw[0],raw[0]]),/duplicate/);
});
