/**
 * Phase-one P document contract. Read-only: no scheduler, save writer,
 * randomness, world mutation or rendering. Registries come from the caller.
 */
const CATEGORIES = new Set(['P1', 'P2', 'P3', 'P4', 'P5']);
const LIGHT = ['day', 'dusk', 'night'];
const MEDIA = ['dialogue', 'phone', 'chat', 'email'];
const STATUS = ['精神', '熱忱', '情緒', '掌控'];
const TEST_ID = /^test:p[1-5]:[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REF = /^[A-Za-z0-9][A-Za-z0-9:_-]*$/;
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = x => typeof x === 'string' && x.trim().length > 0;
const has = (o, k) => Object.hasOwn(o, k);
const check = (valid, path, why) => {
  if (!valid) throw new RangeError(path + ': ' + why);
};
function shape(o, path, required, optional = []) {
  check(object(o), path, 'expected object');
  for (const k of required) check(has(o, k), path + '.' + k, 'required');
  const keys = new Set([...required, ...optional]);
  for (const k of Object.keys(o)) check(keys.has(k), path + '.' + k, 'unknown field');
}
function ref(value, path) {
  check(typeof value === 'string' && REF.test(value), path, 'invalid reference');
}
function uniqueList(value, path, valid) {
  check(Array.isArray(value) && value.length > 0, path, 'expected nonempty array');
  check(value.every(valid), path, 'invalid list member');
  check(new Set(value).size === value.length, path, 'duplicate list member');
}
function effects(story, path) {
  if (story.category === 'P6') {
    check(!has(story, 'teacherDelta'), path, 'P6 stories have no teacher delta');
    return;
  }
  if (['P1', 'P2'].includes(story.category)) {
    check(!has(story, 'teacherDelta'), path, 'P1/P2 stories have no teacher delta');
    return;
  }
  const delta = story.teacherDelta;
  shape(delta, path, STATUS);
  const values = STATUS.map(k => delta[k]);
  const p4 = story.category === 'P4';
  const integerDelta = p4 || story.category === 'P3';
  for (const [i, n] of values.entries())
    check(Number.isFinite(n) && n >= -1 && n <= (p4 ? 2 : 4) && (!integerDelta || Number.isInteger(n)),
      path + '.' + STATUS[i], 'invalid raw delta');
  const total = values.reduce((a, b) => a + b, 0);
  check(p4 ? total === 0 : Math.abs(total - 8) <= 1e-12, path,
    p4 ? 'P4 raw total must be 0' : 'P3/P5 raw total must be +8');
  if (integerDelta) check(values.filter(n => n === 0).length <= 1, path, story.category + ' allows at most one zero');
}
export function catalogFromGroups(groups) {
  const pairs = groups.flatMap(group => group.scenes.map(s => [s.id, { group: group.id, variants: s.variants }]));
  check(new Set(pairs.map(([k]) => k)).size === pairs.length, 'registry.backgrounds', 'duplicate scene');
  return new Map(pairs);
}
export function assertFitsP2Window(story, days) {
  check(story.category === 'P2', 'window', 'only P2 uses a vacation window');
  check(Number.isInteger(days) && days >= 1 && days <= 7, 'window.days', 'expected days in this legal segment (1–7)');
  check(story.pages.every(page => !has(page, 'dayOffset') || page.dayOffset < days),
    'window.days', 'story exceeds this legal segment');
}

function validateStory(story, i, registries) {
  const path = 'stories[' + i + ']';
  shape(story, path, ['id', 'category', 'title', 'pages'], ['trigger', 'participants', 'teacherDelta']);
  const p6 = registries.afterGraduationStructure === true && story.category === 'P6';
  check(CATEGORIES.has(story.category) || p6, path + '.category', 'expected P1–P5');
  check(typeof story.id === 'string' && (p6 ? /^test:p6:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(story.id) :
    TEST_ID.test(story.id) && story.id.startsWith('test:' + story.category.toLowerCase() + ':')),
    path + '.id', 'must use the matching test-only namespace');
  check(str(story.title), path + '.title', 'expected text');
  const t = story.trigger;
  if (has(story, 'trigger')) {
    shape(t, path + '.trigger', [], ['season', 'poolRef', 'grades', 'slots']);
    if (has(t, 'poolRef')) ref(t.poolRef, path + '.trigger.poolRef');
    if (has(t, 'grades')) uniqueList(t.grades, path + '.trigger.grades', n => [1, 2, 3].includes(n));
    if (has(t, 'slots')) uniqueList(t.slots, path + '.trigger.slots', s =>
      registries.slots.has(s) && (story.category !== 'P1' || ['morning','afternoon','evening'].includes(s)));
    if (has(t, 'season')) check(story.category === 'P2' && ['winter', 'summer'].includes(t.season),
      path + '.trigger.season', 'only P2 may specify winter/summer');
  }
  if (story.category === 'P2') check(t && has(t, 'season'), path + '.trigger.season', 'P2 requires its winter/summer pool');
  if (['P3', 'P4', 'P5'].includes(story.category))
    check(t && has(t, 'poolRef'), path + '.trigger.poolRef', 'requires a context label; not a calendar mapping');
  if (story.category === 'P4')
    check(t?.grades?.length === 1, path + '.trigger.grades', 'P4 belongs to exactly one grade pool');
  effects(story, path + '.teacherDelta');

  const actors = new Map();
  if (has(story, 'participants')) {
    shape(story.participants, path + '.participants', [], Object.keys(story.participants ?? {}));
    const people = new Set();
    for (const [role, person] of Object.entries(story.participants)) {
      ref(role, path + '.participants.role');
      check(role !== 'teacher', path + '.participants.' + role, 'teacher is implicit');
      check(typeof person === 'string' && registries.people.has(person),
        path + '.participants.' + role, 'unknown person reference');
      check(!people.has(person), path + '.participants.' + role, 'same person bound to multiple simultaneous roles');
      people.add(person);
      actors.set(role, person);
    }
  }

  check(Array.isArray(story.pages) && story.pages.length > 0, path + '.pages', 'expected nonempty ordered pages');
  let day = 0;
  let scene = null, light = null;
  const cast = new Set();
  story.pages.forEach((page, j) => {
    const p = path + '.pages[' + j + ']';
    shape(page, p, ['text'], ['speaker', 'presentation', 'background', 'light', 'dayOffset', 'enter', 'exit']);
    check(str(page.text), p + '.text', 'expected text');
    if (has(page, 'dayOffset')) {
      check(story.category === 'P2' && Number.isInteger(page.dayOffset) && page.dayOffset >= day && page.dayOffset < 7,
        p + '.dayOffset', 'P2 only: nondecreasing offset in 0–6');
      day = page.dayOffset;
    }
    if (has(page, 'background')) {
      check(typeof page.background === 'string' && registries.backgrounds.has(page.background),
        p + '.background', 'unknown background place ID');
      scene = page.background;
      light = null;
    }
    if (has(page, 'light')) {
      check(LIGHT.includes(page.light), p + '.light', 'expected day, dusk or night');
      light = page.light;
    }
    if (scene !== null) {
      const {group, variants} = registries.backgrounds.get(scene);
      check(story.category === 'P2' || (group !== 'overseas' && scene !== 'travel-airport'),
        p + '.background', 'overseas locations and airports are P2 only');
      check(light === null || variants.includes(light) || variants.includes('shared'),
        p + '.light', 'no matching variant for this place (shared allowed; no day fallback)');
    } else check(light === null, p + '.light', 'explicit lighting needs a known place');

    for (const k of ['exit', 'enter']) {
      if (!has(page, k)) continue;
      uniqueList(page[k], p + '.' + k, role => actors.has(role));
      for (const role of page[k]) {
        check(k === 'exit' ? cast.has(role) : !cast.has(role) && cast.size < 2, p + '.' + k,
          k === 'exit' ? 'actor is not on screen' : 'actor already on screen or more than two NPCs');
        if (k === 'exit') cast.delete(role); else cast.add(role);
      }
    }
    const speaker = has(page, 'speaker') ? page.speaker : null;
    const format = has(page, 'presentation') ? page.presentation : speaker === null ? 'narration' : 'dialogue';
    check(['narration', ...MEDIA].includes(format), p + '.presentation', 'unsupported presentation');
    check((speaker === null) === (format === 'narration'), p + '.speaker', 'narration has no speaker; dialogue/media requires one');
    check(speaker === null || speaker === 'teacher' || (format === 'dialogue' ? cast.has(speaker) : actors.has(speaker)),
      p + '.speaker', 'unknown or off-screen speaker for this presentation');
  });
}

/** An isolated bundle cannot be mistaken for the formal story catalogue. */
export function validatePilotBundle(bundle, registries) {
  shape(bundle, 'bundle', ['kind', 'version', 'purpose', 'stories']);
  check(bundle.kind === 'teacher-hell-p-events' && bundle.version === 1 && bundle.purpose === 'synthetic-test',
    'bundle', 'unsupported contract version or not isolated test data');
  check(registries?.backgrounds instanceof Map && registries?.people instanceof Set && registries?.slots instanceof Set,
    'registries', 'background Map, people and slot Sets required');
  check(Array.isArray(bundle.stories) && bundle.stories.length > 0, 'stories', 'expected at least one event');
  const all = new Set();
  bundle.stories.forEach((story, i) => {
    validateStory(story, i, registries);
    check(!all.has(story.id), 'stories[' + i + '].id', 'duplicate event ID');
    all.add(story.id);
  });
}

/** One independent playback pointer; not a V1 extension or save migration. */
export function validatePilotCheckpoint(checkpoint, story, versionedStoryRef) {
  shape(versionedStoryRef, 'storyRef', ['revision']);
  check(typeof versionedStoryRef.revision === 'string' && /^[a-f0-9]{64}$/.test(versionedStoryRef.revision),
    'storyRef.revision', 'expected pinned content SHA256');
  shape(checkpoint, 'checkpoint', ['kind', 'version', 'storyId', 'revision', 'occurrenceId', 'pageIndex', 'status']);
  check(checkpoint.kind === 'teacher-hell-p-checkpoint' && checkpoint.version === 1, 'checkpoint', 'unsupported checkpoint version');
  check(checkpoint.storyId === story.id && checkpoint.revision === versionedStoryRef.revision, 'checkpoint', 'wrong story or content revision');
  ref(checkpoint.occurrenceId, 'checkpoint.occurrenceId');
  check(['reading', 'ended'].includes(checkpoint.status), 'checkpoint.status', 'invalid playback state');
  check(Number.isInteger(checkpoint.pageIndex) && checkpoint.pageIndex >= 0 && checkpoint.pageIndex < story.pages.length,
    'checkpoint.pageIndex', 'cursor outside pinned pages');
  check(checkpoint.status !== 'ended' || checkpoint.pageIndex === story.pages.length - 1,
    'checkpoint.status', 'only the last page may end');
}

/** Projection only; the host must first validate the bundle and pointer. */
export function passiveControls(pageIndex, pageCount, status) {
  check(Number.isInteger(pageCount) && pageCount > 0 && Number.isInteger(pageIndex) && pageIndex >= 0 && pageIndex < pageCount,
    'playback.cursor', 'invalid page index/count');
  check(status === 'reading' || (status === 'ended' && pageIndex === pageCount - 1), 'playback.status', 'invalid playback state');
  const open = status === 'reading';
  return { pageIndex, pageCount, canPrevious: open && pageIndex > 0, canNext: open && pageIndex < pageCount - 1,
    canFinish: open && pageIndex === pageCount - 1, ended: !open };
}
