import {ABILITY_NAMES,assertShape} from './panel.js';
import {OPENING_ABILITY_TOTALS,validateOpeningAbilities} from './direct-abilities.js';
import {createRandom,restoreRandom} from '../numeric/random.js';

// Count bounded compositions once. At each draw weight a legal integer by
// its number of possible completions, without retrying or truncating a score.
const bounds={min:30,max:90,range:60};
const counts=[Array.from({length:361},(_,n)=>Number(n===0))];
for(let slots=1;slots<=6;slots++)
 counts.push(Array.from({length:361},(_,n)=>{
  let count=0;
  for(let x=0;x<=Math.min(bounds.range,n);x++)count+=counts[slots-1][n-x];
  return count;
 }));
function draft(rng,difficulty){
 if(!Object.hasOwn(OPENING_ABILITY_TOTALS,difficulty))throw new RangeError('Unknown opening difficulty');
 let rest=OPENING_ABILITY_TOTALS[difficulty]-6*bounds.min;
 const abilities=Object.fromEntries(ABILITY_NAMES.map((name,i)=>{
  const left=ABILITY_NAMES.length-i-1;
  let rank=Math.floor(rng.next()*counts[left+1][rest]),x=0;
  for(;x<=Math.min(bounds.range,rest);x++){
   rank-=counts[left][rest-x];
   if(rank<0)break;
  }
  rest-=x;
  return [name,bounds.min+x];
 }));
 validateOpeningAbilities(abilities,difficulty);
 return {version:1,difficulty,abilities,random:rng.snapshot()};
}
export function validateDirectAbilityDraft(candidate){
 assertShape(candidate,['version','difficulty','abilities','random']);
 if(candidate.version!==1)throw new RangeError('Unknown ability draft version');
 validateOpeningAbilities(candidate.abilities,candidate.difficulty);restoreRandom(candidate.random);
 return candidate;
}
export const createDirectAbilityDraft=(seed,difficulty)=>draft(createRandom(seed),difficulty);
export function rerollDirectAbilityDraft(previous,difficulty=previous.difficulty){
 validateDirectAbilityDraft(previous);
 return draft(restoreRandom(previous.random),difficulty);
}
