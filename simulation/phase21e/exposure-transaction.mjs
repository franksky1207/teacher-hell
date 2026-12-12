/** Date-isolated acceptance of an actual priority reservation through the real
 * T/G transaction, not a claim about the rate for a complete career. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {academicAt} from '../../test/support/senior-academic.js';
import {eventWorld} from '../../test/support/event-fixtures.js';
import {request} from '../../test/support/runtime.js';
import {tgCurrentCareerReservation,tgCareerStatus} from '../../src/runtime/tg-career-state.js';
import {tgFormalExposureCounts} from '../../src/runtime/tg-career-casting.js';
import {runtimeOf} from '../../src/runtime/model.js';
import {prepareWorldOperation} from '../../src/runtime/transactions.js';
import {sourceFor} from '../phase21d-source.mjs';
const date='2029-03-12',position='early';
let w=academicAt(eventWorld(),date,position);
let last=null;
function tx(tag,operation,source=null){
 const q={...request(w,'phase21e-priority-'+tag,[operation]),calendarContext:{kind:'formal-event'}};
 const result=prepareWorldOperation(w,q,{tgSource:source});
 w=result.world;last=q;
}
tx('draw',{type:'tg-career-draw'});
const reservation=tgCurrentCareerReservation(w);
const draw=runtimeOf(w).history.findLast(h=>h.type==='tg-career-draw').data;
const assigned=draw.selected.find(s=>s.storyId===reservation.storyId);
assert(assigned.priorityChecked&&assigned.priorityStudent,'full high-three priority');
const id=assigned.priorityStudent;
assert.equal(tgFormalExposureCounts(w).get(id)??0,0);
const {source,claims}=await sourceFor(reservation);
tx('start',{type:'tg-career-start',storyId:reservation.storyId},source);
assert.equal(tgFormalExposureCounts(w).get(id)??0,0);
tx('choice',{type:'tg-career-confirm',storyId:reservation.storyId,optionId:'A',pages:claims('opening',reservation)},source);
const afterChoice=tgFormalExposureCounts(w).get(id)??0;
const resultId=tgCareerStatus(w,reservation).confirmed.resultId;
tx('finish',{type:'tg-career-finish',storyId:reservation.storyId,pages:claims(resultId,reservation)},source);
const afterFinish=tgFormalExposureCounts(w).get(id)??0;
assert.equal(afterFinish,1);
const duplicate=prepareWorldOperation(w,last,{tgSource:source});
assert(duplicate.duplicate);
assert.equal(tgFormalExposureCounts(duplicate.world).get(id),1);
await writeFile(process.argv[2]??'/tmp/phase21e-exposure-transaction.json',JSON.stringify({kind:'date-isolated formal priority and exposure transaction',date,storyId:reservation.storyId,resultId,priorityChance:1,priorityStudentWasReserved:true,onReservation:0,onStart:0,afterChoice,afterFinish,afterResend:1},null,2)+'\n');
