import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  storyIdPattern,
  officialGStoryIdPattern,
  gBatchInfo,
  resolveGStoryRange,
  readStoryCatalog,
} from '../scripts/story-catalog.js';
import { exportReaderData } from '../scripts/export-story-reader.mjs';
import { validateG1752Stage3Story } from '../scripts/g1752-stage3.js';
import { sha256, selectAndShuffleChoices, parseOptionsTableFromMarkdown, computeOptionsDigest } from '../scripts/g1752-stage1.js';
import { STATE58_PROFILES } from '../scripts/g1752-state58.js';
import {
  loadStoryIndex,
  loadStoryPreview,
  storyPreviewProjection,
  renderStoryPerformancePreview,
  adjacentAvgResultId,
  currentPreviewAppVersion,
  isIsolatedBatchPreview,
  detectPreviewUpdate,
  classifyPreviewLoadError,
} from '../web/story-performance-preview.js';
import { sharedAssetBaseUrl, sharedAssetUrl } from '../web/shared-assets.js';
import { validateReaderIndex, validateReaderDetail } from '../story-reader/reader-core.js';

function makeValidStage3GMd({
  storyId = 'G0001',
  seedId = 'S0002',
  codes = ['2-3', '4-4', '6-2', '10-2'],
  zeroNpc = false,
  music = 'school',
  avgJson = null,
  extraSection4BeforeAvg = false,
  leakSlotInText = false,
} = {}) {
  const defaultAvg = zeroNpc
    ? {
        opening: {
          P01: { scene: 'school:corridor', presentation: 'narration' },
          P02: { speaker: 'teacher', presentation: 'dialogue' },
        },
        results: {
          R1: { pages: [{ speaker: null, presentation: 'narration', text: '你把原餐吃完後直接結帳，鄰桌點頭致意。' }] },
          R2: { pages: [{ speaker: 'teacher', presentation: 'dialogue', text: '「麻煩再幫我加一份小碗的，謝謝。」' }] },
          R3: { pages: [{ speaker: 'teacher', presentation: 'chat', text: '你傳訊息給同事記下這家店的新口味。' }] },
          R4: { pages: [{ speaker: null, presentation: 'narration', text: '你在筆記本記下湯頭味道，吃完後才離開。' }] },
        },
      }
    : {
        opening: {
          P01: { scene: 'school:classroom', enter: ['student_a'], expression: { student_a: 'surprised' }, speaker: 'student_a' },
          P02: { speaker: 'teacher', presentation: 'dialogue' },
        },
        results: {
          R1: {
            pages: [
              { speaker: 'student_a', expression: { student_a: 'calm' }, text: '「原來這樣排真的會卡住，我們先停下來。」' },
              { speaker: null, presentation: 'narration', text: '空紙箱疊回牆邊，櫃子裡的物品保持原樣。' },
            ],
          },
          R2: { pages: [{ speaker: 'student_a', expression: { student_a: 'happy' }, text: '「那我把兩張圖留在黑板上，班會再一起表決。」' }] },
          R3: { pages: [{ speaker: 'teacher', text: '「我剛才差點也看錯，今天先不搬動。」' }] },
          R4: { pages: [{ speaker: 'student_a', expression: { student_a: 'embarrassed' }, text: '「那這一格我先不動，等問完大家再說。」' }] },
        },
      };

  const avgBlock = '```avg\n' + JSON.stringify(avgJson ?? defaultAvg, null, 2) + '\n```';
  const slotRows = zeroNpc
    ? '| player | 玩家導師本人（非NPC） | 本篇僅玩家本人持有四個合法個人碼 | 僅按本篇合法個人碼結算 |'
    : '| student_a | 當前合法在籍本班學生 | 現任本班值日生 | 持有本篇四碼 |';
  const causeHolder = zeroNpc ? 'teacher' : 'student_a';

  return `# 測試故事標題（${storyId}）

## 1｜故事基本資料

| 欄位鍵 | 填寫值 |
| --- | --- |
| \`story_id\`｜正式故事ID | ${storyId} |
| \`seed_id\`｜種子ID | ${seedId} |
| \`event_type\`｜事件類型 | G |
| \`tags\`｜T/G共用11類多標籤 | G02、G03 |
| \`required_window\`｜必要合法日期／活動窗口 | 無 |
| \`quota_date\`｜配額歸屬日 | 無 |
| \`required_conditions\`｜人物／知情／日型條件 | 普通上課日課間，人物在籍且場地可用。 |
| \`music\`｜事件配樂 | ${music} |

## 2｜四欄創意摘要

| 固定欄位 | 故事摘要 |
| --- | --- |
| 事件起因 | 同學對置物區安排有不同理解。 |
| 核心衝突 | 已經開始準備但尚未取得全體同意。 |
| 導師困境 | 決定先暫停或分開確認。 |
| 故事獨特性 | 讀過通知不等於同意搬動。 |

## 3｜四碼種子及角色槽位

- **本篇四碼**：${codes.join('／')}
- **常駐數值角色槽位**：

| 槽位鍵 | 人物資格／類別 | 必要在籍、關係、職權與知情限制 | 參與四碼抽選／合法結算 |
| --- | --- | --- | --- |
${slotRows}

- **無數值情境角色**：其餘現場同學僅依情境發言，不建立數值槽位。
- **四碼的必要因果用途**：

| 種子碼 | 合法持有者槽位 | 如何參與起因／衝突／人物反應／結果 |
| --- | --- | --- |
${codes.map(c => `| ${c} | ${causeHolder} | 參與本篇事件反應與後果 |`).join('\n')}

## 4｜玩家可見開場與四個行動

${extraSection4BeforeAvg ? '' : avgBlock}

### 開場
- **P01｜${zeroNpc ? '旁白' : 'student_a'}**：${leakSlotInText ? '這件事要交給 student_a 處理。' : '大家看著置物櫃前的紙箱，等著老師決定怎麼處理。'}
- **P02｜teacher**：先別急著搬，我們先把現在的狀況對清楚再決定。

${extraSection4BeforeAvg ? avgBlock : ''}

### 四個最終教師選項

| 選項ID | 玩家可見短句 | emotional | 教師已完成的客觀行動 | 優點及代價（不顯示玩家） |
| --- | --- | --- | --- | --- |
| A | 用空紙箱排給大家看，先不搬東西。 | false | 導師已用空紙箱示範，未搬動任何物品。 | 具體直觀，但仍無最終定案。 |
| B | 畫出兩種擺法，留到班會投票。 | false | 導師已畫出兩種配置，約定班會表決。 | 全班皆可比較，但準備成本高。 |
| C | 坦言自己差點誤判，今天先不搬。 | true | 導師已當場叫停搬動並坦承差點誤判。 | 避免誤會擴大，但顯露教師猶豫。 |
| D | 只問受影響的人，沒答應的先不動。 | false | 導師已逐格核對使用者，未同意者不動。 | 縮小程序，但恐忽略走道意見。 |

## 5｜四個固定結果、結算與因果

### R1｜紙箱先停下來
- **對應選項**：A
- **玩家可見結果**：空紙箱一排開，大家立刻看出動線會卡住，於是決定先不搬。
- **客觀後果**：確認動線衝突，未搬動物品。
- **合法底層增減**：${causeHolder}:${codes[2]}:-1; teacher:${codes[0]}:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2，1，-1，0

### R2｜兩張圖留待班會
- **對應選項**：B
- **玩家可見結果**：你把兩種配置畫在黑板上，同學記下班會表決時間。
- **客觀後果**：保留兩案至班會表決，未提前搬動。
- **合法底層增減**：${causeHolder}:${codes[2]}:-1; teacher:${codes[0]}:-1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2，1，0，-1

### R3｜坦承差點看錯
- **對應選項**：C
- **玩家可見結果**：你重申今天不搬，大家雖然有些錯愕，但也把確認時間記下來。
- **客觀後果**：搬動叫停並約定後續確認時間。
- **合法底層增減**：${causeHolder}:${codes[3]}:+1; teacher:${codes[0]}:-1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-1，0，-2，1

### R4｜逐格確認範圍
- **對應選項**：D
- **玩家可見結果**：你逐格問完受影響的使用者，未取得同意的格子維持原狀。
- **客觀後果**：形成局部同意範圍，未以局部冒充全體通過。
- **合法底層增減**：${causeHolder}:${codes[2]}:-2; teacher:${codes[0]}:-1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-1，-1，-1，1
`;
}

