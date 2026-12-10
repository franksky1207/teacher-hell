/** Source-backed P6 numeric terminal preflight. Four H4 weeks and one P6
 * completion per week are explicit terminal gates. No story narrative, art,
 * role casting or conjectured graduation outcomes enter numerical state.
 */
import assert from 'node:assert/strict';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';
import {p6Week} from '../src/runtime/p6-career.js';
const counts=Object.fromEntries([1,2,3,4].map(n=>['week-'+n,0]));
for(const story of P6_CAREER_STORIES){
 assert.ok(Object.hasOwn(counts,story.trigger.poolRef),'Unknown P6 week '+story.id);
 assert.ok(!Object.hasOwn(story,'teacherDelta'),'P6 source now has numerical effects: '+story.id);
 const ds=story.trigger.dates;
 assert.ok(ds.length&&ds.every(d=>p6Week(d)===story.trigger.poolRef),'Invalid dated P6 window: '+story.id);
 counts[story.trigger.poolRef]++;
}
assert.ok(Object.values(counts).every(x=>x>0),'One of the four weekly P6 pools is empty');
console.log('NUMERIC_P6_TERMINAL_SOURCE '+JSON.stringify({status:'SOURCE_VERIFIED',stories:P6_CAREER_STORIES.length,weekPools:counts,
 teacherDeltas:0,terminalRequirements:{completedH4Weeks:4,completedP6Stories:4},
 unresolved:'Actual graduation qualification, career completion and chronological H4/P6 settlement are not inferred from catalogue'}));
