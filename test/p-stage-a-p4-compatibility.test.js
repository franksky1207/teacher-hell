import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { calendarDay } from '../src/calendar/calendar.js';
import { catalogFromGroups } from '../scripts/p-event-pilot/contract.mjs';
import { CAPS, planTaxonomy, p4PoolForDate } from '../scripts/p-event-stage-a/taxonomy.mjs';
import { validatePStory, sha256 } from '../scripts/p-event-stage-a/contract.mjs';
import { inputsFrom, preparePRelease } from '../scripts/p-event-stage-a/release.mjs';
import { validateIncrement } from '../scripts/p-event-stage-a/pages-plan.mjs';
import { BACKGROUND_GROUPS } from '../web/background-scenes.js';
import { loadPRelease, loadPStory, storyFile, validatePIndex } from '../web/p-story-library.js';
import { projectPPage } from '../web/p-story-avg.js';
import { projectPReader } from '../story-reader/p-reader.js';

const taxonomy=planTaxonomy();
const p4=taxonomy.find(group=>group.category==='P4');
const ctx={taxonomy,backgrounds:catalogFromGroups(BACKGROUND_GROUPS),mode:'production'};
function fixture(id,g,t){
  const marker='【僅供合成測試，不是正式 P4 故事】';
  return {kind:'teacher-hell-p-story',version:1,id,category:'P4',classification:{groupId:g.id,topicId:t.id},
    title:marker,trigger:{poolRef:t.id,grades:t.grades,slots:['morning']},
    teacherDelta:{精神:1,熱忱:1,情緒:-1,掌控:-1},
    pages:[{text:marker,background:'school-classroom',light:'day'}]};
}
function loadResource(file){return JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));}

test('all 80 mapped dates have exact grade/pool membership and six parent mornings',()=>{
  const counts=[0,0,0], seen=new Set();
  let parentDays=0;
  for(const [i,g] of p4.groups.entries())for(const t of g.topics)for(const date of t.dates){
    assert.ok(!seen.has(date),date);
    seen.add(date);counts[i]++;
    for(const grade of [1,2,3])assert.deepEqual(p4PoolForDate(taxonomy,date,grade),grade===i+1?{groupId:g.id,topicId:t.id}:null);
    if(t.id==='parents'){
      parentDays++;
      const day=calendarDay(date,i+1), a=day.activities.find(x=>x.kind==='parents');
      assert.deepEqual(a.slots,['morning']);
      assert.deepEqual(day.slots.filter(s=>s.activityIds.includes(a.id)).map(s=>s.id),['morning']);
    }
  }
  assert.deepEqual(counts,[16,16,48]);
  assert.equal(seen.size,80);
  assert.equal(parentDays,6);
  assert.deepEqual(p4.groups.at(-1).topics.filter(t=>t.id.startsWith('formal-gsat-day')).map(t=>t.dates),
    [['2029-01-20'],['2029-01-21'],['2029-01-22']]);
});

test('all 111 synthetic inputs validate against their ID pool and reject every other pool',()=>{
  const pools=p4.groups.flatMap(g=>g.topics.map(t=>({g,t})));
  assert.equal(pools.length,17);
  let passed=0,rejected=0;
  for(const {g,t} of pools)for(const id of t.storyIds){
    assert.equal(validatePStory(fixture(id,g,t),ctx).id,id);
    passed++;
    for(const other of pools)if(other.t!==t){
      assert.throws(()=>validatePStory(fixture(id,other.g,other.t),ctx),/approved summary pool/);
      rejected++;
    }
  }
  assert.deepEqual([passed,rejected],[111,1776]);
});

test('parents require one declared calendar morning slot and daytime staging',()=>{
  for(const g of p4.groups){
    const t=g.topics.find(x=>x.id==='parents'), story=fixture(t.storyIds[0],g,t);
    assert.equal(validatePStory(story,ctx),story);
    for(const bad of [undefined,[],['early'],['p1'],['lunch'],['afternoon'],['morning','afternoon']]){
      const copy=structuredClone(story);
      if(bad===undefined)delete copy.trigger.slots;
      else copy.trigger.slots=bad;
      assert.throws(()=>validatePStory(copy,ctx),/parent day morning only/);
    }
    story.pages[0].light='night';
    assert.throws(()=>validatePStory(story,ctx),/P4 daytime only/);
  }
});

test('the real compiler exports all 111 P4 slots in a synthetic-only namespace',async()=>{
  const fixtures=p4.groups.flatMap(g=>g.topics.flatMap(t=>t.storyIds.map(id=>fixture('test:p4:qa-'+id.slice(3),g,t))));
  const result=await preparePRelease(fixtures.map(story=>({bytes:Buffer.from(JSON.stringify(story))})),{
    mode:'synthetic-test',sourceCommit:'1'.repeat(40),backgroundCommit:'2'.repeat(40),assetCommit:'3'.repeat(40),
    taxonomy,backgroundGroups:BACKGROUND_GROUPS,projectPage:projectPPage
  });
  assert.equal(result.manifest.stories.length,111);
  assert.equal(result.files.size,112);
  assert.equal(result.manifest.stories.at(-1).id,'test:p4:qa-111');
  assert.ok(result.audits.every(x=>x.isolatedPlayable&&!x.eligibleForReleaseRequest));
});

