import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadPRelease,loadPStory,validatePIndex,storyFile} from '../web/p-story-library.js';
import {pickPAvgStories,renderAvgStoryPicker} from '../web/story-preview-picker.js';
import {pReaderFilters,pNeighbors,projectPReader} from '../story-reader/p-reader.js';

const sha = bytes=>createHash('sha256').update(bytes).digest('hex');
const commit='a'.repeat(40);
const index={kind:'teacher-hell-p-release',version:1,mode:'production',sourceCommit:commit,
 backgroundCommit:commit,assetCommit:commit,releaseId:sha('placeholder'),
 groups:['P1','P2','P3','P4','P5'].map(category=>({category,label:category,groups:[]})),stories:[]};
const classification={groupId:'after-graduation',topicId:'week-1'};
const story={kind:'teacher-hell-p-story',version:1,id:'P6-001',category:'P6',
 title:'安靜得有點不習慣',classification,pages:[{text:'奇怪，今天怎麼這麼安靜？',presentation:'monologue'}]};
const bytes=JSON.stringify(story);
const sha256=sha(bytes);
const row={id:story.id,category:'P6',title:story.title,...classification,file:storyFile(story.id,sha256),sha256};
const group={category:'P6',label:'畢業後生活事件',groups:[{id:classification.groupId,label:'畢業後生活事件',
 topics:[1,2,3,4].map(n=>({id:'week-'+n,label:'第 '+n+' 週'}))}]};
const release={...index,groups:[...index.groups,group],stories:[row]};
const fixture={...release,stories:[row,{...row,id:'P6-002',title:'今天怎麼這麼有空？',file:storyFile('P6-002',sha256)}]};

test('P release keeps the five-category format and accepts P6 only in the sixth ordered group and correct pool',()=>{
 assert.equal(validatePIndex(index),index);
 assert.equal(validatePIndex(fixture),fixture);
 assert.throws(()=>validatePIndex({...index,stories:[row]}),/索引項目/);
 assert.throws(()=>validatePIndex({...release,groups:[group,...index.groups]}),/類別次序/);
 assert.throws(()=>validatePIndex({...release,stories:[row,row]}),/索引項目/);
 assert.throws(()=>validatePIndex({...release,stories:[{...row,id:'P6-013',file:storyFile('P6-013',sha256)}]}),/索引項目/);
 assert.throws(()=>validatePIndex({...release,stories:[{...row,topicId:'week-2'}]}),/週別/);
});

test('P6 picker and reader filter one catalog and preserve original source SHA',async()=>{
 const {releaseId:_,...unsigned}=fixture;
 const reader={...unsigned,releaseId:sha(JSON.stringify(unsigned))};
 const visited=[];
 const fetcher=async url=>{
  visited.push(url.href);
  return new Response(url.pathname.endsWith('index.json')?JSON.stringify(reader):bytes);
 };
 const loaded=await loadPRelease('https://example.test/stories/p-data/',{fetcher});
 assert.deepEqual(pickPAvgStories(loaded,{pClass:'P6',pTopic:'week-1',query:'安靜'}),[row]);
 assert.match(renderAvgStoryPicker([],{kind:'P',pClass:'P6'},row.id,{release:loaded}),/P6｜畢業後生活事件/);
 const filtered=pReaderFilters(loaded,{category:'P6',group:'after-graduation',topic:'week-1'}).rows;
 assert.deepEqual(pNeighbors(filtered,row.id).map(i=>i?.id),[undefined,'P6-002']);
 assert.deepEqual(pReaderFilters(loaded,{category:'P6',query:'安靜'}).rows,[row]);
 assert.deepEqual(await loadPStory(loaded,row),story);
 await assert.rejects(loadPStory({...loaded,fetcher:async()=>new Response(bytes+'\n')},row),/雜湊錯誤/);
 assert.deepEqual(visited.map(url=>new URL(url).pathname),['/stories/p-data/index.json','/stories/p-data/'+row.file]);
 assert.equal(projectPReader(story).delta,null);
});