function makeEvidenceForMd(mdText, { storyId = 'G0001', seedId = 'S0002', codes = ['2-3', '4-4', '6-2', '10-2'], zeroNpc = false, stage3Approved = false, stage3Sha = null } = {}) {
  const sha = sha256(mdText);
  const choiceRows = parseOptionsTableFromMarkdown(mdText);
  const options = new Map(choiceRows.map(r => [r.id, r]));
  const ordinaryCandidates = [1, 2, 3, 4, 5, 6].map(id => ({
    id,
    text: options.get(['A', 'B', 'D', 'A', 'B', 'D'][id - 1])?.text ?? `候選${id}`,
    action: options.get(['A', 'B', 'D', 'A', 'B', 'D'][id - 1])?.action ?? `行動${id}`,
    tradeoff: options.get(['A', 'B', 'D', 'A', 'B', 'D'][id - 1])?.tradeoff ?? `代價${id}`,
  }));
  const emotionalCandidate = {
    text: options.get('C').text,
    action: options.get('C').action,
    tradeoff: options.get('C').tradeoff,
  };
  const sel = selectAndShuffleChoices({ ordinaryCandidates, emotionalCandidate, seed: 42 });
  const finalChoiceMap = { A: 1, B: 2, C: 'emotional', D: 3 };
  const s1Options = {
    ordinaryCandidates: ordinaryCandidates.map((c, idx) =>
      idx < 3 ? { ...c, ...options.get(['A', 'B', 'D'][idx]) } : c
    ),
    emotionalCandidate,
    rng: sel.rng,
    selectedIds: [1, 2, 3],
    finalChoiceMap,
    optionsDigest: computeOptionsDigest(choiceRows),
  };
  const holder = zeroNpc ? 'teacher' : 'student_a';
  const rStates = {
    R1: [-2, 1, -1, 0],
    R2: [-2, 1, 0, -1],
    R3: [-1, 0, -2, 1],
    R4: [-1, -1, -1, 1],
  };
  const state58Combination = Object.fromEntries(
    Object.entries(rStates).map(([r, vals]) => {
      const key = vals.join(',');
      const p = STATE58_PROFILES.find(item => item.key === key);
      return [r, { stateProfileId: p.stateProfileId, values: vals, key: p.key }];
    })
  );
  const nonZeroDeltaReasons = {
    [`R1:${holder}:${codes[2]}`]: '測試因果理由 R1 holder',
    [`R1:teacher:${codes[0]}`]: '測試因果理由 R1 teacher',
    [`R2:${holder}:${codes[2]}`]: '測試因果理由 R2 holder',
    [`R2:teacher:${codes[0]}`]: '測試因果理由 R2 teacher',
    [`R3:${holder}:${codes[3]}`]: '測試因果理由 R3 holder',
    [`R3:teacher:${codes[0]}`]: '測試因果理由 R3 teacher',
    [`R4:${holder}:${codes[2]}`]: '測試因果理由 R4 holder',
    [`R4:teacher:${codes[0]}`]: '測試因果理由 R4 teacher',
  };
  return {
    schemaVersion: 1,
    storyId,
    seedId,
    codes,
    batch: 'G0001-G0024',
    status: stage3Approved ? 'stage3-passed' : 'stage2-passed',
    stages: {
      stage1: {
        status: 'passed',
        sourceVersion: sha,
        ordinaryChoiceSelection: s1Options,
        consequenceDirections: { A: '方向A', B: '方向B', C: '方向C', D: '方向D' },
        semanticReviewed: true,
        reviewer: 'test',
      },
      stage2: {
        status: 'passed',
        sourceVersion: sha,
        resultCausality: { R1: '結果R1', R2: '結果R2', R3: '結果R3', R4: '結果R4' },
        state58Combination,
        nonZeroDeltaReasons,
        semanticReviewed: true,
        reviewer: 'test',
      },
      stage3: stage3Approved
        ? { status: 'passed', sourceVersion: stage3Sha ?? sha, avgValidated: true, semanticApproved: true, reviewer: 'test' }
        : { status: 'not_started', sourceVersion: null, avgValidated: false, semanticApproved: false },
    },
    sourceVersion: { draftSha256: sha, seedAssignmentVersion: 1 },
  };
}

