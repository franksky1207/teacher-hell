import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BACKGROUND_ENTRIES,BACKGROUND_GROUPS,backgroundUrl,backgroundVariantLabel} from '../web/background-scenes.js';
import {sceneEntry,selectScene,sceneImageUrls} from '../web/scene-context.js';
import {STORY_SCENE_LOCATIONS} from '../src/runtime/story-scenes.js';
import {renderBackgroundPreview} from '../web/background-preview.js';

test('unified background catalogue keeps unique IDs, explicit eight site replacements and canonical layouts',()=>{
 const groups=BACKGROUND_GROUPS.flatMap(g=>g.scenes);
 assert.deepEqual([BACKGROUND_GROUPS.length,groups.length,BACKGROUND_ENTRIES.length],[8,88,108]);
 assert.equal(new Set(groups.map(s=>s.id)).size,88);
 const byFile=new Map(BACKGROUND_ENTRIES.map(e=>[e.filename,e]));
 assert.equal(byFile.size,108);
 const base='https://example.test/teacher-hell/preview/';
 for(const [file,e] of byFile){
  assert.match(file,/^[a-z][a-z0-9-]+\.webp$/);
  for(const o of ['desktop','mobile'])assert.equal(backgroundUrl(e,o,base),base+'web/assets/backgrounds/'+o+'/'+file);
 }
 for(const expected of [
  'school-auditorium-shared','school-auditorium-christmas','school-auditorium-university-fair-day','school-auditorium-competition-day',
  'school-auditorium-graduation-day','school-field-day','school-anniversary-stalls-day','school-spring-fair-stalls-day',
 ]) assert.ok(byFile.has(expected+'.webp'),expected);
 assert.match(renderBackgroundPreview(),/1／108/);
});
test('seasonal background labels are scoped to three established sites',()=>{
 const seasonal=BACKGROUND_ENTRIES.filter(e=>e.seasonal);
 assert.deepEqual([...new Set(seasonal.map(e=>e.scene))].sort(),['leisure-coast','leisure-forest-trail','leisure-park-path']);
 for(const e of BACKGROUND_ENTRIES){
  const name=backgroundVariantLabel(e);
  if(e.variant==='winter')assert.equal(name,'冬季');
  if(e.variant==='day')assert.equal(name,e.seasonal?'夏季':'白天');
  if(e.variant==='night')assert.equal(name,'夜晚');
 }
 assert.equal(sceneEntry('leisure-park-path','winter').filename,'leisure-park-path-winter.webp');
 assert.equal(sceneEntry('leisure-park-path','night').filename,'leisure-park-path-night.webp');
});
test('authored P5 art aliases resolve without changing existing activity and no-event rules',()=>{
 for(const entry of Object.values(STORY_SCENE_LOCATIONS))assert.ok(BACKGROUND_ENTRIES.some(e=>e.scene===entry.scene),entry.scene);
 for(const key of ['school:auditorium-university-fair','school:auditorium-competition','school:auditorium-graduation',
  'school:anniversary-stalls','school:spring-fair-stalls','graduation:ferry-deck']){
  const entry=selectScene({sceneTag:key,slotId:'morning'});
  assert.equal(entry.scene,STORY_SCENE_LOCATIONS[key].scene);
  assert.ok(sceneImageUrls(entry,'https://example.test/preview/').mobile.endsWith('/'+entry.filename));
 }
 for(const [kind,expected] of [['sports','school-field-day'],['fair','school-courtyard-day'],['graduation','school-auditorium-shared'],['christmas','school-auditorium-christmas'],['university-fair','school-auditorium-shared']]){
  assert.equal(selectScene({slotId:'morning',activityKinds:[kind]}).filename,expected+'.webp');
 }
 assert.equal(selectScene({slotId:'early',dayKind:'school'}).filename,'school-classroom-day.webp');
 assert.equal(selectScene({slotId:'evening',dayKind:'weekend'}).filename,'home-living-room-night.webp');
});
