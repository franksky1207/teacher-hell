import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { applyStage1SelectionToFiles, confirmStage1Passed, sha256 } from '../../scripts/g1752-stage1.js';

export function sampleCandidates() {
  return {
    ordinaryCandidates: [
      { id: 1, text: '先凍結移動並單獨確認', action: '老師先暫緩挪動置物區，請值日生與發起人分開說明', tradeoff: '清楚釐清同意範圍，但全班置物調整延後一天' },
      { id: 2, text: '以現有星數先試辦一週', action: '老師依現有星數暫時試行一週並公告異議窗口', tradeoff: '保留多數人進度，但畫星誤會的同學感到被代表' },
      { id: 3, text: '請發起人補做匿名複查', action: '老師要求發起同學改用匿名小紙條重新收集同意', tradeoff: '程序較公平，但發起人覺得先前紀錄被否定' },
      { id: 4, text: '維持原狀不再調整', action: '老師宣布本次提議不具足夠共識，維持原置物區', tradeoff: '省去後續爭議，但原本積極改善的學生失去動力' },
      { id: 5, text: '先只移動無爭議的三排', action: '老師只允許明確口頭確認的三排先行試換', tradeoff: '兼顧安全與彈性，但班級動線暫時不一致' },
      { id: 6, text: '交由班會公開表決', action: '老師將置物區調整案排入隔日班會正式表決', tradeoff: '結論具代表性，但當天課間仍須維持秩序' },
    ],
    emotionalCandidate: {
      text: '當場嘆氣要大家別再畫星星',
      action: '老師煩躁地把黑板角落的星星一次擦掉，要大家以後有事直接講',
      tradeoff: '暫時止住爭執，但值日生與發起人都覺得被當眾否定',
    },
  };
}

export function makeCompleteStage1Markdown(baseMdWithOptions) {
  return baseMdWithOptions
    .replace(
      '【待填：階段一確認】規劃前提：普通上課日課間，僅涉及班級可調整的校內置物範圍，尚未移動同學私人物品',
      '普通上課日課間，僅涉及班級可調整的校內置物範圍，尚未移動同學私人物品',
    )
    .replace(
      '| 【待填：階段一確立合法槽位】 | 【待填】 | 規劃配置：現任本班值日生，看得到公開星記及置物規劃，無權替其他人表示同意；發起同學僅能說明自己如何讀取星數 | 【待填】 |',
      '| student_a | 現任本班值日生 | 知道自己畫過一顆星，無權替其他人表示同意 | 持2-3、4-4、6-2、10-2 |',
    )
    .replace('【待填：階段一依需要填寫；不能持碼與結算】', '發起同學（情境人物，不持碼結算）')
    .replace(/\| 2-3 \| 【待填：階段一確立合法持碼槽位】 \| 規劃因果：/g, '| 2-3 | student_a | ')
    .replace(/\| 4-4 \| 【待填：階段一確立合法持碼槽位】 \| 規劃因果：/g, '| 4-4 | student_a | ')
    .replace(/\| 6-2 \| 【待填：階段一確立合法持碼槽位】 \| 規劃因果：/g, '| 6-2 | student_a | ')
    .replace(/\| 10-2 \| 【待填：階段一確立合法持碼槽位】 \| 規劃因果：/g, '| 10-2 | student_a | ')
    .replace(
      '- **P01｜旁白／合法說話者**：【待填：階段一開場】',
      '- **P01｜旁白**：下課鐘剛響，值日生小聲坦承自己早上只是跟著畫了一顆星，發起人卻已經把抹布和紙箱搬到走廊。\n- **P02｜student_a**：老師，我真的以為畫星星只是表示看過公告。',
    );
}

