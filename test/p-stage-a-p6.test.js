import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalogFromGroups} from '../scripts/p-event-pilot/contract.mjs';
import {sha256, validPId, validatePStory} from '../scripts/p-event-stage-a/contract.mjs';
import {pTextSha256, projectPStoryEvidence, validatePStoryEvidence} from '../scripts/p-event-stage-a/evidence.mjs';
import {preparePRelease} from '../scripts/p-event-stage-a/release.mjs';
import {prepareV1P} from '../scripts/p-event-stage-a/v1-release.mjs';
import {CAPS, PREVIEW_CAPS, planTaxonomy} from '../scripts/p-event-stage-a/taxonomy.mjs';
import {BACKGROUND_GROUPS} from '../web/background-scenes.js';
import {projectPPage} from '../web/p-story-avg.js';

const legacy = planTaxonomy();
const taxonomy = planTaxonomy({includeP6:true});
const group = taxonomy.at(-1).groups[0];
const backgrounds = catalogFromGroups(BACKGROUND_GROUPS);
const production = {mode:'production', taxonomy, backgrounds};
const studio = { ...production, mode:'synthetic-test' };
const actor = {
 ref:'student-001', label:'測試畢業生',
 art:{kind:'student',id:'student-001',wear:'casual',cell:'graduation-trip-1'}
};
function fixture(number){
 const id='P6-'+String(number).padStart(3,'0');
 const topic=group.topics.find(item=>item.storyIds.includes(id));
 return {kind:'teacher-hell-p-story',version:1,id,category:'P6',title:topic.titles[id],
  classification:{groupId:group.id,topicId:topic.id},
  trigger:{poolRef:topic.id,dates:number>=10?topic.dates.slice(2):number===7?['2029-06-16','2029-06-17']:topic.dates,slots:['afternoon']},
  pages:[{background:'school-gate',light:'dusk',presentation:'monologue',speaker:'teacher',text:'【測試】今天先到這裡吧。'}]};
}

test('P6 expands only the opt-in preview taxonomy and preserves all 606 existing career slots',()=>{
 assert.equal(Object.values(CAPS).reduce((a,b)=>a+b),606);
 assert.equal(Object.values(PREVIEW_CAPS).reduce((a,b)=>a+b),618);
 assert.deepEqual(taxonomy.slice(0,5),legacy);
 assert.equal(group.id,'after-graduation');
 assert.equal(group.topics.length,4);
 assert.deepEqual(group.topics.map(pool=>[pool.id,pool.dates.at(0),pool.dates.at(-1),pool.storyIds]),[
  ['week-1','2029-06-02','2029-06-08',['P6-001','P6-002','P6-003']],
  ['week-2','2029-06-09','2029-06-15',['P6-004','P6-005','P6-006']],
  ['week-3','2029-06-16','2029-06-22',['P6-007','P6-008','P6-009']],
  ['week-4','2029-06-23','2029-06-29',['P6-010','P6-011','P6-012']],
 ]);
 assert.equal(validPId('P6-000','P6'),false);
 assert.equal(validPId('P6-013','P6'),false);
 assert.equal(validPId('P6-001','P5'),false);
 assert.throws(()=>validatePStory(fixture(1),{...production,taxonomy:legacy}),/classification:/);
 for(let n=1;n<=12;n++)assert.equal(validatePStory(fixture(n),production).id,fixture(n).id);
});

test('P6 refuses unknown, wrong-week or ordinary class scheduling and preserves the week-three rest-day restriction',()=>{
 const first=fixture(1), last=fixture(12), rest=fixture(7);
 assert.throws(()=>validatePStory({...first,title:'改名'},production),/approved P6 title/);
 assert.throws(()=>validatePStory({...first,classification:last.classification,trigger:last.trigger},production),/approved week/);
 for(const dates of [[],['2029-06-01'],['2029-06-09'],['2029-06-04','2029-06-04']])
  assert.throws(()=>validatePStory({...first,trigger:{...first.trigger,dates}},production),/trigger.dates/);
 assert.throws(()=>validatePStory({...first,trigger:{...first.trigger,slots:['p1']}},production),/trigger.slots/);
 assert.throws(()=>validatePStory({...first,trigger:{...first.trigger,grades:[3]}},production),/trigger.grades/);
 assert.throws(()=>validatePStory({...rest,trigger:{...rest.trigger,dates:['2029-06-18']}},production),/weekend in week three/);
});

test('all three formal week-four stories share weekday afternoons with no last-day exception',async()=>{
 const approved={poolRef:'week-4',dates:['2029-06-25','2029-06-26','2029-06-27','2029-06-28','2029-06-29'],slots:['afternoon']};
 for(const number of [10,11,12]){
  const story=JSON.parse(await readFile(new URL('../content/events-v1/P/P6/P6-0'+number+'.json',import.meta.url),'utf8'));
  assert.equal(validatePStory(story,production),story);
  assert.deepEqual(story.trigger,approved);
  for(const dates of [['2029-06-29'],['2029-06-28'],['2029-06-23',...approved.dates],['2029-06-24',...approved.dates],['2029-06-22',...approved.dates], [...approved.dates,'2029-06-30']])
   assert.throws(()=>validatePStory({...story,trigger:{...approved,dates}},production),/trigger.dates/);
  for(const slots of [['morning'],['evening'],['afternoon','evening']])
   assert.throws(()=>validatePStory({...story,trigger:{...approved,slots}},production),/trigger.slots/);
 }
});

