// Optional read-only checks against the released V1 source checkout, not the P checkout.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { passiveControls } from './contract.mjs';

const root = process.argv[2];
if (!root) throw new TypeError('Usage: node scripts/p-event-pilot/probe-v1.mjs path/to/pinned-v1-checkout');
const source = path => import(pathToFileURL(resolve(root, path)));
const {calendarDay} = await source('src/calendar/calendar.js');
const {renderStoryView} = await source('web/story-view.js');
const {replayStoryPerformance} = await source('src/runtime/story-performance.js');
const {selectScene} = await source('web/scene-context.js');
const {runtimeScenario} = await source('test/support/runtime.js');
const {createSave, restoreSave} = await source('src/storage/format.js');

const days = ['05','06','07','08','09','10'].map(n => calendarDay('2027-02-' + n, 1));
assert.ok(days.every(d => d.kind === 'spring-festival' && d.slots.length === 1 && d.slots[0].id === 'festival-day'));
assert.equal(new Set(days.map(d => d.segment.id)).size, 1);
assert.ok(days.every(d => d.segment.quota === 1));

const scene = selectScene({slotId:'study1', sceneTag:'school:classroom'});
assert.equal(scene.variant, 'day'); // observed baseline at the pinned release, not desired future behavior
const pages = [
  {text:'【測試】旁白',speaker:null,scene:'home:living-room',performance:{}},
  {text:'【測試】對話',speaker:'first',performance:{enter:['first','second']}},
  {text:'【測試】旁白',speaker:null,scene:'outside:street',performance:{exit:['first','second']}}
];
const roles = new Map([['first', 'synthetic:first'], ['second', 'synthetic:second']]);
assert.equal(replayStoryPerformance(pages, 1, roles).page.cast.length, 2);
assert.equal(replayStoryPerformance(pages, 2, roles).page.cast.length, 0);
assert.equal(replayStoryPerformance(pages, 2, roles).page.scene, 'outside:street');
const early = renderStoryView({...passiveControls(0, 3, 'reading'), page:pages[0]});
const last = renderStoryView({...passiveControls(2, 3, 'reading'), page:pages[2]});
assert.match(early, /data-story-action="next"/);
assert.match(last, /data-story-action="finish"/);
assert.doesNotMatch(last, /data-story-action="(?:select|confirm|resume)"/);

const world = runtimeScenario();
const save = createSave(world,world);
assert.deepEqual(restoreSave(JSON.stringify(save)), save);
assert.throws(() => restoreSave({...save, pCheckpoint: {}}), /Unexpected save fields/);
console.log('Pinned V1: festival segments, published scene fallback, AVG replay/finish, and untouched v2 save round-trip verified.');
