import {ABILITY_NAMES,assertShape,identifier} from './panel.js';
import {numericValue} from '../numeric/math.js';
import {restoreRandom} from '../numeric/random.js';

export const DIRECT_PLAYER_VERSION=3;
export const OPENING_ABILITY_TOTALS=Object.freeze({easy:450,normal:360,hard:270});

export function validateAbilities(values){
 assertShape(values,ABILITY_NAMES);
 for(const name of ABILITY_NAMES)numericValue(values[name]);
 return values;
}
export function validateOpeningAbilities(values,difficulty){
 validateAbilities(values);
 if(!Object.hasOwn(OPENING_ABILITY_TOTALS,difficulty)||ABILITY_NAMES.some(k=>values[k]<30||values[k]>90)||
  Math.abs(ABILITY_NAMES.reduce((sum,k)=>sum+values[k],0)-OPENING_ABILITY_TOTALS[difficulty])>1e-9)
  throw new RangeError('Invalid opening ability range or difficulty total');
 return values;
}

/** New profile owns six current values; there is no initial/current teacher
 * personal-code record or shadow copy of the ability scores. */
export function makeDirectTeacher({current,abilities,random,difficulty}){
 validateOpeningAbilities(abilities,difficulty);
 return validateDirectTeacher(structuredClone({version:DIRECT_PLAYER_VERSION,phase:'confirmed',current,abilities,year:1,random}));
}
export function validateDirectTeacher(player){
 assertShape(player,['version','phase','current','abilities','year','random',...(Object.hasOwn(player,'origin')?['origin']:[])]);
 if(player.version!==DIRECT_PLAYER_VERSION||player.phase!=='confirmed'||!Number.isSafeInteger(player.year)||player.year<1)
  throw new RangeError('Invalid direct teacher profile');
 const c=player.current;
 assertShape(c,['playerId','schoolId','outlook','evaluations']);
 identifier(c.playerId);identifier(c.schoolId);
 if(c.playerId===c.schoolId)throw new RangeError('Teacher and school identities must differ');
 assertShape(c.outlook,['fromId','toId','values']);
 if(c.outlook.fromId!==c.playerId||c.outlook.toId!==c.schoolId)throw new RangeError('Invalid teacher outward relationship');
 assertShape(c.outlook.values,['5-4']);numericValue(c.outlook.values['5-4']);
 if(!Array.isArray(c.evaluations)||!c.evaluations.length)throw new RangeError('Evaluation sources required');
 const ids=new Set();
 for(const e of c.evaluations){
  const reference=Object.hasOwn(e,'reference');
  assertShape(e,['sourceId','kind','targetId','scope','weight',reference?'reference':'values']);
  identifier(e.sourceId);identifier(e.scope);
  if(ids.has(e.sourceId)||e.sourceId===c.playerId||e.targetId!==c.playerId||
   !Number.isFinite(e.weight)||e.weight<0||(!reference)!==(e.kind==='bootstrap'))
   throw new RangeError('Invalid direct teacher evaluation');
  ids.add(e.sourceId);
  if(reference){
   assertShape(e.reference,['type','key']);identifier(e.reference.key);
   if(!['person','group'].includes(e.kind)||e.reference.type!==(e.kind==='person'?'person-evaluation':'group-evaluation'))
    throw new RangeError('Invalid evaluation reference');
  }else{
   assertShape(e.values,['5-1','5-3','5-4','8-1','8-2']);Object.values(e.values).forEach(numericValue);
  }
 }
 if(Object.hasOwn(player,'origin')){
  const o=player.origin;assertShape(o,['version','kind','seed','count','staffIds']);
  if(o.version!==1||o.kind!=='experienced'||!Number.isInteger(o.seed)||o.seed<0||o.seed>0xffffffff||![4,6].includes(o.count)||
   !Array.isArray(o.staffIds)||o.staffIds.length!==3||new Set(o.staffIds).size!==3)
   throw new RangeError('Invalid direct veteran provenance');
  o.staffIds.forEach(identifier);
 }
 restoreRandom(player.random);
 validateAbilities(player.abilities);
 return player;
}
export const hasDirectTeacher=world=>world.player.version===DIRECT_PLAYER_VERSION;

/** Replace only the direct score record. The future atomic transaction owns
 * application and history; this function never calculates a story delta. */
export function withDirectAbilities(player,abilities){
 validateDirectTeacher(player);validateAbilities(abilities);
 return structuredClone({...player,abilities});
}
