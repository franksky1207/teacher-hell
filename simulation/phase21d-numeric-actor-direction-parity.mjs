import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {tgFormalDirection} from '../src/runtime/tg-career-casting.js';
import {directedKey} from '../src/world/relationships.js';
import {usesFormalStoryPersonValue,missingFormalStoryRelationshipCode} from '../src/world/formal-story-values.js';
import {NUMERIC_ACTOR_CODES,numericTgDirection} from './phase21d-numeric-actor-direction.mjs';
const rng=createRandom(20261210);
let cases=0,students=0,caregivers=0;
for(let i=0;i<4000;i++){
 const kind=i%2===0?'student':'caregiver',id=kind+'-'+i;
 const codes=NUMERIC_ACTOR_CODES[kind];
 assert.equal(codes.length,kind==='student'?48:46);
 const values=Float64Array.from(codes.map(()=>Math.round(rng.next()*10000)/100));
 const personal={},overlay={},relation={},toward={};
 for(let j=0;j<codes.length;j++){
  const code=codes[j],v=values[j];
  if(j<(kind==='student'?30:28)){
   if(usesFormalStoryPersonValue(kind,code))overlay[code]=v;
   else personal[code]=v;
  }else if(missingFormalStoryRelationshipCode(code))toward[code]=v;
  else relation[code]=v;
 }
 const world={identity:{playerId:'teacher'},numeric:{evolution:{world:{
  people:{[id]:{kind,values:personal}},
  relationships:{[directedKey(id,'teacher')]:{values:relation}},
  formalStoryValues:{people:{[id]:overlay},towardTeacher:{[id]:toward}}
 }}}};
 const story=TG_CAREER_CATALOG[rng.integer(0,TG_CAREER_CATALOG.length-1)];
 const fast=numericTgDirection(story,kind,values);
 const official=tgFormalDirection(world,story,id);
 assert.equal(fast,official,'Direction mismatch '+i+' '+story.id+' '+kind);
 cases++;if(kind==='student')students++;else caregivers++;
}
console.log('NUMERIC_ACTOR_DIRECTION_PARITY '+JSON.stringify({status:'PASS',cases,students,caregivers,
 sourceDimensions:{student:48,caregiver:46},numericVectorOnly:true,
 limits:['Source-equivalent direction from supplied 48/46 numbers; actual initial score generation and event-to-event changes are NOT yet in the numeric runner']}));
