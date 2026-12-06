import assert from 'node:assert/strict';
import test from 'node:test';
import {BACKGROUND_ENTRIES} from '../web/background-scenes.js';
import {projectPPage,pSceneAt,pAvgAction,renderPStoryAvg,validatePArt,assertPPreviewAssetVersion} from '../web/p-story-avg.js';
import {renderAvgStoryPicker,pickPAvgStories} from '../web/story-preview-picker.js';

const clerk={ref:'temporary:clerk',label:'試演店員',art:{kind:'silhouette',id:'adult-female-01'}};
const student={ref:'fixture:student',label:'試演學生',art:{kind:'student',id:'student-001',wear:'uniform-winter'}};
const story={
 kind:'teacher-hell-p-story',version:1,id:'test:p2:avg',category:'P2',classification:{groupId:'winter',topicId:'winter'},
 title:'【測試】故事 <測試>', trigger:{slots:['vacation-day'],season:'winter'}, participants:{clerk,student},
 pages:[
  {text:'測試旁白',background:'home-living-room',light:'day'},
  {text:'無發言的人在畫面中',enter:['clerk','student'],expression:{clerk:'happy'}},
  {text:'測試獨白',speaker:'teacher',presentation:'monologue'},
  {text:'測試訊息 <不應成為標籤>',speaker:'student',presentation:'chat', exit:['student']},
  {text:'測試回覆',speaker:'teacher',presentation:'chat'},
  {text:'測試隔天',dayOffset:1,background:'school-corridor',light:'night',exit:['clerk']},
  {text:'測試電話',speaker:'clerk',presentation:'phone'},
  {text:'測試電郵',speaker:'clerk',presentation:'email'}
 ]
};

