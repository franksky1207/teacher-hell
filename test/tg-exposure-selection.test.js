import test from 'node:test';
import assert from 'node:assert/strict';
import {tgCastOptions,tgDirectionScore,tgExposureFactor,tgStoryExposureWeight,tgStudentCastWeight,tgZeroExposureCandidates,tgZeroExposureChance} from '../src/runtime/tg-exposure-selection.js';

test('19-C exposure is bounded to 1–2 and uses the current maximum',()=>{
 assert.equal(tgExposureFactor(0,0),1);
 assert.equal(tgExposureFactor(9,9),1);
 assert.equal(tgExposureFactor(9,4),1.5);
 assert.equal(tgExposureFactor(9,0),1.9);
 assert.equal(tgExposureFactor(10,0),2);
 assert.equal(tgExposureFactor(15,1),2);
 assert.throws(()=>tgExposureFactor(3,4),RangeError);
 assert.throws(()=>tgExposureFactor(3,-1),RangeError);
});

test('19-C four-code casting uses all four directed fields, then student exposure',()=>{
 const inputs=[[100,30,60,50],[false,true,false,false]];
 assert.equal(tgDirectionScore(...inputs,1),70);
 assert.equal(tgDirectionScore(...inputs,-1),30);
 assert.equal(tgStudentCastWeight(70,1.5),120);
 assert.equal(tgStudentCastWeight(30,1),40);
 assert.throws(()=>tgDirectionScore([100,30,null,50],inputs[1],1),RangeError);
});

test('19-C one story ticket uses the maximum, even with multiple cast permutations',()=>{
 const factors=id=>({a:1.3,b:2,c:1})[id];
 const casts=[{student:'a',parent:'p1'},{student:'a',parent:'p2'},{student:'b',parent:'p1'}];
 assert.equal(tgStoryExposureWeight(casts,['student'],factors),2);
 assert.equal(tgStoryExposureWeight(casts,[],()=>{throw new Error('Not a student story');}),1);
 assert.deepEqual(tgCastOptions(casts,'student'),['a','b']);
});

test('19-C zero-exposure candidate mapping respects exclusions and one story ticket per person',()=>{
 const first={storyId:'G0001',studentSlots:['student','other'],casts:[{student:'a',other:'b'},{student:'b',other:'a'}]};
 const second={storyId:'G0002',studentSlots:['student'],casts:[{student:'b'},{student:'c'}]};
 assert.deepEqual([...tgZeroExposureCandidates([first,second],new Set(['a']),id=>id==='c'?1:0)],[['b',[first,second]]]);
});


test('19-C zero-exposure tier obeys fixed calendar boundaries',()=>{
 for(const [day,chance] of [
  ['2028-07-23',0],['2028-07-24',.5],['2029-01-19',.5],['2029-01-20',0],
  ['2029-01-22',1],['2029-05-31',1],['2029-06-01',0],['2029-06-02',0]
 ]) assert.equal(tgZeroExposureChance(day),chance,day);
});

test('19-C weighted selection consumes one replayable draw, none for a sole candidate',async()=>{
 const {tgDrawWeighted,tgVerifyWeighted}=await import('../src/runtime/tg-exposure-selection.js');
 const tape=[];
 assert.deepEqual(tgDrawWeighted({next:()=>.3333},['once','twice'],(id,i)=>i+1,tape),{value:'once',index:0});
 assert.deepEqual(tgDrawWeighted({next:()=>1/3},['once','twice'],(id,i)=>i+1,tape),{value:'twice',index:1});
 assert.equal(tgVerifyWeighted({next:()=>.9},tape[1]),true);
 assert.equal(tgVerifyWeighted({next:()=>.2},tape[1]),false);
 assert.equal(tgVerifyWeighted({next:()=>0},{lower:0,upper:2,total:1}),false);
 assert.deepEqual(tgDrawWeighted({next(){throw Error('consumed RNG');}},['forced'],()=>1,tape),{value:'forced',index:0});
 assert.equal(tape.length,2);
});
