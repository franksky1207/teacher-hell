import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { selectAndShuffleChoices, sha256 } from '../scripts/g1752-stage1.js';
import {
  PLAYER_STATE_NAMES,
  STATE58_PROFILES,
  isValidSingleState58Tuple,
  validateSingleRState58,
  validateStoryR1ToR4States,
} from '../scripts/g1752-state58.js';
import {
  confirmStage2Passed,
  isCodeEligible,
  resolveHolderType,
  validateG1752Stage2Story,
} from '../scripts/g1752-stage2.js';

import { createStageFixtureBatch, substituteFixtureIdentity, writePrebuildFixture } from './support/g1752-fixtures.js';

const execFileAsync = promisify(execFile);
const roleFixtures = JSON.parse(await readFile(new URL('./fixtures/g1752/role-slots.json', import.meta.url), 'utf8')).cases;

const G0001_ASSIGNMENT = {
  storyId: 'G0001',
  seedId: 'S0002',
  codes: ['2-3', '4-4', '6-2', '10-2'],
  folder: 'G0001-G0024',
};

function buildStage2Fixture({
  r1Choice = 'A',
  r2Choice = 'B',
  r3Choice = 'C',
  r4Choice = 'D',
  includeR4 = true,
  includeR5 = false,
  r1Delta = 'student_a:2-3:+2; student_a:4-4:-1; teacher:2-3:-1',
  r2Delta = 'student_a:2-3:+1; student_a:6-2:+1; teacher:6-2:-1',
  r3Delta = 'student_a:4-4:+1; student_a:10-2:-1; teacher:4-4:-1',
  r4Delta = 'student_a:10-2:-3; student_a:6-2:+1; teacher:2-3:+1',
  r1State = '-2, -1, 0, +1',
  r2State = '-2, 0, -1, +1',
  r3State = '-1, -1, -1, +1',
  r4State = '+1, -2, -1, 0',
  nonZeroDeltaReasons = {
    'R1:student_a:2-3': '值日生因導師願意先示範而不必立刻重工，疲勞稍減。',
    'R1:student_a:4-4': '值日生不需再看他人臉色確認星星，認同依賴下降。',
    'R1:teacher:2-3': '導師課間反覆搬空紙箱示範，疲勞微升。',
    'R2:student_a:2-3': '值日生持續處理置物調整，疲勞微升。',
    'R2:student_a:6-2': '值日生跟著多數同學試行一週，從眾傾向略升。',
    'R2:teacher:6-2': '導師依規則試行而非隨眾妥協，從眾傾向略降。',
    'R3:student_a:4-4': '值日生因重查流程在乎他人評價，認同依賴微升。',
    'R3:student_a:10-2': '導師主動要求複查，值日生不必再追問進度。',
    'R3:teacher:4-4': '導師獨立承擔重查決定，不依賴學生認同。',
    'R4:student_a:10-2': '導師只核對受影響櫃位，值日生不必再追問進度。',
    'R4:student_a:6-2': '值日生依循多數排面決定維持現狀。',
    'R4:teacher:2-3': '導師處理外圍同學議論後感到疲憊。',
  },
  stage2Status = 'in_progress',
  semanticReviewed = false,
  reviewer = null,
  sourceVersion = null,
} = {}) {
  const selection = selectAndShuffleChoices({
    ordinaryCandidates: [
      { id: 1, text: '選項一', action: '導師保留星記並逐一確認意願。', tradeoff: '清楚但耗時。' },
      { id: 2, text: '選項二', action: '導師只核對受影響櫃位使用者。', tradeoff: '快但外圍同學有疑慮。' },
      { id: 3, text: '選項三', action: '導師用空紙箱示範新配置。', tradeoff: '具體但尚無定案。' },
      { id: 4, text: '選項四', action: '導師畫圖留待班會表決。', tradeoff: '完整但準備成本高。' },
      { id: 5, text: '選項五', action: '導師先清查全員同意的小格。', tradeoff: '保守但可能仍無共識。' },
      { id: 6, text: '選項六', action: '導師退回提案請發起者補齊範圍。', tradeoff: '嚴謹但熱心者負擔增。' },
    ],
    emotionalCandidate: {
      text: '情緒選項',
      action: '導師坦言自己差點誤判，當場擋下搬動。',
      tradeoff: '誠實但學生看到教師差點誤判。',
    },
    seed: 1662880417,
  });

  const optTable = ['A', 'B', 'C', 'D']
    .map(l => {
      const c = selection.choices[l];
      return `| ${l} | ${c.text} | ${c.emotional} | ${c.action} | ${c.tradeoff} |`;
    })
    .join('\n');

  const optionsDigest = sha256(
    ['A', 'B', 'C', 'D']
      .map(l => {
        const c = selection.choices[l];
        return `${l}|${c.text}|${c.emotional}|${c.action}|${c.tradeoff}`;
      })
      .join('\n'),
  );

  const r4Block = includeR4
    ? `
### R4｜只核對受影響格位
- **對應選項**：${r4Choice}
- **玩家可見結果**：你只請受影響的三排同學留下確認，外圍同學在走廊小聲議論沒被問到。
- **客觀後果**：三排櫃位暫時凍結，其餘未受影響區域維持原狀，班會仍須處理代表性爭議。
- **合法底層增減**：${r4Delta}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：${r4State}
`
    : '';

  const r5Block = includeR5
    ? `
### R5｜非法第五結果
- **對應選項**：A
- **玩家可見結果**：多出來的非法第五結果。
- **客觀後果**：不該存在。
- **合法底層增減**：無
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2, -1, 0, +1
`
    : '';

  const mdText = `# 黑板右下角的星星

## 1｜故事基本資料

| 欄位鍵 | 填寫值 |
| --- | --- |
| \`story_id\`｜正式故事ID | G0001 |
| \`seed_id\`｜種子ID | S0002 |
| \`event_type\`｜事件類型 | G |
| \`tags\`｜T/G共用11類多標籤 | G02、G03 |
| \`required_window\`｜必要合法日期／活動窗口 | 無 |
| \`quota_date\`｜配額歸屬日 | 無 |
| \`required_conditions\`｜人物／知情／日型條件 | 普通上課日課間，僅涉及班級可調整的校內置物範圍。 |
| \`music\`｜事件配樂 | 【待填：階段三定稿前確認】 |

## 2｜四欄創意摘要

| 固定欄位 | 故事摘要 |
| --- | --- |
| 事件起因 | 同學把提議寫在黑板一角，約定畫星星代表已讀。 |
| 核心衝突 | 發起者已按星數準備挪物，部分畫星的人只承認看過公告。 |
| 導師困境 | 導師需決定先凍結移動、重問或小範圍試行。 |
| 故事獨特性 | 讀過通知被誤作授權。 |

## 3｜四碼種子及角色槽位

- **本篇四碼**：2-3／4-4／6-2／10-2
- **常駐數值角色槽位**：

| 槽位鍵 | 人物資格／類別 | 必要在籍、關係、職權與知情限制 | 參與四碼抽選／合法結算 |
| --- | --- | --- | --- |
| student_a | 當前合法在籍本班學生 | 現任本班值日生，僅能說明自己畫星原因 | 合法持有本篇四碼 |

- **無數值情境角色**：其餘本篇出場者僅依當場身分發言，不持碼結算。
- **四碼的必要因果用途**：

| 種子碼 | 合法持有者槽位 | 如何參與起因／衝突／人物反應／結果 |
| --- | --- | --- |
| 2-3 | student_a | 值日生疲勞時沒追問 |
| 4-4 | student_a | 在意同伴認可 |
| 6-2 | student_a | 跟著畫星 |
| 10-2 | student_a | 追問何時釐清星數 |

## 4｜玩家可見開場與四個行動

【待填：階段三AVG】

### 開場
- **P01｜旁白**：下課鐘剛響，同學抱著空紙箱站在置物櫃前，值日生趕緊喊停說自己只是看過公告才畫星星。

### 四個最終教師選項

| 選項ID | 玩家可見短句 | emotional | 教師已完成的客觀行動 | 優點及代價（不顯示玩家） |
| --- | --- | --- | --- | --- |
${optTable}

## 5｜四個固定結果、結算與因果

### R1｜空箱試擺延後決策
- **對應選項**：${r1Choice}
- **玩家可見結果**：你拿兩個空紙箱在走道排給大家看，抱紙箱的同學點頭先放回講台邊，值日生也鬆了口氣。
- **客觀後果**：全班看到新配置空間，但鐘響前仍無最終表決，原置物區維持不動。
- **合法底層增減**：${r1Delta}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：${r1State}

### R2｜畫圖留待班會表決
- **對應選項**：${r2Choice}
- **玩家可見結果**：你在黑板右側畫出兩種擺法示意圖，發起者邊抄邊嘀咕這樣又要多等一天。
- **客觀後果**：兩案正式排入隔日班會議程，當下不搬動任何櫃位。
- **合法底層增減**：${r2Delta}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：${r2State}

### R3｜坦言誤判當場叫停
- **對應選項**：${r3Choice}
- **玩家可見結果**：你直接承認剛剛差點也把星星當贊成，今天不准任何人動手；值日生低聲說謝謝。
- **客觀後果**：搬動當場中止，黑板星記改標註為「僅已讀」，教師須另行建立同意確認方式。
- **合法底層增減**：${r3Delta}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：${r3State}
${r4Block}${r5Block}`;

  const parseTuple = s => s.split(/[，,]+/).map(x => Number(x.trim()));
  const evidence = {
    schemaVersion: 1,
    storyId: 'G0001',
    seedId: 'S0002',
    codes: ['2-3', '4-4', '6-2', '10-2'],
    batch: 'G0001-G0024',
    sourcePath: 'content/events-v1/G/G0001-G0024/G0001.md',
    planningSourcePath: 'content/events-v1/G/G0001-G0024/故事主題與摘要規劃.md',
    plannedTags: ['G02', 'G03'],
    status: stage2Status === 'passed' ? 'stage2-passed' : 'stage1-passed',
    stages: {
      stage1: {
        status: 'passed',
        sourceVersion: 'stage1-sha',
        checkedAt: '2026-11-28T12:55:13.432Z',
        ordinaryChoiceSelection: {
          ordinaryCandidates: selection.ordinaryCandidates,
          emotionalCandidate: selection.emotionalCandidate,
          rng: selection.rng,
          selectedIds: selection.selectedIds,
          finalChoiceMap: selection.finalChoiceMap,
          optionsDigest,
        },
        consequenceDirections: {
          A: '空箱試擺讓爭議具體化。',
          B: '方案留待班會表決。',
          C: '搬動當場叫停。',
          D: '受影響者逐格確認。',
        },
        semanticReviewed: true,
        reviewer: 'TestReviewer',
      },
      stage2: {
        status: stage2Status,
        sourceVersion,
        checkedAt: null,
        semanticReviewed,
        reviewer,
        resultCausality: {
          R1: 'A選項用空箱示範，客觀上未搬物且尚未表決。',
          R2: 'B選項畫圖約班會表決，客觀上延後至隔日。',
          R3: 'C選項坦言誤判並擋下搬動，值日生壓力緩解。',
          R4: 'D選項只問受影響排數，外圍同學產生程序質疑。',
        },
        state58Combination: {
          R1: parseTuple(r1State),
          R2: parseTuple(r2State),
          R3: parseTuple(r3State),
          R4: parseTuple(r4State),
        },
        nonZeroDeltaReasons,
      },
      stage3: {
        status: 'not_started',
        sourceVersion: null,
        checkedAt: null,
        avgValidated: false,
        semanticApproved: false,
        reviewer: null,
        approvedAt: null,
      },
    },
    sourceVersion: {
      draftSha256: 'draft-sha',
      seedAssignmentVersion: 1,
    },
  };

  return { mdText, evidence };
}

