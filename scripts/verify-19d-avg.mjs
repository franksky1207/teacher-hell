/** Technical replay using the actual production adapters; no saved test outcomes. */
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {STORY_EXPRESSIONS,STORY_ADULT_POSES} from '../src/runtime/story-performance.js';
import {MUSIC_KEYS} from '../src/runtime/story-music.js';
import {loadTGCareerAvg,projectTGCareerAvg,tgCareerPresentationKey} from '../web/tg-career-view.js';
import {loadPCareerStory,projectPCareerStory} from '../web/p-career-view.js';
import {renderStoryView} from '../web/story-view.js';
import {sceneImageUrls} from '../web/scene-context.js';
import {fullSheetAssetUrl} from '../web/full-sheet-preview.js';
import {npcSilhouetteAssetUrl} from '../web/npc-silhouette-preview.js';

const base=new URL('../',import.meta.url);
const fetcher=async url=>{const path=new URL(url);path.search='';return new Response(await readFile(path));};
const fixture=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'19D-technical-replay'});
const n=fixture.numeric.evolution.world;
const pools={student:n.classroom.studentIds,caregiver:Object.values(n.people).filter(p=>p.kind==='caregiver').map(p=>p.id)};
const count={T:0,G:0,P:0,TResults:0,GResults:0,TGPages:0,PPages:0};
const formats=new Set(),images=new Set(),artRefs=new Set(),portraitFiles=new Set(),backgroundWarnings=new Set(),unknownTokens=new Set();
const errors=[];
function bind(meta){
 const next={student:0,caregiver:0};
 return Object.fromEntries(TG_ACTIVE_QUALIFICATIONS[meta.id].roles.map(r=>[r.key,r.kind==='player'?fixture.identity.playerId:
  r.kind==='npc'?`tg-local:${meta.id}:${r.key}`:pools[r.kind][next[r.kind]++]]));
}
function checkPage(view,entry,story){
 assert.ok(view.page.text.trim());
 formats.add(view.page.presentation);
 if(/\{\{\s*\w+\.(?:name|subject)\s*\}\}/.test(view.page.text))unknownTokens.add(story);
 assert.ok(view.sceneView.cast.length<=2);
 for(const actor of view.sceneView.cast){
  assert.ok(STORY_EXPRESSIONS.includes(actor.expression));
  if(actor.pose)assert.ok(STORY_ADULT_POSES.includes(actor.pose));
  if(actor.artId){
   artRefs.add(actor.artId);
   portraitFiles.add(/^student-/.test(actor.artId)?fullSheetAssetUrl(actor.artId,actor.wear,base.href):npcSilhouetteAssetUrl(actor.artId,base.href,'formal'));
  }
 }
 if(entry)for(const img of Object.values(sceneImageUrls(entry,base.href)))images.add(img);
 assert.match(renderStoryView(view),/story-view/);
}
for(const meta of TG_CAREER_CATALOG){
 try{
  const date=meta.window?.dates[0]??'2026-11-09',slotId='p2';
  const world={...fixture,position:{...fixture.position,date,slotId}};
  const carrier={date,slotId,storyId:meta.id,type:meta.type,sourceSha256:meta.sha256,bindings:bind(meta)};
  const program=await loadTGCareerAvg(base,carrier,{fetcher});
  for(let page=0;page<program.pages.length;page++){
   const {view,entry,music}=projectTGCareerAvg(world,program,carrier,{page});
   assert.ok(MUSIC_KEYS.has(music));
   assert.equal(view.choices.length,page===program.pages.length-1?4:0);
   checkPage(view,entry,meta.id);count.TGPages++;
  }
  for(const [index,group] of program.resultPages.entries()){
   const optionId=meta.type==='G'?'ABCD'[index]:'ABCD'.split('').find(id=>program.detail.matrix[id][index]>0);
   assert.ok(optionId);
   for(let page=0;page<group.length;page++){
    const {view,entry}=projectTGCareerAvg(world,program,carrier,{page},{
     optionId,resultId:'R'+(index+1),reservationKey:tgCareerPresentationKey(world,carrier)
    });
    assert.equal(view.choices.length,0);
    checkPage(view,entry,meta.id);count.TGPages++;
   }
   count[meta.type+'Results']++;
  }
  count[meta.type]++;
 }catch(e){errors.push([meta.id,e.message]);}
}
for(const meta of P_CAREER_STORIES){
 try{
  const story=await loadPCareerStory(base,meta,{fetcher});
  let j=0;
  const bindings=Object.fromEntries(Object.entries(story.participants??{}).filter(([,p])=>p.art.kind==='student').map(([key])=>[key,pools.student[j++]]));
  const date=story.trigger?.dates?.[0]??'2026-11-09',slotId=meta.trigger.slots?.[0]??'morning';
  const world={...fixture,position:{...fixture.position,date,slotId}};
  for(let page=0;page<story.pages.length;page++){
   const {view,scene}=projectPCareerStory(world,story,{storyId:meta.id,bindings,page,pageCount:meta.pageCount,slotId});
   assert.equal(view.choices,undefined);
   if(scene.warning)backgroundWarnings.add(meta.id);
   checkPage(view,scene.entry,meta.id);count.PPages++;
  }
  count.P++;
 }catch(e){errors.push([meta.id,e.message]);}
}
for(const img of [...images,...portraitFiles]){
 const url=new URL(img);url.search='';await access(url);
}
for(const key of MUSIC_KEYS)await access(new URL('web/assets/music/'+key+'.ogg',base));
console.log(JSON.stringify({count,errors,formats:[...formats].sort(),images:images.size,portraitFiles:portraitFiles.size,artRefs:[...artRefs].sort(),pBackgroundWarnings:[...backgroundWarnings],unknownTokens:[...unknownTokens]},null,2));
assert.equal(errors.length,0,'Some official manuscripts were not loadable through the career adapters');
assert.deepEqual([count.T,count.G,count.P,count.TResults,count.GResults],[648,1752,606,5184,7008]);
