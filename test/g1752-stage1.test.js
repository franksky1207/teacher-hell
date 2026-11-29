import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  applyStage1SelectionToFiles,
  confirmStage1Passed,
  replayChoiceSelection,
  selectAndShuffleChoices,
  syncStage1OptionsWording,
  validateG1752Stage1Story,
} from '../scripts/g1752-stage1.js';
import { sampleCandidates, makeCompleteStage1Markdown, writePrebuildFixture, createStageFixtureBatch, completeStage1Fixture } from './support/g1752-fixtures.js';
import { isUnfinishedGStory } from '../scripts/story-catalog.js';

const execFileAsync = promisify(execFile);

const G0001_ASSIGNMENT = { storyId: 'G0001', seedId: 'S0002', codes: ['2-3', '4-4', '6-2', '10-2'], folder: 'G0001-G0024' };

test('6-choose-3 yields 3 distinct ordinary IDs, 1 emotional, and variable A-D positions', () => {
  const { ordinaryCandidates, emotionalCandidate } = sampleCandidates();
  const emotionalPositions = new Set();

  for (let seed = 1; seed <= 40; seed++) {
    const res = selectAndShuffleChoices({ ordinaryCandidates, emotionalCandidate, seed });
    assert.equal(res.selectedIds.length, 3);
    assert.equal(new Set(res.selectedIds).size, 3);
    for (const id of res.selectedIds) {
      assert.ok(Number.isInteger(id) && id >= 1 && id <= 6);
    }
    const mappedValues = Object.values(res.finalChoiceMap);
    assert.equal(mappedValues.filter(v => v === 'emotional').length, 1);
    const ordinaryMapped = mappedValues.filter(v => v !== 'emotional');
    assert.deepEqual([...ordinaryMapped].sort(), [...res.selectedIds].sort());
    emotionalPositions.add(Object.entries(res.finalChoiceMap).find(([, v]) => v === 'emotional')[0]);
  }
  assert.equal(emotionalPositions.size, 4);
});

