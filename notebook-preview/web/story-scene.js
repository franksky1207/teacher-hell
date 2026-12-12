/** Phase 13-D: visual placeholders sourced from the current legal story page. */
import {storyCostume,stableAdultArt,adultPoseForExpression,isMatureAlumnus,ADULT_POSES} from './story-art-context.js';
import {STORY_EXPRESSIONS,replayStoryPerformance} from "../../preview/src/runtime/story-performance.js";
import {STORY_SCENE_LOCATIONS} from "../../preview/src/runtime/story-scenes.js";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const positions=new Set(['left','right','center']);
const expressions=new Set(STORY_EXPRESSIONS);
/** Reconstruct expressions from the current stage's visible pages only.
 * Non-speakers retain their last known expression; narration changes neither.
 * Pure page replay restores the same display after previous/next or a reload. */
export function expressionsThroughPage(pages,index){
 if(!Array.isArray(pages))throw new TypeError('Invalid story pages');
 const roles=new Set(pages.slice(0,index+1).flatMap(page=>[...(page.performance?.enter??[]),...(page.cast??[]).map(actor=>actor.role)]));
 const {looks}=replayStoryPerformance(pages,index,roles);
 return new Map([...looks].map(([role,look])=>[role,look.expression??'calm']));
}
// Stable initial cohort order is gender-balanced and independent of the seat list or name.
// New arrivals / other classes are not assigned arbitrary portrait identities.
export function studentArtForActor(registry,id){
 const initial=registry?.cohorts?.find(c=>c.classId===registry.homeClassId)?.initialStudentIds;
 if(!Array.isArray(initial)||initial.length!==40)return null;
 const index=initial.indexOf(id);
 if(index>=0)return 'student-'+String(registry.profiles?.[id]?.appearance?.portraitIndex??index+1).padStart(3,'0');
 // Dedicated transfer art 041–044: only the known home-class transfer cohort.
 // Do not assign a random portrait to an unrelated class or unintroduced NPC.
 const transferIds=(registry.enrollments??[]).filter(e=>e.classId===registry.homeClassId&&
  !initial.includes(e.personId)).map(e=>e.personId);
 const unique=[...new Set(transferIds)];
 const transferIndex=unique.indexOf(id);
 const persistent=registry.profiles?.[id]?.appearance?.portraitIndex;
 if(transferIndex>=0&&persistent>=41&&persistent<=44)return 'student-'+String(persistent).padStart(3,'0');
 return transferIndex<0||transferIndex>=4?null:'student-'+String(transferIndex+41).padStart(3,'0');
}
export function projectStoryScene(world,view,expressionHistory=null){
 const page=view?.page,worldData=world?.numeric?.evolution?.world;
 if(!page||typeof page.text!=='string'||!worldData?.registry||!worldData?.people)throw new TypeError('Invalid story scene');
 const clothes=storyCostume(world);
 const cast=page.presentation==='phone'?[]:(page.cast??[]).filter(entry=>entry.actorId&&entry.actorId!==world.identity.playerId).slice(0,2).map(entry=>{
  const id=entry.actorId,profile=worldData.registry.profiles?.[id];
  const alumnus=worldData.people[id]?.kind==='student'&&isMatureAlumnus(world,id);
  const student=worldData.people[id]?.kind==='student'&&!alumnus;
  return {name:typeof profile?.displayName==='string'&&profile.displayName.trim()?profile.displayName:student?'學生':'對話人物',
   kind:student?'student':'adult',position:positions.has(entry.position)?entry.position:'center',
   expression:expressionHistory instanceof Map&&expressionHistory.has(entry.role)?expressionHistory.get(entry.role):expressions.has(entry.expression)?entry.expression:'calm',
   tone:student&&Number.isSafeInteger(profile?.appearance?.variant)?profile.appearance.variant%6:0,
   artId:student?studentArtForActor(worldData.registry,id):profile?stableAdultArt(id,profile,alumnus?'young':'adult'):null,
   wear:student?clothes.wear:null,cell:student?clothes.cell:null,
   pose:entry.pose,speaking:id===page.speaker,id};
 });
 const castActor=Array.isArray(page.cast)?page.cast.find(a=>a.actorId===page.speaker):null;
 const knownProfile=castActor?worldData.registry.profiles?.[castActor.actorId]:null;
 const knownName=typeof knownProfile?.displayName==='string'&&knownProfile.displayName.trim()?knownProfile.displayName:null;
 const speaker=page.speaker===null?'旁白':page.speaker===world.identity.playerId?'老師':cast.find(a=>a.id===page.speaker)?.name??knownName??(page.presentation==='phone'?'通話':'對話');
 return {label:(Object.hasOwn(STORY_SCENE_LOCATIONS,page.scene)?STORY_SCENE_LOCATIONS[page.scene].label:null)??'目前場景',cast,speaker};
}
export function renderStoryScene(scene){
 if(!scene||!Array.isArray(scene.cast)||scene.cast.length>2)throw new TypeError('Invalid scene cast');
 const actors=scene.cast.map(a=>{
  const kind=a.kind==='student'?'student':'adult',pos=positions.has(a.position)?a.position:'center',exp=expressions.has(a.expression)?a.expression:'calm',tone=Number.isInteger(a.tone)&&a.tone>=0&&a.tone<6?a.tone:0;
  const studentSheet=kind==='student'&&/^student-0(?:[0-3][0-9]|4[0-4])$/.test(a.artId??'');
  const youthSheet=kind==='student'&&/^adult-young-(?:male|female)-0[1-3]$/.test(a.artId??'');
  const adultSheet=kind==='adult'&&/^adult-(?:(?:young|senior)-)?(?:male|female)-0[1-3]$/.test(a.artId??'');
  const artId=(studentSheet||youthSheet||adultSheet)?a.artId:null;
  return `<div class="story-actor story-actor--${kind} story-actor--${pos} story-actor--tone-${tone} story-actor--${scene.speaker==='旁白'?'narration':a.speaking?'speaking':'listening'}${artId?' story-actor--illustrated':''}" data-expression="${exp}" aria-label="${esc(a.name)}"><div class="story-actor-shape" aria-hidden="true"><div class="story-actor-head"><i class="story-actor-face"></i></div><div class="story-actor-body"></div></div>${artId?studentSheet?`<canvas class="story-portrait-canvas" data-story-portrait="${artId}" data-expression="${exp}" data-story-wear="${esc(a.wear??'uniform-summer')}" data-story-cell="${esc(a.cell??'')}" width="1152" height="1152" aria-hidden="true"></canvas>`:`<canvas class="story-portrait-canvas" data-story-adult="${artId}" data-adult-pose="${ADULT_POSES.includes(a.pose)?a.pose:adultPoseForExpression(exp)}" width="1152" height="1152" aria-hidden="true"></canvas>`:''}<span class="story-actor-name">${esc(a.name)}</span></div>`;
 }).join('');
 return `<div class="story-scene" aria-label="場景演出"><span class="story-scene-label">${esc(scene.label)}</span><div class="story-stage">${actors}</div></div>`;
}
