/** Forecast-only seed-address search. No confidence/proof is awarded here.
 * Fits the branch-owned replay engine: once a seed/address seems useful, a
 * validated winter checkpoint and complete native replay must reproduce it. */
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createId} from '../src/contracts/foundation.js';
import {restoreSave} from '../src/storage/format.js';
import {addDays} from '../src/calendar/civil.js';
import {pDay} from '../src/runtime/p-career.js';
import {runtimeOf} from '../src/runtime/model.js';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {buildTgCareerEligibility} from '../src/runtime/tg-eligibility.js';
import {tgCastingContext} from '../src/runtime/tg-career-casting.js';
import {planTgDraw} from '../src/runtime/tg-draw.js';
import {createRandom,restoreRandom} from '../src/numeric/random.js';
import {academicAt} from '../test/support/senior-academic.js';

const [dir,checkpoint,until,ids,limitText='128']=process.argv.slice(2);
const limit=Number(limitText),targets=new Set(ids?.split(',')??[]);
assert.ok(dir&&/^\d{4}-\d\d-\d\d$/.test(checkpoint)&&/^\d{4}-\d\d-\d\d$/.test(until));
assert.ok(Number.isInteger(limit)&&limit>0&&limit<=4096&&targets.size>0);
const files=(await readdir(dir)).filter(f=>/^\d{4}-\d\d-\d\d\.save$/.test(f)).sort(),index=new Set(files);
assert.ok(index.has(checkpoint+'.save'),'Need authentic academic prefix at cutoff');
const load=async date=>restoreSave(await readFile(dir+'/'+date+'.save','utf8')).world;
let state=await load(checkpoint);
const scope=TG_CAREER_CATALOG.filter(x=>targets.has(x.id));
const used=runtimeOf(state).history.filter(h=>h.type==='tg-career-draw').flatMap(h=>h.data.selected.map(s=>s.storyId));
const variants=Array.from({length:limit},(_,address)=>{
 const id=createId('attempt',['19F-TG',checkpoint,String(address)]);
 let seed=0x811c9dc5;
 for(const c of 'TG-career-v1:'+id)seed=Math.imul(seed^c.codePointAt(0),0x01000193);
 return {address,rng:createRandom(seed>>>0),used:new Set(used),found:new Set()};
});
for(let date=addDays(checkpoint,1);date<=until;date=addDays(date,1)){
 const ownerDate=index.has(date+'.save'),day=pDay(date);
 if(day.category==='TG'&&(ownerDate||scope.some(story=>story.type==='G'||story.window?.dates.includes(date)))){
  const w=academicAt(state,date,day.firstSlot);
  const visible=buildTgCareerEligibility(w,scope).candidates.some(x=>targets.has(x.storyId));
  if(visible||ownerDate){
   const compiled=buildTgCareerEligibility(w,TG_CAREER_CATALOG),{hasTWindow,candidates}=compiled,casting=tgCastingContext(w),slots=compiled.day.slots;
   for(const v of variants){
    const rng=ownerDate?v.rng:restoreRandom(v.rng.snapshot());
    const plan=planTgDraw(rng,{hasTWindow,candidates:candidates.filter(x=>!v.used.has(x.storyId)),slots,casting});
    for(const s of plan.selected){
     if(ownerDate)v.used.add(s.storyId);
     if(!targets.has(s.storyId)||v.found.has(s.storyId))continue;
     v.found.add(s.storyId);console.log(JSON.stringify({address:v.address,checkpoint,date,id:s.storyId,slot:s.slotId,forecastOnly:true}));
    }
   }
  }
 }
 if(ownerDate)state=await load(date);
}