test('58-library: exact 58 unique profiles matching mathematical enumeration and 5 multisets', () => {
  assert.deepEqual(PLAYER_STATE_NAMES, ['精神', '熱忱', '情緒', '掌控']);
  assert.equal(STATE58_PROFILES.length, 58);

  const keys = new Set(STATE58_PROFILES.map(p => p.key));
  assert.equal(keys.size, 58, '58 profiles must be strictly unique');

  const multisetCounts = new Map();
  for (const p of STATE58_PROFILES) {
    assert.equal(isValidSingleState58Tuple(p.values), true, `${p.stateProfileId} must be valid`);
    const sortedKey = [...p.values].sort((a, b) => a - b).join(',');
    multisetCounts.set(sortedKey, (multisetCounts.get(sortedKey) ?? 0) + 1);
  }

  assert.deepEqual(Object.fromEntries(multisetCounts), {
    '-2,-1,0,1': 24,
    '-2,-2,0,2': 12,
    '-2,-1,-1,2': 12,
    '-2,-2,1,1': 6,
    '-1,-1,-1,1': 4,
  });

  // Exhaustive mathematical enumeration over [-2..2]^4
  const mathValid = [];
  for (let a = -2; a <= 2; a++) {
    for (let b = -2; b <= 2; b++) {
      for (let c = -2; c <= 2; c++) {
        for (let d = -2; d <= 2; d++) {
          const arr = [a, b, c, d];
          if (isValidSingleState58Tuple(arr)) mathValid.push(arr.join(','));
        }
      }
    }
  }
  assert.equal(mathValid.length, 58);
  for (const k of mathValid) {
    assert.ok(keys.has(k), `Missing valid tuple ${k} in STATE58_PROFILES`);
  }
});

test('58-library: rejects 59th illegal permutations, bad sum, two zeros, and duplicate R1~R4', () => {
  assert.equal(validateSingleRState58([-1, -1, 0, 1]).ok, false, 'sum is -1, not -2');
  assert.equal(validateSingleRState58([-1, -1, 0, 0]).ok, false, 'two zeros');
  assert.equal(validateSingleRState58([-2, -2, 2, 0]).ok, true);
  assert.equal(validateSingleRState58([-3, 0, 0, 1]).ok, false, 'out of [-2, 2]');
  assert.equal(validateSingleRState58([-2, 0, 0, 0]).ok, false, 'no positive and >1 zero');

  const dup = validateStoryR1ToR4States({
    R1: [-2, -1, 0, 1],
    R2: [-2, -1, 0, 1],
    R3: [-2, -1, 0, 1],
    R4: [-2, -1, 0, 1],
  });
  assert.equal(dup.ok, false);
  assert.ok(dup.errors.some(e => e.detail.includes('不可重複')));
});

test('48-code ownership: teacher cannot hold 18 relationship codes; context role cannot hold codes', () => {
  assert.equal(isCodeEligible('teacher', '2-3'), true);
  assert.equal(isCodeEligible('teacher', '9-3'), true);
  assert.equal(isCodeEligible('teacher', '10-2'), false);
  assert.equal(isCodeEligible('teacher', '5-1'), false);
  assert.equal(isCodeEligible('student', '10-2'), true);
  assert.equal(isCodeEligible('guardian', '9-3'), false);
  assert.equal(isCodeEligible('staff', '9-1'), false);
  assert.equal(isCodeEligible('class_staff', '9-1'), true);
  assert.equal(resolveHolderType('校外臨時路人（無數值情境角色）'), null);
});