test('P AVG uses actual adult silhouette and student art, including two silent characters',()=>{
 const first=projectPPage(story,1);
 assert.deepEqual(first.sceneView.cast.map(c=>[c.id,c.artId,c.position,c.pose]),[
  ['temporary:clerk','adult-female-01','left','arms-open'],['fixture:student','student-001','right',null]
 ]);
 const rendered=renderPStoryAvg(story,{page:1,ended:false});
 assert.match(rendered.html,/data-story-adult="adult-female-01" data-adult-pose="arms-open"/);
 assert.match(rendered.html,/data-story-portrait="student-001" data-expression="calm" data-story-wear="uniform-winter"/);
 assert.match(rendered.html,/data-story-action="previous"/);
 assert.match(rendered.html,/data-story-action="next"/);
 assert.doesNotMatch(rendered.html,/data-story-action="(?:select|confirm)"/);
});
test('P2 replays current day and room without world changes or ghost cast',()=>{
 const before=structuredClone(story);
 const both=projectPPage(story,1), next=projectPPage(story,5);
 assert.equal(both.scene.variant,'day');
 assert.equal(next.dayOffset,1);
 assert.equal(next.scene.background,'school-corridor');
 assert.equal(next.scene.variant,'night');
 assert.deepEqual(next.sceneView.cast,[]);
 assert.deepEqual(projectPPage(story,1),both);
 assert.deepEqual(story,before);
 assert.match(renderPStoryAvg(story,{page:5,ended:false}).html,/data-p-day-offset="1">故事內第 2 天/);
});
test('P communications do not enter remote speakers; independent in-room cast still visible',()=>{
 const chat=projectPPage(story,4);
 assert.deepEqual(chat.chatMessages.map(m=>m.speaker),['試演學生','老師']);
 assert.deepEqual(chat.sceneView.cast.map(c=>c.role),['clerk']);
 const screen=renderPStoryAvg(story,{page:3,ended:false}).html;
 assert.match(screen,/聊天紀錄/);
 assert.match(screen,/data-story-adult="adult-female-01"/);
 assert.doesNotMatch(screen,/data-story-portrait=/);
 assert.match(screen,/&lt;不應成為標籤&gt;/);
 assert.match(renderPStoryAvg(story,{page:6,ended:false}).html,/電話通話/);
 assert.match(renderPStoryAvg(story,{page:7,ended:false}).html,/電子郵件/);
 assert.match(renderPStoryAvg(story,{page:2,ended:false}).html,/老師（獨白）/);
});
test('P one-page story naturally finishes then can replay, no hidden branch',()=>{
 const short={...story,id:'test:p1:short',category:'P1',participants:{},pages:[{text:'只有旁白'}]};
 const opening=renderPStoryAvg(short,{page:0,ended:false});
 assert.match(opening.html,/data-story-action="finish"/);
 assert.doesNotMatch(opening.html,/data-story-action="(?:next|previous|select|confirm)"/);
 const ended=pAvgAction({page:0,ended:false},'finish',1);
 assert.equal(ended.ended,true);
 assert.match(renderPStoryAvg(short,ended).html,/故事已結束/);
 assert.deepEqual(pAvgAction(ended,'replay',1),{page:0,ended:false});
 assert.deepEqual(pAvgAction({page:1,ended:false},'next',3),{page:2,ended:false});
 assert.deepEqual(pAvgAction({page:2,ended:false},'previous',3),{page:1,ended:false});
});
test('P resolves shared or the requested slot/time, never silently swaps day for night',()=>{
 const evening={...story,trigger:{slots:['evening']},pages:[{text:'測試',background:'school-field'}]};
 assert.equal(pSceneAt(evening,0).entry,null);
 assert.match(pSceneAt(evening,0).warning,/中性底色/);
 const shared={...evening,pages:[{text:'測試',background:'school-counseling'}]};
 assert.equal(pSceneAt(shared,0).variant,'shared');
 const night={...evening,pages:[{text:'測試',background:'school-classroom'}]};
 assert.equal(pSceneAt(night,0).variant,'night');
 assert.throws(()=>pSceneAt(night,0,{slotId:'morning'}),/不在故事資格中/);
 const carried={...story,pages:[{text:'測試',background:'school-classroom',light:'day'},{text:'隔天',dayOffset:1}]};
 assert.equal(pSceneAt(carried,1).background,'school-classroom');
 assert.equal(pSceneAt(carried,1).light,null);
 assert.equal(pSceneAt(carried,1).variant,null);
});
test('Christmas is an explicit scoped festive visual, not a time-of-day substitute',()=>{
 const festive={...story,category:'P5',classification:{groupId:'christmas',topicId:'test'},pages:[
  {text:'測試',background:'school-auditorium',variant:'christmas',light:'night'},{text:'下一頁'}
 ]};
 assert.equal(pSceneAt(festive,1).variant,'christmas');
 assert.equal(pSceneAt(festive,1).light,'night');
 assert.throws(()=>pSceneAt({...festive,category:'P1'},0),/聖誕專用/);
});
test('P exact assets reject wrong kind, unknown identity and invalid poses/attire',()=>{
 assert.throws(()=>validatePArt({kind:'student',id:'student-000'}),/素材/);
 assert.throws(()=>validatePArt({kind:'silhouette',id:'student-001'}),/素材/);
 assert.throws(()=>validatePArt({kind:'student',id:'student-001',wear:'casual'}),/便服/);
 assert.throws(()=>projectPPage({...story,pages:[{text:'測試',speaker:'student'}]},0),/說話者未登場/);
 assert.throws(()=>projectPPage({...story,pages:[{text:'測試',enter:['student'],pose:{student:'side'}}]},0),/不使用成人/);
 assert.throws(()=>projectPPage({...story,pages:[{text:'測試',enter:['clerk']},{text:'測試',enter:['clerk']}]},1),/重複登場/);
});
test('P picker keeps manifest ordering and separate topic choices, search, and pagination',()=>{
 const release={mode:'synthetic-test',groups:[{category:'P1',label:'一般休假',groups:[
  {id:'home',label:'生活在家',topics:[{id:'01',label:'居家日常',quota:14},{id:'02',label:'美食與料理'}]},
  {id:'travel',label:'外出',topics:[{id:'03',label:'交通'}]}
 ]}],stories:Array.from({length:51},(_,i)=>({id:'test:p1:story-'+i,title:i===50?'獨特字':'樣本',category:'P1',groupId:'home',topicId:'01'}))};
 const selected={kind:'P',pClass:'P1',pGroup:'home',pTopic:'01',page:1};
 const output=renderAvgStoryPicker([],selected,'',{release});
 assert.match(output,/生活在家/);
 assert.match(output,/居家日常（14 篇）/);
 assert.match(output,/美食與料理/);
 assert.doesNotMatch(output,/交通|P6/);
 assert.equal((output.match(/data-action="avg-select-story:/g)??[]).length,1);
 assert.deepEqual(pickPAvgStories(release,{...selected,query:'獨特字'}).map(x=>x.id),['test:p1:story-50']);
 assert.equal(pickPAvgStories(release,{...selected,query:'story-50'}).length,1);
});


test('production P AVG requires the currently published matching formal background release',()=>{
 const sha='1'.repeat(40), release={mode:'production',backgroundCommit:sha};
 assert.doesNotThrow(()=>assertPPreviewAssetVersion(release,{backgroundRelease:{main:sha}}));
 assert.throws(()=>assertPPreviewAssetVersion(release,{backgroundRelease:{main:'2'.repeat(40)}}),/無法對應/);
 assert.throws(()=>assertPPreviewAssetVersion(release,null),/無法對應/);
 assert.doesNotThrow(()=>assertPPreviewAssetVersion({...release,mode:'synthetic-test'},null));
});

test('P3–P5 AVG renders validated fixtures as read-only signed values and totals; no P1/P2 display',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {stories}=JSON.parse(await readFile(new URL('../scripts/p-event-stage-a/fixtures.json',import.meta.url),'utf8'));
 for(const fixture of stories){
  const before=structuredClone(fixture), html=renderPStoryAvg(fixture,{page:0,ended:false},{
   backgroundEntries:fixture.pages.filter(page=>page.background).map(page=>({
    scene:page.background,sceneLabel:page.background,variant:page.variant??page.light
   }))
  }).html;
  if(['P1','P2'].includes(fixture.category))assert.doesNotMatch(html,/data-p-teacher-delta/);
  else {
   assert.match(html,/教師四狀態（僅展示）/);
   assert.ok(html.includes('合計 '+(fixture.category==='P4'?'0':'+8')));
   for(const [name,n] of Object.entries(fixture.teacherDelta))assert.ok(html.includes(name+' '+(n>0?'+'+n:n)));
  }
  assert.deepEqual(fixture,before);
 }
});
