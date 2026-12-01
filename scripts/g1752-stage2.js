/**
 * G1752 Stage 2 Tooling & Validator:
 * - Section 5 R1~R4 parsing & A->R1..D->R4 fixed mapping
 * - 58-profile player direct state validation (distinct across R1~R4)
 * - Fixed 4-code & 48-code character eligibility (NPC vs player separation, -8..+8)
 * - Stage 1 selection & evidence preservation
 * - Stage 2 evidence sync, non-zero delta causal reasons, and SHA-256 approval invalidation
 */
import { readFile, writeFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import {
  CHOICE_LETTERS,
  VALID_TAGS,
  computeOptionsDigest,
  parseOptionsTableFromMarkdown,
  replayChoiceSelection,
  sha256,
} from './g1752-stage1.js';
import { validateStoryR1ToR4States } from './g1752-state58.js';

export const RESULT_IDS = Object.freeze(['R1', 'R2', 'R3', 'R4']);
export const RESULT_TO_CHOICE = Object.freeze({ R1: 'A', R2: 'B', R3: 'C', R4: 'D' });

export const PERSONAL_CODES = new Set(
  '1-1 1-2 1-3 1-4 2-1 2-2 2-3 2-4 3-1 3-2 3-3 3-4 4-1 4-2 4-3 4-4 6-1 6-2 6-3 6-4 7-1 7-2 7-3 7-4 8-3 8-4 11-1 11-2'.split(' '),
);

export const RELATIONSHIP_CODES = new Set(
  '5-1 5-2 5-3 5-4 8-1 8-2 9-1 9-2 10-1 10-2 10-3 10-4 11-3 11-4 12-1 12-2 12-3 12-4'.split(' '),
);

export function resolveHolderType(desc, slotKey = '') {
  const s = String(desc ?? '').trim();
  const key = String(slotKey ?? '').trim();

  // Explicit non-numeric context / external / temporary character
  if (/其他班|其他年級|校外|無數值|臨時|私人角色|情境角色/.test(s) && !/玩家導師本人|導師本人/.test(s)) {
    return null;
  }

  let role = null;
  if (/玩家導師本人|^導師本人/.test(s)) {
    role = 'teacher';
  } else if (/家長|照顧者/.test(s)) {
    role = 'guardian';
  } else if (
    !/教師|老師|任課|科任|本科|教職|職員/.test(s) &&
    /本班學生|導師班學生|在籍學生|現任.*學生|本班.*(?:學生|班長|副班長|股長|組長|幹部|編輯)|^.*學生$/.test(s)
  ) {
    role = 'student';
  } else if (
    !/非本班/.test(s) &&
    /本班.*(?:任課|科任|本科)教師|實際任教本班|實際參與(?:本班|導師班)規範/.test(s)
  ) {
    role = 'class_staff';
  } else if (
    /校內|本校|常駐|教職|教師|老師|校長|護理|輔導|學務|教務|總務|生輔|圖書館|試務|課務|招生|設備|資訊|環安|工友|技工|助教|支援|組長|組員|承辦|職員/.test(s)
  ) {
    role = 'staff';
  }

  if (!role || !key) return role;
  if (hasSlotRoleContradiction(key, role)) return null;
  return role;
}

export function hasSlotRoleContradiction(slotKey, role) {
  const key = String(slotKey ?? '').trim();
  if (!key || !role) return false;
  if (['teacher_self', 'player', 'player_teacher', 'teacher'].includes(key)) {
    return role !== 'teacher';
  }
  if (/^student_/.test(key)) return role !== 'student';
  if (/^(?:parent|guardian|caregiver)_/.test(key)) return role !== 'guardian';
  if ((/^teacher_/.test(key) && key !== 'teacher_self') || /^subject_teacher/.test(key) || /^staff_/.test(key)) {
    return !['class_staff', 'staff'].includes(role);
  }
  return false;
}

export function isCodeEligible(role, code) {
  if (role === 'student') return PERSONAL_CODES.has(code) || RELATIONSHIP_CODES.has(code) || code === '9-3' || code === '9-4';
  if (role === 'teacher') return PERSONAL_CODES.has(code) || code === '9-3' || code === '9-4';
  if (role === 'guardian') return PERSONAL_CODES.has(code) || RELATIONSHIP_CODES.has(code);
  if (role === 'class_staff') return PERSONAL_CODES.has(code) || RELATIONSHIP_CODES.has(code) || code === '9-4';
  if (role === 'staff') return PERSONAL_CODES.has(code) || (RELATIONSHIP_CODES.has(code) && code !== '9-1') || code === '9-4';
  return false;
}

function clean(val) {
  return String(val ?? '').trim().replaceAll('`', '');
}

function nonEmptyText(val) {
  return typeof val === 'string' && val.trim().length > 0 && !/【待填/.test(val);
}

function tableRows(text) {
  return text
    .split(/\r?\n/)
    .filter(line => /^\s*\|.*\|\s*$/.test(line))
    .map(line => line.trim().slice(1, -1).split('|').map(clean));
}

function namedBullet(block, label) {
  const lines = block.split(/\r?\n/);
  const line = lines.find(l => new RegExp(`^- \\*\\*${label}\\*\\*(?:（[^）]*）)?：`).test(l.trim()));
  if (!line) return '';
  return line.slice(line.indexOf('：') + 1).trim();
}

export function parseSection5Results(s5Text) {
  const markers = [...s5Text.matchAll(/^### R(\d+)｜([^\r\n]*)/gm)];
  const results = new Map();
  const duplicates = [];
  const invalidIds = [];

  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    const num = Number(m[1]);
    const rId = `R${m[1]}`;
    const title = m[2].trim();
    const end = markers[i + 1]?.index ?? s5Text.length;
    const body = s5Text.slice(m.index, end);

    if (!Number.isInteger(num) || num < 1 || num > 4) {
      invalidIds.push(rId);
      continue;
    }
    if (results.has(rId)) {
      duplicates.push(rId);
      continue;
    }
    results.set(rId, {
      resultId: rId,
      title,
      body,
      correspondingChoice: namedBullet(body, '對應選項'),
      visibleResult: namedBullet(body, '玩家可見結果'),
      objectiveConsequence: namedBullet(body, '客觀後果'),
      legalDeltasRaw: namedBullet(body, '合法底層增減'),
      playerStatesRaw: namedBullet(body, '玩家四狀態'),
      hasStateOrderHeader: body.includes('**玩家四狀態**（精神、熱忱、情緒、掌控）'),
    });
  }

  return { markersCount: markers.length, results, duplicates, invalidIds };
}

export function validateG1752Stage2Story({ mdText, evidence, filePath, expectedAssignment }) {
  const errors = [];
  const storyId = expectedAssignment?.storyId ?? basename(filePath, '.md');
  const addErr = (location, detail) => errors.push({ storyId, location, detail });

  // 1. Filename & directory consistency
  const fileBase = basename(filePath, '.md');
  const batchDir = basename(dirname(filePath));
  if (!/^G\d{4}$/.test(fileBase)) {
    addErr('filename', `檔名必須為 Gxxxx.md（不可為舊 G-0001），實際為 ${basename(filePath)}`);
  }
  if (expectedAssignment) {
    if (fileBase !== expectedAssignment.storyId) {
      addErr('filename', `檔名 ${fileBase} 與預期 ${expectedAssignment.storyId} 不符`);
    }
    if (batchDir !== expectedAssignment.folder) {
      addErr('directory', `目錄 ${batchDir} 與預期 ${expectedAssignment.folder} 不符`);
    }
  }

  // 2. Reject T-only artifacts (4x8 matrix, R5-R8, V3 option E)
  if (/### 四選項對八共用結果的權重/.test(mdText) || /^### R[5-8]｜/m.test(mdText) || /^\| E \|/m.test(mdText)) {
    addErr('format', 'G1752 不可包含 T 專屬 4×8 權重矩陣、R5～R8 或 V3 選項 E');
  }

  // 3. 5-section structure
  const headings = [...mdText.matchAll(/^## ([1-5])｜[^\r\n]+/gm)];
  if (headings.length !== 5 || headings.some((h, i) => Number(h[1]) !== i + 1)) {
    addErr('sections', '必須恰好包含依序排列的 ## 1｜～## 5｜ 五個正式區塊');
  }
  const s1 = mdText.split(/^## 1｜[^\r\n]*/m)[1]?.split(/^## 2｜/m, 1)[0] ?? '';
  const s2 = mdText.split(/^## 2｜[^\r\n]*/m)[1]?.split(/^## 3｜/m, 1)[0] ?? '';
  const s3 = mdText.split(/^## 3｜[^\r\n]*/m)[1]?.split(/^## 4｜/m, 1)[0] ?? '';
  const s4 = mdText.split(/^## 4｜[^\r\n]*/m)[1]?.split(/^## 5｜/m, 1)[0] ?? '';
  const s5 = mdText.split(/^## 5｜[^\r\n]*/m)[1] ?? '';

  // Section 1 metadata
  const info = {};
  for (const [label, val] of tableRows(s1)) {
    const key = label.match(/^([a-z_]+)｜/)?.[1];
    if (key) info[key] = val;
  }
  if (expectedAssignment) {
    if (info.story_id !== expectedAssignment.storyId) addErr('section1.story_id', `story_id 應為 ${expectedAssignment.storyId}，實為 ${info.story_id}`);
    if (info.seed_id !== expectedAssignment.seedId) addErr('section1.seed_id', `seed_id 應為 ${expectedAssignment.seedId}，實為 ${info.seed_id}`);
  }
  if (info.event_type !== 'G') addErr('section1.event_type', `event_type 應為 G，實為 ${info.event_type}`);
  const tags = (info.tags ?? '').split(/[、，,;\s／/]+/).filter(Boolean);
  if (!tags.length || new Set(tags).size !== tags.length || tags.some(t => !VALID_TAGS.has(t))) {
    addErr('section1.tags', `tags 必須為不重複的 G01～G11 標籤，實為 ${info.tags}`);
  }
  if (info.required_window !== '無' || info.quota_date !== '無') {
    addErr('section1.window', 'G 故事 required_window 與 quota_date 必須為「無」');
  }

  // Section 3 codes & character slots
  const codesMatch = s3.match(/^- \*\*本篇四碼\*\*：(.+)$/m);
  const mdCodes = (codesMatch?.[1] ?? '').split(/[／/、,\s]+/).filter(Boolean);
  if (expectedAssignment && JSON.stringify(mdCodes) !== JSON.stringify(expectedAssignment.codes)) {
    addErr('section3.codes', `四碼應為 ${expectedAssignment.codes.join('／')}，實為 ${mdCodes.join('／')}`);
  }
  const fourCodes = expectedAssignment ? expectedAssignment.codes : mdCodes;

  // 4. Evidence JSON identity & Stage 3 isolation
  if (!evidence || typeof evidence !== 'object') {
    addErr('evidence', '缺少對應驗收紀錄 JSON');
    return { state: 'invalid', errors };
  }
  if (expectedAssignment) {
    if (
      evidence.storyId !== expectedAssignment.storyId ||
      evidence.seedId !== expectedAssignment.seedId ||
      JSON.stringify(evidence.codes) !== JSON.stringify(expectedAssignment.codes)
    ) {
      addErr('evidence.identity', '驗收 JSON 的 storyId / seedId / codes 與固定種子不符');
    }
  }

  const s3Ev = evidence.stages?.stage3;
  if (s3Ev?.semanticApproved === true || s3Ev?.avgValidated === true || s3Ev?.reviewer !== null || s3Ev?.approvedAt !== null) {
    addErr('evidence.stage3', '階段二工作草稿不得預填或冒充階段三核准狀態');
  }

  const s2Ev = evidence.stages?.stage2 ?? {};
  // User-authorized, story-specific exceptions only: G0240, G0415, G0479, G0546, G0686, G0734 and G0740.
  // These are NOT a general waiver of per-character nonzero limits.
  const zeroException = s2Ev.playerZeroException;
  const authorizedG0240Zero =
    storyId === 'G0240' && fileBase === 'G0240' && batchDir === 'G0217-G0240' &&
    evidence.storyId === 'G0240' && evidence.seedId === 'S0359' &&
    JSON.stringify(fourCodes) === JSON.stringify(['5-1', '7-1', '9-1', '11-3']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.code === '7-1' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0;
  const authorizedG0415Zero =
    storyId === 'G0415' && fileBase === 'G0415' && batchDir === 'G0409-G0432' &&
    evidence.storyId === 'G0415' && evidence.seedId === 'S0588' &&
    JSON.stringify(fourCodes) === JSON.stringify(['5-1', '7-2', '10-4', '12-2']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.code === '7-2' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0;
  const authorizedG0479Zero =
    storyId === 'G0479' && fileBase === 'G0479' && batchDir === 'G0457-G0480' &&
    evidence.storyId === 'G0479' && evidence.seedId === 'S0693' &&
    JSON.stringify(fourCodes) === JSON.stringify(['5-1', '7-2', '10-2', '12-1']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.code === '7-2' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0 &&
    typeof zeroException?.authorizationRecord === 'string' && zeroException.authorizationRecord.trim().length > 0;
  const authorizedG0546Zero =
    storyId === 'G0546' && fileBase === 'G0546' && batchDir === 'G0529-G0552' &&
    evidence.storyId === 'G0546' && evidence.seedId === 'S0838' &&
    JSON.stringify(fourCodes) === JSON.stringify(['5-3', '7-2', '11-3', '12-4']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.code === '7-2' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0 &&
    typeof zeroException?.authorizationRecord === 'string' && zeroException.authorizationRecord.trim().length > 0;
  const authorizedG0686Zero =
    storyId === 'G0686' && fileBase === 'G0686' && batchDir === 'G0673-G0696' &&
    evidence.storyId === 'G0686' && evidence.seedId === 'S1062' &&
    JSON.stringify(fourCodes) === JSON.stringify(['5-2', '7-1', '10-1', '11-4']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.actor === 'teacher' && zeroException?.code === '7-1' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0 &&
    typeof zeroException?.authorizationRecord === 'string' && zeroException.authorizationRecord.trim().length > 0;
  // B31 user authorization: each story's sole teacher-eligible code is 7-2.
  // Require exact path/assignment, actor, all four R, substantive reason and the recorded consent.
  const authorizedG0734Zero =
    storyId === 'G0734' && fileBase === 'G0734' && batchDir === 'G0721-G0744' &&
    evidence.storyId === 'G0734' && evidence.seedId === 'S1140' &&
    JSON.stringify(fourCodes) === JSON.stringify(['7-2', '8-2', '11-4', '12-3']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.actor === 'teacher' && zeroException?.code === '7-2' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0 &&
    typeof zeroException?.authorizationRecord === 'string' && zeroException.authorizationRecord.trim().length > 0;
  const authorizedG0740Zero =
    storyId === 'G0740' && fileBase === 'G0740' && batchDir === 'G0721-G0744' &&
    evidence.storyId === 'G0740' && evidence.seedId === 'S1151' &&
    JSON.stringify(fourCodes) === JSON.stringify(['5-2', '7-2', '9-1', '10-4']) &&
    zeroException?.type === 'user-approved-single-story-player-zero' &&
    zeroException?.approvedBy === 'user' && zeroException?.actor === 'teacher' && zeroException?.code === '7-2' &&
    JSON.stringify(zeroException?.results) === JSON.stringify(RESULT_IDS) &&
    typeof zeroException?.reason === 'string' && zeroException.reason.trim().length > 0 &&
    typeof zeroException?.authorizationRecord === 'string' && zeroException.authorizationRecord.trim().length > 0;
  const authorizedPlayerZero = authorizedG0240Zero || authorizedG0415Zero || authorizedG0479Zero || authorizedG0546Zero || authorizedG0686Zero || authorizedG0734Zero || authorizedG0740Zero;
  if (zeroException != null && !authorizedPlayerZero) {
    addErr('evidence.stage2.playerZeroException', '玩家全零例外僅限經使用者授權的G0240／S0359／7-1、G0415／S0588／7-2、G0479／S0693／7-2、G0546／S0838／7-2、G0686／S1062／teacher:7-1、G0734／S1140／teacher:7-2或G0740／S1151／teacher:7-2各自原四碼與R1～R4，其他事件不可套用');
  }
  const exceptionZeroResults = [];
  const isPrebuild = evidence.status === 'prebuild-unstarted' && evidence.stages?.stage1?.status === 'not_started';
  if (isPrebuild) {
    if (s2Ev.status !== 'not_started' || s2Ev.resultCausality !== null || s2Ev.state58Combination !== null || s2Ev.nonZeroDeltaReasons !== null) {
      addErr('evidence.prebuild', 'prebuild-unstarted 狀態不得預填階段二內容');
    }
    return { state: errors.length ? 'invalid' : 'prebuild-unstarted', errors };
  }

  // 5. Verify Stage 1 options & selection preservation
  const options = parseOptionsTableFromMarkdown(mdText);
  if (options.length !== 4 || options.map(o => o.id).join('') !== 'ABCD') {
    addErr('section4.options', '第4區必須包含 A、B、C、D 四列選項');
  }
  const selection = evidence.stages?.stage1?.ordinaryChoiceSelection;
  if (!selection) {
    addErr('evidence.stage1', '缺少階段一 ordinaryChoiceSelection 抽選證據');
  } else {
    try {
      const replayed = replayChoiceSelection(selection);
      const digest = computeOptionsDigest(options);
      if (selection.optionsDigest !== digest) {
        addErr('section4.optionsDigest', '第4區選項表格內容與階段一抽選證據 optionsDigest 不符');
      }
      for (const letter of CHOICE_LETTERS) {
        const row = options.find(o => o.id === letter);
        const mappedId = replayed.finalChoiceMap[letter];
        const expectedEmotional = String(replayed.choices[letter].emotional);
        if (row) {
          if (row.emotional !== expectedEmotional) {
            addErr(`section4.option.${letter}`, `選項 ${letter} 的 emotional 與階段一抽選映射不符`);
          }
          const expectedCandidate = mappedId === 'emotional'
            ? selection.emotionalCandidate
            : selection.ordinaryCandidates?.find(c => c.id === mappedId);
          if (expectedCandidate && row.action !== expectedCandidate.action) {
            addErr(`section4.option.${letter}.action`, `選項 ${letter} 的客觀行動與階段一抽選證據不一致`);
          }
        }
      }
    } catch (err) {
      addErr('evidence.stage1.ordinaryChoiceSelection', err.message);
    }
  }

  // Check Stage 2 unstarted (e.g. Stage 1 completed story with Stage 2 placeholder)
  const hasStage2Placeholder = /【待填：階段二/.test(s5);
  if (hasStage2Placeholder) {
    if (s2Ev.status === 'passed') {
      addErr('stage2.premature_pass', '第5區仍為階段二佔位，不得將第一階段草稿標記為階段二通過');
      return { state: 'invalid', errors };
    }
    if (s2Ev.status === 'not_started') {
      return { state: errors.length ? 'invalid' : 'stage2-not-started', errors };
    }
  }

  // 6. Parse Section 3 character slots & 48-code ownership
  const slots = new Map();
  const slotPart = s3.split('- **常駐數值角色槽位**')[1]?.split('- **無數值情境角色**')[0] ?? '';
  for (const r of tableRows(slotPart)) {
    if (r[0] === '槽位鍵' || r.every(c => /^:?-+:?$/.test(c))) continue;
    if (r.length !== 4 || !/^[a-z][a-z0-9_]*$/.test(r[0])) {
      addErr('section3.slot_format', `槽位格式錯誤：${r[0]}`);
      continue;
    }
    if (slots.has(r[0])) {
      addErr('section3.slot_duplicate', `槽位重複：${r[0]}`);
      continue;
    }
    const rawRole = resolveHolderType(r[1]);
    if (!rawRole) {
      addErr('section3.slot_type', `${r[0]} 人物資格類別不明或屬於不可持碼的無數值情境角色（${r[1]}）`);
      continue;
    }
    if (hasSlotRoleContradiction(r[0], rawRole)) {
      addErr('section3.slot_contradiction', `槽位鍵 ${r[0]} 與人物資格描述「${r[1]}」（判定為 ${rawRole}）互相矛盾`);
      continue;
    }
    const role = rawRole;
    for (const c of fourCodes) {
      if (!isCodeEligible(role, c)) {
        addErr('section3.slot_eligibility', `${r[0]}（${role}）未完整持有本篇固定四碼中的 ${c}`);
      }
    }
    slots.set(r[0], role);
  }

  // 7. Parse & validate Section 5 R1~R4
  const parsedS5 = parseSection5Results(s5);
  for (const badId of parsedS5.invalidIds) {
    addErr('section5.result_id', `G1752 僅允許 R1～R4，不可出現 ${badId}`);
  }
  for (const dupId of parsedS5.duplicates) {
    addErr('section5.result_duplicate', `結果編號重複：${dupId}`);
  }

  const incompleteReasons = [];
  if (!nonEmptyText(info.required_conditions)) incompleteReasons.push('section1.required_conditions 未完成');
  for (const [k, v] of tableRows(s2)) {
    if (['事件起因', '核心衝突', '導師困境', '故事獨特性'].includes(k) && !nonEmptyText(v)) {
      incompleteReasons.push(`section2.${k} 未完成`);
    }
  }
  const openingBlock = s4.match(/### 開場[^\r\n]*\r?\n([\s\S]*?)(?=### 四個最終教師選項)/)?.[1] ?? '';
  if (!nonEmptyText(openingBlock) || !/- \*\*P01｜/.test(openingBlock)) {
    incompleteReasons.push('section4.opening 未完成');
  }

  const rStatesMap = {};
  const visibleTexts = [];
  const nonZeroDeltas = []; // { key: 'R1:who:code', resultId, actor, code, delta }

  for (const rId of RESULT_IDS) {
    const entry = parsedS5.results.get(rId);
    if (!entry) {
      addErr('section5.result_missing', `缺少 ${rId}`);
      continue;
    }
    if (!nonEmptyText(entry.title)) {
      incompleteReasons.push(`${rId} 結果標題未完成`);
    }
    const expectedChoice = RESULT_TO_CHOICE[rId];
    if (entry.correspondingChoice !== expectedChoice) {
      addErr(`section5.${rId}.choice`, `${rId} 對應選項必須為 ${expectedChoice}，實為 ${entry.correspondingChoice || '空白'}`);
    }
    if (!nonEmptyText(entry.visibleResult)) {
      incompleteReasons.push(`${rId} 玩家可見結果未完成`);
    } else {
      visibleTexts.push(entry.visibleResult.replace(/\s+/g, ''));
    }
    if (!nonEmptyText(entry.objectiveConsequence)) {
      incompleteReasons.push(`${rId} 客觀後果未完成`);
    }

    // Parse 合法底層增減
    const rDeltaMap = new Map();
    if (!nonEmptyText(entry.legalDeltasRaw)) {
      incompleteReasons.push(`${rId} 合法底層增減未完成`);
    } else if (entry.legalDeltasRaw !== '無') {
      const seenKeys = new Set();
      for (const item of entry.legalDeltasRaw.split(/[;；]/).map(clean).filter(Boolean)) {
        const m = item.match(/^([a-z][a-z0-9_]*):(\d{1,2}-[1-4]):([+-]?\d+)$/);
        if (!m) {
          addErr(`section5.${rId}.delta_format`, `${rId} 底層增減格式錯誤：${item}（應為 槽位:碼:整數，如 student_a:2-3:+2）`);
          continue;
        }
        const [, who, code, rawDelta] = m;
        const delta = Number(rawDelta);
        const key = `${who}:${code}`;
        if (seenKeys.has(key)) {
          addErr(`section5.${rId}.delta_duplicate`, `${rId} 重複結算 ${key}`);
        }
        seenKeys.add(key);

        if (!fourCodes.includes(code)) {
          addErr(`section5.${rId}.delta_code`, `${rId} ${code} 不屬於本篇固定四碼（${fourCodes.join('／')}）`);
        }
        if (who !== 'teacher' && !slots.has(who)) {
          addErr(`section5.${rId}.delta_holder`, `${rId} 人物「${who}」未建立合法常駐數值槽位（無數值情境角色不可結算四碼）`);
        } else {
          const role = who === 'teacher' ? 'teacher' : slots.get(who);
          if (!isCodeEligible(role, code)) {
            addErr(
              `section5.${rId}.delta_eligibility`,
              who === 'teacher'
                ? `${rId} 玩家導師不可持有或結算定向關係碼 ${code}`
                : `${rId} ${who}（${role}）無資格持有或結算 ${code}`,
            );
          }
        }
        if (!Number.isInteger(delta) || delta < -8 || delta > 8) {
          addErr(`section5.${rId}.delta_range`, `${rId} ${key} 增減值 ${rawDelta} 超出合法範圍 -8～+8`);
        } else {
          rDeltaMap.set(key, delta);
          if (delta !== 0) {
            nonZeroDeltas.push({ key: `${rId}:${who}:${code}`, resultId: rId, actor: who, code, delta });
          }
        }
      }
    }
    if (nonEmptyText(entry.legalDeltasRaw) && fourCodes.length === 4) {
      const playerCodes = fourCodes.filter(c => isCodeEligible('teacher', c));
      if (playerCodes.length > 0) {
        const playerNonzero = playerCodes.filter(c => (rDeltaMap.get(`teacher:${c}`) ?? 0) !== 0).length;
        const playerZeros = playerCodes.length - playerNonzero;
        if (playerNonzero === 0) {
          if (authorizedPlayerZero && playerCodes.length === 1 && playerCodes[0] === zeroException.code) {
            exceptionZeroResults.push(rId);
          } else {
            addErr(`section5.${rId}.delta_player_all_zero`, `${rId} 玩家合法個人碼（${playerCodes.join('／')}）不得全無／全零`);
          }
        } else if (playerZeros > 2) {
          addErr(
            `section5.${rId}.delta_player_too_many_zeros`,
            `${rId} 玩家合法個人碼最多兩個0（持${playerCodes.length}碼至少須${playerCodes.length === 4 ? 2 : 1}碼非零，目前僅${playerNonzero}碼非零）`,
          );
        }
      }
      for (const slot of slots.keys()) {
        // A frozen Section 3 player slot describes the same player already
        // checked through canonical teacher deltas above, not a second NPC.
        if (slots.get(slot) === 'teacher') continue;
        const npcNonzero = fourCodes.filter(c => (rDeltaMap.get(`${slot}:${c}`) ?? 0) !== 0).length;
        const npcZeros = fourCodes.length - npcNonzero;
        if (npcNonzero === 0) {
          addErr(`section5.${rId}.delta_npc_all_zero`, `${rId} ${slot} 四碼不得全無／全零`);
        } else if (npcZeros > 2) {
          addErr(
            `section5.${rId}.delta_npc_too_many_zeros`,
            `${rId} ${slot} 四碼最多兩個0（至少須2碼非零，目前僅${npcNonzero}碼非零）`,
          );
        }
      }
    }

    // Parse 玩家四狀態
    if (!entry.hasStateOrderHeader) {
      addErr(`section5.${rId}.state_header`, `${rId} 玩家四狀態必須標明固定順序（精神、熱忱、情緒、掌控）`);
    }
    if (!nonEmptyText(entry.playerStatesRaw)) {
      incompleteReasons.push(`${rId} 玩家四狀態未完成`);
    } else {
      const parts = entry.playerStatesRaw.split(/[，,]+/).map(clean).filter(x => x !== '');
      if (parts.length !== 4 || parts.some(v => !/^[+-]?\d+$/.test(v))) {
        addErr(`section5.${rId}.state_format`, `${rId} 玩家四狀態必須為 4 個整數，實為「${entry.playerStatesRaw}」`);
      } else {
        rStatesMap[rId] = parts.map(Number);
      }
    }
  }

  if (authorizedPlayerZero && JSON.stringify(exceptionZeroResults) !== JSON.stringify(RESULT_IDS)) {
    addErr('evidence.stage2.playerZeroException', '單篇例外僅限經授權篇章R1～R4的玩家唯一合法個人碼全部維持0，不得夾帶任何其他玩家結算');
  }

  if (visibleTexts.length === 4 && new Set(visibleTexts).size !== 4) {
    addErr('section5.result_same', 'R1～R4 玩家可見結果不可完全相同');
  }

  // Validate 58-library states across R1~R4 when all 4 parsed
  let state58Profiles = null;
  if (Object.keys(rStatesMap).length === 4 && RESULT_IDS.every(id => Array.isArray(rStatesMap[id]))) {
    const s58Check = validateStoryR1ToR4States(rStatesMap);
    if (!s58Check.ok) {
      for (const e of s58Check.errors) {
        addErr(`section5.${e.resultId}.state58`, e.detail);
      }
    } else {
      state58Profiles = s58Check.profiles;
    }
  }

  // 8. Validate Stage 2 evidence fields
  const causality = s2Ev.resultCausality;
  if (!causality || typeof causality !== 'object') {
    incompleteReasons.push('evidence.stage2.resultCausality 尚未填寫');
  } else {
    for (const rId of RESULT_IDS) {
      if (!nonEmptyText(causality[rId])) {
        incompleteReasons.push(`evidence.stage2.resultCausality.${rId} 尚未填寫`);
      }
    }
  }

  if (state58Profiles) {
    const evState58 = s2Ev.state58Combination;
    if (!evState58 || typeof evState58 !== 'object') {
      incompleteReasons.push('evidence.stage2.state58Combination 尚未同步');
    } else {
      for (const rId of RESULT_IDS) {
        const expected = state58Profiles[rId];
        const actual = evState58[rId];
        const actualValues = Array.isArray(actual) ? actual : actual?.values;
        if (JSON.stringify(actualValues) !== JSON.stringify(expected.values)) {
          addErr(`evidence.stage2.state58Combination.${rId}`, `${rId} 驗收 JSON 的 state58Combination 與正文玩家四狀態不一致`);
        }
        if (actual && !Array.isArray(actual) && actual.stateProfileId !== expected.stateProfileId) {
          addErr(`evidence.stage2.state58Combination.${rId}`, `${rId} stateProfileId 應為 ${expected.stateProfileId}，實為 ${actual.stateProfileId}`);
        }
      }
    }
  }

  if (nonZeroDeltas.length > 0) {
    const reasons = s2Ev.nonZeroDeltaReasons;
    if (!reasons || typeof reasons !== 'object' || Array.isArray(reasons)) {
      addErr('evidence.stage2.nonZeroDeltaReasons', '存在非零底層增減時，必須於 evidence.stage2.nonZeroDeltaReasons 提供具體因果理由');
    } else {
      for (const nz of nonZeroDeltas) {
        if (!nonEmptyText(reasons[nz.key])) {
          addErr(`evidence.stage2.nonZeroDeltaReasons.${nz.key}`, `缺少非零增減 ${nz.key}（${nz.delta > 0 ? `+${nz.delta}` : nz.delta}）的具體故事因果理由`);
        }
      }
    }
  }

  // Reject premature passed status if incomplete or unreviewed
  if (s2Ev.status === 'passed') {
    if (incompleteReasons.length > 0) {
      for (const reason of incompleteReasons) {
        addErr('stage2.incomplete', `標記為 stage2 passed 但仍有未完成項目：${reason}`);
      }
    }
    if (s2Ev.semanticReviewed !== true || typeof s2Ev.reviewer !== 'string' || !s2Ev.reviewer.trim()) {
      addErr('stage2.unreviewed', '階段二未完成語意審查（缺少 semanticReviewed: true 或 reviewer），禁止標記為 passed');
    }
  }

  if (errors.length > 0) {
    return { state: 'invalid', errors, incompleteReasons };
  }

  if (incompleteReasons.length > 0) {
    return { state: 'stage2-in-progress', incompleteReasons, errors: [] };
  }

  // 9. Content is complete & mechanically valid: check Stage 2 SHA-256 approval
  const actualSha = sha256(mdText);
  const hasPassedRecord =
    s2Ev.status === 'passed' &&
    s2Ev.semanticReviewed === true &&
    typeof s2Ev.reviewer === 'string' &&
    s2Ev.reviewer.trim().length > 0;

  if (hasPassedRecord && s2Ev.sourceVersion === actualSha) {
    return {
      state: 'stage2-passed',
      incompleteReasons: [],
      staleApproval: false,
      errors: [],
    };
  }

  return {
    state: 'stage2-ready-for-review',
    incompleteReasons: [],
    staleApproval: hasPassedRecord && s2Ev.sourceVersion !== actualSha,
    errors: [],
  };
}

/**
 * Mark Stage 2 as formally passed after mechanical + semantic review.
 * Records the exact source SHA-256 at approval time.
 */
export async function confirmStage2Passed({
  mdPath,
  evidencePath,
  expectedAssignment,
  reviewer,
  semanticReviewConfirmed = false,
}) {
  if (semanticReviewConfirmed !== true || typeof reviewer !== 'string' || !reviewer.trim()) {
    throw new Error('階段二核准前必須完成語意品質審查，並明確提供 semanticReviewConfirmed: true 及非空白審查者');
  }
  const [mdText, evText] = await Promise.all([
    readFile(mdPath, 'utf8'),
    readFile(evidencePath, 'utf8'),
  ]);
  const evidence = JSON.parse(evText);

  const preCheck = validateG1752Stage2Story({
    mdText,
    evidence,
    filePath: mdPath,
    expectedAssignment,
  });
  if (preCheck.state === 'invalid') {
    throw new Error(`無法標記階段二通過，存在驗證錯誤：${preCheck.errors.map(e => e.detail).join('；')}`);
  }
  if (['prebuild-unstarted', 'stage2-not-started', 'stage2-in-progress'].includes(preCheck.state)) {
    throw new Error(`無法標記階段二通過，尚有未完成項目：${(preCheck.incompleteReasons ?? [preCheck.state]).join('；')}`);
  }

  const actualSha = sha256(mdText);
  evidence.status = 'stage2-passed';
  evidence.stages.stage2.status = 'passed';
  evidence.stages.stage2.semanticReviewed = true;
  evidence.stages.stage2.reviewer = reviewer.trim();
  evidence.stages.stage2.sourceVersion = actualSha;
  evidence.stages.stage2.checkedAt = new Date().toISOString();
  evidence.sourceVersion.draftSha256 = actualSha;

  await writeFile(evidencePath, JSON.stringify(evidence, null, 2) + '\n', 'utf8');
  return { storyId: evidence.storyId, state: 'stage2-passed', sourceVersion: actualSha };
}
