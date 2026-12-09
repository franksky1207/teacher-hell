/** Build only a clearly labelled date-isolated QA premise, never a strict run.
 * Uses the existing 19-F style dated school projection, executes official
 * academic/ceremony operations, and never writes P6 choices, dates or history.
 * The native unabridged counterpart is scripts/senior-integration.js.
 * Usage: node scripts/verify-p6-date-isolated-context.mjs 68 /tmp/p6-68.json
 * Use `base` instead of a number for the unchanged existing engineering attempt.
 * Add `--late-week-3` for a separate small 6/16 late-adoption scope without a
 * ceremony fixture; that scope cannot qualify a story requiring graduates.
 */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createId} from '../src/contracts/foundation.js';
import {forkWorldAttempt} from '../src/runtime/transactions.js';
import {readAftercare} from '../src/runtime/aftercare.js';
import {p6QualifiedGraduates} from '../src/runtime/p6-career.js';
import {createSave,encodeSave} from '../src/storage/format.js';
import {eventWorld} from '../test/support/event-fixtures.js';
import {academicAt,academicApply,seniorMarks,throughMay} from '../test/support/senior-academic.js';

const [rawNumber,file,...extra]=process.argv.slice(2);
const late=extra[0]==='--late-week-3';
assert.ok((rawNumber==='base'||/^\d+$/.test(rawNumber??''))&&file&&extra.length===Number(late),'supply `base` or a deterministic QA attempt number, and output file');
const number=rawNumber==='base'?null:Number(rawNumber);
assert.ok(number===null||Number.isSafeInteger(number));
const base=late?eventWorld():eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'});
const opening=number===null?base:forkWorldAttempt(base,{attemptId:createId('attempt',[late?'p6-scope-late-evidence':'p6-date-isolated-qa',String(number)]),
 seeds:{settlement:75,streams:Object.fromEntries(Object.keys(base.random).map(k=>[k,75]))}});
let w;
if(late){
 w=academicApply(academicAt(opening,'2029-06-16'),[{type:'academic',action:'open'}]);
}else{
 w=throughMay(seniorMarks({opening}));
 assert.equal(w.position.date,'2029-06-01');
 for(const activity of ['automatic','automatic','rest'])w=academicApply(w,[{type:'school-action',activity}]);
}
assert.equal(w.position.date,late?'2029-06-16':'2029-06-02');
const {adoption}=readAftercare(w),graduates=p6QualifiedGraduates(w,adoption);
assert.equal(adoption.mode,late?'late-adoption':'after-ceremony');
if(late){assert.equal(adoption.ceremonyFactId,null);assert.equal(graduates.length,0);}
else{
 assert.ok(adoption.ceremonyFactId);
 assert.ok(graduates.length>=4,'This QA premise lacks enough officially qualified graduates');
}
assert.ok(w.extensions['teacher-hell/testing'],'separate test provenance is mandatory');
await writeFile(file,encodeSave(createSave(w)),{flag:'wx'});
console.log(JSON.stringify({scope:'date-isolated-smoke',date:w.position.date,attemptId:w.identity.attemptId,graduates:graduates.length,output:file}));
