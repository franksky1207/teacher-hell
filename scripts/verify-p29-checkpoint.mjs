/** Independent cold-read audit of a real checkpoint produced by verify-p29-career.
 * No synthetic dates/records become a save; the calendar census is only a comparator.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {restoreSave} from '../src/storage/format.js';
import {studentAppearanceUnit,studentAppearanceState} from '../src/runtime/student-appearance.js';
import {addDays} from '../src/calendar/civil.js';
import {calendarDay,gradeAt,careerRange} from '../src/calendar/calendar.js';
const [path]=process.argv.slice(2);
assert.ok(path,'Usage: node scripts/verify-p29-checkpoint.mjs validated-v3-file');
const bytes=readFileSync(path),saved=restoreSave(bytes.toString()),w=saved.world,r=w.extensions['teacher-hell/world'];
const rows=r.history.filter(h=>h.type==='student-appearance-v1'),completed=rows.filter(h=>h.data.phase==='completed'),cancelled=rows.filter(h=>h.data.phase==='cancelled');
const expected=new Map(),actual=new Map(),combinations=new Set(),mode={},dayTypes={},slots={},people={};
const inc=(v,k)=>v[k]=(v[k]??0)+1;
for(let d=careerRange(r.plan.startYear).start;d<w.position.date;d=addDays(d,1)){const u=studentAppearanceUnit(r.plan,d);if(u)expected.set(u.unitKey,d);}
for(const row of completed){
 const v=row.data;inc(mode,v.mode);inc(slots,row.at.slotId);inc(people,v.actorId);
 const day=calendarDay(row.at.date,gradeAt(row.at.date,r.plan.startYear),r.plan.calendarVersion);inc(dayTypes,day.kind);
 if(actual.has(v.unitKey))throw Error('Duplicate completion unit '+v.unitKey);
 actual.set(v.unitKey,v);
 const combo=JSON.stringify([v.actorId,v.wear,v.expression]);assert.ok(!combinations.has(combo),'Duplicate appearance combination');combinations.add(combo);
}
for(const row of cancelled)if(!actual.has(row.data.unitKey))actual.set(row.data.unitKey,row.data);
const missing=[...expected].filter(([key])=>!actual.has(key));
const state=studentAppearanceState(w);
assert.deepEqual({...state.counts},people);
let deferred=completed.filter(r=>r.data.targetSlotId&&r.data.targetSlotId!==r.at.slotId).length;
console.log(JSON.stringify({sha256:createHash('sha256').update(bytes).digest('hex'),coldRead:true,position:w.position,revision:r.revision,totalFormalCommands:r.commits.length,
 expectedBeforeCurrentDate:expected.size,completed:completed.length,cancelled:cancelled.length,missing,deferred,mode,dayTypes,slots,people,
 duplicateUnits:0,duplicateCombinations:0,randomSha256:createHash('sha256').update(JSON.stringify(w.random)).digest('hex')},null,2));
assert.equal(missing.length,0,'Unexpected missing appearance in reached complete units');
