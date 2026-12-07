import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { catalogFromGroups } from '../scripts/p-event-pilot/contract.mjs';
import { validatePStory, validPId, sha256 } from '../scripts/p-event-stage-a/contract.mjs';
import { CAPS, planTaxonomy, p4PoolForDate } from '../scripts/p-event-stage-a/taxonomy.mjs';
import { preparePRelease, auditPStory, inputsFrom, isPStorySourceFile } from '../scripts/p-event-stage-a/release.mjs';
import { projectPStoryEvidence, pTextSha256 } from '../scripts/p-event-stage-a/evidence.mjs';
import { projectPPage } from '../web/p-story-avg.js';
import { loadPRelease, loadPStory, allowSyntheticP, validatePIndex, storyFile } from '../web/p-story-library.js';

const raw=JSON.parse(readFileSync(new URL('../scripts/p-event-stage-a/fixtures.json',import.meta.url)));
const {BACKGROUND_GROUPS:discovered}=await import(process.env.P_STAGE_CATALOG
  ?pathToFileURL(resolve(process.env.P_STAGE_CATALOG)):new URL('../web/background-scenes.js',import.meta.url));
const backgroundGroups=structuredClone(discovered);
// Default source checkout omits the 32 added main assets. Supplement only these
// fixture IDs for offline contract unit tests. The pinned-catalog run adds nothing.
if(!process.env.P_STAGE_CATALOG) {
  const missing=[['home','home-kitchen','shared'],['outside','outside-night-market','night'],['travel','travel-railway-station','shared']];
  for(const [group,id,variant] of missing){
    if(!backgroundGroups.some(g=>g.id===group))backgroundGroups.push({id:group,label:group,scenes:[]});
    if(!backgroundGroups.some(g=>g.scenes.some(s=>s.id===id)))
      backgroundGroups.find(g=>g.id===group).scenes.push({id,label:id,variants:[variant]});
  }
}
const backgrounds=catalogFromGroups(backgroundGroups);
const bgEntries=backgroundGroups.flatMap(g=>g.scenes.flatMap(s=>s.variants.map(v=>({scene:s.id,sceneLabel:s.label,variant:v,filename:s.id+'-'+v+'.webp'}))));
const taxonomy=planTaxonomy();
const assets=process.env.P_STAGE_ASSETS?new Set(readFileSync(process.env.P_STAGE_ASSETS,'utf8').trim().split(/\r?\n/)):undefined;
const projectPage=(story,i)=>projectPPage(story,i,{backgroundEntries:bgEntries});
const ctx={taxonomy,backgrounds,assets,mode:'synthetic-test',projectPage};
const pin={sourceCommit:'1'.repeat(40),backgroundCommit:'2'.repeat(40),assetCommit:'3'.repeat(40)};
const b=story=>Buffer.from(JSON.stringify(story)+'\n');
const fixture=i=>structuredClone(raw.stories[i]);
const complete=async(overrides={}, stories=raw.stories)=>preparePRelease(stories.map(story=>({bytes:b(story)})),
  {...ctx,...pin,backgroundGroups,...overrides});
