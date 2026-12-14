// Run with Node 24 from the candidate root, supplying the baseline checkout.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const moduleAt=(dir,name)=>import(pathToFileURL(resolve(dir,'src',name+'.js')));
const [{planTgDraw:before},{planTgDraw:after},{createRandom}]=await Promise.all([
 moduleAt(process.argv[2],'runtime/tg-draw'),moduleAt('.','runtime/tg-draw'),moduleAt('.','numeric/random')]);
assert.notEqual(before,after);
const hash=createHash('sha256');
let pairs=0;
for(const layout of ['shared','mixed','distinct']){
 const slots=['early','p1','p2','study1','study2'].map(id=>({id}));
 const candidates=Array.from({length:8},(_,i)=>{
  const rows=k=>Object.freeze(Array.from({length:5},(_,j)=>Object.freeze({a:'s'+((k+i+j)%8),b:'s'+((k+i+j+2)%8)})));
  const first=rows(0),ids=slots.slice(i%3).map(s=>s.id);
  return {type:i%2?'T':'G',storyId:'case'+i,studentSlots:['a','b'],slotIds:ids,
   bindingsBySlot:Object.fromEntries(ids.map((id,k)=>[id,layout==='shared'||layout==='mixed'&&k%2===0?first:rows(k)]))};
 });
 for(const priorityChance of [0,.5,1])for(let seed=1;seed<=256;seed++){
  const run=fn=>{
   const rng=createRandom(seed);
   const casting={priorityChance,reservedStudentIds:['s1'],count:id=>Number(id[1])%2,
    factor:id=>1+Number(id[1])/10,roleWeight:(_,key,id)=>1+Number(id[1])};
   return [fn(rng,{hasTWindow:seed%2===0,candidates,slots,casting,balanced:seed%3===0}),rng.snapshot()];
  };
  const old=run(before),next=run(after);
  assert.deepEqual(next,old);
  hash.update(JSON.stringify(next));pairs++;
 }
}
console.log(JSON.stringify({pairs,sha256:hash.digest('hex')}));