test('P4-111 reaches the shared AVG and story reader loader and Pages needs all 111',async()=>{
  const marker=p4.groups.flatMap(g=>g.topics.map(t=>({g,t}))).find(({t})=>t.storyIds.includes('P4-111'));
  const story=fixture('P4-111',marker.g,marker.t), bytes=Buffer.from(JSON.stringify(story));
  const digest=sha256(bytes), file=storyFile(story.id,digest);
  const row={id:story.id,category:'P4',groupId:marker.g.id,topicId:marker.t.id,title:story.title,sha256:digest,file};
  const fields={kind:'teacher-hell-p-release',version:1,mode:'production',sourceCommit:'1'.repeat(40),
    backgroundCommit:'2'.repeat(40),assetCommit:'3'.repeat(40),groups:taxonomy};
  // These synthetic index rows exist only in memory; no production file or evidence is generated.
  const rows=taxonomy.flatMap(({category,groups})=>{
    const themes=groups.flatMap(g=>g.topics.map(t=>({g,t})));
    if(category==='P4')return themes.flatMap(({g,t})=>t.storyIds.map(id=>id===row.id?row:
      {...row,id,groupId:g.id,topicId:t.id,file:storyFile(id,digest)}));
    const [{g,t}]=themes;
    return Array.from({length:CAPS[category]},(_,i)=>{
      const id=category+'-'+String(i+1).padStart(3,'0');
      return {...row,id,category,groupId:g.id,topicId:t.id,file:storyFile(id,digest)};
    });
  });
  const payload={...fields,stories:rows};
  const index={...payload,releaseId:sha256(JSON.stringify(payload))};
  assert.equal(validatePIndex(index).stories.length,606);
  validateIncrement(null,index,new Set(Object.keys(CAPS)));
  const incomplete={...index,stories:index.stories.filter(r=>r.category!=='P4'||Number(r.id.slice(3))<=80)};
  assert.throws(()=>validateIncrement(null,incomplete,new Set(Object.keys(CAPS))),/incomplete: P4/);
  const invalid={...row,id:'P4-112',file:storyFile('P4-112',digest)};
  assert.throws(()=>validatePIndex({...index,stories:[invalid]}),/索引項目/);
  const fetcher=async url=>new Response(url.pathname.endsWith('/index.json')?JSON.stringify(index):
    url.pathname.endsWith('/'+file)?bytes:null,{status:url.pathname.endsWith('/index.json')||url.pathname.endsWith('/'+file)?200:404});
  const release=await loadPRelease('http://127.0.0.1:9771/stories/p-data/',{fetcher});
  const loaded=await loadPStory(release,row);
  assert.deepEqual(loaded,story);
  assert.equal(projectPPage(loaded,0).page.text,story.pages[0].text);
  assert.equal(projectPReader(loaded).pages[0].text,story.pages[0].text);
});

test('three official zero-event resources total 504 lines / 14 pools; actual exporter stays fail-closed',async()=>{
  const tg=loadResource('../web/assets/zero-tg-day-lines.json');
  const p1=loadResource('../content/events-v1/P/P1/零事件旁白.json');
  const p4lines=loadResource('../content/events-v1/P/P4/零事件旁白.json');
  const counts=[tg,p1,p4lines].map(x=>[x.pools.length,x.pools.reduce((sum,p)=>{
    assert.equal(p.lineCount,p.lines.length);
    assert.ok(p.lines.every(line=>typeof line==='string'&&line.trim()));
    return sum+p.lines.length;
  },0)]);
  assert.deepEqual(counts,[[1,100],[1,300],[12,104]]);
  const root=await mkdtemp(resolve(tmpdir(),'p4-sidecar-test-'));
  try {
    for(const cat of ['P1','P2','P4'])await mkdir(resolve(root,cat));
    for(const [cat,lines] of [['P1',p1],['P4',p4lines]])await writeFile(resolve(root,cat,'零事件旁白.json'),JSON.stringify(lines));
    assert.deepEqual(await inputsFrom(root,'production',['P1','P4']),[]);
    await writeFile(resolve(root,'P4','unplanned.json'),'{}');
    await assert.rejects(inputsFrom(root,'production',['P4']),/unexpected JSON source.*unplanned/);
    await rm(resolve(root,'P4','unplanned.json'));
    await mkdir(resolve(root,'P4','P4-111.json'));
    await assert.rejects(inputsFrom(root,'production',['P4']),/regular file/);
    await writeFile(resolve(root,'P2','零事件旁白.json'),'{}');
    await assert.rejects(inputsFrom(root,'production',['P2']),/unexpected JSON source/);
  } finally { await rm(root,{recursive:true,force:true}); }
});
