import test from 'node:test';
import assert from 'node:assert/strict';
import {stableAdultArt,adultPoseForExpression,storyCostume,isMatureAlumnus} from '../web/story-art-context.js';
import {studentArtForActor,renderStoryScene} from '../web/story-scene.js';
import {notebookPortraitCrop} from '../web/story-portraits.js';
import {renderScenePreview} from '../web/scene-preview.js';
import {FULL_SHEET_CASUAL_SCENES,fullSheetCrop} from '../web/full-sheet-preview.js';
import {CALENDAR_VERSION} from '../src/calendar/calendar.js';

const world=(date,slotId)=>({
 position:{date,slotId},
 extensions:{'teacher-hell/world':{plan:{startYear:2026,calendarVersion:CALENDAR_VERSION}}}
});
test('15-D: existing identity is reproducibly mapped and respects known family role',()=>{
 const father={familyRole:'father',appearance:{variant:17}};
 const mother={familyRole:'mother',appearance:{variant:17}};
 assert.match(stableAdultArt('person-A',father),/^adult-male-0[1-3]$/);
 assert.match(stableAdultArt('person-A',mother),/^adult-female-0[1-3]$/);
 assert.equal(stableAdultArt('person-A',father),stableAdultArt('person-A',structuredClone(father)));
 assert.equal(stableAdultArt('person-B',{appearance:{variant:3}}),stableAdultArt('person-B',{appearance:{variant:3}}));
 assert.match(stableAdultArt('former-student',{gender:'female',appearance:{variant:12}},'young'),/^adult-young-female-0[1-3]$/);
 assert.equal(adultPoseForExpression('surprised'),'gesture');
 assert.equal(adultPoseForExpression('anything-unknown'),'neutral');
});
test('15-D: initial forty and only home-class entrants receive dedicated stable art',()=>{
 const initial=Array.from({length:40},(_,i)=>'p'+String(i+1));
 const registry={homeClassId:'home',cohorts:[{classId:'home',initialStudentIds:initial}],
  enrollments:[{classId:'home',personId:'transfer-A'},{classId:'other',personId:'outsider'},
   {classId:'home',personId:'transfer-B'},{classId:'home',personId:'transfer-A'}]};
 assert.equal(studentArtForActor(registry,'p1'),'student-001');
 assert.equal(studentArtForActor(registry,'p40'),'student-040');
 assert.equal(studentArtForActor(registry,'transfer-A'),'student-041');
 assert.equal(studentArtForActor(registry,'transfer-B'),'student-042');
 assert.equal(studentArtForActor(registry,'outsider'),null);
});
test('15-D: six casual outfit cells are not six emotional expression cells',()=>{
 assert.equal(FULL_SHEET_CASUAL_SCENES.length,6);
 const seen=new Set(FULL_SHEET_CASUAL_SCENES.map(([id])=>id));
 assert.equal(seen.size,6);
 for(const [id] of FULL_SHEET_CASUAL_SCENES){
  const crop=fullSheetCrop(id);
  assert.ok(crop.sx>=0&&crop.sx<1536&&crop.sy>=0&&crop.sy<2304);
 }
 assert.notDeepEqual(fullSheetCrop('graduation-trip-3'),fullSheetCrop('calm'));
});
test('15-D: calendar controls uniform outfit with no current-time randomization',()=>{
 const a=storyCostume(world('2026-08-03','p2'));
 const b=storyCostume(world('2026-12-02','p2'));
 const c=storyCostume(world('2026-12-03','p2'));
 assert.equal(a.wear,'uniform-summer');
 assert.equal(b.wear,'uniform-winter');
 assert.equal(c.wear,'sports-winter');
 assert.deepEqual(a,storyCostume(world('2026-08-03','p2')));
});
test('15-D: formal scene emits outfit and adult silhouette canvas without changing cast labels',()=>{
 const html=renderStoryScene({label:'已知場景',speaker:'甲',cast:[
  {id:'student-001',name:'甲',kind:'student',position:'left',speaking:true,artId:'student-001',wear:'sports-winter',cell:null,expression:'calm'},
  {id:'other',name:'乙',kind:'adult',position:'right',speaking:false,artId:'adult-female-01',expression:'happy'}
 ]});
 assert.match(html,/data-story-wear="sports-winter"/);
 assert.match(html,/data-story-adult="adult-female-01"/);
 assert.match(html,/data-adult-pose="arms-open"/);
 assert.match(html,/story-actor--listening/);
});
test('15-D: preview uses production renderer for all special art states, no save callbacks',()=>{
 for(const kind of ['one','two','adult','transfer','unknown','phone']){
  const fixture=renderScenePreview('office',kind,'uniform-winter');
  assert.match(fixture.html,/class="story-view/);
  if(kind!=='phone')assert.match(fixture.html,/story-view--avg/);
  assert.match(fixture.html,/data-scene-wear/);
  assert.match(fixture.html,/data-action="dev-center"/);
  assert.doesNotMatch(fixture.html,/data-action="(?:load|delete|import):/);
 }
 const casual=renderScenePreview('fieldtrip','two','grade1-autumn-trip').html;
 assert.match(casual,/data-story-wear="casual"/);
 assert.match(casual,/data-story-cell="grade1-autumn-trip"/);
});

test('15-D: older alumnus silhouette is gated by recorded graduation and elapsed years',()=>{
 const saved={position:{date:'2034-05-01'},numeric:{evolution:{world:{registry:{enrollments:[
  {personId:'former',status:'graduated',until:'2029-06-10'},
  {personId:'active',status:'active',until:null}
 ]}}}}};
 assert.equal(isMatureAlumnus(saved,'former'),true);
 assert.equal(isMatureAlumnus(saved,'active'),false);
 assert.equal(isMatureAlumnus({...saved,position:{date:'2030-05-01'}},'former'),false);
});

test('notebook: source alpha crop preserves portrait bounds and draws within high-resolution vertical canvas',()=>{
 const entry={bounds:[[40,60,340,910],[22,105,380,820]]};
 const crop=notebookPortraitCrop(entry,0,1536,2304);
 assert.ok(crop);
 assert.equal(crop.width,640);
 assert.equal(crop.height,900);
 assert.ok(crop.sx<=40&&crop.sy<=60);
 assert.ok(crop.sx+crop.sw>=380&&crop.sy+crop.sh>=970);
 assert.ok(crop.dx>=0&&crop.dy>=0);
 assert.ok(crop.dx+crop.dw<=640&&crop.dy+crop.dh<=900);
 assert.equal(notebookPortraitCrop(entry,3,1536,2304),null);
});

test('explicit grandparent art uses existing senior sheets and remains stable',()=>{
 for(const [familyRole,gender]of [['grandmother','female'],['grandfather','male']]){
  const art=stableAdultArt('known-grandparent',{familyRole});
  assert.match(art,new RegExp('^adult-senior-'+gender+'-0[1-3]$'));
  assert.equal(art,stableAdultArt('known-grandparent',{familyRole}));
 }
});

test('G0032 isolated preview respects section 3 grandmother qualification, not incidental prose mentions',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {parseReaderStory}=await import('../scripts/export-story-reader.mjs');
 const {readStoryMetadata}=await import('../scripts/story-catalog.js');
 const {preparePreview,storyPreviewProjection}=await import('../web/story-performance-preview.js');
 const path='content/events-v1/G/G0025-G0048/G0032.md',md=await readFile(path,'utf8');
 const parse=text=>parseReaderStory(text,readStoryMetadata(text,'G0032',path));
 const preview=preparePreview(parse(md));
 const view=storyPreviewProjection(preview,{page:0}).view.sceneView;
 const grandmother=view.cast.find(a=>a.id.endsWith('guardian_a'));
 assert.match(grandmother.artId,/^adult-senior-female-0[1-3]$/);
 assert.equal(view.cast.find(a=>a.kind==='student').kind,'student');
 const generic=preparePreview(parse(md.replace('祖母須為','本班家長須為')));
 assert.match(storyPreviewProjection(generic,{page:0}).view.sceneView.cast.find(a=>a.id.endsWith('guardian_a')).artId,/^adult-(male|female)-0[1-3]$/);
 const explicit=storyPreviewProjection(preview,{page:0,castSelection:{guardian_a:'adult-senior-female-01'}}).view.sceneView.cast.find(a=>a.id.endsWith('guardian_a'));
 assert.equal(explicit.artId,'adult-senior-female-01');assert.equal(explicit.id,grandmother.id);
});
