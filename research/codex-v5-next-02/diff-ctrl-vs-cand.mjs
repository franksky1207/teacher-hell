import assert from 'node:assert/strict';
import { createCandidate } from '/tmp/wt-ctrl-89ad5fe2/src/player/creation.js';
import { createCareerOpening } from '/tmp/wt-ctrl-89ad5fe2/src/runtime/opening.js';
import { createId } from '/tmp/wt-ctrl-89ad5fe2/src/contracts/foundation.js';
import { STATE_NAMES, ABILITY_NAMES } from '/tmp/wt-ctrl-89ad5fe2/src/player/panel.js';
import { deriveWorldPanel as ctrlDeriveWorldPanel } from '/tmp/wt-ctrl-89ad5fe2/src/social/reputation.js';
import { nextProgression } from '/tmp/wt-ctrl-89ad5fe2/src/runtime/progression-core.js';
import { encodeSave as ctrlEncodeSave } from '/tmp/wt-ctrl-89ad5fe2/src/storage/format.js';

import * as ctrlSettlement from '/tmp/wt-ctrl-89ad5fe2/src/changes/settlement.js';
import * as cand2bSettlement from '/tmp/wt-cand-de17ea63/src/changes/settlement.js';
import * as cand2cSettlement from '../../src/changes/settlement.js';

import * as ctrlTx from '/tmp/wt-ctrl-89ad5fe2/src/runtime/transactions.js';
import * as cand2cTx from '../../src/runtime/transactions.js';

import * as ctrlHomeroom from '/tmp/wt-ctrl-89ad5fe2/src/runtime/homeroom.js';
import * as cand2cHomeroom from '../../src/runtime/homeroom.js';
import { deriveWorldPanel as cand2cDeriveWorldPanel } from '../../src/social/reputation.js';
import { encodeSave as cand2cEncodeSave } from '../../src/storage/format.js';

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  for (const v of Object.values(obj)) deepFreeze(v);
  return Object.freeze(obj);
}

const mkMap = (keys, vals) => Object.fromEntries(keys.map((k, i) => [k, Array.isArray(vals) ? vals[i] : vals]));

const results = {
  a1_conflict_proof: {},
  a1_reverted_parity: [],
  a2_cases: [],
  multi_step_tx: [],
};

const baseOpening = createCareerOpening({
  candidate: createCandidate({ seed: 74, playerId: 'teacher', schoolId: 'school' }),
  seed: 75,
  taipeiDate: '2026-11-06',
  difficulty: 'normal',
  subject: '國文',
  careerKey: 'direct-test',
});

// 1. Prove why 2-B CAND-A1 was unsafe and verify 2-C revert restores Control behavior
{
  const conflictNum = structuredClone(baseOpening.numeric);
  conflictNum.evolution.world.player.abilities = mkMap(ABILITY_NAMES, [55, 60, 65, 50, 70, 75]);
  conflictNum.evolution.world.teacherStates = mkMap(STATE_NAMES, [50, 60, 70, 40]);
  conflictNum.evolution.world.pTeacherState = { version: 1, offset: mkMap(STATE_NAMES, [10, 0, 0, 0]) };

  const ctrlSess = ctrlSettlement.createCompilerSettlementSession(deepFreeze(structuredClone(conflictNum)));
  const b2Sess = cand2bSettlement.createCompilerSettlementSession(deepFreeze(structuredClone(conflictNum)));
  const c2Sess = cand2cSettlement.createCompilerSettlementSession(deepFreeze(structuredClone(conflictNum)));

  const ctrlDirect = ctrlSettlement.compilerDirectPanel(ctrlSess);
  const b2Direct = cand2bSettlement.compilerDirectPanel(b2Sess);
  const c2Direct = cand2cSettlement.compilerDirectPanel(c2Sess);

  assert.equal(ctrlDirect, null);
  assert.ok(b2Direct !== null, '2-B CAND-A1 bypassed validation and returned a panel for conflicting state');
  assert.equal(c2Direct, null, '2-C revert must return null so sessionPanel falls back to validateWorld');
  assert.throws(() => cand2cDeriveWorldPanel(c2Sess.world()), /Conflicting teacher state sources/);

  results.a1_conflict_proof = {
    ctrl_directPanel: ctrlDirect,
    cand2b_directPanel_bypassed: true,
    cand2c_directPanel: c2Direct,
    cand2c_session_panel_throws: 'Conflicting teacher state sources',
    pass: true,
  };
}

