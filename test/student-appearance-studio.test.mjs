import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {
 APPEARANCE_STUDIO_COUNT,appearanceStudioRange,appearanceStudioNeighbor,
 appearanceStudioStudentNeighbor,appearanceStudioQueue
} from '../web/student-appearance-studio.js';
import {
 appearanceCombination,appearanceCombinationIndex,STUDENT_APPEARANCE_IDS,
 STUDENT_APPEARANCE_OUTFITS,STUDENT_APPEARANCE_EXPRESSIONS,validateAppearanceNarrations
} from '../web/student-appearance-view.js';
import {fullSheetCrop} from '../web/full-sheet-preview.js';

test('學生剪影 fixed sequence maps all 1,056 combinations to actual distinct approved texts and calibrated PNG cells',async()=>{
 assert.equal(APPEARANCE_STUDIO_COUNT,1056);
 const lines=new Set(),combinations=new Set(),sheets=new Set();
 let previous=null;
 for(let i=0;i<APPEARANCE_STUDIO_COUNT;i++){
  const c=appearanceCombination(i);
  assert.equal(appearanceCombinationIndex(c),i);
  assert.equal(c.artId,STUDENT_APPEARANCE_IDS[Math.floor(i/24)]);
  assert.equal(c.wear,STUDENT_APPEARANCE_OUTFITS[Math.floor(i/6)%4][0]);
  assert.equal(c.expression,STUDENT_APPEARANCE_EXPRESSIONS[i%6][0]);
  if(previous?.artId!==c.artId){
   const path=new URL('../web/assets/characters/students/'+c.artId+'/'+c.artId+'-narrations.json',import.meta.url);
   previous={artId:c.artId,lines:validateAppearanceNarrations(JSON.parse(await readFile(path,'utf8')),c.artId)};
  }
  const line=previous.lines[c.wear][c.expression];assert.ok(line);
  lines.add(line);combinations.add([c.artId,c.wear,c.expression].join('/'));
  const crop=fullSheetCrop(c.expression);
  assert.deepEqual(crop,{sx:i%6%3*512,sy:Math.floor((i%6)/3)*1152,sw:512,sh:1152});
  const sheet=c.artId+'/'+c.artId+'-full-sheet-'+c.wear+'.png';
  if(!sheets.has(sheet)){
   assert.ok((await stat(new URL('../web/assets/characters/students/'+sheet,import.meta.url))).size>0);
   sheets.add(sheet);
  }
 }
 assert.equal(lines.size,1056);assert.equal(combinations.size,1056);assert.equal(sheets.size,176);
});

test('all four continuous ranges remain finite, ordered and exact from every possible selection',()=>{
 for(let i=0;i<1056;i++){
  const initial=appearanceCombination(i);
  for(const [range,size] of [['student',24],['wear',264],['expression',176],['all',1056]]){
   const queue=appearanceStudioRange(i,range);
   assert.equal(queue.length,size);assert.ok(queue.includes(i));assert.equal(new Set(queue).size,size);
   for(let j=0;j<queue.length;j++){
    if(j)assert.ok(queue[j]>queue[j-1]);
    const c=appearanceCombination(queue[j]);
    if(range==='student')assert.equal(c.artId,initial.artId);
    if(range==='wear')assert.equal(c.wear,initial.wear);
    if(range==='expression')assert.equal(c.expression,initial.expression);
   }
   assert.equal(appearanceStudioNeighbor(queue[0],range,-1),queue[0]);
   assert.equal(appearanceStudioNeighbor(queue.at(-1),range,1),queue.at(-1));
  }
 }
});
test('navigation crosses expression, outfit, student and transfer-art boundaries, never wraps',()=>{
 for(const i of [0,5,23,24,959,960,1054,1055]){
  assert.equal(appearanceStudioNeighbor(i,null,-1),Math.max(0,i-1));
  assert.equal(appearanceStudioNeighbor(i,null,1),Math.min(1055,i+1));
  assert.equal(appearanceStudioStudentNeighbor(i,-1),i<24?i:i-24);
  assert.equal(appearanceStudioStudentNeighbor(i,1),i>=1032?i:i+24);
 }
 assert.equal(appearanceCombination(959).artId,'student-040');
 assert.equal(appearanceCombination(960).artId,'student-041');
});
test('both continuous modes create exact finite queues; Fisher-Yates visits every selected combination once',()=>{
 for(const i of [0,23,257,960,1055])for(const range of ['student','wear','expression','all']){
  const ordered=appearanceStudioRange(i,range);
  assert.deepEqual(appearanceStudioQueue(i,range,'continuous'),ordered);
  let seed=42,count=0;
  const random=()=>{count++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
  const shuffled=appearanceStudioQueue(i,range,'random',random);
  assert.equal(count,ordered.length-1);
  assert.deepEqual([...shuffled].sort((a,b)=>a-b),ordered);
  assert.notDeepEqual(shuffled,ordered);
  assert.deepEqual(appearanceStudioQueue(i,range,'random',()=>.99999999),ordered);
  assert.throws(()=>appearanceStudioQueue(i,range,'random',()=>1));
  assert.deepEqual(appearanceStudioQueue(i,range,'specific'),[i]);
 }
});
