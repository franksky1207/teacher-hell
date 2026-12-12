/**
 * Run from the repository root with a local gh-pages commit as the sole argument.
 * The story and media baselines must match that revision. The career renderer
 * comes from the working tree. No network, deployment, world advances or saves.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync as read} from 'node:fs';
import {TG_CAREER_CATALOG as tg} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS as active} from '../src/runtime/tg-eligibility.js';
import {allowsTgReviewDay,allowsTgStoryPeriod} from '../src/runtime/tg-qualification-context.js';
import {loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';
import {P_CAREER_STORIES as p} from '../src/runtime/p-career-catalog.generated.js';
import {P6_CAREER_STORIES as p6} from '../src/runtime/p6-career-catalog.generated.js';
import {pDay,pCandidates} from '../src/runtime/p-career.js';
import {p6Week} from '../src/runtime/p6-career.js';
import {calendarDay,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {datesBetween} from '../src/calendar/civil.js';
import {seasonForDate} from '../src/calendar/season.js';
import {registerMedia} from './player-catalogs.mjs';
import {calibrationEntry,calibratedPortraitLayout} from '../web/student-portrait-calibration.js';
import {STUDENT_ART_IDS,STUDENT_ART_OUTFITS,fullSheetAssetUrl} from '../web/full-sheet-preview.js';
import {projectPPage} from '../web/p-story-avg.js';
import {projectPCareerStory} from '../web/p-career-view.js';

const pages=process.argv[2];
assert.match(pages??'',/^[a-f0-9]{40}$/,'Supply the full gh-pages SHA');
const git=(...args)=>execFileSync('git',args,{maxBuffer:32*1024*1024});
const show=path=>git('show',pages+':'+path);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const files=new Map(git('-c','core.quotePath=false','ls-tree','-r',pages).toString().trim().split('\n').map(line=>{
 const [record,path]=line.split('\t');
 return [path,record.split(' ')[2]];
}));
const common=JSON.parse(show('three-page-release.json'));
const list=JSON.parse(show('preview/player-resources-'+common.releaseId.slice(0,16)+'.json'));
assert.equal(list.releaseId,common.releaseId);
const rows=new Map(list.files.map(r=>[r.path,r]));
assert.equal(rows.size,list.files.length);
function index(path,expected){
 const bytes=show(path);
 assert.equal(sha(bytes),expected,path);
 assert.equal(sha(bytes),rows.get(path)?.sha256,path);
 return JSON.parse(bytes);
}
const base=index('stories/data/index.json',common.tgBaseIndexSHA256);
const delta=index('stories/formal-data/index.json',common.tgIndexSHA256);
const pi=index('stories/p-data/index.json',common.pIndexSHA256);
const summaries=base.stories.map(x=>delta.overrides[x.storyId]??x);
const byId=new Map(tg.map(x=>[x.id,x]));
const pRows=new Map([...p,...p6].map(x=>[x.id,x]));
assert.equal(delta.baseIndexSHA256,common.tgBaseIndexSHA256);
assert.equal(sha(JSON.stringify(summaries)),delta.catalogRecordsSHA256);
assert.equal(sha(JSON.stringify(summaries.map(x=>[x.storyId,byId.get(x.storyId).sha256]))),delta.catalogPinsSHA256);
assert.equal(delta.catalogPinsSHA256,common.tgCatalogPinsSHA256);
assert.equal(pi.releaseId,common.pReleaseId);
for(const r of [delta,pi,list])assert.equal(r.sourceCommit,common.sourceCommit);
assert.deepEqual([byId.size,pRows.size,new Set(summaries.map(x=>x.storyId)).size,new Set(pi.stories.map(x=>x.id)).size],[2400,618,2400,618]);

function verifyDependency(parent,path,bytes,hash=sha(bytes)){
 const row=rows.get(path);
 assert.equal(row?.sha256,hash,path);
 assert.equal(row.size,bytes.length,path);
 assert.equal(hash,sha(bytes),path);
 assert.equal(blob(bytes),files.get(path),path);
 assert(rows.get(parent)?.dependencies.includes(path),parent+' => '+path);
}
for(const story of tg){
 const bytes=read(story.sourcePath);
 verifyDependency('stories/formal-data/index.json','preview/'+story.sourcePath,bytes,story.sha256);
 await loadTgCareerResultSource({storyId:story.id,type:story.type,sourceSha256:story.sha256},()=>bytes);
}
const stories=new Map();
let pPages=0,p6Pages=0;
for(const {id,category,file,sha256} of pi.stories){
 const path='content/events-v1/P/'+category+'/'+id+'.json';
 const bytes=read(path),row=pRows.get(id),story=JSON.parse(bytes);
 assert.equal(row.sha256,sha256,id);
 assert.equal(row.pageCount,story.pages.length,id);
 assert.deepEqual(story.trigger,row.trigger,id);
 verifyDependency('stories/p-data/index.json','preview/'+path,bytes,sha256);
 verifyDependency('stories/p-data/index.json','stories/p-data/'+file,bytes,sha256);
 if(category==='P6'){
  assert(row.trigger.dates.length&&row.trigger.dates.every(d=>p6Week(d)===row.trigger.poolRef),id);
  p6Pages+=story.pages.length;
 }
 stories.set(id,story);
 pPages+=story.pages.length;
 for(const [page] of story.pages.entries())for(const slotId of story.trigger.slots??[undefined]){
  const {scene}=projectPPage(story,page,{slotId});
  assert(!scene.warning,id+' '+page+' '+scene.warning);
 }
}
const media={};
registerMedia((module,paths)=>{
 const parent=[...rows.keys()].find(k=>k.replace(/\.r-[a-f0-9]{16}/,'')==='preview/'+module);
 for(const path of paths)verifyDependency(parent,path,read(path.slice('preview/'.length)));
},(path,category)=>{
 (media[category]??=new Set()).add(path);
 return path;
});
const calibration=JSON.parse(read('web/portrait-calibration.json'));
for(const id of STUDENT_ART_IDS)for(const [wear] of STUDENT_ART_OUTFITS){
 const body=read(new URL(fullSheetAssetUrl(id,wear,'https://local.invalid/')).pathname.slice(1));
 const entry=calibrationEntry(calibration,id,wear);
 const png={width:body.readUInt32BE(16),height:body.readUInt32BE(20)};
 assert.equal(entry.sha256,sha(body).slice(0,16),id+' '+wear);
 assert(calibratedPortraitLayout(png,entry),id+' '+wear);
}

// Test the wardrobe of actual student casts against the activity rules in docs/07.
// The roster supplies presentation identities only. No world operations occur.
const students=Array.from({length:40},(_,i)=>'person-'+(i+1));
const registry={homeClassId:'home',cohorts:[{classId:'home',initialStudentIds:students}],
 profiles:Object.fromEntries(students.map((id,i)=>[id,{displayName:'同學'+(i+1)}]))};
const plan={startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION};
const onstage=new Set(),mismatches=[];
let pairs=0,visiblePairs=0,frames=0;
function checkWardrobe(day,calendar,{story:{id},slots,roles}){
 const {date}=day;
 const kinds=calendar.activities.map(a=>a.kind);
 const trip=kinds.find(k=>k==='field-trip'||k.startsWith('graduation-trip-'));
 const cell=trip==='field-trip'?(day.grade===2?'grade2-autumn-trip':date.slice(5,7)<'08'?'grade1-spring-trip':'grade1-autumn-trip'):trip??null;
 const sports=kinds.some(k=>['anniversary','sports','fair'].includes(k))||
  (!kinds.some(k=>['teachers-day','halloween','christmas','graduation','parents'].includes(k))&&[2,4].includes(calendar.weekday));
 const wear=trip?'casual':(sports?'sports-':'uniform-')+seasonForDate(date);
 pairs++;
 const story=stories.get(id),startSlot=slots[0];
 const slotId=startSlot==='lunch'&&day.interlude?day.interlude.beforeSlot:startSlot;
 const world={position:{date,slotId},extensions:{'teacher-hell/world':{plan}},numeric:{evolution:{world:{registry}}}};
 const bindings=Object.fromEntries(roles.map((role,i)=>[role,students[i]]));
 let visible=false,bad;
 for(const [page] of story.pages.entries()){
  const {view}=projectPCareerStory(world,story,{storyId:id,page,pageCount:story.pages.length,startSlot,bindings});
  for(const actor of view.sceneView.cast){
   if(actor.kind!=='student')continue;
   visible=true;frames++;onstage.add(id);
   if(actor.wear!==wear||actor.cell!==cell)bad??={date,id,slotId,page,wear,cell,actual:[actor.wear,actor.cell]};
  }
 }
 if(visible)visiblePairs++;
 if(bad)mismatches.push(bad);
}

// Static calendar intersections only. Neither the current roster nor the actual
// published academic and admissions facts are inferred from a calendar entry.
const days=[],ps=new Set(),counts={};
for(const date of datesBetween('2026-07-20','2029-06-29')){
 const day=pDay(date),cat=day.category;
 const calendar=calendarDay(date,day.grade,SENIOR_CALENDAR_VERSION);
 counts[cat]=(counts[cat]??0)+1;
 if(cat==='TG'){
  if(['school','summer-camp','winter-camp'].includes(calendar.kind)&&!calendar.exam&&!calendar.holiday.length&&!calendar.activities.length)
   days.push({date,grade:day.grade,kind:calendar.kind,slots:calendar.slots});
 }else if(cat.startsWith('P')&&(cat!=='P2'||day.window.first===date)){
  for(const option of pCandidates(day,p,[],students)){
   ps.add(option.story.id);
   if(cat==='P4'||cat==='P5')checkWardrobe(day,calendar,option);
  }
 }
}
assert.equal(ps.size,606);
for(const a of tg){
 const q=active[a.id];
 assert.equal(q.sha256,a.sha256,a.id);
 assert(q.roles.length&&q.periods?.length,a.id);
 assert(days.some(d=>(a.type==='G'||a.window.dates.includes(d.date)&&a.window.grade===d.grade&&(a.window.phaseConfirmed||q.phaseReviewed))
  &&q.dayKinds.includes(d.kind)&&(!q.grades||q.grades.includes(d.grade))&&(!q.dates||q.dates.includes(d.date))
  &&allowsTgReviewDay(d,q.dayRequirements)&&d.slots.some(s=>allowsTgStoryPeriod(s,q.periods))),a.id+' has no time carrier');
}
console.log(JSON.stringify({pages,source:common.sourceCommit,release:common.releaseId,counts,tgDays:days.length,
 tg:tg.length,p:ps.size,p6:p6.length,pPages,p6Pages,media:Object.fromEntries(Object.entries(media).map(([k,v])=>[k,v.size])),
 wardrobe:{onstage:onstage.size,pairs,visiblePairs,frames,failedPairs:mismatches.length,
 failedStories:new Set(mismatches.map(m=>m.id)).size,mismatches}},null,2));
assert.deepEqual([onstage.size,pairs,visiblePairs,frames],[162,1026,680,7062]);
if(mismatches.length)process.exitCode=1;