test('G official IDs (G0001~G1752), legacy G-0001 rejection, and 73/5-major-batch location', () => {
  assert.ok(officialGStoryIdPattern.test('G0001'));
  assert.ok(officialGStoryIdPattern.test('G1752'));
  assert.ok(!officialGStoryIdPattern.test('G-0001'));
  assert.ok(!officialGStoryIdPattern.test('G0000'));
  assert.ok(!officialGStoryIdPattern.test('G1753'));
  assert.ok(storyIdPattern.test('G0001'));
  assert.ok(storyIdPattern.test('T1-001'));
  assert.ok(storyIdPattern.test('P1-001'));
  assert.ok(!storyIdPattern.test('G-0001'));

  const b1 = gBatchInfo('G0001');
  assert.deepEqual({ batchCode: b1.batchCode, folder: b1.folder, majorBatch: b1.majorBatch }, { batchCode: 'B01', folder: 'G0001-G0024', majorBatch: 1 });
  const b73 = gBatchInfo('G1752');
  assert.deepEqual({ batchCode: b73.batchCode, folder: b73.folder, majorBatch: b73.majorBatch }, { batchCode: 'B73', folder: 'G1729-G1752', majorBatch: 5 });

  const m1 = resolveGStoryRange('major:1');
  assert.equal(m1.storyIds.length, 360);
  assert.equal(m1.folders.length, 15);
  assert.equal(m1.storyIds[0], 'G0001');
  assert.equal(m1.storyIds.at(-1), 'G0360');

  const m5 = resolveGStoryRange('5');
  assert.equal(m5.storyIds.length, 312);
  assert.equal(m5.folders.length, 13);
  assert.equal(m5.storyIds[0], 'G1441');
  assert.equal(m5.storyIds.at(-1), 'G1752');
});

