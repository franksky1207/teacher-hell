/**
 * G1752 Stage 3 AVG Mechanical Validator:
 * Reuses existing Stage 2 validator, reader parser, and runtime AVG compiler
 * (`compileStoryPreview`) without duplicating parsing or compilation logic.
 */
import { basename } from 'node:path';
import { verifyG1752BalanceMigration } from './g1752-balance-migration.js';
import { sha256 } from './g1752-stage1.js';
import { validateG1752Stage2Story } from './g1752-stage2.js';
import { readStoryMetadata, officialGStoryIdPattern } from './story-catalog.js';
import { hasContextualNumericOnlyGApproval } from './tg-contextual-numeric-migration.js';
import { hasOwnerQualificationGApproval } from './tg-owner-qualification-source-sync.js';
import { parseReaderStory } from './export-story-reader.mjs';
import { compileStoryPreview, storyOpeningPages } from '../src/runtime/story-preview-content.js';

import { auditStoryPerformance } from './g1752-performance-audit.js';

const RESULT_IDS = ['R1', 'R2', 'R3', 'R4'];
const SLOT_LEAK_RE = /\b(?:student_[a-z0-9_]+|parent_[a-z0-9_]+|guardian_[a-z0-9_]+|staff_[a-z0-9_]+|teacher_[a-z0-9_]+|subject_teacher|player_teacher|teacher_self)\b/;

function findLeakedSlotKey(text, extraSlotKeys = []) {
  if (typeof text !== 'string' || !text) return null;
  const stripped = text.replace(/\{\{[^}]*\}\}/g, '');
  const m = stripped.match(SLOT_LEAK_RE);
  if (m) return m[0];
  for (const key of extraSlotKeys) {
    if (!key || key === 'player' || key === 'teacher') continue;
    const re = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (re.test(stripped)) return key;
  }
  return null;
}

