import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calendarDay,gradeAt,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {datesBetween} from '../src/calendar/civil.js';
import {seasonForDate} from '../src/calendar/season.js';
import {pCandidates,pCareerWindows,pDay} from '../src/runtime/p-career.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {storyCostume,storySeasonForDate} from '../web/story-art-context.js';
import {resolveGCostumeTrigger} from '../web/story-performance-preview.js';
import {p2SeasonalVariant} from '../web/p2-story-backgrounds.js';
import {p3SeasonalVariant} from '../web/p3-story-backgrounds.js';
import {selectScene} from '../web/scene-context.js';

const world=(date,slotId='p2')=>({position:{date,slotId},
 extensions:{'teacher-hell/world':{plan:{startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION}}}});

test('wardrobe and event scheduling share the Dec–Mar game season at all boundary dates',()=>{
 assert.equal(storySeasonForDate,seasonForDate);
 for(const [date,season] of Object.entries({
  '2026-10-31':'summer','2026-11-01':'summer','2026-11-30':'summer','2026-12-01':'winter',
  '2027-01-01':'winter','2027-02-28':'winter','2027-03-31':'winter','2027-04-01':'summer',
 })) {
  assert.equal(seasonForDate(date),season,date);
  assert.ok(storyCostume(world(date)).wear.endsWith('-'+season),date);
 }
});

test('special school outfits take precedence all day, including Thursdays and anniversary Saturdays',()=>{
 for(const [date,expected] of [
  ['2026-10-01','uniform-summer'], // Teachers’ Day
  ['2026-10-27','uniform-summer'], // Halloween
  ['2026-12-24','uniform-winter'], // Christmas performance
  ['2026-12-11','sports-winter'],
  ['2026-12-12','sports-winter'],
  ['2027-05-14','sports-summer'],
  ['2028-12-09','sports-winter'], // overrides grade 3 Saturday
  ['2029-03-03','uniform-winter'],
  ['2029-06-01','uniform-summer']
 ]){
  for(const {id} of calendarDay(date,gradeAt(date,2026)).slots){
   assert.equal(storyCostume(world(date,id)).wear,expected,date+' '+id);
  }
 }
 assert.equal(storyCostume(world('2026-12-17','p2')).wear,'sports-winter');
});

test('manual G wardrobe presets and two fixed December field trip cells keep their intended outfits',()=>{
 for(const season of ['summer','winter']) for(const dayType of ['uniform','sports']){
  const {date,slotId}=resolveGCostumeTrigger({season,dayType});
  assert.equal(storyCostume(world(date,slotId)).wear,dayType+'-'+season);
 }
 for(const [date,cell] of [['2026-12-04','grade1-autumn-trip'],['2027-12-03','grade2-autumn-trip']]){
  assert.deepEqual(storyCostume(world(date,'morning')),{wear:'casual',cell,reason:'calendar-activity'});
 }
});

test('all 21 P2 windows and 63 approved stories still match the same season and duration pools',()=>{
 const windows=pCareerWindows();
 assert.equal(windows.length,21);
 assert.equal(windows.filter(w=>w.season==='winter').length,10);
 const p2=P_CAREER_STORIES.filter(s=>s.category==='P2'),covered=new Set();
 assert.equal(p2.length,63);
 for(const w of windows){
  for(const date of datesBetween(w.first,w.last))assert.equal(seasonForDate(date),w.season,date);
  const candidates=pCandidates(pDay(w.first),p2,[],Array.from({length:40},(_,i)=>'student-'+i));
  assert.ok(candidates.length,w.id);
  for(const {story} of candidates)covered.add(story.id);
 }
 assert.equal(covered.size,63);
});

test('P2 winter backgrounds stay limited to approved daylight scenes; festival assets stay explicit',()=>{
 for(const scene of ['leisure-park-path','leisure-coast','leisure-forest-trail']){
  for(const [date,variant] of [['2026-11-30',null],['2026-12-01','winter'],['2027-04-01',null]]){
   const story={category:'P2',trigger:{season:seasonForDate(date)}};
   assert.equal(p2SeasonalVariant(story,scene,'day'),variant);
   assert.equal(p2SeasonalVariant(story,scene,'night'),null);
  }
  assert.equal(p3SeasonalVariant({category:'P3',classification:{topicId:'new-year'}},scene,'day'),'winter');
  assert.equal(p3SeasonalVariant({category:'P3',classification:{groupId:'spring-festival'}},scene,'day'),'winter');
  assert.equal(p3SeasonalVariant({category:'P3',classification:{topicId:'mid-autumn'}},scene,'day'),null);
 }
 assert.equal(p2SeasonalVariant({category:'P2',trigger:{season:'winter'}},'travel-hotel-terrace','day'),null);
 assert.equal(selectScene({slotId:'private',activityKinds:['christmas']}).filename,'school-auditorium-christmas.webp');
});
