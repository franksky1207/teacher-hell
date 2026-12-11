import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CompactCast,official,officialOpening,readRoster,gate} from './fast-cast.mjs';
import {buildTgCareerEligibility} from '../../src/runtime/tg-eligibility.js';
import {loadTgCareerResultSource,drawTgCareerResult} from '../../src/runtime/tg-career-result.js';
import {bindTgCareerEffects} from '../../src/runtime/tg-career-targets.js';
import {tgFormalDirection} from '../../src/runtime/tg-career-casting.js';
import {scorePhase20RatingCandidate} from '../../src/runtime/phase20-rating.js';
import {PHASE20_RATING_KEY,CLASS_RATING_CODES,RELATION_RATING_CODES} from '../../src/runtime/phase20-rating-data.js';
import {parseReaderStory,readStoryMetadata} from '../../src/runtime/story-manuscript.js';
import {directedKey} from '../../src/world/relationships.js';
import {createRandom} from '../../src/numeric/random.js';
import {applyDelta} from '../../src/numeric/math.js';
import {STATE_NAMES,ABILITY_NAMES} from '../../src/player/panel.js';
import {scaledStoryStateTransition,rescueCardTransition,teacherPolicyTransition} from '../../src/player/p-state.js';
import {cStoryAbilityTransition,C_STORY_ABILITY_WEIGHTS} from '../../src/player/c-story-abilities.js';
import {BALANCE_21D} from '../../src/player/phase21d-balance.js';
import {calendarDay,gradeAt,SENIOR_CALENDAR_VERSION} from '../../src/calendar/calendar.js';

