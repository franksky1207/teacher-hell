import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {loadPCareerStory,projectPCareerStory,makePCareerStoryRequest} from '../web/p-career-view.js';
import {projectPPage,pAvgAction} from '../web/p-story-avg.js';
import {renderStoryView} from '../web/story-view.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';

const get=id=>{
 const bytes=readFileSync(new URL('../content/events-v1/P/'+id.slice(0,2)+'/'+id+'.json',import.meta.url));
 return {story:JSON.parse(bytes),bytes};
};
const pupils=Array.from({length:40},(_,i)=>`person-${i+1}`);
const registry={homeClassId:'class',cohorts:[{classId:'class',initialStudentIds:pupils}],
 profiles:Object.fromEntries(pupils.map((id,i)=>[id,{displayName:'同學'+(i+1)}]))};
const world={identity:{attemptId:'attempt',playerId:'teacher'},numeric:{evolution:{world:{registry}}},extensions:{'teacher-hell/world':{revision:7}}};

test('career fetch validates the byte-exact formal JSON before first viewing, with no public fallback',async()=>{
 const {story,bytes}=get('P5-003'),meta=P_CAREER_STORIES.find(s=>s.id===story.id);
 assert.equal(meta.sha256,createHash('sha256').update(bytes).digest('hex'));
 const fetcher=async (url,options)=>{
  assert.equal(url.pathname,'/isolated/content/events-v1/P/P5/P5-003.json');
  assert.equal(url.searchParams.get('sha256'),meta.sha256);
  assert.equal(options.mode,'same-origin');
  assert.equal(options.redirect,'error');
  return new Response(bytes);
 };
 const loaded=await loadPCareerStory('http://localhost/isolated/',meta,{fetcher});
 assert.deepEqual(loaded,story);
 await assert.rejects(loadPCareerStory('http://localhost/isolated/',meta,{fetcher:async()=>new Response(bytes.toString()+' ')}),/版本/);
 await assert.rejects(loadPCareerStory('http://localhost/isolated/',meta,{fetcher:async()=>new Response('404',{status:404})}),/404/);
 await assert.rejects(loadPCareerStory('http://localhost/isolated/',{...meta,id:'../P5-003'},{fetcher}),/目錄/);
});

test('shared replay shows persisted student identity, not authored test artwork; authored text and motions stay unchanged',()=>{
 const {story}=get('P5-003');
 const record={occurrenceKey:'p5:day',storyId:story.id,startSlot:'p6',bindings:{a:pupils[14],b:pupils[17]},page:0,pageCount:story.pages.length};
 const first=projectPCareerStory(world,story,record).view;
 const firstPreview=projectPPage(story,0);
 assert.equal(first.sceneView.cast[0].name,'同學15');assert.equal(first.sceneView.cast[0].id,pupils[14]);
 assert.equal(first.sceneView.cast[0].artId,'student-015');
 assert.equal(first.sceneView.cast[0].expression,firstPreview.sceneView.cast[0].expression);
 assert.equal(first.sceneView.cast[0].wear,firstPreview.sceneView.cast[0].wear);
 assert.equal(firstPreview.sceneView.cast[0].artId,'student-026');
 assert.equal(first.page.text,story.pages[0].text);
 const second=projectPCareerStory(world,story,{...record,page:1}).view;
 assert.equal(second.sceneView.speaker,'同學15');
 assert.equal(second.sceneView.cast[0].id,first.sceneView.cast[0].id);
 const two=projectPCareerStory(world,story,{...record,page:3}).view;
 assert.equal(two.sceneView.cast.length,2);
 assert.match(renderStoryView(two),/data-story-portrait="student-018"/);
 assert.doesNotMatch(renderStoryView(two),/data-story-action="(?:select|confirm)"/);
 assert.throws(()=>projectPCareerStory(world,story,{...record,bindings:{a:pupils[4],b:pupils[4]}}),/綁定/);
 assert.throws(()=>projectPCareerStory(world,story,{...record,bindings:{a:pupils[4]}}),/缺少/);
});

test('formal next/previous/finish produce checked operations; repeat/replay never issues an extra settlement',()=>{
 const {story}=get('P5-003');
 const record={occurrenceKey:'p5:day',storyId:story.id,startSlot:'p6',bindings:{a:pupils[14],b:pupils[17]},page:0,pageCount:story.pages.length};
 const first=makePCareerStoryRequest(world,record,'next');
 assert.deepEqual(first.operations,[{type:'p-page',direction:'next',occurrenceKey:record.occurrenceKey}]);
 assert.deepEqual(first.calendarContext,{kind:'formal-event'});
 assert.throws(()=>makePCareerStoryRequest(world,record,'finish'),/不能/);
 assert.throws(()=>makePCareerStoryRequest(world,record,'confirm'),/不能/);
 const last={...record,page:record.pageCount-1};
 assert.deepEqual(makePCareerStoryRequest(world,last,'finish').operations,[{type:'p-complete',occurrenceKey:record.occurrenceKey}]);
 assert.throws(()=>makePCareerStoryRequest(world,{...last,completed:true},'finish'),/可操作/);
 assert.deepEqual(pAvgAction({page:last.page,ended:false},'finish',last.pageCount),{page:last.page,ended:true});
});


test('formal Saturday lunch uses its authored lunch scene and a lunch label, not an afternoon cue',()=>{
 for(const id of ['P4-071','P4-090']){
  const {story}=get(id);
  const record={occurrenceKey:'p-day:2028-07-29',storyId:id,startSlot:'lunch',interlude:{slotId:'lunch',afterSlot:'morning',beforeSlot:'afternoon'},
   bindings:id==='P4-071'?{warm:pupils[0],rice:pupils[1]}:{},page:0,pageCount:story.pages.length};
  for(let page=0;page<record.pageCount;page++){
   const result=projectPCareerStory(world,story,{...record,page});
   assert.match(result.metadata,/data-p-interlude="lunch".*午餐/);
   assert.equal(result.scene.entry?.filename,projectPPage(story,page,{slotId:'lunch'}).scene.entry?.filename);
   assert.equal(result.view.page.text,story.pages[page].text);
  }
 }
});
