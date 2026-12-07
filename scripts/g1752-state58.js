/**
 * G1752 58-Profile Player Direct State Library & Validator
 * Authoritative specs:
 * - docs/G1752-SOP/01-G數值與固定結果.md
 * - docs/story-production-v1/07-G1752-通用事件完整規劃與十一批決議.md (Section 5)
 *
 * Fixed state order: [精神, 熱忱, 情緒, 掌控]
 * Each profile:
 * - 4 integers in [-2, 2]
 * - sum === -2 (mean === -0.5)
 * - at least 1 positive (> 0) and 1 negative (< 0)
 * - at most 1 zero (=== 0)
 * - exact 58 ordered tuples across 5 multisets (24 + 12 + 12 + 6 + 4 = 58)
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'g1752-state58.json');

export const PLAYER_STATE_NAMES = Object.freeze(['精神', '熱忱', '情緒', '掌控']);

const rawData = JSON.parse(readFileSync(DATA_PATH, 'utf8'));

export const STATE58_PROFILES = Object.freeze(
  rawData.profiles.map(p =>
    Object.freeze({
      stateProfileId: p.stateProfileId,
      values: Object.freeze([...p.values]),
      key: p.values.join(','),
    }),
  ),
);

const PROFILE_BY_KEY = new Map(STATE58_PROFILES.map(p => [p.key, p]));
const PROFILE_BY_ID = new Map(STATE58_PROFILES.map(p => [p.stateProfileId, p]));

export function isValidSingleState58Tuple(values) {
  if (!Array.isArray(values) || values.length !== 4) return false;
  if (values.some(v => !Number.isInteger(v) || v < -2 || v > 2)) return false;
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum !== -2) return false;
  const pos = values.filter(v => v > 0).length;
  const neg = values.filter(v => v < 0).length;
  const zero = values.filter(v => v === 0).length;
  return pos >= 1 && neg >= 1 && zero <= 1;
}

export function lookupState58Profile(values) {
  if (!Array.isArray(values) || values.length !== 4 || values.some(v => !Number.isInteger(v))) {
    return null;
  }
  return PROFILE_BY_KEY.get(values.join(',')) ?? null;
}

export function getState58ProfileById(stateProfileId) {
  return PROFILE_BY_ID.get(stateProfileId) ?? null;
}

export function validateSingleRState58(values) {
  if (!Array.isArray(values) || values.length !== 4 || values.some(v => !Number.isInteger(v))) {
    return { ok: false, error: '玩家四狀態必須為恰好 4 個整數（精神、熱忱、情緒、掌控）' };
  }
  if (values.some(v => v < -2 || v > 2)) {
    return { ok: false, error: `玩家四狀態每項必須介於 -2 至 +2，實為 [${values.join(', ')}]` };
  }
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum !== -2) {
    return { ok: false, error: `玩家四狀態總和必須為 -2，實為 ${sum}（[${values.join(', ')}]）` };
  }
  const pos = values.filter(v => v > 0).length;
  const neg = values.filter(v => v < 0).length;
  const zero = values.filter(v => v === 0).length;
  if (zero > 1) {
    return { ok: false, error: `玩家四狀態最多只能有一個 0，實為 ${zero} 個（[${values.join(', ')}]）` };
  }
  if (pos < 1 || neg < 1) {
    return { ok: false, error: `玩家四狀態必須至少包含一個正數與一個負數，實為 [${values.join(', ')}]` };
  }
  const profile = lookupState58Profile(values);
  if (!profile) {
    return { ok: false, error: `玩家四狀態 [${values.join(', ')}] 不屬於既定 58 庫合法配置` };
  }
  return { ok: true, profile };
}

export function validateStoryR1ToR4States(rStatesMap) {
  const errors = [];
  const profiles = {};
  const seenKeys = new Map();

  for (const rId of ['R1', 'R2', 'R3', 'R4']) {
    const values = rStatesMap?.[rId];
    const check = validateSingleRState58(values);
    if (!check.ok) {
      errors.push({ resultId: rId, detail: check.error });
      continue;
    }
    profiles[rId] = check.profile;
    if (seenKeys.has(check.profile.key)) {
      seenKeys.get(check.profile.key).push(rId);
    } else {
      seenKeys.set(check.profile.key, [rId]);
    }
  }

  for (const [, rIds] of seenKeys) {
    if (rIds.length > 1) {
      errors.push({
        resultId: rIds.join(','),
        detail: `同篇四個結果的玩家四狀態不可重複（${rIds.join('、')} 皆為 ${profiles[rIds[0]].stateProfileId} [${profiles[rIds[0]].values.join(', ')}]）`,
      });
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    profiles,
  };
}
