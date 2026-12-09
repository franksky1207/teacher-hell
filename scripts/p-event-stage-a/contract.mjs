import { createHash } from 'node:crypto';
import { validatePilotBundle, assertFitsP2Window } from '../p-event-pilot/contract.mjs';
import { PREVIEW_CAPS, classificationIn } from './taxonomy.mjs';
import { weekday } from '../../src/calendar/civil.js';
import { validateP2StoryWindow } from './p2-calendar.mjs';
import { p2SeasonalVariant } from '../../web/p2-story-backgrounds.js';
import { scopedPBackgroundCatalog } from '../../web/p-story-background-scope.js';
import { STUDENT_ART_IDS, STUDENT_ART_OUTFITS, FULL_SHEET_CASUAL_SCENES } from '../../web/full-sheet-preview.js';
import { NPC_SILHOUETTE_IDS } from '../../web/npc-silhouette-preview.js';
import { STORY_EXPRESSIONS, STORY_ADULT_POSES } from '../../src/runtime/story-performance.js';

const p6Slots=new Set(['morning','afternoon','evening']);
const p6CasualCells=new Set(['graduation-trip-1','graduation-trip-2','graduation-trip-3']);
const p6RemoteFormats=new Set(['chat','phone','email']);
const refs=/^[a-z0-9][a-z0-9:_-]*$/;
const sceneSlots=new Set(['morning','afternoon','evening','vacation-day','festival-day','travel-day','early',
  'p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8','dinner','study1','study2','study3','private']);