// 2. Verify valid direct mode (teacherStates, no pTeacherState) parity between Control and 2-C
for (const sc of [
  { name: 'direct_normal', states: mkMap(STATE_NAMES, [50, 60, 70, 40]) },
  { name: 'direct_zero_state', states: mkMap(STATE_NAMES, [0, 60, 70, 40]) },
  { name: 'direct_bounds_0_100', states: mkMap(STATE_NAMES, [0, 100, 0, 100]) },
]) {
  const numDirect = structuredClone(baseOpening.numeric);
  numDirect.evolution.world.player.abilities = mkMap(ABILITY_NAMES, [0, 100, 0, 100, 50, 50]);
  numDirect.evolution.world.teacherStates = sc.states;
  delete numDirect.evolution.world.pTeacherState;

  const ctrlSess = ctrlSettlement.createCompilerSettlementSession(deepFreeze(structuredClone(numDirect)));
  const c2Sess = cand2cSettlement.createCompilerSettlementSession(deepFreeze(structuredClone(numDirect)));
  assert.deepEqual(cand2cSettlement.compilerDirectPanel(c2Sess), ctrlSettlement.compilerDirectPanel(ctrlSess));

  const wTest = structuredClone(baseOpening);
  wTest.numeric.evolution.world.teacherStates = sc.states;
  delete wTest.numeric.evolution.world.pTeacherState;
  assert.deepEqual(
    cand2cHomeroom.compileFailure(wTest, { directHeadless: true }),
    ctrlHomeroom.compileFailure(wTest, { directHeadless: true }),
  );
  results.a1_reverted_parity.push({ name: sc.name, pass: true });
}

// 3. CAND-A2: compileFailure differential tests on valid pTeacherState worlds (no teacherStates)
{
  const pBase = createCareerOpening({
    candidate: createCandidate({ seed: 74, playerId: 'teacher', schoolId: 'school' }),
    seed: 75,
    taipeiDate: '2026-11-06',
    difficulty: 'normal',
    subject: '國文',
    careerKey: '19B-fixed-2',
  });
  delete pBase.numeric.evolution.world.teacherStates;

  for (const sc of [
    { name: 'zero_offset', offset: mkMap(STATE_NAMES, 0), expectZero: false },
    { name: 'positive_offset', offset: mkMap(STATE_NAMES, [10, 5, 0, 0]), expectZero: false },
    { name: 'negative_offset_non_zero', offset: mkMap(STATE_NAMES, [-15, 0, -10, 0]), expectZero: false },
    { name: 'offset_drops_state_to_zero', offset: mkMap(STATE_NAMES, [-100, 0, 0, 0]), expectZero: true },
    { name: 'offset_negative_partial', offset: mkMap(STATE_NAMES, [-60, 0, 0, 0]), expectZero: false },
    { name: 'offset_clamps_above_100', offset: mkMap(STATE_NAMES, [80, 0, 0, 0]), expectZero: false },
    { name: 'multi_zero_states', offset: mkMap(STATE_NAMES, [-100, -100, 10, 0]), expectZero: true },
  ]) {
    const w = structuredClone(pBase);
    w.numeric.evolution.world.pTeacherState = { version: 1, offset: sc.offset };
    const panelCtrl = ctrlDeriveWorldPanel(w.numeric.evolution.world);
    const panelCand = cand2cDeriveWorldPanel(w.numeric.evolution.world);
    assert.deepEqual(panelCand, panelCtrl);

    const fCtrl = ctrlHomeroom.compileFailure(w, { directHeadless: false });
    const fCand = cand2cHomeroom.compileFailure(w, { directHeadless: false, panel: panelCand });
    assert.deepEqual(fCand, fCtrl, `CAND-A2 mismatch on ${sc.name}`);
    if (sc.expectZero) assert.ok(fCand && fCand.kinds.includes('state-zero'));
    else assert.equal(fCand, null);
    results.a2_cases.push({ name: sc.name, pass: true, failure: Boolean(fCand) });
  }
}

// 4. Per-transaction differential replay (15 sequential formal steps on 19B-fixed-2)
{
  const initW = createCareerOpening({
    candidate: createCandidate({ seed: 74, playerId: 'teacher', schoolId: 'school' }),
    seed: 75,
    taipeiDate: '2026-11-06',
    difficulty: 'normal',
    subject: '國文',
    careerKey: '19B-fixed-2',
  });
  let wCtrl = structuredClone(initW);
  let wCand = structuredClone(initW);

  for (let step = 1; step <= 15; step++) {
    const planCtrl = nextProgression(wCtrl);
    const planCand = nextProgression(wCand);
    assert.deepEqual(planCand, planCtrl, `nextProgression mismatch at step ${step}`);
    if (!planCtrl?.request) break;

    const resCtrl = ctrlTx.prepareWorldOperation(wCtrl, planCtrl.request);
    const resCand = cand2cTx.prepareWorldOperation(wCand, planCand.request);

    assert.deepEqual(resCand.receipt, resCtrl.receipt, `receipt mismatch at step ${step}`);
    assert.equal(resCand.world.extensions['teacher-hell/world'].revision, resCtrl.world.extensions['teacher-hell/world'].revision);
    assert.equal(resCand.world.extensions['teacher-hell/world'].history.length, resCtrl.world.extensions['teacher-hell/world'].history.length);
    assert.deepEqual(resCand.world.random, resCtrl.world.random, `RNG mismatch at step ${step}`);
    assert.equal(ctrlSettlement.canonicalData(resCand.world), ctrlSettlement.canonicalData(resCtrl.world), `canonical world mismatch at step ${step}`);

    wCtrl = resCtrl.world;
    wCand = resCand.world;
    results.multi_step_tx.push({ step, ops: planCtrl.request.operations.map(o => o.type), revision: resCand.world.extensions['teacher-hell/world'].revision, pass: true });
  }
}

console.log(JSON.stringify(results, null, 2));