test('Stage 3 G export, dual preview (reader + AVG), 4-choice-4-result playback, and 0-NPC compatibility', async t => {
  await mkdir('work', { recursive: true });
  const temp = await mkdtemp('work/g1752-stage3-test-');
  t.after(() => rm(temp, { recursive: true, force: true }));

  const storyRoot = join(temp, 'source');
  const output = join(temp, 'out');
  const gBatchDir = join(storyRoot, 'G', 'G0001-G0024');
  const evDir = join(gBatchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });

  // G0001: 1 NPC slot (student_a), Stage 3 approved
  const g1Md = makeValidStage3GMd({ storyId: 'G0001', zeroNpc: false });
  await writeFile(join(gBatchDir, 'G0001.md'), g1Md, 'utf8');
  await writeFile(join(evDir, 'G0001.json'), JSON.stringify(makeEvidenceForMd(g1Md, { storyId: 'G0001', stage3Approved: true })), 'utf8');

  // G0002: 0 NPC slots (player only), Stage 3 approved
  const g2Md = makeValidStage3GMd({ storyId: 'G0002', zeroNpc: true });
  await writeFile(join(gBatchDir, 'G0002.md'), g2Md, 'utf8');
  await writeFile(join(evDir, 'G0002.json'), JSON.stringify(makeEvidenceForMd(g2Md, { storyId: 'G0002', stage3Approved: true })), 'utf8');

  // G0003: unfinished Stage 3 (must be excluded from export)
  const g3Md = makeValidStage3GMd({ storyId: 'G0003' }).replace('school', '【待填：階段三】');
  await writeFile(join(gBatchDir, 'G0003.md'), g3Md, 'utf8');
  await writeFile(join(evDir, 'G0003.json'), JSON.stringify(makeEvidenceForMd(g3Md, { storyId: 'G0003', stage3Approved: false })), 'utf8');

  const catalog = await readStoryCatalog(storyRoot);
  assert.deepEqual(catalog.map(c => c.storyId), ['G0001', 'G0002', 'G0003']);

  const exported = await exportReaderData({
    storyRoot,
    output,
    sourceCommit: 'stage3-test-sha',
    sourceBranch: 'work/g1752-preproduction-setup-20261126',
  });
  assert.equal(exported.count, 2);

  // Validate story-reader index & details
  const rawIndex = JSON.parse(await readFile(join(output, 'index.json'), 'utf8'));
  const readerEntries = validateReaderIndex(rawIndex);
  assert.deepEqual(readerEntries.map(e => e.storyId), ['G0001', 'G0002']);

  for (const entry of readerEntries) {
    const detail = JSON.parse(await readFile(join(output, entry.detail), 'utf8'));
    const validated = validateReaderDetail(detail, entry);
    assert.equal(validated.options.length, 4);
    assert.equal(validated.results.length, 4);
    assert.equal(validated.matrix, null);
  }

  // Validate AVG preview loading & playback for both G0001 and G0002 (0-NPC)
  const beforeFetch = globalThis.fetch;
  globalThis.fetch = async url => ({
    ok: true,
    json: async () => JSON.parse(await readFile(output + new URL(url).pathname.replace('/data', ''), 'utf8')),
  });
  t.after(() => { globalThis.fetch = beforeFetch; });

  const base = new URL('https://example.test/data/');
  const avgIndex = await loadStoryIndex(base);
  assert.equal(avgIndex.length, 2);

  const p1 = await loadStoryPreview(base, avgIndex[0]);
  assert.equal(p1.detail.results.length, 4);
  assert.equal(p1.resultPages.length, 4);
  assert.equal(p1.resultPages[0].length, 2);
  assert.equal(adjacentAvgResultId(p1, 'R4', 1), 'R1');
  assert.equal(adjacentAvgResultId(p1, 'R1', -1), 'R4');
  const renderedG1 = renderStoryPerformancePreview({
    preview: p1,
    page: 0,
    resultPage: 0,
    selected: null,
    showingResult: true,
    resultId: 'R1',
    castSelection: {},
    error: '',
    indexError: '',
    loading: false,
  });
  assert.match(renderedG1.html, /切換 R1～R4 結果/);
  assert.match(renderedG1.html, /四種結果皆可手動試演/);

  // 0-NPC story (G0002) projection
  const p2 = await loadStoryPreview(base, avgIndex[1]);
  assert.equal(p2.slots.size, 0);
  const proj2 = storyPreviewProjection(p2, { page: 1, resultPage: 0, selected: null, showingResult: false, resultId: 'R1', castSelection: {} });
  assert.equal(proj2.view.page.cast.length, 0);
  assert.equal(proj2.view.choices.length, 4);
  const proj2Chat = storyPreviewProjection(p2, { page: 0, resultPage: 0, selected: null, showingResult: true, resultId: 'R3', castSelection: {} });
  assert.equal(proj2Chat.page.presentation, 'chat');
  assert.ok(proj2Chat.view.chatMessages.length >= 1);
});