const location=new URL('http://127.0.0.1:9771/stories/p-data/');
function fakeFetch(files) { return async url=>{
  const data=files.get(new URL(url).pathname.replace(location.pathname,''));
  return new Response(data??null,{status:data?200:404});
}; }
test('formal ranges, namespace segregation and all 606 fixed slots',()=>{
  assert.equal(Object.values(CAPS).reduce((a,b)=>a+b),606);
  for(const [category,n] of Object.entries(CAPS)){
    assert.ok(validPId(category+'-001',category));
    assert.ok(validPId(category+'-'+String(n).padStart(3,'0'),category));
    for(const id of [category+'-000',category+'-'+String(n+1).padStart(3,'0'),'P6-001',category+'-1'])
      assert.equal(validPId(id,category),false);
  }
  assert.equal(validPId('test:p1:single','P1'),false);
  assert.equal(validPId('P1-001','P1','synthetic-test'),false);
});
test('P1 source table 8 groups / 25 topics / 243 items; P5 fixed dates total 34 × 3',()=>{
  assert.equal(taxonomy[0].groups.length,8);
  assert.equal(taxonomy[0].groups.flatMap(g=>g.topics).length,25);
  assert.equal(taxonomy[0].groups[0].topics[0].label,'居家日常');
  assert.equal(taxonomy[0].groups[0].topics[0].quota,14);
  assert.equal(taxonomy[4].groups.flatMap(g=>g.topics).reduce((n,t)=>n+t.quota,0),102);
});
test('validate all five strict fixtures, no actual IDs consumed',()=>{
  for(const story of raw.stories)assert.equal(validatePStory(story,ctx),story);
});
test('official-format minimal episode passes only in production validator',()=>{
  const x=fixture(0);x.id='P1-001';
  assert.equal(validatePStory(x,{...ctx,mode:'production'}),x);
  assert.throws(()=>validatePStory(x,ctx),/namespace/);
});
test('unapproved branching, invalid topic and missing necessary fields fail',()=>{
  const s=fixture(0);s.outcomes=[];assert.throws(()=>validatePStory(s,ctx),/unknown field/);
  delete s.outcomes; s.classification.topicId='99';assert.throws(()=>validatePStory(s,ctx),/classification/);
  s.classification.topicId='01';delete s.pages;assert.throws(()=>validatePStory(s,ctx),/required/);
});
test('P1/P2 deltas, P4 four zero and P3/P5 wrong sums fail',()=>{
  for(const i of [0,1]){const s=fixture(i);s.teacherDelta={};assert.throws(()=>validatePStory(s,ctx),/no teacher delta/);}
  for(const i of [2,3,4]){const s=fixture(i);s.teacherDelta={'精神':0,'熱忱':0,'情緒':0,'掌控':0};assert.throws(()=>validatePStory(s,ctx),/raw total|zero/);}
});
test('P2 stays in every eligible window; day offset never changes world',()=>{
  const s=fixture(1);s.trigger.segmentDays=[1,4];
  assert.throws(()=>validatePStory(s,ctx),/exceeds/);
  s.trigger.segmentDays=[4];validatePStory(s,ctx);
  assert.equal(projectPage(s,3).dayOffset,3);assert.equal(projectPage(s,3).scene.variant,'night');
});
test('incorrect year pool, wrong P3 date and bad portrait/silhouette rejected',()=>{
  const p4=fixture(3);p4.trigger.grades=[1];assert.throws(()=>validatePStory(p4,ctx),/grade pool/);
  p4.trigger.grades=[2];p4.participants.student.art.id='student-002';assert.throws(()=>validatePStory(p4,ctx),/own existing/);
  const p3=fixture(2);p3.trigger.festivalDays=[6];assert.throws(()=>validatePStory(p3,ctx),/invalid|unique/);
  const p2=fixture(1);p2.participants.clerk.art.id='unknown';assert.throws(()=>validatePStory(p2,ctx),/known V1 silhouette/);
});
test('quiet actor is rendered, leaves on cue, phone remains remote',()=>{
  const s=fixture(1);
  assert.deepEqual(projectPage(s,1).sceneView.cast.map(x=>x.role),['clerk','companion']);
  assert.equal(projectPage(s,2).sceneView.cast.length,0);
  assert.equal(projectPage(s,2).page.speaker,'remote');
});
test('release uses exact story bytes, common row metadata, and rejects duplicate IDs',async()=>{
  const result=await complete(); assert.equal(result.manifest.stories.length,5);
  assert.ok(result.audits.every(a=>a.isolatedPlayable&&!a.eligibleForReleaseRequest));
  for(const row of result.manifest.stories)assert.equal(sha256(result.files.get(row.file)),row.sha256);
  await assert.rejects(()=>complete({},[fixture(0),fixture(0)]),/duplicate story ID/);
});
test('reader and AVG fetch share versioned payload, synthetic must opt in',async()=>{
  const {files}=await complete(), fetcher=fakeFetch(files);
  await assert.rejects(()=>loadPRelease(location,{fetcher}),/模式/);
  const release=await loadPRelease(location,{allowSynthetic:true,fetcher});
  const row=release.stories[0];
  assert.deepEqual(await loadPStory(release,row),fixture(0));
  assert.equal(allowSyntheticP({hostname:'localhost',search:'?p-test=1'}),true);
  assert.equal(allowSyntheticP({hostname:'teacher.example',search:'?p-test=1'}),false);
});
test('manifest tampering, mixed row and stale story fail closed',async()=>{
  const {manifest,files}=await complete();
  const mixed=new Map(files);const row=manifest.stories[0];mixed.set(row.file,b(fixture(1)));
  const release=await loadPRelease(location,{allowSynthetic:true,fetcher:fakeFetch(mixed)});
  await assert.rejects(()=>loadPStory(release,row),/雜湊錯誤/);
  await assert.rejects(()=>loadPStory(release,{...row,file:'../index.json'}),/固定索引/);
  mixed.set('index.json',b({...manifest,sourceCommit:'f'.repeat(40)}));
  await assert.rejects(()=>loadPRelease(location,{allowSynthetic:true,fetcher:fakeFetch(mixed)}),/索引版本/);
});
test('release gate requires exact independent evidence; verified is not deploy',async()=>{
  const story=fixture(0);story.id='P1-001';
  const bytes=b(story), paths=assets??new Set(['web/assets/backgrounds/desktop/home-kitchen-shared.webp','web/assets/backgrounds/mobile/home-kitchen-shared.webp']);
  const options={...ctx,...pin,mode:'production',assets:paths,backgroundGroups};
  assert.equal(auditPStory(story,bytes,options).status,'avg-technical-verified');
  await assert.rejects(()=>preparePRelease([{bytes}],options),/evidence missing/);
  const pages=[{page:1,textSha256:pTextSha256(story.pages[0].text),background:'home-kitchen',light:'day',dayOffset:0,
    present:[],enter:[],exit:[],silent:[],remote:[],mentioned:[],crowds:[],reason:'合成測試旁白沒有 NPC',assessment:'confirmed'}];
  const evidence={kind:'teacher-hell-p-person-evidence',mode:'production',version:1,storyId:story.id,storySha256:sha256(bytes),
    reviews:[{reviewerId:'test-review-a',method:'independent-prose-read',identities:{},pages},
      {reviewerId:'test-review-b',method:'independent-prose-read',identities:{},pages:structuredClone(pages)}],
    actualPages:projectPStoryEvidence(story,projectPage),issues:[]};
  const result=await preparePRelease([{bytes,evidence}],options);
  assert.equal(result.audits[0].status,'release-request-eligible');
  evidence.issues.push({page:1,status:'open',decisionRef:null,question:'有疑義'});
  await assert.rejects(()=>preparePRelease([{bytes,evidence}],options),/unresolved/);
  await assert.rejects(()=>preparePRelease([{bytes:Buffer.concat([bytes,Buffer.from(' ')]),evidence}],options),/stale/);
});

