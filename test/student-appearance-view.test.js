import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appearanceCombination,appearanceCombinationIndex,STUDENT_APPEARANCE_IDS,
 STUDENT_APPEARANCE_OUTFITS,STUDENT_APPEARANCE_EXPRESSIONS,STUDENT_APPEARANCE_COMBINATIONS,
 validateAppearanceNarrations,countAppearanceHan,appearanceReadingMs,
 studentAppearanceNarrationUrl,APPEARANCE_FADE_MS,appearanceFrameDelta} from '../web/student-appearance-view.js';
import {fullSheetCrop} from '../web/full-sheet-preview.js';
import {calibrationEntry} from '../web/student-portrait-calibration.js';
const assets=new URL('../web/assets/characters/students/',import.meta.url);
const readJson=url=>JSON.parse(readFileSync(url,'utf8'));

test('44 approved identities, four outfits, six cells: all 1056 exact reversible positions and text mappings',()=>{
 assert.equal(STUDENT_APPEARANCE_IDS.length,44);
 assert.equal(STUDENT_APPEARANCE_OUTFITS.length,4);
 assert.equal(STUDENT_APPEARANCE_EXPRESSIONS.length,6);
 assert.equal(STUDENT_APPEARANCE_COMBINATIONS,1056);
 const manifest=readJson(new URL('../web/portrait-calibration.json',import.meta.url));
 const artSet=new Set(),lineSet=new Set();
 for(const id of STUDENT_APPEARANCE_IDS){
  const json=readJson(new URL(id+'/'+id+'-narrations.json',assets));
  const data=validateAppearanceNarrations(json,id);
  for(const [wear] of STUDENT_APPEARANCE_OUTFITS){
   const png=readFileSync(new URL(id+'/'+id+'-full-sheet-'+wear+'.png',assets));
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.equal(png.readUInt32BE(16),1536);assert.equal(png.readUInt32BE(20),2304);
   const calibration=calibrationEntry(manifest,id,wear);
   assert.equal(calibration.width,1536);assert.equal(calibration.height,2304);
   for(const [expression] of STUDENT_APPEARANCE_EXPRESSIONS){
    const choice={artId:id,wear,expression},index=appearanceCombinationIndex(choice);
    assert.deepEqual(appearanceCombination(index),choice);
    artSet.add(index);
    const crop=fullSheetCrop(expression,1536,2304);
    assert.equal(crop.sw,512);assert.equal(crop.sh,1152);
    assert.equal(crop.sx,(index%6%3)*512);assert.equal(crop.sy,Math.floor(index%6/3)*1152);
    const text=data[wear][expression];
    assert.equal(appearanceReadingMs(text),countAppearanceHan(text)*1000/6.5);
    lineSet.add(text);
   }
  }
 }
 assert.equal(artSet.size,1056);assert.equal(lineSet.size,1056);
 assert.deepEqual(appearanceCombination(23),{artId:'student-001',wear:'sports-winter',expression:'embarrassed'});
 assert.deepEqual(appearanceCombination(24),{artId:'student-002',wear:'uniform-summer',expression:'calm'});
 assert.deepEqual(appearanceCombination(1055),{artId:'student-044',wear:'sports-winter',expression:'embarrassed'});
 assert.throws(()=>appearanceCombination(1056));
 assert.throws(()=>appearanceCombinationIndex({artId:'student-001',wear:'casual',expression:'calm'}));
});

test('Narration validation rejects wrong student, missing/wrong outfit, long or short text; exact timing excludes punctuation',()=>{
 const id='student-021',data=readJson(new URL(id+'/'+id+'-narrations.json',assets));
 assert.equal(APPEARANCE_FADE_MS,400);
 assert.equal(countAppearanceHan('一二三，四五！ 21 號'),6);
 assert.equal(appearanceReadingMs('一二三，四五！'),5000/6.5);
 assert.throws(()=>validateAppearanceNarrations(data,'student-022'));
 const missing=structuredClone(data);delete missing.narrations['sports-winter'].calm;
 assert.throws(()=>validateAppearanceNarrations(missing,id));
 const short=structuredClone(data);short.narrations['sports-winter'].calm='不完整';
 assert.throws(()=>validateAppearanceNarrations(short,id));
 assert.equal(studentAppearanceNarrationUrl(id,'https://example.test/preview/'),'https://example.test/preview/web/assets/characters/students/student-021/student-021-narrations.json');
 assert.throws(()=>studentAppearanceNarrationUrl('../untrusted','https://example.test/'));
});

test('one foreground reading clock makes progress with slow frames but resets on pause/blur/visibility',()=>{
 assert.equal(appearanceFrameDelta(100,116,true),16);
 assert.equal(appearanceFrameDelta(100,360,true),250);
 assert.equal(appearanceFrameDelta(100,5000,true),250);
 assert.equal(appearanceFrameDelta(100,5000,false),0);
 assert.equal(appearanceFrameDelta(null,5000,true),0);
 assert.equal(appearanceFrameDelta(100,99,true),0);
});
