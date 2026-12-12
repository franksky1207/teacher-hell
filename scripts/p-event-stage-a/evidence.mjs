import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { validPId } from './contract.mjs';

export const P_EVIDENCE_KIND = 'teacher-hell-p-person-evidence';
const MODES = new Set(['production', 'synthetic-test']);
const MEDIA = new Set(['chat', 'phone', 'email']);
const ROLE = /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u;
const SHA = /^[a-f0-9]{64}$/;
const LIST_FIELDS = ['present', 'enter', 'exit', 'silent', 'remote', 'mentioned', 'crowds'];
const LIGHT = [null, 'day', 'dusk', 'night'];
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim() !== '';
const isHash = value => typeof value === 'string' && SHA.test(value);
export const pTextSha256 = text => createHash('sha256').update(text, 'utf8').digest('hex');

const requireThat = (condition, path, explanation) => {
  if (!condition) throw new RangeError(`P evidence ${path}: ${explanation}`);
};
function shape(value, path, keys) {
  requireThat(isObject(value), path, 'expected an object');
  requireThat(isDeepStrictEqual(Object.keys(value).sort(), [...keys].sort()), path, 'missing or unexpected fields');
}
function strings(value, path, check = nonempty) {
  requireThat(Array.isArray(value) && value.every(check), path, 'invalid list member');
  requireThat(new Set(value).size === value.length, path, 'duplicates in list');
}
const sorted = value => [...value].sort();
const difference = (left, right) => left.filter(value => !right.includes(value));
const sameSet = (left, right) => isDeepStrictEqual(sorted(left), sorted(right));
const roleId = value => nonempty(value) && ROLE.test(value) && value !== 'teacher';
const sameArt = (a, b) => a?.kind === b?.kind && a?.id === b?.id;

function checkIdentity(value, path) {
  shape(value, path, ['ref', 'art', 'reason']);
  requireThat(nonempty(value.ref) && nonempty(value.reason), path, 'missing identity or prose-based asset rationale');
  shape(value.art, path + '.art', ['id', 'kind']);
  requireThat(['student', 'silhouette'].includes(value.art.kind) && nonempty(value.art.id), path, 'invalid expected art');
}

function validateRead(review, index, story) {
  const base = `reviews[${index}]`;
  shape(review, base, ['reviewerId', 'method', 'identities', 'pages']);
  requireThat(nonempty(review.reviewerId) && review.reviewerId === review.reviewerId.trim(), base, 'traceable reviewerId required');
  requireThat(review.method === 'independent-prose-read', base, 'review must independently read prose');
  requireThat(isObject(review.identities), base + '.identities', 'expected independently reviewed identities');
  for (const [role, annotation] of Object.entries(review.identities)) {
    requireThat(roleId(role), base + '.identities', 'invalid role');
    checkIdentity(annotation, base + '.identities.' + role);
  }
  requireThat(Array.isArray(review.pages) && review.pages.length === story.pages.length, base + '.pages', 'one review row per page');
  for (const [i, page] of review.pages.entries()) {
    const path = `${base}.pages[${i}]`;
    shape(page, path, ['page', 'textSha256', 'background', 'light', 'dayOffset', ...LIST_FIELDS, 'reason', 'assessment']);
    requireThat(page.page === i + 1 && page.textSha256 === pTextSha256(story.pages[i].text), path, 'page number or text digest differs');
    requireThat((page.background === null || nonempty(page.background)) && LIGHT.includes(page.light) &&
      Number.isInteger(page.dayOffset) && page.dayOffset >= 0 && page.dayOffset <= 6, path, 'invalid scene, light or day offset');
    for (const field of LIST_FIELDS) {
      const check = ['mentioned', 'crowds'].includes(field) ? nonempty : roleId;
      strings(page[field], path + '.' + field, check);
    }
    requireThat(nonempty(page.reason) && ['confirmed', 'uncertain'].includes(page.assessment), path, 'missing rationale or invalid assessment');
  }
}

