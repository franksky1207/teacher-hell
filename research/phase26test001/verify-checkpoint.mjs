/** Strict, read-only verification of an official UI export. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {restoreSave} from '../../src/storage/format.js';
import {runtimeOf} from '../../src/runtime/model.js';
const bytes=await readFile(process.argv[2]);
const v=restoreSave(bytes.toString('utf8')),w=v.world,r=runtimeOf(w);
assert.equal(v.version,3);
assert.equal(r.plan.startYear,2026);
assert.ok(w.position.date>='2026-07-20'&&w.position.date<='2027-01-22','Outside the authorized semester');
const reviews=r.history.filter(h=>h.type==='semester-review').map(h=>({
 date:h.at.date,id:h.id,acknowledged:r.history.some(a=>a.type==='semester-review-read'&&a.data.reviewId===h.id)
}));
console.log(JSON.stringify({sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,date:w.position.date,
 slot:w.position.slotId,revision:r.revision,history:r.history.length,commits:r.commits.length,
 openingRevision:v.opening?runtimeOf(v.opening).revision:null,openingDate:v.opening?.position.date??null,reviews,
 firstSemesterAcknowledged:reviews.some(q=>q.date==='2027-01-22'&&q.acknowledged)},null,2));
