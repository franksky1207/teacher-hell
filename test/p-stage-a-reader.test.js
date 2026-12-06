import test from 'node:test';
import assert from 'node:assert/strict';
import {safeDetailPath,validateReaderIndex} from '../story-reader/reader-core.js';
import {pReaderFilters,pReaderPage,pNeighbors,projectPReader,pReaderDeltaTotal} from '../story-reader/p-reader.js';

const row=(id,category,groupId,topicId,title)=>({id,category,groupId,topicId,title});
const rows=[
 row('test:p1:one','P1','home','01','廚房散步'),
 row('test:p1:two','P1','home','02','安靜的夜'),
 row('test:p1:three','P1','rest','03','另一個家'),
 row('test:p2:one','P2','summer','camp','長假散步'),
 row('test:p3:one','P3','festival','spring','年節'),
 row('test:p4:one','P4','g1','exam','考場'),
 row('test:p5:one','P5','activities','main','活動')
];
const group=(id,...topics)=>({id,label:id,topics:topics.map(id=>({id,label:id}))});
const release={groups:[
 {category:'P1',label:'生活',groups:[group('home','01','02'),group('rest','03')]},
 {category:'P2',label:'長假',groups:[group('summer','camp')]},
 {category:'P3',label:'節日',groups:[group('festival','spring')]},
 {category:'P4',label:'考試',groups:[group('g1','exam')]},
 {category:'P5',label:'活動',groups:[group('activities','main')]}
],stories:rows};

test('P filters use release hierarchy, retain order and combine search/category/group/topic',()=>{
 const one=pReaderFilters(release,{category:'P1',group:'home',topic:'01',query:'散步'});
 assert.deepEqual(one.rows,[rows[0]]);
 assert.deepEqual(one.groups.map(group=>group.id),['home','rest']);
 assert.deepEqual(one.topics.map(topic=>topic.id),['01','02']);
 assert.deepEqual(pReaderFilters(release,{query:'散步'}).rows,[rows[0],rows[3]]);
 assert.deepEqual(pReaderFilters(release,{query:'ＴＥＳＴ：Ｐ２：ｏｎｅ'}).rows,[rows[3]]);
 assert.deepEqual(pReaderFilters(release,{query:'缺少'}).rows,[]);
 for(const category of ['P2','P3','P4','P5'])assert.equal(pReaderFilters(release,{category}).rows.length,1);
});
test('list pagination caps items at 50 without changing adjacent story traversal',()=>{
 const list=Array.from({length:52},(_,i)=>row('x'+i,'P1','home','01','項目'+i));
 assert.equal(pReaderPage(list,0).rows.length,50);
 const second=pReaderPage(list,2);
 assert.equal(second.page,1);
 assert.equal(second.count,2);
 assert.deepEqual(second.rows,[list[50],list[51]]);
 assert.deepEqual(pNeighbors(list,list[49].id),[list[48],list[50]]);
 assert.deepEqual(pNeighbors(list,'missing'),[null,null]);
 assert.deepEqual(pReaderPage([],1),{page:0,count:1,rows:[]});
});
test('linear reader projects all player prose and optional roles but omits AVG and TG fields',()=>{
 const story={title:'標題',category:'P4',participants:{guest:{label:'訪客',art:{id:'unused'}}},
  pages:[{text:'旁白',background:'hidden-scene'},{text:'您好',speaker:'guest',enter:['guest'],pose:{guest:'neutral'}},
   {text:'收到',speaker:'teacher',presentation:'chat',dayOffset:2},{text:'在想什麼',presentation:'monologue'}],
  options:[{text:'should not appear'}],results:[{text:'also hidden'}],
  teacherDelta:{精神:1,熱忱:-1,情緒:1,掌控:-1}};
 assert.deepEqual(projectPReader(story),{title:'標題',pages:[
  {text:'旁白',voice:''},{text:'您好',voice:'訪客'},{text:'收到',voice:'訊息・導師'},{text:'在想什麼',voice:'獨白'}],
  delta:[['精神',1],['熱忱',-1],['情緒',1],['掌控',-1]]});
 for(const category of ['P1','P2'])assert.equal(projectPReader({...story,category}).delta,null);
});

test('a P story cannot enter through the legacy T/G reader route',()=>{
 for(const id of ['P1-001','P6-001']){
  const detail='stories/'+id+'.json';
  assert.throws(()=>safeDetailPath(detail),/非法故事資料路徑/);
  assert.throws(()=>validateReaderIndex({schemaVersion:1,count:1,stories:[{storyId:id,detail}]}),/索引ID/);
 }
});

test('P reader projects signed, neutral and positive values and the correct totals from fixtures',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {stories}=JSON.parse(await readFile(new URL('../scripts/p-event-stage-a/fixtures.json',import.meta.url),'utf8'));
 for(const fixture of stories){
  const before=structuredClone(fixture), projected=projectPReader(fixture);
  if(['P1','P2'].includes(fixture.category))assert.equal(projected.delta,null);
  else {
   assert.deepEqual(projected.delta,Object.entries(fixture.teacherDelta));
   assert.equal(pReaderDeltaTotal(projected.delta),fixture.category==='P4'?0:8);
  }
  assert.deepEqual(fixture,before);
 }
});