const sceneMetadata = projected => ({
  background: projected.scene.background ?? null,
  light: projected.scene.light ?? null,
  variant: projected.scene.variant ?? null,
  warning: projected.scene.warning || null,
});
const material = entry => ({
  role: entry.role,
  ref: entry.id ?? null,
  art: { kind: entry.kind ?? null, id: entry.artId ?? null },
  position: entry.position ?? null,
  expression: entry.expression ?? null,
  pose: entry.pose ?? null,
  wear: entry.wear ?? null,
  cell: entry.cell ?? null,
});
/** Machine-derived B. Save it as a normal JSON sidecar; always recompute before acceptance. */
export function projectPStoryEvidence(story, projectPage) {
  requireThat(typeof projectPage === 'function', 'projectPage', 'actual P AVG projector required');
  return story.pages.map((authored, i) => {
    const result = projectPage(story, i);
    const path = `projection[${i}]`;
    requireThat(isObject(result) && isObject(result.scene) && isObject(result.page) &&
      isObject(result.sceneView) && Array.isArray(result.sceneView.cast) && Number.isInteger(result.dayOffset), path, 'malformed projection');
    requireThat(result.page.text === authored.text, path, 'projection changed canonical player text');
    return {
      page: i + 1, textSha256: pTextSha256(authored.text),
      ...sceneMetadata(result), dayOffset: result.dayOffset,
      enter: [...(authored.enter ?? [])], exit: [...(authored.exit ?? [])],
      speaker: result.page.speaker ?? null, presentation: result.page.presentation ?? 'narration',
      cast: result.sceneView.cast.map(material),
    };
  });
}

function matchesScene(row, actual) {
  return row.background === actual.background && row.light === actual.light && row.dayOffset === actual.dayOffset;
}

