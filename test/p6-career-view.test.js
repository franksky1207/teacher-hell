/** Projection checks only: formal draw and persistence have separate evidence. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';
import {loadPCareerStory,projectPCareerStory} from '../web/p-career-view.js';
import {renderStoryView} from '../web/story-view.js';

const get=id=>{
 const bytes=readFileSync(new URL('../content/events-v1/P/P6/'+id+'.json',import.meta.url));
 return {story:JSON.parse(bytes),bytes,metadata:P6_CAREER_STORIES.find(row=>row.id===id)};
};
const students=Array.from({length:40},(_,i)=>'person-'+(i+1));
const registry={homeClassId:'home',cohorts:[{classId:'home',initialStudentIds:students}],
 profiles:Object.fromEntries(students.map((id,i)=>[id,{displayName:'正式同學'+(i+1)}]))};
const fixture=(id,bindings)=>{
 const {story,metadata}=get(id);
 const date=story.trigger.dates[0],narrativeSlot=story.trigger.slots[0];
 return {story,world:{position:{date,slotId:'vacation-day'},numeric:{evolution:{world:{registry}}}},
  record:{category:'P6',storyId:id,page:0,pageCount:metadata.pageCount,startSlot:'vacation-day',date,narrativeSlot,bindings}};
};
test('P6 career sources use the original SHA-keyed formal route, not the isolated exhibit index',async()=>{
 for(const meta of P6_CAREER_STORIES){
  const {story,bytes}=get(meta.id);
  const fetcher=async(url,options)=>{
   assert.equal(url.pathname,'/preview/content/events-v1/P/P6/'+meta.id+'.json');
   assert.equal(url.searchParams.get('sha256'),meta.sha256);
   assert.equal(options.redirect,'error');
   return new Response(bytes);
  };
  assert.deepEqual(await loadPCareerStory('http://localhost/preview/',meta,{fetcher}),story);
 }
 const {metadata}=get('P6-012');
 await assert.rejects(loadPCareerStory('http://localhost/preview/',metadata,{fetcher:async()=>new Response('tampered')}),/版本/);
 await assert.rejects(loadPCareerStory('http://localhost/preview/',{...metadata,id:'P6-013'},{fetcher:async()=>assert.fail('unrecognized id should not fetch')}),/目錄/);
});
test('P6 remote graduates resolve the real saved names but are not rendered as portraits',()=>{
 const {world,story,record}=fixture('P6-004',{a:students[12],b:students[20],c:students[23]});
 for(let page=0;page<record.pageCount;page++){
  const result=projectPCareerStory(world,story,{...record,page});
  assert.equal(result.view.page.text,story.pages[page].text);
  assert.deepEqual(result.view.sceneView.cast,[]);
  assert.match(result.metadata,/晚上|晚間/);
  const role=story.pages[page].speaker;
  if(record.bindings[role]){
   assert.equal(result.view.sceneView.speaker,registry.profiles[record.bindings[role]].displayName);
   assert.equal(result.view.chatMessages.at(-1).speaker,result.view.sceneView.speaker);
  }
  assert.doesNotMatch(renderStoryView(result.view),/data-story-portrait=/);
 }
 assert.throws(()=>projectPCareerStory(world,story,{...record,narrativeSlot:'morning'}),/時段/);
 assert.throws(()=>projectPCareerStory({...world,position:{...world.position,slotId:'evening'}},story,record),/時段/);
 assert.throws(()=>projectPCareerStory(world,story,{...record,date:'2029-06-02'}),/日期/);
});
test('P6 onsite graduate view never borrows preview costumes and requires a saved cell and actual portrait identity',()=>{
 const {world,story,record}=fixture('P6-003',{a:students[12],b:students[20]});
 const page=story.pages.findIndex(page=>page.enter?.includes('a'));
 assert.throws(()=>projectPCareerStory(world,story,{...record,page}),/已存便服/);
 assert.throws(()=>projectPCareerStory(world,story,{...record,page,wardrobe:{a:'field-trip-1',b:'graduation-trip-1'}}),/已存便服/);
 const wardrobe={a:'graduation-trip-3',b:'graduation-trip-1'};
 const projected=projectPCareerStory(world,story,{...record,page,wardrobe});
 const a=projected.view.sceneView.cast.find(actor=>actor.role==='a');
 assert.equal(a.artId,'student-013');
 assert.equal(a.id,record.bindings.a);
 assert.equal(a.wear,'casual');
 assert.equal(a.cell,wardrobe.a);
 const id='not-in-cohort',alien={...registry,profiles:{...registry.profiles,[id]:{displayName:'不在班級'}}};
 assert.throws(()=>projectPCareerStory({...world,numeric:{evolution:{world:{registry:alien}}}},story,
  {...record,page,wardrobe,bindings:{...record.bindings,a:id}}),/正式立繪/);
});
