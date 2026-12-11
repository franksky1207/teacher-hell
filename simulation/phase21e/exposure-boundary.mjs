/** Date-isolated zero-exposure priority probe on the existing school fixture.
 * This is not a career, and no temporary state leaves this Node process. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {academicAt} from '../../test/support/senior-academic.js';
import {eventWorld} from '../../test/support/event-fixtures.js';
import {tgCareerDay,buildTgCareerEligibility} from '../../src/runtime/tg-eligibility.js';
import {TG_CAREER_CATALOG} from '../../src/runtime/tg-career-catalog.js';
import {planTgDraw} from '../../src/runtime/tg-draw.js';
import {tgCastingContext} from '../../src/runtime/tg-career-casting.js';
import {createRandom} from '../../src/numeric/random.js';
import {manifest} from '../phase21d-contract.mjs';
const results=[];
for(const date of ['2027-10-12','2028-09-12','2029-03-12']){
 const w=academicAt(eventWorld(),date);
 const {day,hasTWindow,candidates,rejected}=buildTgCareerEligibility(w,TG_CAREER_CATALOG);
 assert(tgCareerDay(w).eligible&&day.eligible);
 const cast=tgCastingContext(w);
 const students=w.numeric.evolution.world.classroom.studentIds;
 const eligible=new Set(candidates.flatMap(c=>Object.values(c.bindingsBySlot).flatMap(rows=>rows.flatMap(row=>c.studentSlots.map(k=>row[k])))));
 let designed=0,selected=0,examined=0,priority=0;
 const rejectionReasons={};
 for(const {reason} of rejected)rejectionReasons[reason]=(rejectionReasons[reason]??0)+1;
 for(const {seed} of manifest.seeds.slice(0,20)){
  const r=planTgDraw(createRandom(seed),{hasTWindow,candidates,slots:day.slots,casting:cast,balanced:true});
  designed+=r.target;selected+=r.selected.length;
  examined+=r.selected.filter(s=>s.priorityChecked).length;
  priority+=r.selected.filter(s=>s.priorityStudent!==null).length;
 }
 if(cast.priorityChance===1)assert.equal(examined,priority);
 if(cast.priorityChance===0)assert.equal(priority,0);
 results.push({date,chance:cast.priorityChance,candidates:candidates.length,rejectionReasons,eligibleOriginalStudents:students.filter(id=>eligible.has(id)).length,designed,selected,examined,priority});
}
await writeFile(process.argv[2]??'/tmp/21e-boundary.json',JSON.stringify({kind:'isolated legal pool; no presentation or exposures earned',seeds:manifest.seeds.slice(0,20),results},null,2)+'\n');
console.log(results);
