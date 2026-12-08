import assert from 'node:assert/strict';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {castingDirections} from '../src/runtime/tg-cast-directions.generated.js';
import {execFileSync} from 'node:child_process';
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'});
const counts={T:0,G:0};
for(const story of TG_CAREER_CATALOG){
 counts[story.type]++;
 const q=TG_ACTIVE_QUALIFICATIONS[story.id];
 assert.equal(q.sha256,story.sha256,story.id);
 assert.deepEqual(q.roles.map(r=>r.key).sort(),story.roleSlots.map(r=>r.key).sort(),story.id);
 if(q.roles.some(r=>r.kind==='caregiver'))assert.ok(story.fourCodes.every(code=>!['9-3','9-4'].includes(code)),story.id);
 assert.equal(castingDirections.has(story.id),story.type==='T',story.id);
}
assert.deepEqual(counts,{T:648,G:1752});
run('scripts/tg-cast-directions.mjs','--verify');
run('--test','test/tg-career-catalog.test.js','test/tg-draw.test.js','test/tg-eligibility.test.js','test/tg-career-state.test.js','test/tg-exposure-selection.test.js','test/p-career.test.js','test/p4-calendar.test.js','test/semester-retry.test.js');