test('Stage 3 mechanical validator detects invalid/missing AVG, leaked slot keys, and stale approval SHA', async () => {
  const assignment = { storyId: 'G0001', seedId: 'S0002', codes: ['2-3', '4-4', '6-2', '10-2'], folder: 'G0001-G0024' };
  const baseMd = await readFile('content/events-v1/G/G0001-G0024/G0001.md', 'utf8');
  const baseEv = JSON.parse(await readFile('content/events-v1/G/G0001-G0024/驗收紀錄/evidence/G0001.json', 'utf8'));

  const avgObj = {
    opening: { P01: { scene: 'school:classroom', enter: ['student_a'], speaker: 'student_a' } },
    results: {
      R1: { pages: [{ speaker: 'student_a', text: '「這樣排真的會卡住，我們先停下來。」' }] },
      R2: { pages: [{ speaker: 'student_a', text: '「那我把兩張圖留在黑板上，班會再投。」' }] },
      R3: { pages: [{ speaker: 'teacher', text: '「今天先不搬，星星只算已讀。」' }] },
      R4: { pages: [{ speaker: 'student_a', text: '「這個不行，他說不要。」' }] },
    },
  };
  const avgBlock = '```avg\n' + JSON.stringify(avgObj, null, 2) + '\n```';

  const makeEv = (md, approved = false, shaOverride = null) => ({
    ...baseEv,
    stages: {
      ...baseEv.stages,
      stage3: approved
        ? { status: 'passed', sourceVersion: shaOverride ?? sha256(md), avgValidated: true, semanticApproved: true, reviewer: 'test' }
        : { status: 'not_started', sourceVersion: null, avgValidated: false, semanticApproved: false },
    },
  });

  const replaceMusic = (md, m) => md.replace(/^(\|[ \t]*`?music`?[^|]*\|)[ \t]*[^|\r\n]*\|[ \t]*$/m, `$1 ${m} |`);
  const replaceAvg = (md, b) =>
    /【待填：階段三AVG】/.test(md)
      ? md.replace('【待填：階段三AVG】', b)
      : md.replace(/^[ \t]*```avg[ \t]*\r?\n[\s\S]*?^[ \t]*```[ \t]*$/m, b);

  // Valid Stage 3
  const validMd = replaceAvg(replaceMusic(baseMd, 'school'), avgBlock);
  const okRes = validateG1752Stage3Story({ mdText: validMd, evidence: makeEv(validMd, true), filePath: 'content/events-v1/G/G0001-G0024/G0001.md', expectedAssignment: assignment });
  assert.equal(okRes.state, 'stage3-passed');
  assert.equal(okRes.staleApproval, false);
  assert.deepEqual(okRes.errors, []);

  // Invalid music
  const noMusicMd = replaceAvg(replaceMusic(baseMd, 'invalid_track'), avgBlock);
  const noMusicRes = validateG1752Stage3Story({ mdText: noMusicMd, evidence: makeEv(noMusicMd), filePath: 'content/events-v1/G/G0001-G0024/G0001.md', expectedAssignment: assignment });
  assert.equal(noMusicRes.state, 'invalid');
  assert.ok(noMusicRes.errors.some(e => e.location === 'avg.compile'));

  // avg placed after ### 開場
  const badOrderMd = replaceAvg(replaceMusic(baseMd, 'school'), '')
    .replace('### 四個最終教師選項', avgBlock + '\n\n### 四個最終教師選項');
  const badOrderRes = validateG1752Stage3Story({ mdText: badOrderMd, evidence: makeEv(badOrderMd), filePath: 'content/events-v1/G/G0001-G0024/G0001.md', expectedAssignment: assignment });
  assert.equal(badOrderRes.state, 'invalid');
  assert.ok(badOrderRes.errors.some(e => e.location === 'avg.placement'));

  // Leaked slot key in visible text
  const leakMd = validMd.replace('今天先不搬，星星只算已讀。', '今天先不搬，請 student_a 記下來。');
  const leakRes = validateG1752Stage3Story({ mdText: leakMd, evidence: makeEv(leakMd), filePath: 'content/events-v1/G/G0001-G0024/G0001.md', expectedAssignment: assignment });
  assert.equal(leakRes.state, 'invalid');
  assert.ok(leakRes.errors.some(e => e.detail.includes('student_a')));

  // Stale approval SHA
  const staleRes = validateG1752Stage3Story({ mdText: validMd, evidence: makeEv(validMd, true, '0'.repeat(64)), filePath: 'content/events-v1/G/G0001-G0024/G0001.md', expectedAssignment: assignment });
  assert.equal(staleRes.staleApproval, true);
  assert.equal(staleRes.state, 'stage3-in-progress');
});

