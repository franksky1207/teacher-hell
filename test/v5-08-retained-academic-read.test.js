import test from 'node:test';
import assert from 'node:assert/strict';
import { eventWorld } from './support/event-fixtures.js';
import { request } from './support/runtime.js';
import { prepareWorldOperation } from '../src/runtime/transactions.js';
import { academicState, retainedCheckedAcademicProjection, withStoredDraftAcademicProjection } from '../src/runtime/academics.js';
import { claimCheckedOpening, createSave, restoreMaterializedV3, restoreOwnedText } from '../src/storage/format.js';

function academicEnvelope() {
  const opening = eventWorld(74);
  const op = { ...request(opening, 'v5-08-academic-open', [{ type: 'academic', action: 'open' }]), calendarContext: { kind: 'routine' } };
  const world = prepareWorldOperation(opening, op).world;
  return createSave(world, opening);
}

test('restoreMaterializedV3 with retainAcademic:readOnly retains frozen academic projection without freezing 223MB world or granting transaction claim', () => {
  const envelope = academicEnvelope();
  const expected = academicState(envelope.world);

  const withoutRetain = restoreMaterializedV3(structuredClone(envelope));
  assert.equal(Object.isFrozen(withoutRetain.world), false);
  assert.equal(retainedCheckedAcademicProjection(withoutRetain.world), null);

  const retainedRead = restoreMaterializedV3(structuredClone(envelope), { retainAcademic: 'readOnly' });
  assert.equal(Object.isFrozen(retainedRead.world), false);
  assert.equal(claimCheckedOpening(retainedRead), null);
  const retained = retainedCheckedAcademicProjection(retainedRead.world);
  assert.ok(retained);
  assert.equal(Object.isFrozen(retained), true);
  assert.deepEqual(retained, expected);

  // readOnly projections must never enter the writable transaction draft path
  const draft = structuredClone(retainedRead.world);
  let usedStored = false;
  withStoredDraftAcademicProjection(draft, retainedRead.world, stored => { usedStored = stored; return { duplicate: false }; });
  assert.equal(usedStored, false);
});

test('restoreOwnedText with retainAcademic:readOnly retains checked academic projection without transactionSource', async () => {
  const envelope = academicEnvelope();
  const expected = academicState(envelope.world);
  const json = JSON.stringify(envelope);

  const retainedRead = await restoreOwnedText(async () => json, { retainAcademic: 'readOnly' });
  assert.equal(Object.isFrozen(retainedRead.world), false);
  assert.equal(claimCheckedOpening(retainedRead), null);
  const retained = retainedCheckedAcademicProjection(retainedRead.world);
  assert.ok(retained);
  assert.equal(Object.isFrozen(retained), true);
  assert.deepEqual(retained, expected);
});

test('retainedCheckedAcademicProjection rejects copied or identity-tampered worlds', () => {
  const envelope = academicEnvelope();
  const retainedRead = restoreMaterializedV3(structuredClone(envelope), { retainAcademic: 'readOnly' });
  assert.ok(retainedCheckedAcademicProjection(retainedRead.world));

  const cloned = structuredClone(retainedRead.world);
  assert.equal(retainedCheckedAcademicProjection(cloned), null);

  retainedRead.world.identity.careerId = 'forged';
  assert.equal(retainedCheckedAcademicProjection(retainedRead.world), null);
});
