import assert from 'node:assert/strict';
export const term='2028:autumn';
export const eligibleTerms=['2027:autumn',term];
export const limit=20;
export const cardsPerVisit=1;
export function buildSchedule(days,first,last){
 const planned=eligibleTerms.map((semester,index)=>{
  const [d]=days.filter(x=>x.calendar.term?.id===semester&&x.calendar.kind==='summer-camp'&&x.calendar.term?.camp==='summer').sort((a,b)=>a.date.localeCompare(b.date));
  assert(d);
  assert.equal(d.calendar.grade,index+2);
  assert.equal(d.calendar.slots[0]?.id,'early');
  assert.equal(d.holidayRecovery,false);
  return {date:d.date,term:semester,grade:d.calendar.grade,kind:d.calendar.kind,firstSlot:d.calendar.slots[0].id,active:true};
 });
 assert.equal(planned[1].date,first);
 assert.ok(planned[0].date<first);
 return {term,first,last,anchor:first,mode:'summer-camp-first-day-split',cardsPerVisit,planned};
}
export function grant(cards,issued,date,semester,eligible){
 if(!eligible.has(date)||eligible.get(date)!==semester||issued.has(date))return null;
 issued.add(date);
 assert(Number.isInteger(cards.count)&&cards.count>=0&&cards.count<=limit);
 const delivered=Math.min(cardsPerVisit,limit-cards.count);
 cards.count+=delivered;
 return delivered;
}