test('Real G0001 is stage3-validated (unapproved) and G0361 (Batch 2) remains unapproved during authoring', async () => {
  const md1 = await readFile('content/events-v1/G/G0001-G0024/G0001.md', 'utf8');
  const ev1 = JSON.parse(await readFile('content/events-v1/G/G0001-G0024/驗收紀錄/evidence/G0001.json', 'utf8'));
  const res1 = validateG1752Stage3Story({ mdText: md1, evidence: ev1, filePath: 'content/events-v1/G/G0001-G0024/G0001.md' });
  assert.equal(res1.state, 'stage3-validated');
  assert.equal(res1.staleApproval, false);
  assert.deepEqual(res1.errors, []);
  assert.equal(ev1.stages?.stage3?.semanticApproved, false);

  const md361 = await readFile('content/events-v1/G/G0361-G0384/G0361.md', 'utf8');
  const ev361 = JSON.parse(await readFile('content/events-v1/G/G0361-G0384/驗收紀錄/evidence/G0361.json', 'utf8'));
  const res361 = validateG1752Stage3Story({ mdText: md361, evidence: ev361, filePath: 'content/events-v1/G/G0361-G0384/G0361.md' });
  assert.ok(['stage3-in-progress', 'stage3-validated'].includes(res361.state));
  assert.equal(ev361.stages?.stage3?.semanticApproved, false);
  assert.equal(res361.staleApproval, false);
  assert.deepEqual(res361.errors, []);
});

