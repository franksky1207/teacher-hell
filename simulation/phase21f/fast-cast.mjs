/** Compact roster/selection proxy. It is not a formal transaction world. */
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {TG_ACTIVE_QUALIFICATIONS as qualifications,tgSceneNpcBinding} from '../../src/runtime/tg-eligibility.js';
import {TG_CAREER_CATALOG} from '../../src/runtime/tg-career-catalog.js';
import {castingDirections} from '../../src/runtime/tg-cast-directions.generated.js';
import {tgDirectionScore,tgExposureFactor,tgStudentCastWeight,tgZeroExposureChance} from '../../src/runtime/tg-exposure-selection.js';
import {CLASS_RATING_CODES,RELATION_RATING_CODES,REVERSED_RELATION_RATING_CODES} from '../../src/runtime/phase20-rating-data.js';
import {formalNpcValue,formalNpcPersonalCodes,TOWARD_TEACHER_CODES} from '../../src/world/story-value-contract.js';
import {numericValue,applyDelta} from '../../src/numeric/math.js';
import {calendarDay,gradeAt,SENIOR_CALENDAR_VERSION} from '../../src/calendar/calendar.js';
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const reverse=new Set(REVERSED_RELATION_RATING_CODES);
const polarity=new Map([['4-4',-1],['8-4',1],['9-4',1],['1-2',-1],['2-1',-1],['2-2',-1],['2-3',-1],['5-1',1],['5-3',1],['5-4',-1],['8-1',1],['8-2',-1]]);
const supported=new Set(['other-enrolled-home-student','other-present-home-student','home-roster-size','home-enrollment-at-activity','linked-present-child','registered-caregiver-for-opening','linked-additional-caregiver','household-contacts','relationship','other-present-transfer']);
export const official=new Map(TG_CAREER_CATALOG.map(s=>[s.id,s]));
export const officialOpening=(seed,difficulty)=>createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject:'數學',taipeiDate:'2026-12-11',careerKey:'21f-fast'});
const keysFor=k=>[...formalNpcPersonalCodes(k),...TOWARD_TEACHER_CODES];
export function readRoster(world){
 const n=world.numeric.evolution.world,v=n.registry.profiles,start=world.position.date;
 const students=[...n.classroom.studentIds], roster=new Map();
 for(const id of students){
  const links=n.careLinks.filter(x=>x.studentId===id);assert.ok(links.length);
  roster.set(id,{id,kind:'student',gender:v[id].gender,from:start,links:links.map(l=>l.caregiverId),family:n.people[id].familyId});
  for(const l of links){const c=l.caregiverId;assert(!roster.has(c));
   roster.set(c,{id:c,kind:'caregiver',child:id,role:v[c].familyRole,primary:v[c].primaryContact,family:n.people[c].familyId});
  }
 }
 assert.equal(students.length,40);assert.equal(roster.size,116);
 for(const p of roster.values()){
  if(p.kind==='caregiver')assert.equal(p.family,roster.get(p.child).family);
  p.values=Object.fromEntries(keysFor(p.kind).map(code=>[code,formalNpcValue(n,p.id,code,TOWARD_TEACHER_CODES.includes(code)?'toward-teacher':'personal')]));
 }
 return roster;
}
const pick=(list,weight,rng)=>{
 assert(list.length);if(list.length===1)return list[0];
 return list[rng.weightedIndex(list.map(weight))];
};
const timeChecks=new Map();
for(const q of Object.values(qualifications))for(const c of q.checks??[])if(c.kind==='home-enrollment-at-activity'){
 const date=calendarDay(c.date,gradeAt(c.date,2026),SENIOR_CALENDAR_VERSION);
 timeChecks.set(JSON.stringify([c.date,c.activityId]),date.activities.some(a=>a.id===c.activityId));
}
export function gate(story,date){
 const q=qualifications[story.id];
 if(!q||q.sha256!==story.sha256)return 'hash';
 if(story.type==='T'){
  if(!story.window?.phaseConfirmed&&!q.phaseReviewed)return 'phase';
  const p=story.window?.prerequisites??[];
  if(p.some(x=>x!=='participant-informed'||!q.participantInformedByOpening))return 'window-proof';
 }
 if(q.roles.some(r=>!['student','caregiver','npc','player'].includes(r.kind)||r.mode==='contact'))return 'role';
 const blocked=(q.checks??[]).find(c=>!supported.has(c.kind)||c.entranceQuery!==undefined);
 if(blocked)return 'proof:'+blocked.kind;
 if((q.checks??[]).some(c=>c.kind==='home-enrollment-at-activity'&&
  (c.date>=date||!timeChecks.get(JSON.stringify([c.date,c.activityId])))))return 'activity';
 return null;
}
export class CompactCast{
 constructor(roster,teacher='teacher',moves=[]){
  this.roster=roster;this.teacher=teacher;this.moves=moves;this.seen=new Map();this.cache=new Map();this.storyCache=new Map();
  this.clips={student:0,caregiver:0};
 }
 snapshot(){
  return {roster:structuredClone(this.roster),seen:new Map(this.seen),clips:{...this.clips}};
 }
 restore(s){
  this.roster=structuredClone(s.roster);this.seen=new Map(s.seen);this.clips={...s.clips};this.cache.clear();this.storyCache.clear();
 }
 // Optional verified enrollment ledger. A departure removes the student and
 // their linked adults from eligibility and terminal denominators; no imputation.
 move({out,incoming,caregivers,date}){
  const p=this.roster.get(out);assert(p?.kind==='student');
  this.roster.delete(out);for(const id of p.links)this.roster.delete(id);
  if(incoming){
   assert.equal(incoming.kind,'student');assert(!this.roster.has(incoming.id));assert(Array.isArray(caregivers)&&caregivers.length>0);
   const insert=(p)=>{assert(!this.roster.has(p.id));this.roster.set(p.id,{...p,values:Object.fromEntries(keysFor(p.kind).map(k=>[k,numericValue(p.values[k])]))});};
   insert({...incoming,from:date,entryGrade:gradeAt(date,2026),links:caregivers.map(x=>x.id)});
   assert.equal(caregivers.filter(x=>x.primary===true).length,1);
   for(const c of caregivers){assert.equal(c.kind,'caregiver');assert.equal(c.family,incoming.family);assert.equal(c.child,incoming.id);insert(c);}
  }
  this.cache.clear();this.storyCache.clear();
 }
 begin(date,kind){
  for(const m of this.moves)if(m.date===date)this.move(m);
  this.date=date;this.kind=kind;this.school=kind==='school';
  this.students=[...this.roster.values()].filter(x=>x.kind==='student');
  this.people=[...this.roster.values()];this.pending=new Set();
  this.exposure=new Map(this.seen);
  this.maximum=Math.max(0,...this.students.map(p=>this.exposure.get(p.id)??0));
  this.priority=tgZeroExposureChance(date);
  this.hasZero=this.priority>0&&this.students.some(p=>!this.exposure.get(p.id));
  this.exposureFactors=new Map(this.students.map(p=>[p.id,tgExposureFactor(this.maximum,this.exposure.get(p.id)??0)]));
 }
 compile(story,prechecked=false){
  if(!prechecked&&gate(story,this.date))return null;
  const q=qualifications[story.id],checks=q.checks??[];
  const timed=checks.some(c=>c.kind==='other-present-transfer');
  const key=story.id+':'+this.school+(timed?this.date:'');
  if(this.storyCache.has(key))return this.storyCache.get(key);
  const signature=JSON.stringify([this.school,q.roles.some(r=>r.kind==='npc')?story.id:null,q.roles,checks,timed?this.date:null]);
  if(this.cache.has(signature)){const v=this.cache.get(signature);this.storyCache.set(key,v);return v;}
  const studentSlots=q.roles.filter(r=>r.kind==='student'&&r.mode!=='story-participant').map(r=>r.key);
  const roles=[...q.roles].sort((a,b)=>Number(studentSlots.includes(b.key))-Number(studentSlots.includes(a.key))||a.key.localeCompare(b.key));
  const choices=roles.map(r=>{
   if(r.kind==='npc')return [tgSceneNpcBinding(story.id,r.key)].filter(Boolean);
   if(r.kind==='player')return r.mode==='onsite'?[this.teacher]:[];
   if(r.kind==='student')return this.students.filter(p=>(!r.gender||p.gender===r.gender)&&(!r.completedTransfer||p.entryGrade)).map(p=>p.id).sort();
   return this.people.filter(p=>p.kind==='caregiver'&&(!r.familyRole||p.role===r.familyRole)&&
     (r.contactPriority==='any-legal'||(r.mode==='opening-child-relay'&&r.familyRole)||
       (r.familyRole&&r.contactPriority===undefined)||p.primary===(r.contactPriority!=='additional'))).map(x=>x.id).sort();
  });
  const proof=(c,b)=>{
   const p=this.roster.get(b[c.role]),o=this.roster.get(b[c.other]),used=new Set(Object.values(b));
   if(c.kind==='home-roster-size')return this.students.length===c.exact;
   if(!p)return false;
   if(c.kind==='other-enrolled-home-student'||c.kind==='other-present-home-student'){
    if(c.kind==='other-present-home-student'&&p.child)used.add(p.child);
    return this.students.filter(s=>!used.has(s.id)).length>=(c.minimum??1);
   }
   if(c.kind==='linked-present-child')return !!p.child&&this.roster.has(p.child);
   if(c.kind==='linked-additional-caregiver')return (this.roster.get(p.child)?.links.length??0)>1;
   if(c.kind==='registered-caregiver-for-opening')return (c.contactMode==='remote'||this.school)&&
    p.links?.map(id=>this.roster.get(id)).filter(x=>c.familyRole?x.role===c.familyRole:x.primary).length===1;
   if(c.kind==='relationship')return c.relation==='careLink'&&p.child===o?.id;
   if(c.kind==='household-contacts')return !!p.child&&!!o?.child&&(c.scope==='same-child'?p.child===o.child:p.family!==o.family);
   if(c.kind==='home-enrollment-at-activity')return p.kind==='student'&&p.from<=c.date;
   if(c.kind==='other-present-transfer')
    return this.students.some(s=>{const days=(Date.parse(this.date)-Date.parse(s.from))/86400000;
     return !used.has(s.id)&&s.entryGrade&&s.entryGrade<=c.maxEntryGrade&&days>=(c.minDaysAfterTransfer??0)&&days<=(c.maxDaysAfterTransfer??Infinity)&&
      this.students.filter(peer=>peer!==s&&!used.has(peer.id)).length>=(c.minimumOtherPeers??0);
    });
   return false;
  };
  const casts=[];
  const visit=(i,b)=>{
   if(i===roles.length){if(checks.every(c=>proof(c,b)))casts.push(b);return;}
   for(const id of choices[i])if(!Object.values(b).includes(id))visit(i+1,{...b,[roles[i].key]:id});
  };
  visit(0,{});
  const v=casts.length?{casts,keys:roles.map(r=>r.key),studentSlots,
   allStudents:[...new Set(casts.flatMap(b=>studentSlots.map(k=>b[k])))].sort()}:null;
  this.cache.set(signature,v);this.storyCache.set(key,v);return v;
 }
 weight(story,id){
  const p=this.roster.get(id);if(!p)return 1;
  const d=castingDirections.get(story.id),codes=story.fourCodes;
  const score=d?tgDirectionScore(codes.map(k=>polarity.has(k)?p.values[k]??50:50),codes.map(k=>polarity.get(k)===-1),d):50;
  return p.kind==='student'?tgStudentCastWeight(score,this.exposureFactors.get(id)):10+score;
 }
 select(pool,rng){
  if(!pool.length)return null;
  let priorityStudent,filtered=pool;
  if(this.hasZero){
   const candidates=new Set();
   for(const c of pool)for(const id of c.cast.allStudents)if(!this.pending.has(id)&&!this.exposure.get(id))candidates.add(id);
   if(candidates.size&&rng.chance(this.priority)){
    const arr=[...candidates].sort();priorityStudent=arr[rng.integer(0,arr.length-1)];
    filtered=pool.filter(c=>c.cast.allStudents.includes(priorityStudent));
   }
  }
  const chosen=pick(filtered,c=>c.storyWeight,rng);
  let rows=priorityStudent?chosen.cast.casts.filter(x=>chosen.cast.studentSlots.some(k=>x[k]===priorityStudent)):chosen.cast.casts;
  const bindings={};
  for(const key of chosen.cast.keys){
   const ids=[...new Set(rows.map(b=>b[key]))].sort(),id=pick(ids,x=>this.weight(chosen.story,x),rng);
   bindings[key]=id;rows=rows.filter(b=>b[key]===id);
  }
  for(const key of chosen.cast.studentSlots)this.pending.add(bindings[key]);
  return {...chosen,bindings};
 }
 apply(effects,bindings){
  for(const {role,code,delta} of effects){
   if(role==='teacher')continue;
   const p=this.roster.get(bindings[role]);assert(p&&Object.hasOwn(p.values,code),role+':'+code);
   const before=p.values[code];p.values[code]=applyDelta(before,delta);
   if(before+delta<0||before+delta>100)this.clips[p.kind]++;
  }
 }
 exposed(selection){
  // Numeric proxy: authored substantive-role slots, not actual displayed pages.
  for(const id of new Set(selection.cast.studentSlots.map(k=>selection.bindings[k])))this.seen.set(id,(this.seen.get(id)??0)+1);
 }
 measures(abilities,states){
  const group=k=>[...this.roster.values()].filter(p=>p.kind===k);
  const s=group('student'),c=group('caregiver');
  const avg=(p,codes,rev=false)=>mean(p.flatMap(x=>codes.map(k=>rev&&reverse.has(k)?100-x.values[k]:x.values[k]))) - 50;
  const delta4Students=avg(s,RELATION_RATING_CODES,true),delta4Caregivers=avg(c,RELATION_RATING_CODES,true);
  return {s1:mean([...abilities]),s2:mean([...states]),delta3:avg(s,CLASS_RATING_CODES),
   delta4Students,delta4Caregivers,delta4:.8*delta4Students+.2*delta4Caregivers,
   studentCount:s.length,caregiverCount:c.length,actorClips:{...this.clips}};
 }
}