// Test data only. Identity/seed substitutions use the immutable seed table, never production drafts.
const fixtureRoot = new URL('../fixtures/g1752/', import.meta.url);
export const G0001_ASSIGNMENT = { storyId: 'G0001', seedId: 'S0002', codes: ['2-3', '4-4', '6-2', '10-2'], folder: 'G0001-G0024' };
export const TEST_DIRECTIONS = { A: '客觀後果A／人物反應A／代價A', B: '客觀後果B／人物反應B／代價B', C: '客觀後果C／人物反應C／代價C', D: '客觀後果D／人物反應D／代價D' };
export function substituteFixtureIdentity(mdText, assignment) {
  const codeMap = new Map(G0001_ASSIGNMENT.codes.map((c, i) => [c, assignment.codes[i]]));
  return mdText.replace(/\b(?:2-3|4-4|6-2|10-2)\b/g, code => codeMap.get(code))
    .replaceAll('G0001', assignment.storyId).replaceAll('S0002', assignment.seedId);
}
export async function writePrebuildFixture({ mdPath, evPath, assignment = G0001_ASSIGNMENT }) {
  const mdText = substituteFixtureIdentity(await readFile(new URL('prebuild.md', fixtureRoot), 'utf8'), assignment);
  const evidence = JSON.parse(await readFile(new URL('prebuild.json', fixtureRoot), 'utf8'));
  Object.assign(evidence, { storyId: assignment.storyId, seedId: assignment.seedId, codes: assignment.codes, batch: assignment.folder,
    sourcePath: `content/events-v1/G/${assignment.folder}/${assignment.storyId}.md`, planningSourcePath: `content/events-v1/G/${assignment.folder}/故事主題與摘要規劃.md` });
  evidence.sourceVersion.draftSha256 = sha256(mdText);
  await writeFile(mdPath, mdText);
  await writeFile(evPath, JSON.stringify(evidence, null, 2) + '\n');
}
export async function completeStage1Fixture({ mdPath, evPath, assignment = G0001_ASSIGNMENT, passed = true }) {
  await applyStage1SelectionToFiles({ mdPath, evidencePath: evPath, ...sampleCandidates(), seed: 55 });
  // Complete the fixed base template before substituting codes, so all 24 stories have filled causal rows.
  const base = makeCompleteStage1Markdown(await readFile(new URL('prebuild.md', fixtureRoot), 'utf8'));
  let mdText = await readFile(mdPath, 'utf8');
  const completed = substituteFixtureIdentity(base, assignment);
  mdText = completed.split('### 四個最終教師選項')[0] + '### 四個最終教師選項' + mdText.split('### 四個最終教師選項')[1];
  // Section 3 belongs to the completed template too.
  await writeFile(mdPath, mdText);
  const evidence = JSON.parse(await readFile(evPath, 'utf8'));
  evidence.stages.stage1.consequenceDirections = structuredClone(TEST_DIRECTIONS);
  await writeFile(evPath, JSON.stringify(evidence, null, 2) + '\n');
  if (passed) await confirmStage1Passed({ mdPath, evidencePath: evPath, expectedAssignment: assignment, reviewer: 'FixtureReviewer (test data only)', semanticReviewConfirmed: true });
}
export async function createStageFixtureBatch(t, { stage1Passed = false } = {}) {
  await mkdir('work', { recursive: true });
  const root = await mkdtemp('work/g1752-fixture-');
  t.after(() => rm(root, { recursive: true, force: true }));
  const batchDir = join(root, 'G0001-G0024');
  const evDir = join(batchDir, '驗收紀錄', 'evidence');
  await mkdir(evDir, { recursive: true });
  const { assignments } = JSON.parse(await readFile(new URL('../../data/g1752-fixed-seed-assignments.json', import.meta.url), 'utf8'));
  const stories = [];
  for (const assignment of assignments.filter(a => a.folder === 'G0001-G0024')) {
    const mdPath = join(batchDir, assignment.storyId + '.md'), evPath = join(evDir, assignment.storyId + '.json');
    await writePrebuildFixture({ mdPath, evPath, assignment });
    if (stage1Passed) await completeStage1Fixture({ mdPath, evPath, assignment });
    stories.push({ assignment, mdPath, evPath });
  }
  return { root, batchDir, stories };
}
