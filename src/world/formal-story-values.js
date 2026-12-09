import {sampleCenteredUnit} from './people.js';
/** V1 T/G holders for semantics missing from the older world. This is part of
 * the existing numeric world and N6 transaction, not a second save or life
 * simulation. The old measures still needed by non-story systems keep their
 * existing owners until those systems are explicitly migrated. */
import {hasDirectTeacher} from '../player/direct-abilities.js';
import {createRandom} from '../numeric/random.js';
import {numericValue} from '../numeric/math.js';
import {assertShape} from '../player/panel.js';

const player=['9-3'];
const student=['6-3','6-4','9-3','9-4','11-1','11-2'];
const caregiver=['6-3','6-4','11-1','11-2'];
const ranges=Object.freeze({
 '8-1':[35,60],'8-2':[5,25],
 '9-1':[40,65],'9-2':[40,65],
 '10-1':[35,60],'10-2':[5,25],'10-3':[40,65],'10-4':[40,65],
 '11-3':[20,45],'11-4':[15,40],
 '12-1':[0,20],'12-2':[10,35],'12-3':[0,15],'12-4':[0,15]
});
const keys=Object.keys(ranges);
export const missingFormalStoryRelationshipCode=code=>Object.hasOwn(ranges,code);
export const usesFormalStoryPersonValue=(kind,code)=>
 (kind==='player'?player:kind==='student'?student:kind==='caregiver'?caregiver:[]).includes(code);

function seedFor(key){
 let seed=0x811c9dc5;
 for(const ch of JSON.stringify(key))seed=Math.imul(seed^ch.codePointAt(0),0x01000193);
 return seed>>>0;
}
function fields(codes,careerId,id,kind,limits,centered=false){
 const rng=createRandom(seedFor(['formal-story-values-v1',careerId,id,kind]));
 return Object.fromEntries(codes.map(code=>{
  const [a,b]=limits(code);
  return [code,centered?a+(b-a)*(sampleCenteredUnit(rng)+sampleCenteredUnit(rng))/2:Math.round((a+(b-a)*(rng.next()+rng.next())/2)*100)/100];
 }));
}
function activeIds(world){
 const ids=new Set(world.classroom.studentIds),care=new Set(world.careLinks.filter(link=>ids.has(link.studentId)).map(link=>link.caregiverId));
 return {ids,care};
}
export function extendFormalStoryValues(world,careerId){
 const out=structuredClone(world.formalStoryValues??{version:1,people:{},towardTeacher:{}});
 const teacher=world.player.current.playerId,direct=hasDirectTeacher(world);
 const {ids,care}=activeIds(world);
 for(const id of [...(direct?[]:[teacher]),...ids,...care]){
  const kind=id===teacher?'player':world.people[id]?.kind;
  const extra=kind==='player'?player:kind==='student'?student:kind==='caregiver'?caregiver:null;
  if(!extra)throw new RangeError('Unauthorized formal story numerical actor');
  out.people[id]??=fields(extra,careerId,id,'personal',code=>direct&&kind==='student'&&code==='9-3'?[50,50]:[0,100],direct);
  if(kind!=='player')out.towardTeacher[id]??=fields(keys,careerId,id,'toward-teacher',code=>direct?(['8-1','8-2'].includes(code)||kind==='student'&&['9-1','9-2'].includes(code)?[50,50]:[0,100]):ranges[code],direct);
 }
 return out;
}
export function validateFormalStoryValues(world,record){
 assertShape(record,['version','people','towardTeacher']);
 if(record.version!==1)throw new RangeError('Unknown formal story value version');
 for(const table of [record.people,record.towardTeacher])assertShape(table,Object.keys(table));
 const teacher=world.player.current.playerId;
 const allowed=(id)=>id===teacher?(hasDirectTeacher(world)?null:player):world.people[id]?.kind==='student'?student:world.people[id]?.kind==='caregiver'?caregiver:null;
 const check=(r,columns)=>{assertShape(r,columns);Object.values(r).forEach(numericValue);};
 for(const [id,r] of Object.entries(record.people)){
  const columns=allowed(id);
  if(!columns)throw new RangeError('Context-only or unknown actor cannot own a story score');
  check(r,columns);
 }
 for(const [id,r] of Object.entries(record.towardTeacher)){
  if(id===teacher||!Object.hasOwn(record.people,id))throw new RangeError('Invalid directed story score owner');
  check(r,keys);
 }
 const {ids,care}=activeIds(world);
 if(!hasDirectTeacher(world)&&!Object.hasOwn(record.people,teacher)||[...ids,...care].some(id=>!Object.hasOwn(record.people,id)||!Object.hasOwn(record.towardTeacher,id)))
  throw new RangeError('Missing current roster story score');
}