test('P6 remains linear and has no numeric field, not even a zero delta object',()=>{
 const story=fixture(1);
 for(const teacherDelta of [null,{}, {精神:0,熱忱:0,情緒:0,掌控:0}])
  assert.throws(()=>validatePStory({...story,teacherDelta},production),/never change any values/);
 for(const field of ['options','results','npcDelta','worldEffects'])
  assert.throws(()=>validatePStory({...story,[field]:[]},production),/unknown field/);
 assert.throws(()=>validatePStory({...story,pages:[{...story.pages[0],dayOffset:0}]},production),/P2 only/);
});

test('P6 fixed summer-casual materials, temporary silhouettes, remote-only speakers and teacher monologue',()=>{
 const story=fixture(3);
 story.participants={graduate:actor};
 story.pages.push({speaker:'graduate',presentation:'chat',text:'【測試】老師，我在家裡。'});
 assert.equal(validatePStory(story,production),story);
 assert.equal(projectPPage(story,0).sceneView.speaker,'老師（獨白）');
 assert.deepEqual(projectPPage(story,1).sceneView.cast,[]);
 assert.throws(()=>validatePStory({...story,pages:[story.pages[0],{...story.pages[1],enter:['graduate']}]},production),/remote P6 speaker/);
 story.pages.push({speaker:'graduate',presentation:'dialogue',enter:['graduate'],text:'【測試】我現在到門口了。'});
 assert.equal(validatePStory(story,production),story);
 assert.equal(projectPPage(story,2).sceneView.cast[0].cell,'graduation-trip-1');
 for(const art of [{kind:'student',id:'student-001',wear:'uniform-summer'},
  {...actor.art,cell:'field-trip-1'}])
  assert.throws(()=>validatePStory({...story,participants:{graduate:{...actor,art}}},production),/casual/);
 assert.throws(()=>validatePStory({...story,participants:{...story.participants,teacherColleague:{
  ref:'person:colleague',label:'測試同事',art:{kind:'silhouette',id:'adult-female-01'}
 }}},production),/must not claim a permanent identity/);
 assert.throws(()=>validatePStory({...story,pages:[{...story.pages[0],speaker:'graduate'}]},production),/only teacher monologue/);
});

test('synthetic P6 proof/index round trip uses the same projector and never approves release',async()=>{
 const story={...fixture(1),id:'test:p6:stage-a-probe',title:'【合成測試】P6 測試'};
 validatePStory(story,studio);
 const raw=Buffer.from(JSON.stringify(story)+'\n'), digest=sha256(raw);
 const actualPages=projectPStoryEvidence(story,projectPPage);
 const pages=[{page:1,textSha256:pTextSha256(story.pages[0].text),background:'school-gate',light:'dusk',dayOffset:0,
  present:[],enter:[],exit:[],silent:[],remote:[],mentioned:[],crowds:[],reason:'合成測試：僅有導師獨白',assessment:'confirmed'}];
 const evidence={kind:'teacher-hell-p-person-evidence',version:1,mode:'synthetic-test',storyId:story.id,storySha256:digest,
  reviews:['synthetic-review-1','synthetic-review-2'].map(reviewerId=>({reviewerId,method:'independent-prose-read',identities:{},pages})),
  actualPages,issues:[]};
 const checked=validatePStoryEvidence(story,{mode:studio.mode,storySha256:digest,evidence,projectPage:projectPPage});
 assert.equal(checked.status,'synthetic-verified');
 assert.equal(checked.eligibleForReleaseRequest,false);
 assert.throws(()=>validatePStoryEvidence(story,{mode:studio.mode,storySha256:'f'.repeat(64),evidence,projectPage:projectPPage}),/stale/);
 const released=await preparePRelease([{bytes:raw,evidence}],{
  mode:studio.mode,taxonomy,backgroundGroups:BACKGROUND_GROUPS,projectPage:projectPPage,
  sourceCommit:'a'.repeat(40),backgroundCommit:'b'.repeat(40),assetCommit:'c'.repeat(40)
 });
 const [row]=released.manifest.stories;
 assert.equal(row.id,story.id);
 assert.equal(row.sha256,digest);
 assert.deepEqual(released.files.get(row.file),raw);
 assert.equal(released.audits[0].eligibleForReleaseRequest,false);
});

test('the isolated V1 exporter propagates P6 only when explicitly selected',async()=>{
 const tmp=await mkdtemp(join(tmpdir(),'p6-v1-test-'));
 try{
  const source=join(tmp,'fixtures.json');
  const story={...fixture(1),id:'test:p6:v1-export-probe',title:'【合成測試】P6 測試'};
  await writeFile(source,JSON.stringify({purpose:'synthetic-test',stories:[story]}));
  const opts={sourceCommit:'1'.repeat(40),mode:'synthetic-test',source};
  await assert.rejects(prepareV1P(opts),/classification:/);
  const exported=await prepareV1P({...opts,categories:['P6'],previewP6Weeks:1});
  assert.equal(exported.manifest.groups.at(-1).category,'P6');
  assert.equal(exported.manifest.stories[0].id,story.id);
  assert.equal(exported.audits[0].eligibleForReleaseRequest,false);
 }finally{await rm(tmp,{recursive:true,force:true});}
});
