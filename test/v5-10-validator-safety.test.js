import test from 'node:test';
import assert from 'node:assert/strict';
import { aftercareAdoption, runtimeCalendarDay } from '../src/runtime/aftercare-calendar.js';
import { SENIOR_CALENDAR_VERSION } from '../src/calendar/calendar.js';
import { academicSupport, academicSupportDue } from '../src/runtime/academics.js';
import { createRandom } from '../src/numeric/random.js';
import { validateStoryHistory } from '../src/runtime/story.js';
import { runtimeOf } from '../src/runtime/model.js';

function makeAftercareWorld(history, calendarVersion = SENIOR_CALENDAR_VERSION) {
  return {
    position: { date: '2029-06-10', slotId: 'morning' },
    extensions: {
      'teacher-hell/world': {
        plan: { startYear: 2026, calendarVersion },
        history,
      },
    },
  };
}

test('aftercareAdoption WeakMap handles missing, append-only, array replace, shrink, shallow clone, and non-senior calendar', () => {
  const h = [{ type: 'time', order: 1, at: { date: '2029-06-05' } }];
  const w1 = makeAftercareWorld(h);
  assert.equal(aftercareAdoption(w1), null);

  // Append-only addition of aftercare-adoption
  const adoptionRow = {
    type: 'aftercare-adoption',
    order: 2,
    data: { startDate: '2029-06-08', endDate: '2029-06-29', startCursor: 100 },
  };
  h.push(adoptionRow);
  assert.equal(aftercareAdoption(w1), adoptionRow);

  // Shallow-cloned world shares the same history array
  const wShallow = { ...w1, position: { date: '2029-06-15', slotId: 'afternoon' } };
  assert.equal(aftercareAdoption(wShallow), adoptionRow);
  assert.equal(runtimeCalendarDay(wShallow, '2029-06-15').kind, 'aftercare');

  // Append-only after adoption already cached
  h.push({ type: 'slot-complete', order: 3, at: { date: '2029-06-10' } });
  assert.equal(aftercareAdoption(w1), adoptionRow);

  // Shortened history removes adoption
  h.length = 1;
  assert.equal(aftercareAdoption(w1), null);

  // Replaced history array
  const adoption2 = {
    type: 'aftercare-adoption',
    order: 2,
    data: { startDate: '2029-06-10', endDate: '2029-06-29', startCursor: 120 },
  };
  const wReplaced = makeAftercareWorld([{ type: 'time', order: 1 }, adoption2]);
  assert.equal(aftercareAdoption(wReplaced), adoption2);

  // Non-senior calendar ignores adoption row
  const wLegacy = makeAftercareWorld([adoptionRow], 'legacy-v1');
  assert.equal(aftercareAdoption(wLegacy), null);
});

test('academicSupport rejects duplicate/non-due dates and runs deterministically with fixed RNG', () => {
  const s = {
    version: 2,
    supportDates: ['2027-03-01'],
    students: {
      s1: {
        status: 'general',
        subjects: {
          國文: { baseline: 55, state: 80, participation: 80, mastery: 55 },
        },
      },
    },
    terms: {
      '2026:autumn': {
        termId: '2026:autumn',
        year: 2026,
        grade: 1,
        closed: true,
        closedAt: '2027-01-20',
        supportPrepared: false,
        results: [
          {
            id: 's1',
            courses: [
              { subject: '國文', credits: 4, required: true, mark: 52, earned: 0, makeupEligible: true },
            ],
          },
        ],
      },
    },
    supplements: [],
  };

  // Duplicate date rejected
  assert.throws(
    () => academicSupport(structuredClone(s), { action: 'support', date: '2027-03-01', activeIds: ['s1'] }, createRandom(42)),
    /no due academic support or duplicate date/,
  );

  // Due date produces identical deterministic output & RNG across two runs
  const sA = structuredClone(s);
  const sB = structuredClone(s);
  const rngA = createRandom(12345);
  const rngB = createRandom(12345);
  assert.equal(academicSupportDue(sA, '2027-01-25', ['s1']), true);
  const outA = academicSupport(sA, { action: 'support', date: '2027-01-25', activeIds: ['s1'] }, rngA);
  const outB = academicSupport(sB, { action: 'support', date: '2027-01-25', activeIds: ['s1'] }, rngB);
  assert.deepEqual(outA, outB);
  assert.deepEqual(rngA.snapshot(), rngB.snapshot());
  assert.deepEqual(sA, sB);
  assert.deepEqual(outA.prepared, ['2026:autumn']);
  assert.equal(outA.makeups.length, 1);
});

test('validateStoryHistory returns early when no event-selection exists', () => {
  const w = {
    events: [],
    extensions: {
      'teacher-hell/world': {
        history: [],
        commits: [],
        facts: [],
        stages: [],
        effects: [],
        claims: [],
        disclosures: [],
        knowledge: [],
      },
    },
  };
  assert.doesNotThrow(() => validateStoryHistory(w));
  assert.equal(runtimeOf(w).history.length, 0);
});