export function validateG1752Stage3Story({
  mdText,
  evidence = null,
  filePath = '',
  expectedAssignment = null,
} = {}) {
  const storyId = basename(filePath || 'unknown.md', '.md');
  const errors = [];
  const addErr = (location, detail) => errors.push({ storyId, location, detail });

  if (!officialGStoryIdPattern.test(storyId)) {
    addErr('filename', `檔名必須為 G0001～G1752.md，實際為 ${basename(filePath)}`);
  }

  const currentSha = sha256(mdText);
  const stage3Ev = evidence?.stages?.stage3 ?? {};
  const hasAvgFence = /^[ \t]*```avg[ \t]*$/m.test(mdText);
  const hasStage3Placeholder = /【待填：階段三AVG】/.test(mdText);

  if (!hasAvgFence && hasStage3Placeholder && (stage3Ev.status === 'not_started' || !stage3Ev.status)) {
    return {
      state: 'not_started',
      sourceSha256: currentSha,
      staleApproval: false,
      errors: [],
      summary: { hasAvg: false, music: null, openingPages: 0, resultPages: {} },
    };
  }

  // 1. Reuse Stage 2 validator to ensure Stage 1/2 integrity is intact
  const stage2Evidence = evidence?.stages
    ? {
        ...evidence,
        stages: {
          ...evidence.stages,
          stage3: { status: 'not_started', sourceVersion: null, avgValidated: false, semanticApproved: false, reviewer: null, approvedAt: null },
        },
      }
    : evidence;
  const stage2Res = validateG1752Stage2Story({ mdText, evidence: stage2Evidence, filePath, expectedAssignment, stage3EvidenceView: true });
  for (const err of stage2Res.errors) {
    errors.push(err);
  }

  // 2. Check no remaining 【待填 placeholders anywhere in Stage 3
  const placeholderMatch = mdText.match(/【待填[^】]*】/);
  if (placeholderMatch) {
    addErr('placeholder', `階段三定稿不可殘留佔位符：${placeholderMatch[0]}`);
  }

  // 3. Check ```avg block placement in Section 4 before ### 開場
  const s4Part = mdText.split(/^## 4｜[^\r\n]*/m)[1]?.split(/^## 5｜/m, 1)[0] ?? '';
  const avgIdx = s4Part.search(/^[ \t]*```avg[ \t]*$/m);
  const openingIdx = s4Part.search(/^### 開場/m);
  if (avgIdx < 0) {
    addErr('avg.block', '第4區缺少唯一 ```avg JSON 程式碼區塊');
  } else if (openingIdx >= 0 && avgIdx > openingIdx) {
    addErr('avg.placement', '```avg 區塊必須位於第4區「### 開場」之前');
  }

  // 4. Parse with export-story-reader & compile with runtime story-preview-content
  let detail = null;
  let compiled = null;
  if (errors.length === 0 || avgIdx >= 0) {
    try {
      const entry = readStoryMetadata(mdText, storyId, filePath);
      detail = parseReaderStory(mdText, entry);
    } catch (err) {
      addErr('reader.parse', err.message);
    }
  }

  if (detail) {
    try {
      compiled = compileStoryPreview(detail);
    } catch (err) {
      addErr('avg.compile', err.message);
    }
  }

  const summary = {
    hasAvg: Boolean(compiled?.hasAnnotations),
    music: compiled?.music ?? null,
    openingPages: compiled?.pages?.length ?? 0,
    resultPages: {},
  };

  if (compiled) {
    if (!compiled.music) {
      addErr('music', '第1區缺少合法的 event music（配樂）設定');
    }
    if (!compiled.hasAnnotations) {
      addErr('avg.block', '缺少有效的 ```avg 演出標記');
    } else {
      // Check every opening Pxx is annotated
      const openingIds = storyOpeningPages(detail.opening).map(p => p.id).filter(Boolean);
      if (!openingIds.length) {
        addErr('opening.pages', '### 開場缺少 P01 等分頁標記');
      } else {
        compiled.pages.forEach((p, idx) => {
          if (!p.annotated) {
            addErr(`opening.${openingIds[idx] ?? idx + 1}`, `開場分頁 ${openingIds[idx] ?? idx + 1} 缺少 avg.opening 演出標記`);
          }
        });
      }

      // Check every R1~R4 has non-empty pages array
      const blocks = [...mdText.matchAll(/^[ \t]*```avg[ \t]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*\r?$/gm)];
      const rawCues = blocks.length ? JSON.parse(blocks[0][1]) : {};
      for (let i = 0; i < RESULT_IDS.length; i++) {
        const rid = RESULT_IDS[i];
        const rCue = rawCues?.results?.[rid];
        const rPages = compiled.resultPages?.[i] ?? [];
        summary.resultPages[rid] = rPages.length;
        if (!rCue || !Array.isArray(rCue.pages) || rCue.pages.length === 0) {
          addErr(`results.${rid}`, `${rid} 必須於 avg.results.${rid}.pages 提供非空分頁陣列`);
        }
      }
    }

    // 5. Check no internal slot keys leak into visible text
    const slotKeys = [...compiled.slots.keys()];
    for (let i = 0; i < compiled.pages.length; i++) {
      const leak = findLeakedSlotKey(compiled.pages[i].text, slotKeys);
      if (leak) addErr(`opening.P${String(i + 1).padStart(2, '0')}`, `可見台詞不可露出內部槽位代號：${leak}`);
    }
    for (const opt of detail.options) {
      const leak = findLeakedSlotKey(opt.text, slotKeys);
      if (leak) addErr(`options.${opt.id}`, `選項可見文字不可露出內部槽位代號：${leak}`);
    }
    compiled.resultPages.forEach((group, rIdx) => {
      const rid = RESULT_IDS[rIdx];
      group.forEach((page, pIdx) => {
        const leak = findLeakedSlotKey(page.text, slotKeys);
        if (leak) addErr(`results.${rid}.page${pIdx + 1}`, `結局可見台詞不可露出內部槽位代號：${leak}`);
      });
    });
  }

  let balance = null;
  try { balance = verifyG1752BalanceMigration(mdText,evidence,filePath); }
  catch(error) { addErr('evidence.stage3.balance',error.message); }

  const approvedOtherSource =
    stage3Ev.semanticApproved === true &&
    stage3Ev.sourceVersion !== currentSha;

  // Use the same reversible, digest-pinned exception as the export catalogue.
  // It retains the previous semantic review; this check does not authenticate
  // or claim a fresh semantic approval for the new source.
  let contextualNumericOnlyRevalidated = false;
  if (approvedOtherSource && !balance && !evidence?.directStateBalanceMigration && evidence?.contextualNpcNumericMigration) {
    try {
      const entry = readStoryMetadata(mdText, storyId, filePath);
      contextualNumericOnlyRevalidated =
        evidence.storyId === storyId && evidence.status === 'stage3-passed' &&
        evidence.seedId === entry.seedId && stage3Ev.status === 'passed' &&
        stage3Ev.avgValidated === true && Boolean(stage3Ev.reviewer?.trim()) &&
        Number.isFinite(Date.parse(stage3Ev.approvedAt)) &&
        hasContextualNumericOnlyGApproval(entry, evidence, currentSha);
      if (!contextualNumericOnlyRevalidated) {
        addErr('evidence.stage3.contextualNpcNumericMigration', '情境NPC數值清理沒有可追溯的原始階段三核准及雜湊證明');
      }
    } catch (error) {
      addErr('evidence.stage3.contextualNpcNumericMigration', error.message);
    }
  }
  let ownerSourceRevalidated = false;
  if (approvedOtherSource && !balance && !evidence?.directStateBalanceMigration && evidence?.owner19FQualificationSourceSync) {
    try {
      const entry = readStoryMetadata(mdText, storyId, filePath);
      ownerSourceRevalidated = evidence.storyId === storyId && evidence.status === 'stage3-passed' &&
        evidence.seedId === entry.seedId && stage3Ev.status === 'passed' && stage3Ev.avgValidated === true &&
        Boolean(stage3Ev.reviewer?.trim()) && Number.isFinite(Date.parse(stage3Ev.approvedAt)) &&
        hasOwnerQualificationGApproval(entry, evidence, currentSha);
      if (!ownerSourceRevalidated) addErr('evidence.stage3.owner19FQualificationSourceSync', '缺少可逆的19-F核准修訂證明');
    } catch (error) {
      addErr('evidence.stage3.owner19FQualificationSourceSync', error.message);
    }
  }
  const staleApproval = approvedOtherSource && !balance && !contextualNumericOnlyRevalidated && !ownerSourceRevalidated;

  let state = 'invalid';
  if (errors.length === 0) {
    if (stage3Ev.semanticApproved === true && !staleApproval) {
      state = 'stage3-passed';
    } else if (stage3Ev.avgValidated === true && stage3Ev.sourceVersion === currentSha) {
      state = 'stage3-validated';
    } else {
      state = 'stage3-in-progress';
    }
  }

  return {
    state,
    sourceSha256: currentSha,
    staleApproval,
    contextualNumericOnlyRevalidated: state === 'stage3-passed' && contextualNumericOnlyRevalidated,
    ownerSourceRevalidated: state === 'stage3-passed' && ownerSourceRevalidated,
    originallyApprovedSourceSha256: stage3Ev.sourceVersion ?? null,
    errors,
    summary,
    performanceAudit: compiled ? auditStoryPerformance(detail, compiled) : null,
  };
}