const artStudents=new Set(STUDENT_ART_IDS);
const artAdults=new Set(NPC_SILHOUETTE_IDS.map(row=>row.id));
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.trim()!=='';
const own=(o,k)=>Object.hasOwn(o,k);
const need=(ok,key,why)=>{if(!ok)throw new RangeError(key+': '+why);};
function shape(o,key,required,optional=[]) {
  need(object(o),key,'expected object');
  for(const k of required)need(own(o,k),key+'.'+k,'required');
  const keys=new Set([...required,...optional]);
  for(const k of Object.keys(o))need(keys.has(k),key+'.'+k,'unknown field');
}
function list(xs,key,valid) {
  need(Array.isArray(xs)&&xs.length>0&&xs.every(valid)&&new Set(xs).size===xs.length,key,'expected nonempty unique list');
}
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export function validPId(id,category,mode='production') {
  if(typeof id!=='string'||!own(PREVIEW_CAPS,category))return false;
  if(mode==='synthetic-test')return new RegExp('^test:'+category.toLowerCase()+':[a-z0-9]+(?:-[a-z0-9]+)*$').test(id);
  if(mode!=='production')return false;
  const match=/^(P[1-6])-(\d{3})$/.exec(id);
  return !!match&&match[1]===category&&Number(match[2])>=1&&Number(match[2])<=PREVIEW_CAPS[category];
}
function validArt(person,role,paths,p6) {
  const path='participants.'+role;
  shape(person,path,['ref','label','art']);
  need(typeof person.ref==='string'&&refs.test(person.ref),path+'.ref','unknown role reference syntax');
  need(text(person.label),path+'.label','expected player-visible role name');
  const a=person.art;
  shape(a,path+'.art',['kind','id'],['wear','cell']);
  if(a.kind==='student') {
    need(artStudents.has(a.id)&&person.ref===a.id,path+'.art','student must bind its own existing portrait ID');
    const wear=a.wear??'uniform-summer';
    need(STUDENT_ART_OUTFITS.some(([id])=>id===wear),path+'.art.wear','unknown student outfit');
    need(wear==='casual'?FULL_SHEET_CASUAL_SCENES.some(([id])=>id===a.cell):!own(a,'cell'),path+'.art.cell','explicit casual cell only');
    if(p6)need(wear==='casual'&&p6CasualCells.has(a.cell),path+'.art','P6 graduates use a fixed, approved summer casual preview cell');
    if(paths)need(paths.has('web/assets/characters/students/'+a.id+'/'+a.id+'-full-sheet-'+wear+'.png'),path+'.art','missing published portrait');
  } else {
    need(a.kind==='silhouette'&&artAdults.has(a.id)&&!artStudents.has(person.ref)&&
      /^(?:temporary|person):[a-z0-9][a-z0-9:_-]*$/.test(person.ref)&&!own(a,'wear')&&!own(a,'cell'),
    path+'.art','temporary/other bound adult must use a known V1 silhouette');
    if(p6)need(person.ref.startsWith('temporary:'),path+'.ref','P6 scenario NPC must not claim a permanent identity');
    if(paths)need(paths.has('web/assets/characters/adults/'+a.id+'.png'),path+'.art','missing published silhouette');
  }
}
export function validatePStory(story,{mode,taxonomy,backgrounds,assets}) {
  shape(story,'story',['kind','version','id','category','classification','title','pages'],['trigger','participants','teacherDelta']);
  need(story.kind==='teacher-hell-p-story'&&story.version===1,'story','unsupported P format/version');
  need(validPId(story.id,story.category,mode),'story.id','ID outside its formal/test-only namespace or category range');
  shape(story.classification,'classification',['groupId','topicId']);
  const p6=story.category==='P6';
  const storyBackgrounds=scopedPBackgroundCatalog(backgrounds,story);
  const {group,topic}=classificationIn(taxonomy,story.category,story.classification);
  const p={id:'test:'+story.category.toLowerCase()+':validation',category:story.category,title:story.title};
  if(p6){
    shape(story.trigger,'trigger',['poolRef','dates','slots']);
    need(story.trigger.poolRef===topic.id,'trigger.poolRef','must match approved P6 week');
    list(story.trigger.dates,'trigger.dates',date=>topic.dates.includes(date));
    list(story.trigger.slots,'trigger.slots',slot=>p6Slots.has(slot));
    if(mode==='production'){
      need(topic.storyIds.includes(story.id),'classification','P6 formal ID must match approved week');
      need(topic.titles[story.id]===story.title,'story.title','must match the approved P6 title');
      if(story.id==='P6-007')
        need(story.trigger.dates.every(date=>weekday(date)>=6),'trigger.dates','approved rest-day episode requires a weekend in week three');
      if(topic.id==='week-4'){
        const workdays=topic.dates.filter(date=>weekday(date)<=5);
        need(story.trigger.dates.length===workdays.length&&workdays.every(date=>story.trigger.dates.includes(date)),
          'trigger.dates','P6 week four shares all approved weekday dates');
        need(story.trigger.slots.length===1&&story.trigger.slots[0]==='afternoon',
          'trigger.slots','P6 week four uses afternoon only');
      }
    }
    need(!own(story,'teacherDelta'),'teacherDelta','P6 stories never change any values');
    const {dates,...common}=story.trigger;
    p.trigger=common;
  } else if(own(story,'trigger')) {
    shape(story.trigger,'trigger',[],['poolRef','slots','grades','season','segmentDays','festivalDays']);
    const {segmentDays,festivalDays,...common}=story.trigger;
    p.trigger=common;
    if(own(story.trigger,'segmentDays')){
      need(story.category==='P2','trigger.segmentDays','P2 only');
      list(segmentDays,'trigger.segmentDays',n=>Number.isInteger(n)&&n>=1&&n<=7);
    }
    if(own(story.trigger,'festivalDays')){
      need(story.category==='P3'&&group.id==='spring-festival','trigger.festivalDays','P3 spring only');
      list(festivalDays,'trigger.festivalDays',n=>Number.isInteger(n)&&n>=0&&n<=5);
    }
  }
  if(story.category==='P2')need(p.trigger?.season===group.id,'trigger.season','must match the planning pool');
  if(story.category==='P3'&&group.id==='spring-festival')need(Array.isArray(story.trigger?.festivalDays),'trigger.festivalDays','declare all days compatible with the episode');
  if(story.category==='P4'){
    need(p.trigger?.grades?.length===1&&p.trigger.grades[0]===Number(group.id.at(-1)),'trigger.grades','must match the grade pool');
    if(mode==='production')need(topic.storyIds?.includes(story.id),'classification','P4 formal ID must match approved summary pool');
    if(topic.id==='parents'){
      // The official school calendar assigns the whole parent activity only to the morning slot.
      need(Array.isArray(p.trigger?.slots)&&p.trigger.slots.length===1&&p.trigger.slots[0]==='morning',
        'trigger.slots','parent day morning only; explicitly use ["morning"]');
    } else if(p.trigger?.slots!==undefined) {
      need(Array.isArray(p.trigger.slots)&&p.trigger.slots.every(s=>['morning','afternoon','early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8'].includes(s)),
        'trigger.slots','P4 daytime only');
    }
  }
  if(story.category==='P5'&&p.trigger?.grades)
    need(p.trigger.grades.every(grade=>topic.grades.includes(grade)),'trigger.grades','not qualified for this calendar reference');
  if(['P3','P4','P5'].includes(story.category))need(p.trigger?.poolRef===topic.id,'trigger.poolRef','must match chosen planning/calendar reference');
  if(own(story,'teacherDelta'))p.teacherDelta=story.teacherDelta;
  const people=new Set();
  if(own(story,'participants')){
    need(object(story.participants),'participants','must be an object');
    p.participants=Object.fromEntries(Object.entries(story.participants).map(([role,person])=>{
      validArt(person,role,assets,p6);
      people.add(person.ref);
      return [role,person.ref];
    }));
  }
  let cast=new Set();
  need(Array.isArray(story.pages)&&story.pages.length>0,'pages','at least one visible page');
  p.pages=story.pages.map((page,i)=>{
    const key='pages['+i+']';
    shape(page,key,['text'],['speaker','presentation','background','light','variant','dayOffset','enter','exit','expression','pose']);
    const {expression,pose,variant,...common}=page;
    if(story.category==='P4')need(page.light===undefined||page.light==='day',key+'.light','P4 daytime only');
    if(variant!==undefined)need(storyBackgrounds.get(page.background)?.variants.includes(variant)&&
      ((variant==='christmas'&&page.background==='school-auditorium'&&story.category==='P5'&&group.id==='christmas')||
       (variant==='winter'&&p2SeasonalVariant(story,page.background,page.light)==='winter')),
    key+'.variant','unavailable dedicated scene variant');
    // Phase-one validator still checks entrance order and on-screen count.
    if(Array.isArray(page.exit))for(const r of page.exit)cast.delete(r);
    if(Array.isArray(page.enter))for(const r of page.enter)cast.add(r);
    if(p6&&p6RemoteFormats.has(page.presentation)&&page.speaker!=='teacher')
      need(!cast.has(page.speaker),key+'.speaker','remote P6 speaker cannot also be onstage');
    for(const [field,updates] of [['expression',expression],['pose',pose]])if(updates!==undefined){
      need(object(updates),key+'.'+field,'expected role directive map');
      for(const [role,value] of Object.entries(updates)){
        const art=story.participants?.[role]?.art;
        need(!!art&&cast.has(role),key+'.'+field,'directive for actor not on screen');
        need(field==='pose'?art.kind==='silhouette'&&STORY_ADULT_POSES.includes(value):
          art.kind==='student'&&art.wear!=='casual'&&STORY_EXPRESSIONS.includes(value),
        key+'.'+field,'unavailable pose/expression for this asset');
      }
    }
    if(page.presentation==='monologue'){
      need(page.speaker==='teacher',key+'.speaker','only teacher monologue supported');
      common.presentation='dialogue'; // phase-one structural check; actual display remains monologue
    }
    return common;
  });
  validatePilotBundle({kind:'teacher-hell-p-events',version:1,purpose:'synthetic-test',stories:[p]},
    {backgrounds:storyBackgrounds,people,slots:sceneSlots,afterGraduationStructure:p6});
  if(story.category==='P2'){
    if(story.pages.some(page=>own(page,'dayOffset')))
      need(Array.isArray(story.trigger?.segmentDays),'trigger.segmentDays','cross-day stories need a declared minimum window');
    for(const n of story.trigger?.segmentDays??[])assertFitsP2Window(p,n);
    if(mode==='production')validateP2StoryWindow(story);
  }
  return story;
}
