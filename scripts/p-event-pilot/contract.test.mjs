import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validatePilotBundle, assertFitsP2Window, validatePilotCheckpoint, passiveControls } from './contract.mjs';
import { registriesFor } from './validate.mjs';

const original = JSON.parse(readFileSync(new URL('./synthetic.json', import.meta.url), 'utf8'));
const catalog = process.env.P_PILOT_CATALOG ? pathToFileURL(resolve(process.env.P_PILOT_CATALOG)) :
  new URL('../../web/background-scenes.js', import.meta.url);
const registries = await registriesFor(catalog);
const verify = bundle => validatePilotBundle(bundle, registries);
const revision = story => createHash('sha256').update(JSON.stringify(story)).digest('hex');
function invalid(name, edit, error) {
  test(name, () => { const fixture = structuredClone(original); edit(fixture); assert.throws(() => verify(fixture), error); });
}

test('shortest passive event, no participants/trigger/effects', () => {
  verify({...original, stories: [original.stories[0]]});
  assert.deepEqual(Object.keys(original.stories[0]), ['id','category','title','pages']);
});
test('long event, narrated/dialogue/remote pages, two-actor turn taking, places and five classes', () => {
  verify(original);
  assert.equal(original.stories[1].pages.length, 7);
  assert.equal(new Set(original.stories.map(story => story.category)).size, 5);
});
test('P2 multi-day sequence fits a 4-day tail; one-day and 3-day segments reject it', () => {
  const p2 = original.stories[1];
  assert.doesNotThrow(() => assertFitsP2Window(p2, 4));
  assert.doesNotThrow(() => assertFitsP2Window(p2, 7));
  assert.throws(() => assertFitsP2Window(p2, 1), /exceeds/);
  assert.throws(() => assertFitsP2Window(p2, 3), /exceeds/);
  assert.throws(() => assertFitsP2Window(p2, 8), /legal segment/);
  assert.throws(() => assertFitsP2Window(original.stories[0], 4), /only P2/);
});
test('shared background may show at explicit night without changing scene', () => {
  const fixture = structuredClone(original);
  Object.assign(fixture.stories[4].pages[0], { light: 'night' });
  verify(fixture);
});
test('day/night background state does not leak over a place switch without light', () => {
  const fixture = structuredClone(original);
  fixture.stories[1].pages[4].background = 'school-field';
  verify(fixture);
});
test('night-only backdrop accepts explicit night', () => {
  const fixture = structuredClone(original);
  Object.assign(fixture.stories[1].pages[0], { background: 'graduation-hotel-lounge', light: 'night' });
  verify(fixture);
});
invalid('invalid place rejected', b => b.stories[0].pages[0].background = 'not-a-place', /unknown background/);
invalid('explicit night cannot borrow a day-only image', b => Object.assign(b.stories[0].pages[0], {background: 'school-field', light: 'night'}), /no matching variant/);
invalid('night-only backdrop cannot borrow a day version', b => Object.assign(b.stories[1].pages[0], {background: 'graduation-hotel-lounge', light: 'day'}), /no matching variant/);
invalid('unknown person ID', b => b.stories[1].participants.first = 'wrong:id', /unknown person/);
invalid('unbound NPC speaker', b => b.stories[1].pages[1].speaker = 'unmapped', /off-screen speaker/);
invalid('third on-screen NPC rejected', b => b.stories[1].pages[1].enter.push('third'), /more than two/);
invalid('duplicate entrance rejected', b => b.stories[1].pages[2].enter = ['first'], /already on screen/);
invalid('incorrect exit rejected', b => b.stories[1].pages[2].exit = ['third'], /not on screen/);
invalid('missing title', b => delete b.stories[0].title, /title.*required/);
invalid('missing page text', b => delete b.stories[0].pages[0].text, /text.*required/);
invalid('duplicate ID', b => b.stories.push(b.stories[0]), /duplicate event ID/);
invalid('legacy P6 rejected', b => b.stories[0].category = 'P6', /expected P1–P5/);
invalid('no formal numbering claimed', b => b.stories[0].id = 'P1001', /test-only namespace/);
invalid('P2 requires season', b => delete b.stories[1].trigger.season, /requires its winter/);
invalid('P4 must target one grade', b => b.stories[3].trigger.grades.push(1), /exactly one grade/);
invalid('P1 cannot be assigned a school slot', b => b.stories[0].trigger = {slots: ['p3']}, /invalid list member/);
invalid('no non-P2 cross-day offsets', b => b.stories[2].pages[0].dayOffset = 1, /P2 only/);
invalid('P2 above 7 calendar days rejected', b => b.stories[1].pages[6].dayOffset = 7, /offset in 0–6/);
invalid('P2 offsets cannot rewind', b => b.stories[1].pages[6].dayOffset = 2, /nondecreasing/);
invalid('no choices', b => b.stories[0].choices = [], /unknown field/);
invalid('no next story handoff', b => b.stories[0].nextStoryId = 'test:p1:other', /unknown field/);
invalid('no P1/P2 teacher delta', b => b.stories[0].teacherDelta = {}, /no teacher delta/);
invalid('P3/P5 raw sum required even if individual values are within range', b => b.stories[4].teacherDelta['情緒'] = 1, /total must be \+8/);
invalid('P3 fractional values rejected even with a legal sum', b => b.stories[2].teacherDelta = {'精神':3.5,'熱忱':2.5,'情緒':1,'掌控':1}, /invalid raw delta/);
invalid('P3 two zeros rejected even with a legal sum', b => b.stories[2].teacherDelta = {'精神':4,'熱忱':4,'情緒':0,'掌控':0}, /at most one zero/);
invalid('P4 cannot use four zeros', b => Object.keys(b.stories[3].teacherDelta).forEach(k => b.stories[3].teacherDelta[k] = 0), /at most one zero/);
invalid('P4 fractional values rejected', b => b.stories[3].teacherDelta['精神'] = 1.5, /invalid raw delta/);
invalid('future bundle versions not guessed', b => b.version = 2, /unsupported contract version/);

