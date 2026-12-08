#!/usr/bin/env node
/**
 * G1752 Stage 3 AVG Verification CLI:
 * Supports single story, 24-story batch (B01..B73 / Gxxxx-Gyyyy),
 * Stage 3 major batch (1..5), or explicit ID range (G0001-G0360).
 *
 * Usage:
 *   node scripts/g1752-verify-stage3.mjs --story content/events-v1/G/G0001-G0024/G0001.md
 *   node scripts/g1752-verify-stage3.mjs --batch B01
 *   node scripts/g1752-verify-stage3.mjs --major-batch 1
 *   node scripts/g1752-verify-stage3.mjs --range G0001-G0048
 */
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateG1752Stage3Story } from './g1752-stage3.js';
import { gBatchInfo, resolveGStoryRange } from './story-catalog.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const G_ROOT = join(ROOT, 'content', 'events-v1', 'G');
const SEEDS_PATH = join(ROOT, 'data', 'g1752-fixed-seed-assignments.json');

const args = process.argv.slice(2);
const param = k => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : null;
};

async function verifyOne(mdPath, assignmentMap) {
  const storyId = basename(mdPath, '.md');
  const evidencePath = join(dirname(mdPath), '驗收紀錄', 'evidence', `${storyId}.json`);
  const mdText = await readFile(mdPath, 'utf8');
  let evidence = null;
  try {
    evidence = JSON.parse(await readFile(evidencePath, 'utf8'));
  } catch {
    evidence = null;
  }
  return validateG1752Stage3Story({
    mdText,
    evidence,
    filePath: mdPath,
    expectedAssignment: assignmentMap.get(storyId),
  });
}

async function main() {
  const storyArg = param('--story');
  const batchArg = param('--batch');
  const majorArg = param('--major-batch');
  const rangeArg = param('--range');
  const modeCount = [storyArg, batchArg, majorArg, rangeArg].filter(Boolean).length;

  if (args.includes('--help') || modeCount !== 1) {
    console.log(
      '用法：node scripts/g1752-verify-stage3.mjs (--story <Gxxxx.md> | --batch <B01|Gxxxx-Gyyyy> | --major-batch <1..5> | --range <Gxxxx-Gyyyy>)',
    );
    process.exitCode = args.includes('--help') ? 0 : 2;
    return;
  }

  const seedData = JSON.parse(await readFile(SEEDS_PATH, 'utf8'));
  const assignmentMap = new Map(seedData.assignments.map(a => [a.storyId, a]));

  if (storyArg) {
    const mdPath = resolve(storyArg);
    const res = await verifyOne(mdPath, assignmentMap);
    console.log(JSON.stringify({ storyId: basename(mdPath, '.md'), ...res }, null, 2));
    if (res.state === 'invalid' || res.staleApproval) process.exitCode = 1;
    return;
  }

  let resolved = null;
  if (batchArg) {
    const bInfo = gBatchInfo(basename(batchArg));
    resolved = bInfo ? resolveGStoryRange(bInfo.folder) : null;
  } else if (majorArg) {
    resolved = /^[1-5]$/.test(majorArg.trim()) ? resolveGStoryRange(`major:${majorArg.trim()}`) : null;
  } else if (rangeArg) {
    resolved = resolveGStoryRange(rangeArg);
  }

  if (!resolved) {
    console.error('無效的批次或故事範圍參數');
    process.exitCode = 2;
    return;
  }

  const counts = {
    total: resolved.storyIds.length,
    not_started: 0,
    'stage3-in-progress': 0,
    'stage3-validated': 0,
    'stage3-passed': 0,
    contextualNumericOnlyRevalidated: 0,
    staleApproval: 0,
    invalid: 0,
  };
  const allErrors = [];
  const staleIds = [];

  for (const storyId of resolved.storyIds) {
    const info = gBatchInfo(storyId);
    const mdPath = join(G_ROOT, info.folder, `${storyId}.md`);
    try {
      const res = await verifyOne(mdPath, assignmentMap);
      counts[res.state]++;
      if (res.contextualNumericOnlyRevalidated) counts.contextualNumericOnlyRevalidated++;
      if (res.staleApproval) {
        counts.staleApproval++;
        staleIds.push(storyId);
      }
      if (res.errors.length > 0) {
        allErrors.push(...res.errors);
      }
    } catch (err) {
      counts.invalid++;
      allErrors.push({ storyId, location: 'file', detail: err.message });
    }
  }

  const ok = counts.invalid === 0 && counts.staleApproval === 0;
  console.log(
    JSON.stringify(
      {
        range: `${resolved.storyIds[0]}..${resolved.storyIds.at(-1)}`,
        folders: resolved.folders,
        ok,
        counts,
        staleIds,
        errors: allErrors,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exitCode = 1;
}

main().catch(err => {
  console.error('Stage 3 驗證器錯誤：' + err.message);
  process.exitCode = 2;
});