test('P4 exact 17 pools, 80 distinct dates, 111 fixed story IDs and grade quotas',()=>{
 const p4=taxonomy.find(x=>x.category==='P4'),topics=p4.groups.flatMap(g=>g.topics);
 assert.equal(topics.length,17);
 assert.deepEqual(p4.groups.map(g=>g.quota),[23,23,65]);
 assert.equal(new Set(topics.flatMap(t=>t.dates)).size,80);
 assert.equal(new Set(topics.flatMap(t=>t.storyIds)).size,111);
 for(const g of p4.groups)for(const t of g.topics)for(const date of t.dates)
   assert.deepEqual(p4PoolForDate(taxonomy,date,t.grades[0]),{groupId:g.id,topicId:t.id});
 assert.equal(p4PoolForDate(taxonomy,'2028-12-09',3),null);
 assert.deepEqual(p4PoolForDate(taxonomy,'2028-09-09',3),{groupId:'grade-3',topicId:'parents'});
 assert.equal(p4PoolForDate(taxonomy,'2029-01-22',2),null);
 for(let i=1;i<=3;i++)assert.equal(p4PoolForDate(taxonomy,'2029-01-'+(19+i),3).topicId,'formal-gsat-day'+i);
});
test('P4 formal IDs match approved pool; all 111 validate and browser accepts new IDs',async()=>{
 const p4=taxonomy.find(x=>x.category==='P4');
 const {manifest}=await complete();
 const idx={...manifest,mode:'production',stories:[]};
 for(const g of p4.groups)for(const t of g.topics)for(const id of t.storyIds){
   const s=fixture(3);s.id=id;s.classification={groupId:g.id,topicId:t.id};
   s.trigger={poolRef:t.id,grades:t.grades,slots:['morning']};
   validatePStory(s,{...ctx,mode:'production'});
   const sha='a'.repeat(64);
   idx.stories.push({id,category:'P4',groupId:g.id,topicId:t.id,title:s.title,sha256:sha,file:storyFile(id,sha)});
 }
 assert.equal(validatePIndex(idx).stories.length,111);
 const s=fixture(3);s.id='P4-111';
 assert.throws(()=>validatePStory(s,{...ctx,mode:'production'}),/approved summary pool/);
 s.classification={groupId:'grade-3',topicId:'parents'};s.trigger={poolRef:'parents',grades:[3],slots:['afternoon']};
 s.id='test:p4:parents';assert.throws(()=>validatePStory(s,ctx),/morning only/);
 s.trigger.slots=['morning'];s.pages[0].light='night';assert.throws(()=>validatePStory(s,ctx),/daytime only/);
});
test('narration sidecars excluded, unexpected JSON rejected, all 111 official P4 stories readable',async()=>{
 assert.equal(isPStorySourceFile('P1','零事件旁白.json'),false);
 assert.equal(isPStorySourceFile('P4','零事件旁白.json'),false);
 assert.equal(isPStorySourceFile('P4','P4-111.json'),true);
 assert.throws(()=>isPStorySourceFile('P4','unknown.json'),/unexpected JSON/);
 const inputs=await inputsFrom(resolve('content/events-v1/P'),'production',['P4']);
 const expected=taxonomy.find(x=>x.category==='P4').groups.flatMap(g=>g.topics.flatMap(t=>t.storyIds)).sort();
 assert.equal(inputs.length,111);
 assert.deepEqual(inputs.map(({bytes})=>JSON.parse(bytes).id).sort(),expected);
 assert.ok(inputs.every(({bytes,evidence})=>evidence.storyId===JSON.parse(bytes).id));
});