test('selection evidence is reproducible and forging selectedIds, emotional position, or A-D map fails validation', async t => {
  await mkdir('work', { recursive: true });
  const tmp = await mkdtemp('work/g1752-forge-test-');
  t.after(() => rm(tmp, { recursive: true, force: true }));

  const batchDir = join(tmp, 'G0001-G0024');
  const evDir = join(batchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });
  const mdPath = join(batchDir, 'G0001.md');
  const evPath = join(evDir, 'G0001.json');

  await writePrebuildFixture({ mdPath, evPath });

  const { ordinaryCandidates, emotionalCandidate } = sampleCandidates();
  await applyStage1SelectionToFiles({ mdPath, evidencePath: evPath, ordinaryCandidates, emotionalCandidate, seed: 42 });

  const mdText = await readFile(mdPath, 'utf8');
  const ev = JSON.parse(await readFile(evPath, 'utf8'));

  const valid = validateG1752Stage1Story({ mdText, evidence: ev, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(valid.state, 'stage1-in-progress');
  assert.deepEqual(valid.errors, []);

  // Valid replay
  const replayed = replayChoiceSelection(ev.stages.stage1.ordinaryChoiceSelection);
  assert.deepEqual(replayed.selectedIds, ev.stages.stage1.ordinaryChoiceSelection.selectedIds);

  // Forged selectedIds (guaranteed different from actual selectedIds)
  const forgedSelected = structuredClone(ev);
  const actualIds = forgedSelected.stages.stage1.ordinaryChoiceSelection.selectedIds;
  forgedSelected.stages.stage1.ordinaryChoiceSelection.selectedIds = actualIds.includes(6) ? [1, 2, 3] : [4, 5, 6];
  assert.equal(
    validateG1752Stage1Story({ mdText, evidence: forgedSelected, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT }).state,
    'invalid',
  );

  // Forged A~D map
  const forgedMap = structuredClone(ev);
  const { A, B } = forgedMap.stages.stage1.ordinaryChoiceSelection.finalChoiceMap;
  forgedMap.stages.stage1.ordinaryChoiceSelection.finalChoiceMap.A = B;
  forgedMap.stages.stage1.ordinaryChoiceSelection.finalChoiceMap.B = A;
  assert.equal(
    validateG1752Stage1Story({ mdText, evidence: forgedMap, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT }).state,
    'invalid',
  );

  // Forged emotional flag in Markdown
  const forgedEmotionalMd = mdText.replace(/\| A \| ([^|]+) \| (true|false) \|/, (_, txt, flag) => `| A | ${txt} | ${flag === 'true' ? 'false' : 'true'} |`);
  const emoCheck = validateG1752Stage1Story({ mdText: forgedEmotionalMd, evidence: ev, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(emoCheck.state, 'invalid');
});

test('editing opening, roles, conditions, or summary does NOT invalidate selection evidence', async t => {
  await mkdir('work', { recursive: true });
  const tmp = await mkdtemp('work/g1752-edit-test-');
  t.after(() => rm(tmp, { recursive: true, force: true }));

  const batchDir = join(tmp, 'G0001-G0024');
  const evDir = join(batchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });
  const mdPath = join(batchDir, 'G0001.md');
  const evPath = join(evDir, 'G0001.json');

  await writePrebuildFixture({ mdPath, evPath });

  const { ordinaryCandidates, emotionalCandidate } = sampleCandidates();
  const selRes = await applyStage1SelectionToFiles({ mdPath, evidencePath: evPath, ordinaryCandidates, emotionalCandidate, seed: 77 });

  // Edit opening, roles, conditions, and summary without touching evidence JSON
  let mdText = await readFile(mdPath, 'utf8');
  mdText = makeCompleteStage1Markdown(mdText);
  mdText = mdText.replace('睡眼惺忪的值日生跟著畫了一顆', '剛值完早自習的值日生也跟著畫了一顆');
  await writeFile(mdPath, mdText, 'utf8');

  const ev = JSON.parse(await readFile(evPath, 'utf8'));
  // Repeated validation does NOT re-draw selection and stays valid
  const check1 = validateG1752Stage1Story({ mdText, evidence: ev, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  const check2 = validateG1752Stage1Story({ mdText, evidence: ev, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(check1.state, 'stage1-in-progress'); // consequenceDirections still missing
  assert.equal(check2.state, 'stage1-in-progress');
  assert.deepEqual(ev.stages.stage1.ordinaryChoiceSelection.selectedIds, selRes.selectedIds);
});

test('Type A non-substantive wording polish syncs safely while Type B action/pool change is rejected', async t => {
  await mkdir('work', { recursive: true });
  const tmp = await mkdtemp('work/g1752-sync-test-');
  t.after(() => rm(tmp, { recursive: true, force: true }));

  const batchDir = join(tmp, 'G0001-G0024');
  const evDir = join(batchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });
  const mdPath = join(batchDir, 'G0001.md');
  const evPath = join(evDir, 'G0001.json');

  await writePrebuildFixture({ mdPath, evPath });

  const { ordinaryCandidates, emotionalCandidate } = sampleCandidates();
  const orig = await applyStage1SelectionToFiles({ mdPath, evidencePath: evPath, ordinaryCandidates, emotionalCandidate, seed: 101 });

  // Type A: polish player-facing short text on option A
  let mdText = await readFile(mdPath, 'utf8');
  mdText = mdText.replace(/\| A \| ([^|]+) \|/, '| A | 先潤飾過的可見短句（不改行動） |');
  await writeFile(mdPath, mdText, 'utf8');

  // Before sync, optionsDigest mismatch is flagged
  const beforeSyncEv = JSON.parse(await readFile(evPath, 'utf8'));
  assert.equal(
    validateG1752Stage1Story({ mdText, evidence: beforeSyncEv, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT }).state,
    'invalid',
  );

  // Safe Type A sync preserves selectedIds and finalChoiceMap
  const synced = await syncStage1OptionsWording({ mdPath, evidencePath: evPath });
  assert.deepEqual(synced.selectedIds, orig.selectedIds);
  assert.deepEqual(synced.finalChoiceMap, orig.finalChoiceMap);

  const afterSyncEv = JSON.parse(await readFile(evPath, 'utf8'));
  assert.equal(
    validateG1752Stage1Story({ mdText, evidence: afterSyncEv, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT }).state,
    'stage1-in-progress',
  );

  // Type B: changing objective action without reselect fails sync & validation
  const actionChangedMd = mdText.replace(
    /\| B \| ([^|]+) \| (true|false) \| ([^|]+) \|/,
    '| B | $1 | $2 | 完全改掉教師客觀行動的新做法 |',
  );
  await writeFile(mdPath, actionChangedMd, 'utf8');
  await assert.rejects(
    () => syncStage1OptionsWording({ mdPath, evidencePath: evPath }),
    /教師已完成的客觀行動/,
  );
  assert.equal(
    validateG1752Stage1Story({ mdText: actionChangedMd, evidence: afterSyncEv, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT }).state,
    'invalid',
  );
});

test('complete Stage 1 content without semantic review returns stage1-ready-for-review, not stage1-passed, and post-approval edits invalidate old approval', async t => {
  await mkdir('work', { recursive: true });
  const tmp = await mkdtemp('work/g1752-review-state-test-');
  t.after(() => rm(tmp, { recursive: true, force: true }));

  const batchDir = join(tmp, 'G0001-G0024');
  const evDir = join(batchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });
  const mdPath = join(batchDir, 'G0001.md');
  const evPath = join(evDir, 'G0001.json');

  await writePrebuildFixture({ mdPath, evPath });

  const { ordinaryCandidates, emotionalCandidate } = sampleCandidates();
  await applyStage1SelectionToFiles({ mdPath, evidencePath: evPath, ordinaryCandidates, emotionalCandidate, seed: 55 });

  const completeMd = makeCompleteStage1Markdown(await readFile(mdPath, 'utf8'));
  await writeFile(mdPath, completeMd, 'utf8');

  const ev = JSON.parse(await readFile(evPath, 'utf8'));
  ev.stages.stage1.consequenceDirections = {
    A: '客觀後果A／人物反應A／代價A',
    B: '客觀後果B／人物反應B／代價B',
    C: '客觀後果C／人物反應C／代價C',
    D: '客觀後果D／人物反應D／代價D',
  };
  await writeFile(evPath, JSON.stringify(ev, null, 2) + '\n', 'utf8');

  // Content is complete, but semantic review is not yet recorded -> must NOT return stage1-passed
  const readyCheck = validateG1752Stage1Story({ mdText: completeMd, evidence: ev, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(readyCheck.state, 'stage1-ready-for-review');
  assert.equal(readyCheck.errors.length, 0);

  // Mechanical completeness alone must never self-authorize semantic approval.
  await assert.rejects(
    () => confirmStage1Passed({ mdPath, evidencePath: evPath, expectedAssignment: G0001_ASSIGNMENT, reviewer: 'qa-reviewer' }),
    /必須完成語意品質審查/,
  );
  await assert.rejects(
    () => confirmStage1Passed({ mdPath, evidencePath: evPath, expectedAssignment: G0001_ASSIGNMENT, semanticReviewConfirmed: true }),
    /非空白審查者/,
  );
  await assert.rejects(
    () => confirmStage1Passed({ mdPath, evidencePath: evPath, expectedAssignment: G0001_ASSIGNMENT, reviewer: '  ', semanticReviewConfirmed: true }),
    /非空白審查者/,
  );
  const stillPending = JSON.parse(await readFile(evPath, 'utf8'));
  assert.notEqual(stillPending.stages.stage1.status, 'passed');

  // An actual semantic review is explicitly attested by the reviewer before marking passed.
  const passedRes = await confirmStage1Passed({ mdPath, evidencePath: evPath, expectedAssignment: G0001_ASSIGNMENT, reviewer: 'qa-reviewer', semanticReviewConfirmed: true });
  assert.equal(passedRes.state, 'stage1-passed');

  const passedEv = JSON.parse(await readFile(evPath, 'utf8'));
  assert.equal(passedEv.stages.stage1.reviewer, 'qa-reviewer');
  const passedCheck = validateG1752Stage1Story({ mdText: completeMd, evidence: passedEv, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(passedCheck.state, 'stage1-passed');

  // Subsequent edit to approved draft -> old approval must NOT impersonate stage1-passed
  const editedAfterPass = completeMd.replace('下課鐘剛響，值日生小聲坦承', '下課鐘剛響，值日生急忙跑來坦承');
  assert.notEqual(editedAfterPass, completeMd);
  const postEditCheck = validateG1752Stage1Story({ mdText: editedAfterPass, evidence: passedEv, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(postEditCheck.state, 'stage1-ready-for-review');
  assert.equal(postEditCheck.staleApproval, true);
});

test('prebuild unstarted draft is never treated as stage1-passed, G-0001 is rejected, 24-story batch verifies, and unfinished G is excluded from export', async t => {
  const { batchDir, stories: [{ mdPath, evPath }] } = await createStageFixtureBatch(t);
  const mdText = await readFile(mdPath, 'utf8');
  const ev = JSON.parse(await readFile(evPath, 'utf8'));

  const preCheck = validateG1752Stage1Story({
    mdText,
    evidence: ev,
    filePath: mdPath,
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(preCheck.state, 'prebuild-unstarted');

  const oldCheck = validateG1752Stage1Story({
    mdText,
    evidence: ev,
    filePath: join(batchDir, 'G-0001.md'),
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(oldCheck.state, 'invalid');

  const { stdout } = await execFileAsync('node', ['scripts/g1752-verify-stage1.mjs', '--batch', batchDir]);
  const batchRes = JSON.parse(stdout);
  assert.equal(batchRes.ok, true);
  assert.equal(batchRes.counts.total, 24);
  assert.equal(batchRes.counts['prebuild-unstarted'], 24);
  const { stdout: singleOut } = await execFileAsync('node', ['scripts/g1752-verify-stage1.mjs', '--story', mdPath]);
  assert.equal(JSON.parse(singleOut).state, 'prebuild-unstarted');

  assert.equal(await isUnfinishedGStory({
    storyId: 'G0001',
    type: 'G',
    path: mdPath,
    markdown: mdText,
  }), true);
});

test('Stage 1 CLI uses independent mixed-stage data and cannot approve prebuild or incomplete fixtures', async t => {
  const { batchDir, stories } = await createStageFixtureBatch(t);
  const first = stories[0];
  const approveFirst = () => confirmStage1Passed({ mdPath: first.mdPath, evidencePath: first.evPath,
    expectedAssignment: first.assignment, reviewer: 'FixtureReviewer (test only)', semanticReviewConfirmed: true });
  await assert.rejects(approveFirst, /尚有未完成項目/);
  for (const [i, story] of stories.entries()) {
    if (i < 8) continue;
    if (i < 12) {
      await applyStage1SelectionToFiles({ mdPath: story.mdPath, evidencePath: story.evPath, ...sampleCandidates(), seed: 55 });
    } else {
      await completeStage1Fixture({ ...story, passed: i >= 16 });
      if (i >= 20) await writeFile(story.mdPath, (await readFile(story.mdPath, 'utf8')).replace('下課鐘剛響', '下課鐘聲剛響'));
    }
  }
  const states = [[0, 'prebuild-unstarted'], [8, 'stage1-in-progress'], [12, 'stage1-ready-for-review'], [16, 'stage1-passed'], [20, 'stage1-ready-for-review']];
  for (const [i, state] of states) {
    const { stdout } = await execFileAsync('node', ['scripts/g1752-verify-stage1.mjs', '--story', stories[i].mdPath]);
    const res = JSON.parse(stdout);
    assert.equal(res.state, state);
    assert.deepEqual(res.errors, []);
    if (i === 20) assert.equal(res.staleApproval, true);
  }
  const pending = stories[8];
  await assert.rejects(() => confirmStage1Passed({ mdPath: pending.mdPath, evidencePath: pending.evPath,
    expectedAssignment: pending.assignment, reviewer: 'FixtureReviewer (test only)', semanticReviewConfirmed: true }), /尚有未完成項目/);
  const { stdout } = await execFileAsync('node', ['scripts/g1752-verify-stage1.mjs', '--batch', batchDir]);
  assert.deepEqual(JSON.parse(stdout).counts, { total: 24, 'prebuild-unstarted': 8, 'stage1-in-progress': 4,
    'stage1-ready-for-review': 8, 'stage1-passed': 4, invalid: 0 });
});
