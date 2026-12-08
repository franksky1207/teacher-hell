import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {drawTgCareerResult,loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {createRandom} from '../src/numeric/random.js';

const raw=path=>readFile(new URL('../'+path,import.meta.url));
const reservation=id=>{const row=tgCareerStory(id);return {storyId:id,type:row.type,sourceSha256:row.sha256};};

test('19-E verified T source uses all four original matrix rows; zero weight never wins',async()=>{
 const held=reservation('T1-019'),row=tgCareerStory(held.storyId),handle=await loadTgCareerResultSource(held,raw);
 const markdown=(await raw(row.sourcePath)).toString('utf8');
 const story=parseReaderStory(markdown,readStoryMetadata(markdown,row.id,row.sourcePath));
 assert.ok(Object.values(story.matrix).flat().includes(0));
 for(const option of 'ABCD'){
  const sampled=new Set();
  for(let seed=0;seed<130;seed++){
   const rng=createRandom(seed),before=rng.snapshot();
   const result=drawTgCareerResult(handle,option,before);
   assert.deepEqual(drawTgCareerResult(handle,option,before),result);
   const index=Number(result.resultId.slice(1))-1;
   sampled.add(index);
   assert.ok(story.matrix[option][index]>0);
   assert.deepEqual(result.authored,{consequence:story.results[index].consequence,deltas:story.results[index].deltas,playerStates:story.results[index].playerStates});
   rng.next();
   assert.deepEqual(result.randomAfter,rng.snapshot());
   assert.deepEqual(before,createRandom(seed).snapshot());
  }
  assert.equal(sampled.size,story.matrix[option].filter(weight=>weight>0).length);
 }
});

test('19-E verifies formal G source and maps options to fixed results without consuming RNG',async()=>{
 const handle=await loadTgCareerResultSource(reservation('G0858'),raw);
 for(const seed of [0,42,0xffffffff]){
  const before=createRandom(seed).snapshot();
  for(const [index,option] of [...'ABCD'].entries()){
   const result=drawTgCareerResult(handle,option,before);
   assert.equal(result.resultId,'R'+(index+1));assert.deepEqual(result.randomAfter,before);
  }
 }
 assert.throws(()=>drawTgCareerResult(handle,'E',createRandom(2).snapshot()),/未知/);
 assert.throws(()=>drawTgCareerResult({...handle},'A',createRandom(2).snapshot()),/尚未核驗/);
});

test('19-E cannot draw from tampered bytes, a stale SHA or a mismatched type',async()=>{
 const held=reservation('G0858');
 await assert.rejects(loadTgCareerResultSource(held,async path=>Buffer.concat([await raw(path),Buffer.from('tampered')])),/digest mismatch/);
 await assert.rejects(loadTgCareerResultSource({...held,sourceSha256:'0'.repeat(64)},raw),/版本不符/);
 await assert.rejects(loadTgCareerResultSource({...held,type:'T'},raw),/版本不符/);
});
