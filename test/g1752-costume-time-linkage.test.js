import test from 'node:test';
import assert from 'node:assert/strict';
import { storyCostume, storySeasonForDate } from '../web/story-art-context.js';
import { FULL_SHEET_EXPRESSIONS, fullSheetCrop } from '../web/full-sheet-preview.js';
import { renderStoryScene } from '../web/story-scene.js';
import { preparePreview, storyPreviewProjection } from '../web/story-performance-preview.js';
import { CALENDAR_VERSION } from '../src/calendar/calendar.js';
import { STORY_EXPRESSIONS } from '../src/runtime/story-performance.js';

const worldAt = (date, slotId = 'p2') => ({
  position: { date, slotId },
  extensions: { 'teacher-hell/world': { plan: { startYear: 2026, calendarVersion: CALENDAR_VERSION } } },
});

function makeInformalGDetail() {
  return {
    storyId: 'G0001',
    type: 'G',
    topicId: null,
    poolId: null,
    quotaDate: null,
    title: '非正式測試G故事',
    music: 'school',
    opening: '- **P01｜student_a**：老師，我們在教室等著確認。\n- **P02｜teacher**：先別急，我們一起看清楚。',
    options: [
      { id: 'A', text: '選項A' },
      { id: 'B', text: '選項B' },
      { id: 'C', text: '選項C' },
      { id: 'D', text: '選項D' },
    ],
    results: [
      { id: 'R1', title: '結果1', text: '結果1正文' },
      { id: 'R2', title: '結果2', text: '結果2正文' },
      { id: 'R3', title: '結果3', text: '結果3正文' },
      { id: 'R4', title: '結果4', text: '結果4正文' },
    ],
    sourceMarkdown: [
      '## 1｜故事基本資料',
      '| 欄位鍵 | 填寫值 |',
      '| --- | --- |',
      '| `music`｜事件配樂 | school |',
      '## 3｜四碼種子及角色槽位',
      '- **常駐數值角色槽位**：',
      '| 槽位鍵 | 人物資格／類別 | 必要限制 | 結算 |',
      '| --- | --- | --- | --- |',
      '| student_a | 本班學生 | 測試用 | 無 |',
      '## 4｜玩家可見開場與四個行動',
      '```avg',
      JSON.stringify({
        opening: {
          P01: { scene: 'school:classroom', enter: ['student_a'], expression: { student_a: 'surprised' }, speaker: 'student_a' },
          P02: { speaker: 'teacher', expression: { student_a: 'calm' } },
        },
        results: {
          R1: { pages: [{ speaker: 'student_a', expression: { student_a: 'happy' }, text: 'R1開心回應' }] },
          R2: { pages: [{ speaker: 'student_a', expression: { student_a: 'sad' }, text: 'R2難過回應' }] },
          R3: { pages: [{ speaker: 'student_a', expression: { student_a: 'angry' }, text: 'R3生氣回應' }] },
          R4: { pages: [{ speaker: 'student_a', expression: { student_a: 'embarrassed' }, text: 'R4害羞回應' }] },
        },
      }),
      '```',
    ].join('\n'),
  };
}

test('A. General school dates, Tuesday/Thursday sportswear, camps, Grade 3 Saturday, and season boundaries', () => {
  const cases = [
    ['2027-05-17', 'p2', 'uniform-summer'], // 5月星期一
    ['2027-05-18', 'p2', 'sports-summer'],  // 5月星期二
    ['2027-05-19', 'p2', 'uniform-summer'], // 5月星期三
    ['2027-05-20', 'p2', 'sports-summer'],  // 5月星期四
    ['2027-05-21', 'p2', 'uniform-summer'], // 5月星期五
    ['2026-11-10', 'p2', 'sports-summer'],  // 11月合法星期二
    ['2026-12-03', 'p2', 'sports-winter'],  // 12月合法星期四
    ['2027-01-15', 'p2', 'uniform-winter'], // 1月合法星期五
    ['2028-09-02', 'morning', 'uniform-summer'], // 高三上合法星期六自習（夏）
    ['2028-12-02', 'morning', 'uniform-winter'], // 高三上合法星期六自習（冬）
    ['2026-07-21', 'p2', 'sports-summer'],  // 暑輔星期二
    ['2027-01-26', 'p2', 'sports-winter'],  // 寒輔星期二
  ];
  for (const [date, slotId, expectedWear] of cases) {
    const res = storyCostume(worldAt(date, slotId));
    assert.equal(res.wear, expectedWear, `Expected ${expectedWear} on ${date} (${slotId}), got ${res.wear}`);
    assert.equal(res.cell, null);
  }

  // Pure season boundaries (4/1~11/30 summer, 12/1~3/31 winter) without fabricating T/G events
  assert.equal(storySeasonForDate('2027-03-31'), 'winter');
  assert.equal(storySeasonForDate('2027-04-01'), 'summer');
  assert.equal(storySeasonForDate('2026-11-30'), 'summer');
  assert.equal(storySeasonForDate('2026-12-01'), 'winter');

  // Special activity priority preserved
  const trip = storyCostume(worldAt('2026-12-04', 'morning'));
  assert.equal(trip.wear, 'casual');
  assert.equal(trip.cell, 'grade1-autumn-trip');
});