test('Stage 2 legal fixture passes ready-for-review, confirms passed, and invalidates on edit', async t => {
  const tmp = await mkdtemp('/tmp/g1752-s2-legal-');
  t.after(() => rm(tmp, { recursive: true, force: true }));
  const batchDir = join(tmp, 'G0001-G0024');
  const evDir = join(batchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });
  const mdPath = join(batchDir, 'G0001.md');
  const evPath = join(evDir, 'G0001.json');

  const { mdText, evidence } = buildStage2Fixture();
  const ready = validateG1752Stage2Story({ mdText, evidence, filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT });
  assert.equal(ready.state, 'stage2-ready-for-review', JSON.stringify(ready.errors));

  await writeFile(mdPath, mdText, 'utf8');
  await writeFile(evPath, JSON.stringify(evidence, null, 2), 'utf8');

  const confirmed = await confirmStage2Passed({
    mdPath,
    evidencePath: evPath,
    expectedAssignment: G0001_ASSIGNMENT,
    reviewer: 'TestReviewer',
    semanticReviewConfirmed: true,
  });
  assert.equal(confirmed.state, 'stage2-passed');

  const updatedEv = JSON.parse(await readFile(evPath, 'utf8'));
  const passedCheck = validateG1752Stage2Story({
    mdText,
    evidence: updatedEv,
    filePath: mdPath,
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(passedCheck.state, 'stage2-passed');
  assert.equal(passedCheck.staleApproval, false);

  // Post-approval edit invalidates old approval
  const editedMd = mdText.replace('鬆了口氣', '點頭同意');
  assert.notEqual(editedMd, mdText);
  const staleCheck = validateG1752Stage2Story({
    mdText: editedMd,
    evidence: updatedEv,
    filePath: mdPath,
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(staleCheck.state, 'stage2-ready-for-review');
  assert.equal(staleCheck.staleApproval, true);
});

test('Stage 2 rejects all illegal cases with locatable error details', () => {
  const mdPath = '/tmp/G0001-G0024/G0001.md';

  const cases = [
    ['A mapped to R2', { r1Choice: 'B', r2Choice: 'A' }, '對應選項必須為 A'],
    ['missing R4', { includeR4: false }, '缺少 R4'],
    ['extra R5', { includeR5: true }, 'R5～R8'],
    ['NPC delta > +8', { r1Delta: 'student_a:2-3:+9' }, '超出合法範圍 -8～+8'],
    ['NPC delta < -8', { r4Delta: 'student_a:10-2:-9' }, '超出合法範圍 -8～+8'],
    ['unheld seed code', { r1Delta: 'student_a:1-1:+1', nonZeroDeltaReasons: { 'R1:student_a:1-1': 'x', 'R4:student_a:10-2': 'y' } }, '不屬於本篇固定四碼'],
    ['unestablished/context character delta', { r1Delta: 'outsider_a:2-3:+1', nonZeroDeltaReasons: { 'R1:outsider_a:2-3': 'x', 'R4:student_a:10-2': 'y' } }, '未建立合法常駐數值槽位'],
    ['relationship code assigned to teacher', { r1Delta: 'teacher:10-2:+1', nonZeroDeltaReasons: { 'R1:teacher:10-2': 'x', 'R4:student_a:10-2': 'y' } }, '玩家導師不可持有或結算定向關係碼'],
    ['missing non-zero delta reason', { nonZeroDeltaReasons: { 'R1:student_a:2-3': 'ok' } }, '缺少非零增減'],
    ['duplicate 4-R state58', { r1State: '-2, -1, 0, +1', r2State: '-2, -1, 0, +1', r3State: '-2, -1, 0, +1', r4State: '-2, -1, 0, +1' }, '不可重複'],
    ['59th illegal state58 (two zeros)', { r1State: '-1, -1, 0, 0' }, '最多只能有一個 0'],
    ['59th illegal state58 (sum != -2)', { r1State: '-1, -1, 0, +1' }, '總和必須為 -2'],
    ['marked passed without semantic review', { stage2Status: 'passed', semanticReviewed: false, reviewer: null }, '未完成語意審查'],
  ];

  for (const [label, opts, expectedSubstr] of cases) {
    const { mdText, evidence } = buildStage2Fixture(opts);
    const res = validateG1752Stage2Story({
      mdText,
      evidence,
      filePath: mdPath,
      expectedAssignment: G0001_ASSIGNMENT,
    });
    assert.equal(res.state, 'invalid', `${label} should be invalid`);
    assert.ok(
      res.errors.some(e => e.detail.includes(expectedSubstr)),
      `${label}: expected error containing "${expectedSubstr}", got ${JSON.stringify(res.errors)}`,
    );
  }
});

test('Stage 1 fixture cannot be passed off as Stage 2 passed and reports stage2-not-started', async t => {
  const { stories: [{ mdPath, evPath }] } = await createStageFixtureBatch(t, { stage1Passed: true });
  const fixtureMd = await readFile(mdPath, 'utf8');
  const fixtureEv = JSON.parse(await readFile(evPath, 'utf8'));

  const fixtureRes = validateG1752Stage2Story({
    mdText: fixtureMd,
    evidence: fixtureEv,
    filePath: mdPath,
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(fixtureRes.state, 'stage2-not-started');
  assert.equal(fixtureRes.errors.length, 0);

  // Spoofing stage2.status = 'passed' on a Stage 1 draft
  const spoofedEv = structuredClone(fixtureEv);
  spoofedEv.stages.stage2.status = 'passed';
  spoofedEv.stages.stage2.semanticReviewed = true;
  spoofedEv.stages.stage2.reviewer = 'Spoof';
  const spoofRes = validateG1752Stage2Story({
    mdText: fixtureMd,
    evidence: spoofedEv,
    filePath: mdPath,
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(spoofRes.state, 'invalid');
  assert.ok(spoofRes.errors.some(e => e.detail.includes('不得將第一階段草稿標記為階段二通過')));
});

test('CLI: g1752-verify-stage2.mjs works for independent single story and 24-story batch', async t => {
  const { batchDir, stories: [{ mdPath }] } = await createStageFixtureBatch(t, { stage1Passed: true });
  const { stdout: singleOut } = await execFileAsync('node', [
    'scripts/g1752-verify-stage2.mjs',
    '--story',
    mdPath,
  ]);
  const singleJson = JSON.parse(singleOut);
  assert.equal(singleJson.storyId, 'G0001');
  assert.equal(singleJson.state, 'stage2-not-started');

  const { stdout: batchOut } = await execFileAsync('node', [
    'scripts/g1752-verify-stage2.mjs',
    '--batch',
    batchDir,
  ]);
  const batchJson = JSON.parse(batchOut);
  assert.equal(batchJson.ok, true);
  assert.equal(batchJson.counts.total, 24);
  assert.equal(batchJson.counts['stage2-not-started'], 24);
  assert.equal(batchJson.counts['stage2-passed'], 0);
});

async function simulateStage2FromFrozenSection3(folder, storyId, { r1Delta, nonZeroDeltaReasons }) {
  const { assignment, slotRows } = roleFixtures.find(c => c.assignment.storyId === storyId);
  assert.equal(assignment.folder, folder);
  const mdPath = `/fixture/${folder}/${storyId}.md`;
  const base = buildStage2Fixture();
  const slotKey = slotRows[0].split('|')[1].trim();
  const fixtureMd = substituteFixtureIdentity(base.mdText, assignment)
    .replace(/\| student_a \| 當前合法在籍本班學生 \|[^\n]+/, slotRows.join('\n'))
    .replaceAll('student_a', slotKey);
  const fixtureEv = base.evidence;
  Object.assign(fixtureEv, { storyId, seedId: assignment.seedId, codes: assignment.codes, batch: folder,
    sourcePath: mdPath, planningSourcePath: `/fixture/${folder}/故事主題與摘要規劃.md` });

  const pCodes = assignment.codes.filter(c => isCodeEligible('teacher', c));
  const npcDefault = `${slotKey}:${assignment.codes[0]}:+1; ${slotKey}:${assignment.codes[1]}:-1`;
  const teacherDefault = pCodes.length === 4 ? `teacher:${pCodes[0]}:+1; teacher:${pCodes[1]}:-1` : pCodes.length > 0 ? `teacher:${pCodes[0]}:+1` : '';
  const defaultR = [npcDefault, teacherDefault].filter(Boolean).join('; ');
  const fullReasons = { ...nonZeroDeltaReasons };
  for (const rId of ['R2', 'R3', 'R4']) {
    fullReasons[`${rId}:${slotKey}:${assignment.codes[0]}`] ??= '測試因果一';
    fullReasons[`${rId}:${slotKey}:${assignment.codes[1]}`] ??= '測試因果二';
    if (pCodes.length > 0) fullReasons[`${rId}:teacher:${pCodes[0]}`] ??= '測試導師因果一';
    if (pCodes.length === 4) fullReasons[`${rId}:teacher:${pCodes[1]}`] ??= '測試導師因果二';
  }

  const s5Replacement = `## 5｜四個固定結果、結算與因果

### R1｜測試結果一
- **對應選項**：A
- **玩家可見結果**：測試結果一的完整自然敘事與人物自主反應。
- **客觀後果**：測試客觀後果一。
- **合法底層增減**：${r1Delta}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2, -1, 0, +1

### R2｜測試結果二
- **對應選項**：B
- **玩家可見結果**：測試結果二的完整自然敘事與人物自主反應。
- **客觀後果**：測試客觀後果二。
- **合法底層增減**：${defaultR}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2, 0, -1, +1

### R3｜測試結果三
- **對應選項**：C
- **玩家可見結果**：測試結果三的完整自然敘事與人物自主反應。
- **客觀後果**：測試客觀後果三。
- **合法底層增減**：${defaultR}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-1, -1, -1, +1

### R4｜測試結果四
- **對應選項**：D
- **玩家可見結果**：測試結果四的完整自然敘事與人物自主反應。
- **客觀後果**：測試客觀後果四。
- **合法底層增減**：${defaultR}
- **玩家四狀態**（精神、熱忱、情緒、掌控）：+1, -2, -1, 0
`;

  const simMd = fixtureMd.replace(/## 5｜[\s\S]*$/, s5Replacement);
  const simEv = structuredClone(fixtureEv);
  simEv.stages.stage2 = {
    status: 'in_progress',
    sourceVersion: null,
    checkedAt: null,
    resultCausality: { R1: '因果一', R2: '因果二', R3: '因果三', R4: '因果四' },
    state58Combination: {
      R1: [-2, -1, 0, 1],
      R2: [-2, 0, -1, 1],
      R3: [-1, -1, -1, 1],
      R4: [1, -2, -1, 0],
    },
    nonZeroDeltaReasons: fullReasons,
  };

  return validateG1752Stage2Story({
    mdText: simMd,
    evidence: simEv,
    filePath: mdPath,
    expectedAssignment: assignment,
  });
}

test('S2-PRE-FIX: frozen Section 3 player teacher slots (G1479, G1515, G1538) pass personal code and reject relationship code', async () => {
  const seedData = { assignments: roleFixtures.map(c => c.assignment) };
  const targets = [
    ['G1465-G1488', 'G1479'],
    ['G1513-G1536', 'G1515'],
    ['G1537-G1560', 'G1538'],
  ];

  for (const [folder, storyId] of targets) {
    const assignment = seedData.assignments.find(a => a.storyId === storyId);
    const firstPersonalCode = assignment.codes[0];
    const secondPersonalCode = assignment.codes[1];
    const okRes = await simulateStage2FromFrozenSection3(folder, storyId, {
      r1Delta: `teacher_self:${firstPersonalCode}:-1; teacher_self:${secondPersonalCode}:+1; teacher:${firstPersonalCode}:-1; teacher:${secondPersonalCode}:+1`,
      nonZeroDeltaReasons: {
        [`R1:teacher_self:${firstPersonalCode}`]: '導師本人個人狀態受事件影響',
        [`R1:teacher_self:${secondPersonalCode}`]: '導師本人第二個人狀態受事件影響',
        [`R1:teacher:${firstPersonalCode}`]: '導師個人碼結算一',
        [`R1:teacher:${secondPersonalCode}`]: '導師個人碼結算二',
      },
    });
    assert.equal(okRes.state, 'stage2-ready-for-review', `${storyId} should pass: ${JSON.stringify(okRes.errors)}`);

    // Positive personal deltas are legal as well; relationship-code rejection is tested below.
    const positiveRes = await simulateStage2FromFrozenSection3(folder, storyId, {
      r1Delta: `teacher_self:${firstPersonalCode}:+1; teacher_self:${secondPersonalCode}:+1; teacher:${firstPersonalCode}:+1; teacher:${secondPersonalCode}:+1`,
      nonZeroDeltaReasons: {
        [`R1:teacher_self:${firstPersonalCode}`]: 'ok',
        [`R1:teacher_self:${secondPersonalCode}`]: 'ok',
        [`R1:teacher:${firstPersonalCode}`]: 'ok',
        [`R1:teacher:${secondPersonalCode}`]: 'ok',
      },
    });
    assert.equal(positiveRes.state, 'stage2-ready-for-review');

    // A player-only Section 3 slot is not an additional NPC settlement.
    // Canonical teacher deltas still have to satisfy the player threshold.
    const canonicalOnly = await simulateStage2FromFrozenSection3(folder, storyId, {
      r1Delta: `teacher:${firstPersonalCode}:+1; teacher:${secondPersonalCode}:-1`,
      nonZeroDeltaReasons: {
        [`R1:teacher:${firstPersonalCode}`]: '導師本人第一項因果',
        [`R1:teacher:${secondPersonalCode}`]: '導師本人第二項因果',
      },
    });
    assert.equal(canonicalOnly.state, 'stage2-ready-for-review', JSON.stringify(canonicalOnly.errors));
    const playerZero = await simulateStage2FromFrozenSection3(folder, storyId, {
      r1Delta: `teacher:${firstPersonalCode}:0`, nonZeroDeltaReasons: {},
    });
    assert.equal(playerZero.state, 'invalid');
    assert.ok(playerZero.errors.some(e => e.location === 'section5.R1.delta_player_all_zero'));
  }

  // Exercise the full validator with an injected relationship delta, not only the ownership helper.
  const invalidRelationship = await simulateStage2FromFrozenSection3('G1465-G1488', 'G1479', {
    r1Delta: 'teacher_self:5-1:+1', nonZeroDeltaReasons: { 'R1:teacher_self:5-1': 'Injected illegal relationship' },
  });
  assert.equal(invalidRelationship.state, 'invalid');
  assert.ok(invalidRelationship.errors.some(e => e.location === 'section5.R1.delta_eligibility'));
  // Ownership helpers must reject the same relationship-code group.
  assert.equal(isCodeEligible('teacher', '5-1'), false);
  assert.equal(isCodeEligible('teacher', '9-1'), false);
  assert.equal(isCodeEligible('teacher', '10-2'), false);
});

test('S2-PRE-FIX: frozen Section 3 class_staff slots (G1468, G1565) vs general staff (G1567, G1172)', async () => {
  assert.equal(resolveHolderType('本班任課教師', 'teacher_a'), 'class_staff');
  assert.equal(resolveHolderType('本班本科任課教師', 'teacher_a'), 'class_staff');
  assert.equal(resolveHolderType('校內常駐教師同事（隔壁班導師）', 'teacher_a'), 'staff');
  assert.equal(resolveHolderType('常駐非本班任課教師', 'staff_a'), 'staff');

  // class_staff holds 9-1, staff does NOT hold 9-1
  assert.equal(isCodeEligible('class_staff', '9-1'), true);
  assert.equal(isCodeEligible('staff', '9-1'), false);

  const seedData = { assignments: roleFixtures.map(c => c.assignment) };
  for (const [folder, storyId] of [['G1465-G1488', 'G1468'], ['G1561-G1584', 'G1565']]) {
    const assignment = seedData.assignments.find(a => a.storyId === storyId);
    const code = assignment.codes[0];
    const code2 = assignment.codes[1];
    const pCodes = assignment.codes.filter(c => isCodeEligible('teacher', c));
    const tStr = pCodes.length === 4 ? `; teacher:${pCodes[0]}:+1; teacher:${pCodes[1]}:-1` : `; teacher:${pCodes[0]}:+1`;
    const reasons = {
      [`R1:teacher_a:${code}`]: '本班任課教師依事件因果變動',
      [`R1:teacher_a:${code2}`]: '本班任課教師第二因果變動',
      [`R1:teacher:${pCodes[0]}`]: '導師個人因果變動',
    };
    if (pCodes.length === 4) reasons[`R1:teacher:${pCodes[1]}`] = '導師第二個人因果變動';
    const res = await simulateStage2FromFrozenSection3(folder, storyId, {
      r1Delta: `teacher_a:${code}:+2; teacher_a:${code2}:-1${tStr}`,
      nonZeroDeltaReasons: reasons,
    });
    assert.equal(res.state, 'stage2-ready-for-review', `${storyId} should pass: ${JSON.stringify(res.errors)}`);
  }

  // Both frozen general-staff spellings pass with their own eligible codes.
  for (const storyId of ['G1567', 'G1172']) {
    const { assignment, slotRows } = roleFixtures.find(c => c.assignment.storyId === storyId);
    const slot = slotRows[0].split('|')[1].trim();
    const pCodes = assignment.codes.filter(c => isCodeEligible('teacher', c));
    const tStr = pCodes.length === 4 ? `; teacher:${pCodes[0]}:+1; teacher:${pCodes[1]}:-1` : `; teacher:${pCodes[0]}:+1`;
    const reasons = {
      [`R1:${slot}:${assignment.codes[0]}`]: '校內常駐教師同事依測試因果變動',
      [`R1:${slot}:${assignment.codes[1]}`]: '校內常駐教師同事第二測試因果變動',
      [`R1:teacher:${pCodes[0]}`]: '導師個人因果變動',
    };
    if (pCodes.length === 4) reasons[`R1:teacher:${pCodes[1]}`] = '導師第二個人因果變動';
    const res = await simulateStage2FromFrozenSection3(assignment.folder, storyId, {
      r1Delta: `${slot}:${assignment.codes[0]}:+1; ${slot}:${assignment.codes[1]}:-1${tStr}`,
      nonZeroDeltaReasons: reasons,
    });
    assert.equal(res.state, 'stage2-ready-for-review', JSON.stringify(res.errors));
  }
});

test('S2-PRE-FIX: slotKey/description contradictions and non-numeric context characters are rejected', () => {
  assert.equal(resolveHolderType('玩家導師本人', 'student_a'), null);
  assert.equal(resolveHolderType('本班學生', 'teacher_self'), null);
  assert.equal(resolveHolderType('本班任課教師', 'student_a'), null);
  assert.equal(resolveHolderType('校外臨時家長（無數值情境角色）', 'parent_a'), null);

  const { mdText, evidence } = buildStage2Fixture();
  const contradictedMd = mdText.replace(
    '| student_a | 當前合法在籍本班學生 |',
    '| student_a | 玩家導師本人 |',
  );
  const res = validateG1752Stage2Story({
    mdText: contradictedMd,
    evidence,
    filePath: '/tmp/G0001-G0024/G0001.md',
    expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal(res.state, 'invalid');
  assert.ok(res.errors.some(e => e.location === 'section3.slot_contradiction' && e.detail.includes('互相矛盾')));
});


test('Stage 2 prebuild and incomplete fixtures cannot be approved; review confirmation remains mandatory', async t => {
  const { stories: [{ mdPath, evPath }] } = await createStageFixtureBatch(t);
  const check = async () => validateG1752Stage2Story({
    mdText: await readFile(mdPath, 'utf8'), evidence: JSON.parse(await readFile(evPath, 'utf8')),
    filePath: mdPath, expectedAssignment: G0001_ASSIGNMENT,
  });
  assert.equal((await check()).state, 'prebuild-unstarted');
  const approve = overrides => confirmStage2Passed({ mdPath, evidencePath: evPath, expectedAssignment: G0001_ASSIGNMENT,
    reviewer: 'FixtureReviewer (test only)', semanticReviewConfirmed: true, ...overrides });
  await assert.rejects(() => approve(), /尚有未完成項目/);
  const fixture = buildStage2Fixture();
  delete fixture.evidence.stages.stage2.resultCausality.R1;
  await writeFile(mdPath, fixture.mdText);
  await writeFile(evPath, JSON.stringify(fixture.evidence));
  const incomplete = await check();
  assert.equal(incomplete.state, 'stage2-in-progress');
  assert.ok(incomplete.incompleteReasons.some(r => r.includes('resultCausality.R1')));
  await assert.rejects(() => approve(), /尚有未完成項目/);
  await writeFile(evPath, JSON.stringify(buildStage2Fixture().evidence));
  assert.equal((await check()).state, 'stage2-ready-for-review');
  await assert.rejects(() => approve({ semanticReviewConfirmed: false }), /必須完成語意品質審查/);
  await assert.rejects(() => approve({ reviewer: ' ' }), /非空白審查者/);
  assert.notEqual(JSON.parse(await readFile(evPath, 'utf8')).stages.stage2.status, 'passed');
});

test('Stage 2 CLI independently distinguishes 24 mixed states, stale approval, and rejects invalid settlements', async t => {
  const { batchDir, stories } = await createStageFixtureBatch(t, { stage1Passed: true });
  for (const [i, story] of stories.entries()) {
    if (i < 4) { await writePrebuildFixture(story); continue; }
    if (i < 8) continue; // Stage 1 passed, Stage 2 not started.
    const pCodes = story.assignment.codes.filter(c => isCodeEligible('teacher', c));
    const c = story.assignment.codes;
    const npcPerR = [
      `${c[0]}:+2; ${c[1]}:-1`,
      `${c[0]}:+1; ${c[2]}:+1`,
      `${c[1]}:+1; ${c[3]}:-1`,
      `${c[3]}:-3; ${c[2]}:+1`,
    ];
    const teacherStr = pCodes.length === 4 ? `teacher:${pCodes[0]}:-1; teacher:${pCodes[1]}:+1` : pCodes.length > 0 ? `teacher:${pCodes[0]}:-1` : '';
    const rDeltas = npcPerR.map(n => [`student_a:${n.split('; ')[0]}; student_a:${n.split('; ')[1]}`, teacherStr].filter(Boolean).join('; '));
    const reasons = {};
    for (const [idx, rId] of ['R1', 'R2', 'R3', 'R4'].entries()) {
      for (const piece of rDeltas[idx].split(';').map(x => x.trim()).filter(Boolean)) {
        const [w, code] = piece.split(':');
        reasons[`${rId}:${w}:${code}`] = '因果理由';
      }
    }
    const fixture = buildStage2Fixture({
      r1Delta: rDeltas[0], r2Delta: rDeltas[1], r3Delta: rDeltas[2], r4Delta: rDeltas[3],
      nonZeroDeltaReasons: reasons,
    });
    fixture.mdText = substituteFixtureIdentity(fixture.mdText, story.assignment);
    for (const [idx, rId] of ['R1', 'R2', 'R3', 'R4'].entries()) {
      fixture.mdText = fixture.mdText.replace(
        new RegExp(`(### ${rId}[\\s\\S]*?- \\*\\*合法底層增減\\*\\*：)[^\n]+`),
        `$1${rDeltas[idx]}`,
      );
    }
    Object.assign(fixture.evidence, { storyId: story.assignment.storyId, seedId: story.assignment.seedId,
      codes: story.assignment.codes, batch: story.assignment.folder, sourcePath: story.mdPath });
    if (i < 12) delete fixture.evidence.stages.stage2.resultCausality.R1;
    await writeFile(story.mdPath, fixture.mdText);
    await writeFile(story.evPath, JSON.stringify(fixture.evidence));
    if (i >= 16) {
      await confirmStage2Passed({ mdPath: story.mdPath, evidencePath: story.evPath, expectedAssignment: story.assignment,
        reviewer: 'CLI fixture reviewer (test only)', semanticReviewConfirmed: true });
      if (i >= 20) await writeFile(story.mdPath, fixture.mdText.replace('鬆了口氣', '鬆了一口氣'));
    }
  }
  const states = ['prebuild-unstarted', 'stage2-not-started', 'stage2-in-progress', 'stage2-ready-for-review', 'stage2-passed', 'stage2-ready-for-review'];
  for (const [group, state] of states.entries()) {
    const { stdout } = await execFileAsync('node', ['scripts/g1752-verify-stage2.mjs', '--story', stories[group * 4].mdPath]);
    const actual = JSON.parse(stdout);
    assert.equal(actual.state, state);
    assert.deepEqual(actual.errors, []);
    if (group === 5) assert.equal(actual.staleApproval, true);
  }
  const { stdout } = await execFileAsync('node', ['scripts/g1752-verify-stage2.mjs', '--batch', batchDir]);
  assert.deepEqual(JSON.parse(stdout).counts, { total: 24, 'prebuild-unstarted': 4, 'stage2-not-started': 4,
    'stage2-in-progress': 4, 'stage2-ready-for-review': 8, 'stage2-passed': 4, invalid: 0 });
  const invalidPath = stories[12].mdPath;
  const md = await readFile(invalidPath, 'utf8');
  await writeFile(invalidPath, md.replace(/\*\*合法底層增減\*\*：[^\n]+/, `**合法底層增減**：student_a:${stories[12].assignment.codes[0]}:+9`));
  for (const args of [['--story', invalidPath], ['--batch', batchDir]]) {
    await assert.rejects(() => execFileAsync('node', ['scripts/g1752-verify-stage2.mjs', ...args]), err => {
      assert.equal(err.code, 1);
      const res = JSON.parse(err.stdout);
      assert.ok(res.errors.some(e => e.location === 'section5.R1.delta_range'));
      if (args[0] === '--batch') { assert.equal(res.ok, false); assert.equal(res.counts.invalid, 1); }
      else assert.equal(res.state, 'invalid');
      return true;
    });
  }
});

test('2026-11-29 per-R per-character nonzero and max-2-zero rules in G1752 Stage 2', () => {
  const checkCodes = (codes, r1Delta) => {
    const assignment = { storyId: 'G0001', seedId: 'S0002', codes, folder: 'G0001-G0024' };
    const pCodes = codes.filter(c => isCodeEligible('teacher', c));
    const tStr = pCodes.length === 4 ? `; teacher:${pCodes[0]}:-1; teacher:${pCodes[1]}:+1` : pCodes.length > 0 ? `; teacher:${pCodes[0]}:-1` : '';
    const r2Delta = `student_a:${codes[0]}:+1; student_a:${codes[1]}:-1${tStr}`;
    const r3Delta = `student_a:${codes[1]}:+1; student_a:${codes[2]}:-1${tStr}`;
    const r4Delta = `student_a:${codes[2]}:+1; student_a:${codes[3]}:-1${tStr}`;
    const fixture = buildStage2Fixture({ r1Delta, r2Delta, r3Delta, r4Delta });
    fixture.mdText = substituteFixtureIdentity(fixture.mdText, assignment);
    for (const [rId, val] of [['R1', r1Delta], ['R2', r2Delta], ['R3', r3Delta], ['R4', r4Delta]]) {
      fixture.mdText = fixture.mdText.replace(
        new RegExp(`(### ${rId}[\\s\\S]*?- \\*\\*合法底層增減\\*\\*：)[^\n]+`),
        `$1${val}`,
      );
    }
    const reasons = {};
    for (const [rId, val] of [['R1', r1Delta], ['R2', r2Delta], ['R3', r3Delta], ['R4', r4Delta]]) {
      for (const piece of val.split(';').map(x => x.trim()).filter(x => x && x !== '無')) {
        const [w, c, d] = piece.split(':');
        if (Number(d) !== 0) reasons[`${rId}:${w}:${c}`] = '因果理由';
      }
    }
    fixture.evidence.stages.stage2.nonZeroDeltaReasons = reasons;
    fixture.evidence.codes = codes;
    return validateG1752Stage2Story({
      mdText: fixture.mdText,
      evidence: fixture.evidence,
      filePath: '/tmp/G0001-G0024/G0001.md',
      expectedAssignment: assignment,
    });
  };
  // k=0: player has 0 personal codes -> not applicable
  assert.equal(checkCodes(['5-1', '8-1', '10-1', '12-1'], 'student_a:5-1:+1; student_a:8-1:-1').state, 'stage2-ready-for-review');
  // k=1: player has 1 personal code, 0 nonzero -> fail
  assert.ok(checkCodes(['1-1', '5-1', '8-1', '10-1'], 'student_a:1-1:+1; student_a:5-1:-1').errors.some(e => e.location === 'section5.R1.delta_player_all_zero'));
  // k=1: player has 1 personal code, 1 nonzero -> pass
  assert.equal(checkCodes(['1-1', '5-1', '8-1', '10-1'], 'student_a:1-1:+1; student_a:5-1:-1; teacher:1-1:+1').state, 'stage2-ready-for-review');
  // k=4: player has 4 personal codes, 1 nonzero -> fail
  assert.ok(checkCodes(['1-1', '2-3', '3-2', '4-1'], 'student_a:1-1:+1; student_a:2-3:+1; teacher:1-1:+1').errors.some(e => e.location === 'section5.R1.delta_player_too_many_zeros'));
  // k=4: player has 4 personal codes, 2 nonzero -> pass
  assert.equal(checkCodes(['1-1', '2-3', '3-2', '4-1'], 'student_a:1-1:+1; student_a:2-3:+1; teacher:1-1:+1; teacher:2-3:-1').state, 'stage2-ready-for-review');
  // NPC all zero -> fail
  assert.ok(checkCodes(['1-1', '2-3', '3-2', '4-1'], 'teacher:1-1:+1; teacher:2-3:-1').errors.some(e => e.location === 'section5.R1.delta_npc_all_zero'));
  // NPC only 1 nonzero -> fail
  assert.ok(checkCodes(['1-1', '2-3', '3-2', '4-1'], 'student_a:1-1:+1; teacher:1-1:+1; teacher:2-3:-1').errors.some(e => e.location === 'section5.R1.delta_npc_too_many_zeros'));
});


// Single authorized exception is restricted to G0240's four player 7-1 zeroes.
// Do not weaken the normal k=1 rejection for any other story.
test('G0240 explicit user zero exception is single-story, all-four-R only', async () => {
  const folder = 'G0217-G0240';
  const storyId = 'G0240';
  const mdPath = join(process.cwd(), 'content/events-v1/G', folder, storyId + '.md');
  const evPath = join(process.cwd(), 'content/events-v1/G', folder, '驗收紀錄/evidence', storyId + '.json');
  const mdText = await readFile(mdPath, 'utf8');
  const evidence = JSON.parse(await readFile(evPath, 'utf8'));
  const assignment = { storyId, seedId: 'S0359', folder, codes: ['5-1', '7-1', '9-1', '11-3'] };
  const good = validateG1752Stage2Story({ mdText, evidence, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(good.state, 'stage2-passed', JSON.stringify(good.errors));

  const withoutApproval = structuredClone(evidence);
  delete withoutApproval.stages.stage2.playerZeroException;
  const noApproval = validateG1752Stage2Story({ mdText, evidence: withoutApproval, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(noApproval.state, 'invalid');
  assert.equal(noApproval.errors.filter(e => e.location.endsWith('.delta_player_all_zero')).length, 4);

  const fakeScope = structuredClone(evidence);
  fakeScope.stages.stage2.playerZeroException.approvedBy = 'other';
  const badApproval = validateG1752Stage2Story({ mdText, evidence: fakeScope, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(badApproval.state, 'invalid');
  assert.ok(badApproval.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

  const fakeDelta = mdText.replace(
    '- **合法底層增減**：guardian_a:11-3:+1;guardian_a:9-1:+1',
    '- **合法底層增減**：guardian_a:11-3:+1;guardian_a:9-1:+1;teacher:7-1:+1',
  );
  const partial = validateG1752Stage2Story({ mdText: fakeDelta, evidence, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(partial.state, 'invalid');
  assert.ok(partial.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
});


test('G0415 explicitly approved player 7-2 zero is limited to this story and all four R', async () => {
  const folder = 'G0409-G0432';
  const storyId = 'G0415';
  const mdPath = join(process.cwd(), 'content/events-v1/G', folder, storyId + '.md');
  const evPath = join(process.cwd(), 'content/events-v1/G', folder, '驗收紀錄/evidence', storyId + '.json');
  const mdText = await readFile(mdPath, 'utf8');
  const evidence = JSON.parse(await readFile(evPath, 'utf8'));
  const assignment = { storyId, seedId: 'S0588', folder, codes: ['5-1', '7-2', '10-4', '12-2'] };
  const good = validateG1752Stage2Story({ mdText, evidence, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(good.state, 'stage2-passed', JSON.stringify(good.errors));

  const noException = structuredClone(evidence);
  delete noException.stages.stage2.playerZeroException;
  const rejected = validateG1752Stage2Story({ mdText, evidence: noException, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(rejected.state, 'invalid');
  assert.equal(rejected.errors.filter(e => e.location.endsWith('.delta_player_all_zero')).length, 4);

  const unauthorized = structuredClone(evidence);
  unauthorized.stages.stage2.playerZeroException.code = '7-1';
  const wrongCode = validateG1752Stage2Story({ mdText, evidence: unauthorized, filePath: mdPath, expectedAssignment: assignment });
  assert.equal(wrongCode.state, 'invalid');
  assert.ok(wrongCode.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

  const wrongSeed = validateG1752Stage2Story({
    mdText, evidence, filePath: mdPath,
    expectedAssignment: { ...assignment, seedId: 'S0001' },
  });
  assert.equal(wrongSeed.state, 'invalid');

  const withInventedPlayerDelta = mdText.replace(
    '- **合法底層增減**：student_a:5-1:+1;student_a:10-4:+1',
    '- **合法底層增減**：student_a:5-1:+1;student_a:10-4:+1;teacher:7-2:+1',
  );
  const deltaRejected = validateG1752Stage2Story({
    mdText: withInventedPlayerDelta, evidence, filePath: mdPath, expectedAssignment: assignment,
  });
  assert.equal(deltaRejected.state, 'invalid');
  assert.ok(deltaRejected.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
});

test('G0479 user-authorized zero requires its exact scope and recorded consent; NPC and state limits remain enforced', async () => {
  const folder = 'G0457-G0480';
  const storyId = 'G0479';
  const mdPath = join(process.cwd(), 'content/events-v1/G', folder, storyId + '.md');
  const evPath = join(process.cwd(), 'content/events-v1/G', folder, '驗收紀錄/evidence', storyId + '.json');
  const mdText = await readFile(mdPath, 'utf8');
  const evidence = JSON.parse(await readFile(evPath, 'utf8'));
  const assignment = { storyId, seedId: 'S0693', folder, codes: ['5-1', '7-2', '10-2', '12-1'] };
  const validate = (md = mdText, ev = evidence, path = mdPath, expected = assignment) =>
    validateG1752Stage2Story({ mdText: md, evidence: ev, filePath: path, expectedAssignment: expected });
  const good = validate();
  assert.ok(['stage2-ready-for-review', 'stage2-passed'].includes(good.state), JSON.stringify(good.errors));

  const absent = structuredClone(evidence);
  delete absent.stages.stage2.playerZeroException;
  const rejected = validate(mdText, absent);
  assert.equal(rejected.state, 'invalid');
  assert.equal(rejected.errors.filter(e => e.location.endsWith('.delta_player_all_zero')).length, 4);

  for (const change of [
    e => { e.stages.stage2.playerZeroException.approvedBy = 'agent'; },
    e => { delete e.stages.stage2.playerZeroException.authorizationRecord; },
    e => { e.stages.stage2.playerZeroException.authorizationRecord = ' '; },
    e => { e.stages.stage2.playerZeroException.code = '7-1'; },
    e => { e.stages.stage2.playerZeroException.results = ['R1']; },
    e => { e.stages.stage2.playerZeroException.reason = ''; },
    e => { e.seedId = 'S0588'; },
    e => { e.storyId = 'G0478'; },
  ]) {
    const ev = structuredClone(evidence);
    change(ev);
    const bad = validate(mdText, ev);
    assert.equal(bad.state, 'invalid');
    assert.ok(bad.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  }
  const wrongFolder = validate(mdText, evidence, join(process.cwd(), 'content/events-v1/G/G0433-G0456/G0479.md'));
  assert.equal(wrongFolder.state, 'invalid');
  assert.ok(wrongFolder.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const wrongCodes = validate(mdText.replace('5-1／7-2／10-2／12-1', '5-1／7-2／10-4／12-1'));
  assert.equal(wrongCodes.state, 'invalid');
  assert.ok(wrongCodes.errors.some(e => e.location === 'section3.codes'));
  const changedAssignment = validate(mdText, evidence, mdPath, { ...assignment, codes: ['5-1', '7-2', '10-4', '12-1'] });
  assert.equal(changedAssignment.state, 'invalid');
  assert.ok(changedAssignment.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const otherStory = validate(mdText, evidence, join(process.cwd(), 'content/events-v1/G', folder, 'G0478.md'), { ...assignment, storyId: 'G0478' });
  assert.equal(otherStory.state, 'invalid');
  assert.ok(otherStory.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

  const invented = validate(mdText.replace('guardian_a:5-1:+1;guardian_a:10-2:-1', 'guardian_a:5-1:+1;guardian_a:10-2:-1;teacher:7-2:+1'));
  assert.equal(invented.state, 'invalid');
  assert.ok(invented.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const npc = validate(mdText.replace('guardian_a:5-1:+1;guardian_a:10-2:-1', 'guardian_a:5-1:+1'));
  assert.equal(npc.state, 'invalid');
  assert.ok(npc.errors.some(e => e.location.endsWith('.delta_npc_too_many_zeros')));
  const state = validate(mdText.replace('-1，-1，+1，-1', '0，0，0，0'));
  assert.equal(state.state, 'invalid');
  assert.ok(state.errors.some(e => e.location.includes('state')));
});

test('G0546 user-authorized zero requires its exact scope and recorded consent; NPC and state limits remain enforced', async () => {
  const folder = 'G0529-G0552';
  const storyId = 'G0546';
  const mdPath = join(process.cwd(), 'content/events-v1/G', folder, storyId + '.md');
  const evPath = join(process.cwd(), 'content/events-v1/G', folder, '驗收紀錄/evidence', storyId + '.json');
  const mdText = await readFile(mdPath, 'utf8');
  const evidence = JSON.parse(await readFile(evPath, 'utf8'));
  const assignment = { storyId, seedId: 'S0838', folder, codes: ['5-3', '7-2', '11-3', '12-4'] };
  const validate = (md = mdText, ev = evidence, path = mdPath, expected = assignment) =>
    validateG1752Stage2Story({ mdText: md, evidence: ev, filePath: path, expectedAssignment: expected });
  const good = validate();
  assert.ok(['stage2-ready-for-review', 'stage2-passed'].includes(good.state), JSON.stringify(good.errors));

  const absent = structuredClone(evidence);
  delete absent.stages.stage2.playerZeroException;
  const rejected = validate(mdText, absent);
  assert.equal(rejected.state, 'invalid');
  assert.equal(rejected.errors.filter(e => e.location.endsWith('.delta_player_all_zero')).length, 4);

  for (const change of [
    e => { e.stages.stage2.playerZeroException.approvedBy = 'agent'; },
    e => { delete e.stages.stage2.playerZeroException.authorizationRecord; },
    e => { e.stages.stage2.playerZeroException.authorizationRecord = ' '; },
    e => { e.stages.stage2.playerZeroException.code = '7-1'; },
    e => { e.stages.stage2.playerZeroException.results = ['R1']; },
    e => { e.stages.stage2.playerZeroException.reason = ''; },
    e => { e.seedId = 'S0588'; },
    e => { e.storyId = 'G0545'; },
  ]) {
    const ev = structuredClone(evidence);
    change(ev);
    const bad = validate(mdText, ev);
    assert.equal(bad.state, 'invalid');
    assert.ok(bad.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  }
  const wrongFolder = validate(mdText, evidence, join(process.cwd(), 'content/events-v1/G/G0433-G0456/G0546.md'));
  assert.equal(wrongFolder.state, 'invalid');
  assert.ok(wrongFolder.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const wrongCodes = validate(mdText.replace('5-3／7-2／11-3／12-4', '5-3／7-2／11-4／12-4'));
  assert.equal(wrongCodes.state, 'invalid');
  assert.ok(wrongCodes.errors.some(e => e.location === 'section3.codes'));
  const changedAssignment = validate(mdText, evidence, mdPath, { ...assignment, codes: ['5-3', '7-2', '11-4', '12-4'] });
  assert.equal(changedAssignment.state, 'invalid');
  assert.ok(changedAssignment.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const otherStory = validate(mdText, evidence, join(process.cwd(), 'content/events-v1/G', folder, 'G0545.md'), { ...assignment, storyId: 'G0545' });
  assert.equal(otherStory.state, 'invalid');
  assert.ok(otherStory.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

  const invented = validate(mdText.replace('guardian_a:5-3:+1;guardian_a:7-2:-1;guardian_a:11-3:-1', 'guardian_a:5-3:+1;guardian_a:7-2:-1;guardian_a:11-3:-1;teacher:7-2:+1'));
  assert.equal(invented.state, 'invalid');
  assert.ok(invented.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const npc = validate(mdText.replace('guardian_a:5-3:+1;guardian_a:7-2:-1;guardian_a:11-3:-1', 'guardian_a:5-3:+1'));
  assert.equal(npc.state, 'invalid');
  assert.ok(npc.errors.some(e => e.location.endsWith('.delta_npc_too_many_zeros')));
  const state = validate(mdText.replace('-2,1,-1,0', '0,0,0,0'));
  assert.equal(state.state, 'invalid');
  assert.ok(state.errors.some(e => e.location.includes('state')));
});

test('G0686 user-authorized zero requires its exact scope and recorded consent; NPC and state limits remain enforced', async () => {
  const folder = 'G0673-G0696';
  const storyId = 'G0686';
  const mdPath = join(process.cwd(), 'content/events-v1/G', folder, storyId + '.md');
  const evPath = join(process.cwd(), 'content/events-v1/G', folder, '驗收紀錄/evidence', storyId + '.json');
  const mdText = await readFile(mdPath, 'utf8');
  const evidence = JSON.parse(await readFile(evPath, 'utf8'));
  const assignment = { storyId, seedId: 'S1062', folder, codes: ['5-2', '7-1', '10-1', '11-4'] };
  const validate = (md = mdText, ev = evidence, path = mdPath, expected = assignment) =>
    validateG1752Stage2Story({ mdText: md, evidence: ev, filePath: path, expectedAssignment: expected });
  const good = validate();
  assert.ok(['stage2-ready-for-review', 'stage2-passed'].includes(good.state), JSON.stringify(good.errors));

  const absent = structuredClone(evidence);
  delete absent.stages.stage2.playerZeroException;
  const rejected = validate(mdText, absent);
  assert.equal(rejected.state, 'invalid');
  assert.equal(rejected.errors.filter(e => e.location.endsWith('.delta_player_all_zero')).length, 4);

  for (const change of [
    e => { e.stages.stage2.playerZeroException.approvedBy = 'agent'; },
    e => { e.stages.stage2.playerZeroException.actor = 'student_a'; },
    e => { delete e.stages.stage2.playerZeroException.actor; },
    e => { e.stages.stage2.playerZeroException.type = 'general-waiver'; },
    e => { delete e.stages.stage2.playerZeroException.authorizationRecord; },
    e => { e.stages.stage2.playerZeroException.authorizationRecord = ' '; },
    e => { e.stages.stage2.playerZeroException.code = '7-2'; },
    e => { e.stages.stage2.playerZeroException.results = ['R1']; },
    e => { e.stages.stage2.playerZeroException.reason = ''; },
    e => { e.seedId = 'S0588'; },
    e => { e.storyId = 'G0685'; },
  ]) {
    const ev = structuredClone(evidence);
    change(ev);
    const bad = validate(mdText, ev);
    assert.equal(bad.state, 'invalid');
    assert.ok(bad.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  }
  const wrongFolder = validate(mdText, evidence, join(process.cwd(), 'content/events-v1/G/G0433-G0456/G0686.md'));
  assert.equal(wrongFolder.state, 'invalid');
  assert.ok(wrongFolder.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const wrongCodes = validate(mdText.replace('5-2／7-1／10-1／11-4', '5-2／7-1／10-1／11-3'));
  assert.equal(wrongCodes.state, 'invalid');
  assert.ok(wrongCodes.errors.some(e => e.location === 'section3.codes'));
  const changedAssignment = validate(mdText, evidence, mdPath, { ...assignment, codes: ['5-2', '7-1', '10-1', '11-3'] });
  assert.equal(changedAssignment.state, 'invalid');
  assert.ok(changedAssignment.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const otherStory = validate(mdText, evidence, join(process.cwd(), 'content/events-v1/G', folder, 'G0685.md'), { ...assignment, storyId: 'G0685' });
  assert.equal(otherStory.state, 'invalid');
  assert.ok(otherStory.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

  const invented = validate(mdText.replace('student_a:5-2:+1;student_a:10-1:+1', 'student_a:5-2:+1;student_a:10-1:+1;teacher:7-1:+1'));
  assert.equal(invented.state, 'invalid');
  assert.ok(invented.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));
  const npc = validate(mdText.replace('student_a:5-2:+1;student_a:10-1:+1', 'student_a:5-2:+1'));
  assert.equal(npc.state, 'invalid');
  assert.ok(npc.errors.some(e => e.location.endsWith('.delta_npc_too_many_zeros')));
  const state = validate(mdText.replace('-1,1,-2,0', '0,0,0,0'));
  assert.equal(state.state, 'invalid');
  assert.ok(state.errors.some(e => e.location.includes('state')));
});


test('B31 G0734 and G0740 user-authorized teacher 7-2 zero remain exact single-story exceptions', async () => {
  const cases = [
    { storyId: 'G0734', seedId: 'S1140', codes: ['7-2', '8-2', '11-4', '12-3'], npc: 'guardian_a' },
    { storyId: 'G0740', seedId: 'S1151', codes: ['5-2', '7-2', '9-1', '10-4'], npc: 'student_a' },
  ];
  const folder = 'G0721-G0744';
  for (const { storyId, seedId, codes, npc } of cases) {
    const mdPath = join(process.cwd(), 'content/events-v1/G', folder, storyId + '.md');
    const evPath = join(process.cwd(), 'content/events-v1/G', folder, '驗收紀錄/evidence', storyId + '.json');
    const mdText = await readFile(mdPath, 'utf8');
    const evidence = JSON.parse(await readFile(evPath, 'utf8'));
    // Review status is fixture state; production B31 may already be approved.
    // Keep its exact authorization and content, without changing source files.
    evidence.status = 'stage1-passed';
    Object.assign(evidence.stages.stage2, {
      status: 'in_progress', semanticReviewed: false, reviewer: null,
      sourceVersion: null, checkedAt: null,
    });
    const assignment = { storyId, seedId, folder, codes };
    const validate = (md = mdText, ev = evidence, path = mdPath, expected = assignment) =>
      validateG1752Stage2Story({ mdText: md, evidence: ev, filePath: path, expectedAssignment: expected });
    const good = validate();
    assert.equal(good.state, 'stage2-ready-for-review', JSON.stringify(good.errors));
    assert.equal(evidence.stages.stage2.status, 'in_progress');
    assert.equal(evidence.stages.stage2.semanticReviewed, false);

    const absent = structuredClone(evidence);
    delete absent.stages.stage2.playerZeroException;
    const rejected = validate(mdText, absent);
    assert.equal(rejected.state, 'invalid');
    assert.equal(rejected.errors.filter(e => e.location.endsWith('.delta_player_all_zero')).length, 4);

    for (const mutate of [
      e => { e.stages.stage2.playerZeroException.approvedBy = 'agent'; },
      e => { e.stages.stage2.playerZeroException.actor = npc; },
      e => { delete e.stages.stage2.playerZeroException.actor; },
      e => { e.stages.stage2.playerZeroException.code = '7-1'; },
      e => { e.stages.stage2.playerZeroException.results = ['R1']; },
      e => { e.stages.stage2.playerZeroException.reason = ' '; },
      e => { e.stages.stage2.playerZeroException.authorizationRecord = ''; },
      e => { e.seedId = 'S0001'; },
      e => { e.storyId = 'G0001'; },
    ]) {
      const fake = structuredClone(evidence);
      mutate(fake);
      const bad = validate(mdText, fake);
      assert.equal(bad.state, 'invalid');
      assert.ok(bad.errors.some(e => e.location === 'evidence.stage2.playerZeroException'), JSON.stringify(bad.errors));
    }
    const wrongPath = validate(mdText, evidence,
      join(process.cwd(), 'content/events-v1/G/G0697-G0720', storyId + '.md'));
    assert.equal(wrongPath.state, 'invalid');
    assert.ok(wrongPath.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

    const wrongAssignment = validate(mdText, evidence, mdPath,
      { ...assignment, seedId: 'S0001' });
    assert.equal(wrongAssignment.state, 'invalid');

    const deltaLine = mdText.match(/^- \*\*合法底層增減\*\*：([^\n]+)$/m);
    assert.ok(deltaLine, storyId + ' missing delta line');
    const invented = validate(mdText.replace(deltaLine[0], deltaLine[0] + ';teacher:7-2:+1'));
    assert.equal(invented.state, 'invalid');
    assert.ok(invented.errors.some(e => e.location === 'evidence.stage2.playerZeroException'));

    const parts = deltaLine[1].split(';');
    const npcParts = parts.filter(part => part.startsWith(npc + ':'));
    assert.ok(npcParts.length >= 2);
    const npcRemoved = validate(mdText.replace(deltaLine[0], '- **合法底層增減**：' + npcParts[0]));
    assert.equal(npcRemoved.state, 'invalid');
    assert.ok(npcRemoved.errors.some(e => e.location.endsWith('.delta_npc_too_many_zeros')));

    const stateLine = mdText.match(/^- \*\*玩家四狀態\*\*（精神、熱忱、情緒、掌控）：([^\n]+)$/m);
    assert.ok(stateLine);
    const invalidState = validate(mdText.replace(stateLine[0],
      '- **玩家四狀態**（精神、熱忱、情緒、掌控）：0,0,0,0'));
    assert.equal(invalidState.state, 'invalid');
    assert.ok(invalidState.errors.some(e => e.location.includes('state')));
  }
});
