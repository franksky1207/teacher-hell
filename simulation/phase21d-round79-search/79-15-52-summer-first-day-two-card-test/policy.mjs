import assert from 'node:assert/strict';
export const term='2028:autumn';
export const limit=20;
export const cardsPerVisit=2;
export function buildSchedule(days,first,last){
 const d=days.find(x=>x.date===first);
 assert(d);
 assert.equal(d.calendar.grade,3);
 assert.equal(d.calendar.kind,'summer-camp');
 assert.equal(d.calendar.term?.id,term);
 assert.equal(d.calendar.term?.camp,'summer');
 assert.equal(d.calendar.slots[0]?.id,'early');
 assert.equal(d.holidayRecovery,false);
 return {term,first,last,anchor:first,mode:'summer-camp-first-day-only',cardsPerVisit,planned:[{date:first,kind:d.calendar.kind,firstSlot:d.calendar.slots[0].id,active:true}]};
}
export function grant(cards,issued,date,semester,eligible){
 if(semester!==term||!eligible.has(date)||issued.has(date))return null;
 issued.add(date);
 assert(Number.isInteger(cards.count)&&cards.count>=0&&cards.count<=limit);
 const delivered=Math.min(cardsPerVisit,limit-cards.count);
 cards.count+=delivered;
 return delivered;
}