test('B. All 4 outfits x 6 expressions render with stable artId, valid 3x2 crop, and calm fallback', () => {
  const outfits = ['uniform-summer', 'uniform-winter', 'sports-summer', 'sports-winter'];
  assert.deepEqual(FULL_SHEET_EXPRESSIONS.map(([k]) => k), [...STORY_EXPRESSIONS]);

  const crops = FULL_SHEET_EXPRESSIONS.map(([k]) => fullSheetCrop(k, 1536, 2304));
  assert.equal(new Set(crops.map(c => `${c.sx},${c.sy}`)).size, 6);

  for (const wear of outfits) {
    for (const expression of STORY_EXPRESSIONS) {
      const html = renderStoryScene({
        label: '教室',
        speaker: '試演學生A',
        cast: [{
          id: 'student-001',
          name: '試演學生A',
          kind: 'student',
          position: 'center',
          speaking: true,
          artId: 'student-001',
          wear,
          cell: null,
          expression,
        }],
      });
      assert.match(html, new RegExp(`data-story-portrait="student-001"`));
      assert.match(html, new RegExp(`data-story-wear="${wear}"`));
      assert.match(html, new RegExp(`data-expression="${expression}"`));
    }
  }

  // Invalid expression safely falls back to calm
  const fallbackHtml = renderStoryScene({
    label: '教室',
    speaker: '試演學生A',
    cast: [{
      id: 'student-001',
      name: '試演學生A',
      kind: 'student',
      position: 'center',
      speaking: true,
      artId: 'student-001',
      wear: 'sports-summer',
      cell: null,
      expression: 'invalid_expression',
    }],
  });
  assert.match(fallbackHtml, /data-expression="calm"/);
});

test('C. Same G AVG fixture reuses identical story across legal dates and updates wear from trigger date', () => {
  const detail = makeInformalGDetail();

  // Without explicit trigger date, G does not invent a fake date
  const noDatePreview = preparePreview(detail);
  assert.equal(noDatePreview.sample.world.position, null);

  const dates = [
    ['2026-11-10', 'sports-summer'],
    ['2026-11-30', 'uniform-summer'],
    ['2026-12-02', 'uniform-winter'],
    ['2026-12-03', 'sports-winter'],
  ];

  let baselineArtId = null;
  for (const [date, expectedWear] of dates) {
    const preview = preparePreview(detail, { date, slotId: 'p2' });
    const proj = storyPreviewProjection(preview, { page: 0, resultPage: 0, selected: null, showingResult: false, resultId: 'R1', castSelection: {} });
    assert.equal(proj.view.sceneView.cast.length, 1);
    const actor = proj.view.sceneView.cast[0];
    if (baselineArtId === null) baselineArtId = actor.artId;
    assert.equal(actor.artId, baselineArtId);
    assert.equal(actor.wear, expectedWear);
    assert.equal(actor.expression, 'surprised');
    assert.equal(preview.detail.options.length, 4);
    assert.equal(preview.detail.results.length, 4);
  }
});

test('D. Same G event keeps costume consistent across paging, back, choice selection, R1~R4, and re-render', () => {
  const detail = makeInformalGDetail();
  const preview = preparePreview(detail, { date: '2026-11-10', slotId: 'p2' });
  const initialPos = JSON.stringify(preview.sample.world.position);

  const states = [
    { page: 0, resultPage: 0, selected: null, showingResult: false, resultId: 'R1', castSelection: {} },
    { page: 1, resultPage: 0, selected: null, showingResult: false, resultId: 'R1', castSelection: {} },
    { page: 0, resultPage: 0, selected: null, showingResult: false, resultId: 'R1', castSelection: {} }, // back
    { page: 1, resultPage: 0, selected: 'B', showingResult: false, resultId: 'R1', castSelection: {} },  // choice selected
    { page: 1, resultPage: 0, selected: 'A', showingResult: true, resultId: 'R1', castSelection: {} },
    { page: 1, resultPage: 0, selected: 'B', showingResult: true, resultId: 'R2', castSelection: {} },
    { page: 1, resultPage: 0, selected: 'C', showingResult: true, resultId: 'R3', castSelection: {} },
    { page: 1, resultPage: 0, selected: 'D', showingResult: true, resultId: 'R4', castSelection: {} },
  ];

  const expectedExpressions = ['surprised', 'calm', 'surprised', 'calm', 'happy', 'sad', 'angry', 'embarrassed'];
  let artId = null;

  states.forEach((st, idx) => {
    const proj = storyPreviewProjection(preview, st);
    const actor = proj.view.sceneView.cast[0];
    if (artId === null) artId = actor.artId;
    assert.equal(actor.artId, artId);
    assert.equal(actor.wear, 'sports-summer');
    assert.equal(actor.expression, expectedExpressions[idx]);
  });

  // Re-render produces identical wear and never mutates world.position
  const rerender = storyPreviewProjection(preview, states[0]);
  assert.equal(rerender.view.sceneView.cast[0].wear, 'sports-summer');
  assert.equal(JSON.stringify(preview.sample.world.position), initialPos);
});