/** Compares two independent readers and an actual replay; does not infer meaning from prose. */
export function validatePStoryEvidence(story, { storySha256, evidence, projectPage, mode = 'production' }) {
  // The caller binds storySha256 to the exact UTF-8 artifact bytes it validated.
  requireThat(MODES.has(mode) && isHash(storySha256), 'input', 'invalid mode or exact story digest');
  requireThat(isObject(story) && typeof story.id === 'string' && Array.isArray(story.pages) &&
    story.pages.length > 0 && story.pages.every(page => typeof page?.text === 'string'), 'input.story', 'validate the story contract first');
  const top = ['kind', 'version', 'mode', 'storyId', 'storySha256', 'reviews', 'actualPages', 'issues'];
  shape(evidence, 'artifact', top);
  requireThat(evidence.kind === P_EVIDENCE_KIND && evidence.version === 1 && evidence.mode === mode, 'artifact', 'wrong artifact kind, version or mode');
  requireThat(evidence.storyId === story.id && evidence.storySha256 === storySha256, 'artifact', 'wrong or stale story version');
  requireThat(story.category === 'P6' ? validPId(story.id, 'P6', mode) :
    (mode === 'synthetic-test' ? /^test:p[1-5]:/.test(story.id) : /^P[1-5]-[0-9]{3}$/.test(story.id)),
    'artifact.storyId', 'story ID namespace does not match evidence mode');
  requireThat(Array.isArray(evidence.reviews) && evidence.reviews.length === 2, 'reviews', 'exactly two independent readings required');
  evidence.reviews.forEach((review, index) => validateRead(review, index, story));
  const [first, second] = evidence.reviews;
  requireThat(first.reviewerId.toLowerCase() !== second.reviewerId.toLowerCase(), 'reviews', 'independent reviewer IDs must differ');
  requireThat(Array.isArray(evidence.issues), 'issues', 'keep an explicit list of unresolved questions and documented decisions');
  const uniqueIssues = new Set();
  evidence.issues.forEach((issue, i) => {
    const path = `issues[${i}]`;
    shape(issue, path, ['page', 'question', 'status', 'decisionRef']);
    requireThat(Number.isInteger(issue.page) && issue.page >= 1 && issue.page <= story.pages.length &&
      nonempty(issue.question) && ['open', 'user-decided'].includes(issue.status), path, 'malformed question');
    requireThat(issue.status === 'open' ? issue.decisionRef === null : nonempty(issue.decisionRef), path, 'resolved question must cite a user decision');
    const key = issue.page + ':' + issue.question.trim();
    requireThat(!uniqueIssues.has(key), path, 'duplicate question');
    uniqueIssues.add(key);
  });

  const actualPages = projectPStoryEvidence(story, projectPage);
  const discrepancies = [];
  const record = (page, code, reason) => discrepancies.push({ page, code, reason });
  if (!isDeepStrictEqual(actualPages, evidence.actualPages))
    record(null, 'actual-evidence-mismatch', 'Saved B does not equal current AVG replay. Regenerate and re-review.');
  for (const issue of evidence.issues) if (issue.status === 'open') record(issue.page, 'unresolved', issue.question);

  for (const [i, actual] of actualPages.entries()) {
    const a = first.pages[i], other = second.pages[i], page = i + 1;
    if (a.assessment !== 'confirmed' || other.assessment !== 'confirmed')
      record(page, 'uncertain-reading', 'A prose reviewer marked the page uncertain.');
    if (!matchesScene(a, other) || LIST_FIELDS.some(field => !sameSet(a[field], other[field])))
      record(page, 'reviewer-disagreement', 'Independent prose readings disagree; make a recorded resolution before approval.');
    if (actual.warning !== null) record(page, 'unresolved-scene', String(actual.warning));

    const castRoles = actual.cast.map(person => person.role);
    const authored = story.pages[i];
    const isRemote = MEDIA.has(actual.presentation);
    if (castRoles.length > 2 || new Set(castRoles).size !== castRoles.length ||
      (castRoles.length === 1 && actual.cast[0].position !== 'center') ||
      (castRoles.length === 2 && !sameSet(actual.cast.map(person => person.position), ['left','right'])))
      record(page, 'invalid-cast', 'Actual AVG requires at most two distinct NPCs.');
    if (actual.speaker !== null && actual.speaker !== 'teacher') {
      if (!Object.hasOwn(story.participants ?? {}, actual.speaker))
        record(page, 'speaker-unbound', actual.speaker);
      if (!isRemote && !castRoles.includes(actual.speaker))
        record(page, 'speaker-not-present', actual.speaker);
    }
    if (actual.speaker !== (authored.speaker ?? null))
      record(page, 'speaker-projection', 'Actual and authored speakers differ.');
    for (const person of actual.cast) {
      const expected = Object.hasOwn(story.participants ?? {}, person.role) ? story.participants[person.role] : null;
      if (!roleId(person.role) || !expected || person.ref !== expected.ref || !sameArt(person.art, expected.art) ||
        !['left', 'center', 'right'].includes(person.position) ||
        (person.art.kind === 'student' && (person.wear !== (expected?.art.wear ?? 'uniform-summer') || person.cell !== (expected?.art.cell ?? null))))
        record(page, 'material-mapping', String(person.role));
    }

    for (const [review, reading] of [[first, a], [second, other]]) {
      const reader = review.reviewerId + ': ';
      const prev = review.pages[i - 1]?.present ?? [];
      if (!matchesScene(reading, actual)) record(page, 'scene-or-day-mismatch', reader + 'BG, light or day differs.');
      if (!sameSet(reading.enter, actual.enter)) record(page, 'enter-mismatch', reader + 'prose entrance differs from authored entrance.');
      if (!sameSet(reading.exit, actual.exit)) record(page, 'exit-mismatch', reader + 'prose exit differs from authored exit.');
      // A role continuing across days/scenes can be present without a new enter;
      // explicit exit/re-entry on the same page remains representable.
      const dropped = difference(prev, reading.present), added = difference(reading.present, prev);
      if (difference(dropped, reading.exit).length || difference(added, reading.enter).length ||
        difference(reading.silent, reading.present).length || reading.enter.some(role => !reading.present.includes(role)) ||
        reading.exit.some(role => !prev.includes(role) || (reading.present.includes(role) && !reading.enter.includes(role))))
        record(page, 'prose-transition-inconsistent', reader + 'presence, silence and transitions must be coherent.');
      for (const role of difference(reading.present, castRoles))
        record(page, reading.silent.includes(role) ? 'missing-silent-actor' : 'missing-actor', reader + role);
      for (const role of difference(castRoles, reading.present))
        record(page, reading.remote.includes(role) ? 'remote-actor-onstage' : reading.exit.includes(role) ? 'departed-actor-onstage' : 'unexpected-actor',
          reader + role);
      if (reading.remote.some(role => reading.present.includes(role)))
        record(page, 'prose-remote-conflict', reader + 'one role cannot be remote and on stage on the same page.');
      if (actual.speaker !== null && actual.speaker !== 'teacher') {
        if (isRemote ? !reading.remote.includes(actual.speaker) : !reading.present.includes(actual.speaker))
          record(page, 'speaker-prose-mismatch', reader + actual.speaker);
        if (!isRemote && reading.silent.includes(actual.speaker))
          record(page, 'silent-speaker-conflict', reader + actual.speaker);
      }
      for (const role of new Set([...reading.present, ...reading.remote])) {
        const binding = Object.hasOwn(story.participants ?? {}, role) ? story.participants[role] : null;
        const identity = Object.hasOwn(review.identities, role) ? review.identities[role] : null;
        if (!binding) record(page, 'prose-role-unbound', reader + role);
        if (!identity || !binding || identity.ref !== binding.ref || !sameArt(identity.art, binding.art))
          record(page, 'prose-material-mismatch', reader + role);
      }
    }
  }
  const status = discrepancies.length ? 'blocked' : mode === 'synthetic-test' ? 'synthetic-verified' : 'semantic-verified';
  return { status, eligibleForReleaseRequest: status === 'semantic-verified', discrepancies, actualPages };
}
