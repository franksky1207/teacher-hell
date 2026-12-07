import test from 'node:test';
import assert from 'node:assert/strict';
import {p2CalendarWindows,validateP2StoryWindow} from '../scripts/p-event-stage-a/p2-calendar.mjs';
test('P2 planning ledger matches the 21 exact calendar windows, excluding formal GSAT before splitting',()=>{
 const w=p2CalendarWindows();
 assert.equal(w.length,21); assert.equal(w.reduce((n,r)=>n+r.length,0),112);
 const segments=(season,n)=>w.filter(x=>x.season===season&&x.length===n).map(x=>[x.first,x.last]);
 assert.deepEqual(segments('winter',1),[['2029-02-18','2029-02-18']]);
 assert.deepEqual(segments('winter',2),[['2027-01-23','2027-01-24'],['2028-02-12','2028-02-13']]);
 assert.deepEqual(segments('winter',3),[['2028-01-22','2028-01-24']]);
 assert.deepEqual(segments('winter',4),[['2027-02-11','2027-02-14']]);
 assert.deepEqual(segments('winter',6),[['2027-01-30','2027-02-04'],['2029-02-06','2029-02-11']]);
 assert.deepEqual(segments('winter',7),[['2028-01-31','2028-02-06'],['2029-01-23','2029-01-29'],['2029-01-30','2029-02-05']]);
 assert.deepEqual(segments('summer',2),[['2027-07-17','2027-07-18'],['2028-07-22','2028-07-23']]);
 assert.deepEqual(segments('summer',7),[['2026-08-17','2026-08-23'],['2027-06-26','2027-07-02'],['2027-07-03','2027-07-09'],['2027-07-10','2027-07-16'],['2027-08-16','2027-08-22'],['2028-07-01','2028-07-07'],['2028-07-08','2028-07-14'],['2028-07-15','2028-07-21'],['2028-08-21','2028-08-27']]);
});
test('short P2 stories cannot fall into the wrong duration or season; no days can go missing',()=>{
 const w=p2CalendarWindows(), poolRef=w.find(x=>x.first==='2027-01-23').id;
 const story={trigger:{season:'winter',poolRef,segmentDays:[2]},pages:[{dayOffset:0},{dayOffset:1}]};
 assert.equal(validateP2StoryWindow(story,w),story);
 assert.throws(()=>validateP2StoryWindow({...story,trigger:{...story.trigger,season:'summer'}},w),/exact short segment/);
 assert.throws(()=>validateP2StoryWindow({...story,pages:[{dayOffset:0}]},w),/every planned day/);
});
