import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCandidate } from '../src/player/creation.js';
import { createCareerOpening } from '../src/runtime/opening.js';
import { createId } from '../src/contracts/foundation.js';
import { STATE_NAMES, ABILITY_NAMES } from '../src/player/panel.js';
import { deriveWorldPanel } from '../src/social/reputation.js';
import { nextProgression } from '../src/runtime/progression-core.js';
import { createCompilerSettlementSession, compilerDirectPanel } from '../src/changes/settlement.js';
import { compileFailure, HOMEROOM_KEY } from '../src/runtime/homeroom.js';
import { prepareWorldOperation, prepareWorldDraftForStoredCommit } from '../src/runtime/transactions.js';

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  for (const v of Object.values(obj)) deepFreeze(v);
  return Object.freeze(obj);
}

const mkMap = (keys, vals) => Object.fromEntries(keys.map((k, i) => [k, Array.isArray(vals) ? vals[i] : vals]));

function makeOpening(careerKey = '19B-fixed-2') {
  return createCareerOpening({
    candidate: createCandidate({ seed: 74, playerId: 'teacher', schoolId: 'school' }),
    seed: 75,
    taipeiDate: '2026-11-06',
    difficulty: 'normal',
    subject: '國文',
    careerKey,
  });
}

test('CAND-A1 revert: conflicting teacherStates + pTeacherState is rejected and directPanel returns null', () => {
  const opening = makeOpening('direct-test');
  const num = structuredClone(opening.numeric);
  num.evolution.world.player.abilities = mkMap(ABILITY_NAMES, [55, 60, 65, 50, 70, 75]);
  num.evolution.world.teacherStates = mkMap(STATE_NAMES, [50, 60, 70, 40]);
  num.evolution.world.pTeacherState = { version: 1, offset: mkMap(STATE_NAMES, [5, 0, 0, 0]) };

  const sess = createCompilerSettlementSession(deepFreeze(structuredClone(num)));
  assert.equal(compilerDirectPanel(sess), null, 'directPanel must return null when pTeacherState is present');
  assert.throws(() => deriveWorldPanel(sess.world()), /Conflicting teacher state sources/);
  assert.throws(() => deriveWorldPanel(num.evolution.world), /Conflicting teacher state sources/);

  const wBad = structuredClone(opening);
  wBad.numeric = structuredClone(num);
  assert.throws(() => compileFailure(wBad, { directHeadless: true }), /Conflicting teacher state sources/);
  assert.throws(() => prepareWorldOperation(wBad, {
    id: createId('operation', ['conflict-1']),
    attemptId: wBad.identity.attemptId,
    expectedRevision: 0,
    actorId: 'teacher',
    preconditions: [],
    operations: [{ type: 'p-adopt', version: 1, eligibleFrom: wBad.position.date }],
  }), /Conflicting teacher state sources/);
});

test('CAND-A1 revert: unfrozen settlement and corrupted pTeacherState are rejected', () => {
  const opening = makeOpening('direct-test');
  const unfrozen = structuredClone(opening.numeric);
  unfrozen.evolution.world.player.abilities = mkMap(ABILITY_NAMES, 50);
  unfrozen.evolution.world.teacherStates = mkMap(STATE_NAMES, 50);
  assert.throws(() => createCompilerSettlementSession(unfrozen), /immutable/);

  const badWorld = structuredClone(opening);
  badWorld.numeric.evolution.world.pTeacherState = { version: 1, offset: mkMap(STATE_NAMES, [NaN, 0, 0, 0]) };
  assert.throws(() => prepareWorldOperation(badWorld, {
    id: createId('operation', ['bad-offset']),
    attemptId: badWorld.identity.attemptId,
    expectedRevision: 0,
    actorId: 'teacher',
    preconditions: [],
    operations: [{ type: 'p-adopt', version: 1, eligibleFrom: badWorld.position.date }],
  }));
});

test('CAND-A2: compileFailure with precomputedPanel matches deriveWorldPanel across pTeacherState & direct boundaries', () => {
  const base = makeOpening('19B-fixed-2');
  delete base.numeric.evolution.world.teacherStates;

  const pOffsets = [
    mkMap(STATE_NAMES, 0),
    mkMap(STATE_NAMES, [10, 5, 0, 0]),
    mkMap(STATE_NAMES, [-15, 0, -10, 0]),
    mkMap(STATE_NAMES, [-100, 0, 0, 0]),     // drops one state to 0
    mkMap(STATE_NAMES, [-60, 0, 0, 0]),      // partial negative offset
    mkMap(STATE_NAMES, [80, 0, 0, 0]),       // clamps above 100
    mkMap(STATE_NAMES, [-100, -100, 10, 0]), // multiple zero states
  ];

  for (const offset of pOffsets) {
    const w = structuredClone(base);
    w.numeric.evolution.world.pTeacherState = { version: 1, offset };
    const panel = deriveWorldPanel(w.numeric.evolution.world);
    const withPrecomputed = compileFailure(w, { directHeadless: false, panel });
    const withoutPrecomputed = compileFailure(w, { directHeadless: false });
    assert.deepEqual(withPrecomputed, withoutPrecomputed);
  }

  // Direct career mode (teacherStates present, no pTeacherState)
  const directBase = makeOpening('direct-test');
  delete directBase.numeric.evolution.world.pTeacherState;

  for (const states of [
    mkMap(STATE_NAMES, [50, 60, 70, 80]),
    mkMap(STATE_NAMES, [0, 60, 70, 80]),
    mkMap(STATE_NAMES, [0, 100, 0, 100]),
  ]) {
    const w = structuredClone(directBase);
    w.numeric.evolution.world.teacherStates = states;
    const panel = deriveWorldPanel(w.numeric.evolution.world);
    assert.deepEqual(
      compileFailure(w, { directHeadless: true, panel }),
      compileFailure(w, { directHeadless: true }),
    );
  }

  // Missing HOMEROOM_KEY still returns null
  const noHomeroom = structuredClone(base);
  delete noHomeroom.extensions[HOMEROOM_KEY];
  assert.equal(compileFailure(noHomeroom, { panel: deriveWorldPanel(noHomeroom.numeric.evolution.world) }), null);
});

test('CAND-A2: multi-step 19B-fixed-2 progression commits cleanly without errors', () => {
  let state = makeOpening('19B-fixed-2');
  for (let step = 1; step <= 15; step++) {
    const plan = nextProgression(state);
    if (!plan?.request) break;
    const res = prepareWorldOperation(state, plan.request);
    assert.ok(res.receipt);
    assert.equal(res.world.extensions['teacher-hell/world'].revision, step + 1);
    state = res.world;
  }
});