test('P4 constraints recognize exactly the documented 18 permutations', () => {
  const fixture = structuredClone(original);
  const values = [-1,0,1,2];
  let allowed = 0;
  for (const a of values) for (const b of values) for (const c of values) for (const d of values) {
    fixture.stories[3].teacherDelta = {'精神':a,'熱忱':b,'情緒':c,'掌控':d};
    try { verify(fixture); allowed++; } catch (error) { assert.match(error.message, /teacherDelta/); }
  }
  assert.equal(allowed, 18);
});
test('passive finish from final page and no further controls when ended', () => {
  assert.deepEqual(passiveControls(0, 1, 'reading'),
    {pageIndex: 0, pageCount: 1, canPrevious: false, canNext: false, canFinish: true, ended: false});
  assert.deepEqual(passiveControls(6, 7, 'ended'),
    {pageIndex: 6, pageCount: 7, canPrevious: false, canNext: false, canFinish: false, ended: true});
  assert.equal(passiveControls(2, 7, 'reading').canNext, true);
  assert.throws(() => passiveControls(2, 7, 'ended'), /invalid playback state/);
});
test('playback checkpoint round-trip preserves cursor; legacy V1 save envelope is not converted', () => {
  const story = original.stories[1], ref = {revision: revision(story)};
  const value = {kind: 'teacher-hell-p-checkpoint', version: 1, storyId: story.id, revision: ref.revision,
    occurrenceId: 'attempt:fixture:weekly-1', pageIndex: 3, status: 'reading'};
  const restored = JSON.parse(JSON.stringify(value));
  assert.doesNotThrow(() => validatePilotCheckpoint(restored, story, ref));
  assert.deepEqual(restored, value);
  assert.throws(() => validatePilotCheckpoint({...value, version: 2}, story, ref), /unsupported checkpoint version/);
  assert.throws(() => validatePilotCheckpoint({...value, revision: '0'.repeat(64)}, story, ref), /wrong story or content revision/);
  assert.throws(() => validatePilotCheckpoint({...value, pageIndex: 7}, story, ref), /outside pinned pages/);
  assert.throws(() => validatePilotCheckpoint({...value, status: 'ended'}, story, ref), /only the last page/);
  assert.doesNotThrow(() => validatePilotCheckpoint({...value, status: 'ended', pageIndex: 6}, story, ref));
  const legacy = {kind: 'teacher-hell-save', version: 2, world: {}, opening: null};
  const legacyBefore = JSON.stringify(legacy);
  assert.throws(() => validatePilotCheckpoint(legacy, story, ref), /checkpoint.storyId/);
  assert.equal(JSON.stringify(legacy), legacyBefore);
});
