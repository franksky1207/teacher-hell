import assert from 'node:assert/strict';
import {pNarrationPaths} from './player-dependencies.mjs';
import {BACKGROUND_ENTRIES,backgroundUrl} from '../web/background-scenes.js';
import {STUDENT_ART_IDS,STUDENT_ART_OUTFITS,fullSheetAssetUrl} from '../web/full-sheet-preview.js';
import {NPC_SILHOUETTE_IDS,npcSilhouetteAssetUrl} from '../web/npc-silhouette-preview.js';
import {portraitCalibrationUrl} from '../web/student-portrait-calibration.js';
import {MUSIC_KEYS} from '../src/runtime/story-music.js';

export function registerMedia(register,asset,{
 students=STUDENT_ART_IDS,music=MUSIC_KEYS,scenes=BACKGROUND_ENTRIES
}={}){
 // Resolve the same URL builders as the runtime. Query strings are cache keys.
 const base='https://local.invalid/preview/';
 const pathOf=url=>decodeURIComponent(new URL(url).pathname.slice(1));
 register('web/full-sheet-preview.js',students.flatMap(id=>STUDENT_ART_OUTFITS.map(([wear])=>
  asset(pathOf(fullSheetAssetUrl(id,wear,base)),'student'))));
 register('web/npc-silhouette-preview.js',NPC_SILHOUETTE_IDS.map(({id})=>asset(pathOf(npcSilhouetteAssetUrl(id,base)),'npc')));
 register('web/student-portrait-calibration.js',[asset(pathOf(portraitCalibrationUrl(base)),'calibration')]);
 register('web/music-player.js',[...music].map(key=>asset('preview/web/assets/music/'+key+'.ogg','music')));
 const gates=[];
 for(const variant of ['mobile','desktop']){
  const backgrounds=scenes.map(e=>asset(pathOf(backgroundUrl(e,variant,base)),'background',undefined,variant));
  register('web/background-scenes.js',backgrounds);
  gates.push('preview/web/assets/backgrounds/'+variant+'/school-gate-day.webp');
 }
 register('web/game.js',gates);
 register('web/career-guide.js',gates);
}

export function registerStories({asset,register,rows,contract,records,delta,digest,common,tg,pi,pIndex}){
 const catalog=new Map(contract.stories.map(r=>[r.id,r]));
 assert.equal(catalog.size,contract.stories.length);
 const lookup=id=>{
  const row=catalog.get(id);
  assert(row,'Missing or duplicate story '+id);
  return row;
 };
 const original=id=>{
  const row=lookup(id);
  catalog.delete(id);
  return asset('preview/'+row.path,row.kind[0],row.sha256);
 };
 const resolved=records.map(r=>delta.overrides[r.storyId]??r);
 assert.equal(digest(JSON.stringify(resolved)),delta.catalogRecordsSHA256);
 assert.equal(digest(JSON.stringify(resolved.map(r=>[r.storyId,lookup(r.storyId).sha256]))),common.tgCatalogPinsSHA256);
 rows.get(tg).dependencies.push(...resolved.map(r=>original(r.storyId)));
 register('web/progress-worker.js',[tg]);
 register('web/tg-career-view.js',[tg,asset('preview/web/assets/zero-tg-day-lines.json','narration')]);
 for(const {id,file,sha256} of pIndex.stories){
  assert.equal(file,'story/'+id+'.'+sha256+'.json');
  assert.equal(sha256,lookup(id).sha256);
  rows.get(pi).dependencies.push(original(id),asset('stories/p-data/'+file,'P-detail',sha256));
 }
 assert.deepEqual([...catalog.keys()],[],'Unindexed stories: '+[...catalog.keys()].join(', '));
 register('web/p-career-view.js',[pi,...pNarrationPaths.map(p=>asset('preview/'+p,'narration'))]);
}
