// Research only. Keeps the legacy anonymous peer model so initial range and paper effects are isolated.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const v=process.env.PHASE21E;
assert(['initial-45-95','initial-45-95+paper'].includes(v));
const old='rng.uniform(35,85)+rng.uniform(35,85)+rng.uniform(35,85)';
const nominal='s.mastery-difficulty';
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(!url.endsWith('/src/academics/learning.js'))return r;
 let s=String(r.source);
 assert.equal(s.split(old).length,2);
 s=s.replace(old,'rng.uniform(45,95)+rng.uniform(45,95)+rng.uniform(45,95)');
 // Support replay using the pre-adoption source or the new policy-gated source.
 if(v.endsWith('+paper')){
   const gated='s.mastery-(paperPolicy===MASTERY_PAPER?difficulty*(1.5-s.mastery/100):difficulty)';
   if(s.includes(gated)) s=s.replace(gated,'s.mastery-difficulty*(1.5-s.mastery/100)');
   else {assert.equal(s.split(nominal).length,2);s=s.replace(nominal,'s.mastery-difficulty*(1.5-s.mastery/100)');}
 }
 return {...r,source:s};
}});