test('Isolated Batch 1/2/3 preview exports keep batches separate without altering formal export', async () => {
  const temp = await mkdtemp('work/g1752-preview-test-');
  try {
    const storyRoot = join(temp, 'events');
    const b1Dir = join(storyRoot, 'G', 'G0001-G0024');
    const b1Ev = join(b1Dir, '驗收紀錄', 'evidence');
    const b2Dir = join(storyRoot, 'G', 'G0361-G0384');
    const b2Ev = join(b2Dir, '驗收紀錄', 'evidence');
    await mkdir(b1Ev, { recursive: true });
    await mkdir(b2Ev, { recursive: true });

    const g1Md = makeValidStage3GMd({ storyId: 'G0001' });
    const g1Ev = makeEvidenceForMd(g1Md, { storyId: 'G0001', stage3Approved: false });
    g1Ev.stages.stage3.avgValidated = true;
    g1Ev.stages.stage3.sourceVersion = sha256(g1Md);
    await writeFile(join(b1Dir, 'G0001.md'), g1Md, 'utf8');
    await writeFile(join(b1Ev, 'G0001.json'), JSON.stringify(g1Ev), 'utf8');

    const g361Md = makeValidStage3GMd({ storyId: 'G0361' });
    const g361Ev = makeEvidenceForMd(g361Md, { storyId: 'G0361', stage3Approved: false });
    g361Ev.stages.stage3.avgValidated = true;
    g361Ev.stages.stage3.sourceVersion = sha256(g361Md);
    await writeFile(join(b2Dir, 'G0361.md'), g361Md, 'utf8');
    await writeFile(join(b2Ev, 'G0361.json'), JSON.stringify(g361Ev), 'utf8');

    const formalOut = join(temp, 'formal-out');
    const formalRes = await exportReaderData({ storyRoot, output: formalOut, sourceCommit: 'test', sourceBranch: 'test' });
    assert.equal(formalRes.count, 0);

    const previewOut = join(temp, 'preview-out');
    const previewRes = await exportReaderData({
      storyRoot,
      output: previewOut,
      sourceCommit: 'test',
      sourceBranch: 'test',
      previewGMajorBatch: 1,
    });
    assert.equal(previewRes.count, 1);
    assert.equal(previewRes.previewMode, 'unofficial-g1752-batch1-test');

    const idx = JSON.parse(await readFile(join(previewOut, 'index.json'), 'utf8'));
    assert.equal(idx.previewMode, 'unofficial-g1752-batch1-test');
    assert.equal(idx.stories[0].storyId, 'G0001');
    assert.equal(idx.stories[0].previewOnly, true);

    // Even formally approved stories from another batch must remain excluded.
    g1Ev.stages.stage3.semanticApproved = true;
    await writeFile(join(b1Ev, 'G0001.json'), JSON.stringify(g1Ev), 'utf8');
    const batch2Res = await exportReaderData({ storyRoot, output: previewOut, previewGMajorBatch: 2 });
    assert.equal(batch2Res.count, 1);
    assert.equal(batch2Res.previewMode, 'unofficial-g1752-batch2-test');
    const idx2 = JSON.parse(await readFile(join(previewOut, 'index.json'), 'utf8'));
    assert.equal(idx2.previewMajorBatch, 2);
    assert.deepEqual(idx2.stories.map(story => story.storyId), ['G0361']);
    assert.equal(idx2.stories[0].previewOnly, true);
    const b3Dir = join(storyRoot, 'G', 'G0721-G0744');
    const b3Ev = join(b3Dir, '驗收紀錄', 'evidence');
    await mkdir(b3Ev, { recursive: true });
    const g721Md = makeValidStage3GMd({ storyId: 'G0721' });
    const g721Ev = makeEvidenceForMd(g721Md, { storyId: 'G0721', stage3Approved: false });
    g721Ev.stages.stage3.avgValidated = true;
    g721Ev.stages.stage3.sourceVersion = sha256(g721Md);
    await writeFile(join(b3Dir, 'G0721.md'), g721Md, 'utf8');
    await writeFile(join(b3Ev, 'G0721.json'), JSON.stringify(g721Ev), 'utf8');
    const batch3Res = await exportReaderData({ storyRoot, output: previewOut, previewGMajorBatch: 3 });
    assert.equal(batch3Res.count, 1);
    assert.equal(batch3Res.previewMode, 'unofficial-g1752-batch3-test');
    const idx3 = JSON.parse(await readFile(join(previewOut, 'index.json'), 'utf8'));
    assert.equal(idx3.previewMajorBatch, 3);
    assert.deepEqual(idx3.stories.map(story => story.storyId), ['G0721']);
    assert.equal(idx3.stories[0].previewOnly, true);
    const b4Dir = join(storyRoot, 'G', 'G1081-G1104');
    const b4Ev = join(b4Dir, '驗收紀錄', 'evidence');
    await mkdir(b4Ev, { recursive: true });
    const g1081Md = makeValidStage3GMd({ storyId: 'G1081' });
    const g1081Ev = makeEvidenceForMd(g1081Md, { storyId: 'G1081', stage3Approved: false });
    g1081Ev.stages.stage3.avgValidated = true;
    g1081Ev.stages.stage3.sourceVersion = sha256(g1081Md);
    await writeFile(join(b4Dir, 'G1081.md'), g1081Md, 'utf8');
    await writeFile(join(b4Ev, 'G1081.json'), JSON.stringify(g1081Ev), 'utf8');
    const batch4Res = await exportReaderData({ storyRoot, output: previewOut, previewGMajorBatch: 4 });
    assert.equal(batch4Res.count, 1);
    assert.equal(batch4Res.previewMode, 'unofficial-g1752-batch4-test');
    const idx4 = JSON.parse(await readFile(join(previewOut, 'index.json'), 'utf8'));
    assert.equal(idx4.previewMajorBatch, 4);
    assert.deepEqual(idx4.stories.map(story => story.storyId), ['G1081']);
    assert.equal(idx4.stories[0].previewOnly, true);
    const b5Dir = join(storyRoot, 'G', 'G1441-G1464');
    const b5Ev = join(b5Dir, '驗收紀錄', 'evidence');
    await mkdir(b5Ev, { recursive: true });
    const g1441Md = makeValidStage3GMd({ storyId: 'G1441' });
    const g1441Ev = makeEvidenceForMd(g1441Md, { storyId: 'G1441', stage3Approved: false });
    g1441Ev.stages.stage3.avgValidated = true;
    g1441Ev.stages.stage3.sourceVersion = sha256(g1441Md);
    await writeFile(join(b5Dir, 'G1441.md'), g1441Md, 'utf8');
    await writeFile(join(b5Ev, 'G1441.json'), JSON.stringify(g1441Ev), 'utf8');
    const batch5Res = await exportReaderData({ storyRoot, output: previewOut, previewGMajorBatch: 5 });
    assert.equal(batch5Res.count, 1);
    assert.equal(batch5Res.previewMode, 'unofficial-g1752-batch5-test');
    const idx5 = JSON.parse(await readFile(join(previewOut, 'index.json'), 'utf8'));
    assert.equal(idx5.previewMajorBatch, 5);
    assert.deepEqual(idx5.stories.map(story => story.storyId), ['G1441']);
    assert.equal(idx5.stories[0].previewOnly, true);
    for (const invalid of [0, 6, '4x', '', 'NaN']) {
      await assert.rejects(() => exportReaderData({ storyRoot, output: previewOut, previewGMajorBatch: invalid }));
    }
    await assert.rejects(() => exportReaderData({ storyRoot, output: previewOut, previewGMajorBatch: 6 }));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('Isolated preview version detection, error classification, and update banner', async () => {
  assert.equal(currentPreviewAppVersion('https://example.test/g1752-batch1-test/preview/assets/e274cb26f066/web/game.js', null), 'e274cb26f066');
  assert.equal(isIsolatedBatchPreview('https://franksky1207.github.io/teacher-hell/g1752-batch1-test/preview/'), true);
  assert.equal(isIsolatedBatchPreview('https://franksky1207.github.io/teacher-hell/preview/'), false);
  assert.equal(isIsolatedBatchPreview('http://127.0.0.1:4173/preview/', { previewMode: 'unofficial-g1752-batch1-test' }), true);

  assert.equal(
    detectPreviewUpdate({
      appVersion: 'e274cb26f066',
      publishedPreview: { previewVersion: 'e274cb26f066', sourceCommit: 'a'.repeat(40) },
      storyRelease: { sourceCommit: 'a'.repeat(40) },
      loadedSourceCommit: 'a'.repeat(40),
    }),
    null,
  );
  const appUpd = detectPreviewUpdate({
    appVersion: '43b4051cd95f',
    publishedPreview: { previewVersion: 'e274cb26f066', sourceCommit: 'b'.repeat(40) },
  });
  assert.equal(appUpd?.reason, 'app');
  assert.equal(appUpd?.previewVersion, 'e274cb26f066');

  const storyUpd = detectPreviewUpdate({
    appVersion: 'e274cb26f066',
    publishedPreview: { previewVersion: 'e274cb26f066', sourceCommit: 'b'.repeat(40) },
    storyRelease: { sourceCommit: 'b'.repeat(40) },
    loadedSourceCommit: 'a'.repeat(40),
  });
  assert.equal(storyUpd?.reason, 'stories');

  assert.match(classifyPreviewLoadError(new Error('Failed to fetch'), { isolated: true }), /^第一大批測試故事載入失敗：網路連線暫時失敗/);
  assert.match(classifyPreviewLoadError(new Error('故事索引格式不符'), { isolated: true }), /^第一大批測試故事載入失敗：故事索引格式不正確/);
  assert.match(classifyPreviewLoadError(new Error('故事版本仍未同步'), { isolated: true }), /^第一大批測試故事載入失敗：故事索引與單篇故事版本不一致/);
  assert.match(classifyPreviewLoadError(new Error('any'), { isolated: true, updateAvailable: true }), /偵測到新版 AVG 預覽/);
  assert.match(classifyPreviewLoadError(new Error('Failed to fetch'), { isolated: false }), /^正式故事清單載入失敗：/);

  const rendered = renderStoryPerformancePreview({
    preview: null,
    updateAvailable: appUpd,
    loading: false,
    error: '',
    indexError: '',
  });
  assert.match(rendered.html, /偵測到新版 AVG 預覽/);
  assert.match(rendered.html, /data-action="avg-load-latest"/);

  const gameSrc = await readFile('web/game.js', 'utf8');
  assert.match(gameSrc, /if\(avgPreview\.isolated\|\|!localPreview\)throw error;/);
});

test('Shared asset base resolves formal, isolated batch 1..5, meta override, and local dev URLs', () => {
  assert.equal(
    sharedAssetBaseUrl('https://franksky1207.github.io/teacher-hell/preview/', null),
    'https://franksky1207.github.io/teacher-hell/preview/',
  );
  assert.equal(
    sharedAssetBaseUrl('https://franksky1207.github.io/teacher-hell/g1752-batch1-test/preview/', null),
    'https://franksky1207.github.io/teacher-hell/preview/',
  );
  assert.equal(
    sharedAssetBaseUrl('https://franksky1207.github.io/teacher-hell/g1752-batch3-test/preview/', null),
    'https://franksky1207.github.io/teacher-hell/preview/',
  );
  assert.equal(
    sharedAssetBaseUrl('http://127.0.0.1:4173/preview/', null),
    'http://127.0.0.1:4173/preview/',
  );
  const fakeDoc = {
    querySelector: sel => (sel === 'meta[name="shared-asset-base"]' ? { getAttribute: () => '../../preview/' } : null),
  };
  assert.equal(
    sharedAssetUrl('./web/portrait-calibration.json', 'https://example.test/custom/preview/', fakeDoc),
    'https://example.test/preview/web/portrait-calibration.json',
  );
  assert.equal(
    sharedAssetUrl('./web/assets/characters/students/student-001/student-001-full-sheet-uniform-summer.png', 'https://franksky1207.github.io/teacher-hell/g1752-batch1-test/preview/', null),
    'https://franksky1207.github.io/teacher-hell/preview/web/assets/characters/students/student-001/student-001-full-sheet-uniform-summer.png',
  );
});