const seeds=[3948848584,1205490333];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' differs from '+b);
const root=new URL('../../',import.meta.url);
const at=(world,date,slotId='early')=>({...world,position:{...world.position,date,slotId}});
const read=p=>readFile(new URL(p,root));
const comparable=['G0001','G0002','G0003','G0812','G0890'];
test('fixed formal openings: 40 real pupils, 76 legal carers, source roles/casts and weights',()=>{
 for(const seed of seeds){
  const w=officialOpening(seed,'easy'),d='2026-11-09';
  const roster=readRoster(w),c=new CompactCast(roster);
  c.begin(d,'school');
  const choices=buildTgCareerEligibility(at(w,d),comparable.map(id=>official.get(id))).candidates;
  assert.equal(choices.length,5);
  for(const x of choices){
   const canon=a=>a.map(b=>JSON.stringify(Object.entries(b).sort())).sort();
   const n=c.compile(official.get(x.storyId));
   assert.deepEqual(canon(n.casts),canon(Object.values(x.bindingsBySlot)[0]));
   for(const id of n.allStudents)close(c.weight(official.get(x.storyId),id),10+tgFormalDirection(w,official.get(x.storyId),id));
  }
  // Unsupported prerequisite is not made true by missing academic/receipt data.
  assert([...official.values()].some(s=>gate(s,d)?.startsWith('proof:')));
 }
});
test('real formal T and G manuscripts: identical fixed RNG result, actor ownership and panel arithmetic',async()=>{
 const tested=new Set();let studentChanges=0,caregiverChanges=0,classChanges=0,relationChanges=0;
 for(const seed of seeds){
  const w=officialOpening(seed,'normal'),roster=readRoster(w);
  for(const [d,type] of [['2026-07-20','T'],['2026-11-09','G']]){
   const ww=at(w,d),cal=calendarDay(d,gradeAt(d,2026),SENIOR_CALENDAR_VERSION);
   const c=new CompactCast(structuredClone(roster));c.begin(d,cal.kind);
   const q=buildTgCareerEligibility(ww,[...official.values()].filter(x=>x.type===type)).candidates;
   const groups=[x=>x.studentSlots.length>0,x=>Object.keys(Object.values(x.bindingsBySlot)[0][0]).some(k=>/guardian|caregiver/.test(k))];
   for(const group of groups){
    let checked=0;
    for(const cand of q.filter(group)){
     if(checked>=4)break;
     const story=official.get(cand.storyId),compact=c.compile(story);if(!compact)continue;
     const [slotId,casts]=Object.entries(cand.bindingsBySlot)[0];
     const bindings=casts[0];
     const key=b=>JSON.stringify(Object.entries(b).sort());
     assert.ok(compact.casts.some(b=>key(b)===key(bindings)));
     const r={storyId:story.id,sourceSha256:story.sha256,type,date:d,slotId,bindings};
     const handle=await loadTgCareerResultSource(r,read),md=(await read(story.sourcePath)).toString();
     const parsed=parseReaderStory(md,readStoryMetadata(md,story.id,story.sourcePath));
     for(const [i,option] of [...'ABCD'].entries()){
      const rng=createRandom(seed+i),out=drawTgCareerResult(handle,option,rng.snapshot());
      const index=type==='T'?createRandom(seed+i).weightedIndex(parsed.matrix[option]):i;
      assert.equal(out.resultId,parsed.results[index].id);
      if(type==='G')assert.equal(out.resultId,'R'+(i+1));
      const officialPlan=bindTgCareerEffects(at(w,d,slotId),r,out);assert.equal(officialPlan.status,'ready');
      const actor=new CompactCast(structuredClone(roster));
      actor.apply(out.input.deltas,bindings);
      for(const change of officialPlan.changes){
       const {target,code,delta}=change,id=Object.values(bindings).find(id=>target.id===id||target.id===directedKey(id,w.identity.playerId));
       const incoming=out.input.deltas.find(entry=>entry.code===code&&entry.delta===delta&&bindings[entry.role]===id&&entry.role!=='teacher');
       assert.ok(incoming);const holder=actor.roster.get(bindings[incoming.role]),before=roster.get(holder.id).values[code];
       assert.equal(holder.values[code],applyDelta(before,delta));
       if(holder.kind==='student')studentChanges++;else caregiverChanges++;
       if(CLASS_RATING_CODES.includes(code))classChanges++;
       if(RELATION_RATING_CODES.includes(code))relationChanges++;
      }
      const n=w.numeric.evolution.world,abilities=n.player.abilities,states=n.teacherStates;
      const avg=Object.values(abilities).reduce((s,v)=>s+v)/6;
      const scaled=scaledStoryStateTransition(out.input.states,states,avg,BALANCE_21D);
      for(const k of STATE_NAMES){const x=out.input.states[k];close(scaled.after[k],applyDelta(states[k],x*(x<0?1+(98-avg)/200:1+(avg-60)/400)));}
      const trans=cStoryAbilityTransition(abilities,officialPlan.teacherRaw);
      for(const k of ABILITY_NAMES)close(trans.after[k],applyDelta(abilities[k],officialPlan.teacherRaw.reduce((s,e)=>s+(C_STORY_ABILITY_WEIGHTS[k][e.code]??0)*e.delta/100,0)));
      tested.add(type+':'+story.id);
     }
     checked++;
    }
   }
  }
 }
 assert(tested.size>=8&&[...tested].some(s=>s.startsWith('T:'))&&[...tested].some(s=>s.startsWith('G:')));
 assert(studentChanges>0&&caregiverChanges>0&&classChanges>0&&relationChanges>0);
 console.log(JSON.stringify({storyOutcomeProof:{distinctStories:tested.size,storyIds:[...tested],studentChanges,caregiverChanges,classChanges,relationChanges}}));
});
test('snapshots, transfer denominator, reverse codes and compact rating match formal projection',()=>{
 const w=officialOpening(seeds[0],'hard'),c=new CompactCast(readRoster(w)),n=w.numeric.evolution.world;
 const opening=w.extensions[PHASE20_RATING_KEY].opening;
 const p=[...c.roster.values()].find(x=>x.kind==='student'&&x.links.length===2);
 const snap=c.snapshot();
 c.apply([{role:'student_a',code:'9-3',delta:5},{role:'student_a',code:'5-4',delta:-3}],{student_a:p.id});
 const caregiver=c.roster.get(p.links[0]);
 caregiver.values['8-2']=2;
 c.apply([{role:'guardian_a',code:'8-2',delta:-8}],{guardian_a:caregiver.id});
 assert.equal(caregiver.values['8-2'],0);assert.equal(c.clips.caregiver,1);
 const entry=(kind,codes)=>Object.fromEntries([...c.roster.values()].filter(p=>p.kind===kind)
  .map(p=>[p.id,Object.fromEntries(codes.map(k=>[k,p.values[k]]))]));
 const officialGrade=scorePhase20RatingCandidate({version:1,opening,terminal:{
  careerId:opening.careerId,classId:opening.classId,date:'2029-06-29',abilities:n.player.abilities,states:n.teacherStates,
  classStudents:entry('student',CLASS_RATING_CODES),relationshipStudents:entry('student',RELATION_RATING_CODES),
  relationshipCaregivers:entry('caregiver',RELATION_RATING_CODES)}},{k3:4,k4:4,gradeThresholds:null});
 const a=Object.values(n.player.abilities),b=Object.values(n.teacherStates),raw=c.measures(a,b);
 for(const [x,y] of [[raw.s1,officialGrade.components.s1],[raw.s2,officialGrade.components.s2],
  [raw.delta3,officialGrade.classManagement.delta],[raw.delta4Students,officialGrade.relationships.students.delta],
  [raw.delta4Caregivers,officialGrade.relationships.caregivers.delta],[raw.delta4,officialGrade.relationships.delta]])close(x,y);
 c.move({out:p.id,date:'2027-07-19'});
 assert.deepEqual([c.measures(a,b).studentCount,c.measures(a,b).caregiverCount],[39,74]);
 c.restore(snap);assert.deepEqual(c.snapshot(),snap);
 const incoming={...p,id:'verified:entrant',family:'verified:family',values:{...p.values}};
 c.move({out:p.id,date:'2027-07-19',incoming,caregivers:[{...caregiver,id:'verified:carer',child:incoming.id,family:incoming.family,primary:true,values:{...caregiver.values}}]});
 c.begin('2027-07-20','summer-camp');assert.equal(c.roster.get(incoming.id).entryGrade,2);
 assert.deepEqual([c.measures(a,b).studentCount,c.measures(a,b).caregiverCount],[40,75]);
 c.restore(snap);assert.deepEqual(c.snapshot(),snap);
});
test('ordinary holiday, term opening, +6/near-zero cutoffs and below-floor behavior',()=>{
 const before=Object.fromEntries(STATE_NAMES.map((k,i)=>[k,[4,50,56,100][i]]));
 assert.deepEqual(Object.values(teacherPolicyTransition('semester',before,'hard').after),[57,57,57,100]);
 assert.deepEqual(Object.values(teacherPolicyTransition('holiday',before,'hard').after),[5,51,57,100]);
 assert.deepEqual(Object.values(rescueCardTransition(STATE_NAMES[0],before,BALANCE_21D).after),[10,50,56,100]);
 assert.throws(()=>rescueCardTransition(STATE_NAMES[0],{...before,[STATE_NAMES[1]]:0},BALANCE_21D));
});

test('nine inclusive RPG thresholds reuse raw terminal measures; historical RPG thresholds stay separate from the official policy',async()=>{
 const {nine,grade,score}=await import('./fast-batch.mjs');
 const {PHASE20_RATING_POLICY}=await import('../../src/runtime/phase20-rating.js');
 for(const [i,[g,t]] of nine.entries()){
  assert.equal(grade(t),g);
  if(i<nine.length-1)assert.equal(grade(t-.001),nine[i+1][0]);
 }
 assert.equal(score({s1:100,s2:100,delta3:50,delta4:50},4,4),100);
 assert.equal(score({s1:100,s2:100,delta3:0,delta4:0},4,4),72.5);
 assert.equal(grade(score({s1:0,s2:0,delta3:-50,delta4:-50},4,4)),'F');
 assert.equal(PHASE20_RATING_POLICY.version,'21-f-standardized-six-v1');
});