import { readFile } from 'node:fs/promises';
import { calendarDay } from '../src/calendar/calendar.js';
import {
  AVG_G_COSTUME_DATES,
  DEFAULT_G_COSTUME_CONTEXT,
  resolveGCostumeTrigger,
  withGPreviewCostumeContext,
  renderStoryPerformancePreview,
} from '../web/story-performance-preview.js';

test('E. Test center G costume scenario switcher uses 4 legal G school dates, preserves progress, and leaves T/P unaffected', async () => {
  assert.deepEqual(DEFAULT_G_COSTUME_CONTEXT, { season: 'summer', dayType: 'uniform' });

  const expected = [
    [{ season: 'summer', dayType: 'uniform' }, 'uniform-summer', '夏季／制服日'],
    [{ season: 'summer', dayType: 'sports' }, 'sports-summer', '夏季／運動服日'],
    [{ season: 'winter', dayType: 'uniform' }, 'uniform-winter', '冬季／制服日'],
    [{ season: 'winter', dayType: 'sports' }, 'sports-winter', '冬季／運動服日'],
  ];

  // 1. All 4 representative dates are legal G school days (no exam, no fixed activity)
  for (const [ctx, expectedWear, expectedLabel] of expected) {
    const trigger = resolveGCostumeTrigger(ctx);
    assert.equal(trigger.label, expectedLabel);
    assert.equal(trigger.date, AVG_G_COSTUME_DATES[`${ctx.season}:${ctx.dayType}`]);
    const day = calendarDay(trigger.date, 1, CALENDAR_VERSION);
    assert.equal(day.kind, 'school');
    assert.equal(day.exam, false);
    assert.equal(day.activities.length, 0);
    assert.equal(day.quota.kind, 'school-day');
    assert.equal(storyCostume(worldAt(trigger.date, trigger.slotId)).wear, expectedWear);
  }

  // 2. Switching scenarios on the same G story preserves text, artId, expression, and current R2 progress
  const detail = makeInformalGDetail();
  let preview = withGPreviewCostumeContext(preparePreview(detail), DEFAULT_G_COSTUME_CONTEXT);
  let artId = null;
  for (const [ctx, expectedWear, expectedLabel] of expected) {
    preview = withGPreviewCostumeContext(preview, ctx);
    const proj = storyPreviewProjection(preview, {
      page: 1,
      resultPage: 0,
      selected: 'B',
      showingResult: true,
      resultId: 'R2',
      castSelection: {},
    });
    if (artId === null) artId = proj.view.sceneView.cast[0].artId;
    assert.equal(proj.view.sceneView.cast[0].artId, artId);
    assert.equal(proj.view.sceneView.cast[0].wear, expectedWear);
    assert.equal(proj.view.sceneView.cast[0].expression, 'sad');
    assert.equal(proj.view.page.text, 'R2難過回應');

    const rendered = renderStoryPerformancePreview({
      preview,
      page: 1,
      resultPage: 0,
      selected: 'B',
      showingResult: true,
      resultId: 'R2',
      castSelection: {},
      error: '',
      indexError: '',
      loading: false,
    });
    assert.match(rendered.html, new RegExp(`模擬情境：${expectedLabel}（測試用代表日，非正式遊戲日期）`));
  }

  // 3. T stories are not altered by withGPreviewCostumeContext
  const tDetail = {
    ...detail,
    storyId: 'T1-001',
    type: 'T',
    topicId: 'T1-1',
    quotaDate: '2026-08-24',
    results: Array.from({ length: 8 }, (_, i) => ({ id: 'R' + (i + 1), title: 'T結果' + (i + 1), text: 'T正文' + (i + 1) })),
    sourceMarkdown: detail.sourceMarkdown.replace(/results:\{[\s\S]*\}/, 'results:{}'),
  };
  const tPreview = preparePreview({
    ...tDetail,
    sourceMarkdown: detail.sourceMarkdown.split('```avg')[0] + '```avg\n{"opening":{"P01":{"scene":"school:classroom","enter":["student_a"],"speaker":"student_a"}}}\n```',
  });
  assert.equal(withGPreviewCostumeContext(tPreview, { season: 'winter', dayType: 'sports' }), tPreview);

  // 4. game.js exposes G-only costume controls and preserves position on same-story confirmation
  const gameSrc = await readFile(new URL('../web/game.js', import.meta.url), 'utf8');
  assert.match(gameSrc, /showGCostume\?renderGCostumeControls\(draft\?\.costumeContext\):''/);
  assert.match(gameSrc, /data-avg-g-season/);
  assert.match(gameSrc, /data-avg-g-daytype/);
});
