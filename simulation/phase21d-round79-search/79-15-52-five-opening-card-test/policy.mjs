import assert from 'node:assert/strict';
export const term='2028:autumn';
export const limit=20;
export const cardsPerVisit=1;
export const awards=[
 ['2027-01-25','2027:spring',1,'winter-camp'],
 ['2027-07-19','2027:autumn',2,'summer-camp'],
 ['2028-02-07','2028:spring',2,'winter-camp'],
 ['2028-07-24','2028:autumn',3,'summer-camp'],
 ['2029-02-19','2029:spring',3,'school'],
];
export function buildSchedule(days,first,last){
 const planned=awards.map(([date,semester,grade,kind])=>{
  const [d]=days.filter(x=>x.calendar.term?.id===semester&&x.calendar.kind===kind&&x.calendar.grade===grade).sort((a,b)=>a.date.localeCompare(b.date));
  assert(d);
  assert.equal(d.date,date);
  assert.equal(d.calendar.slots[0]?.id,'early');
  assert.equal(d.holidayRecovery,false);
  return {date,term:semester,grade,kind,firstSlot:d.calendar.slots[0].id,active:true};
 });
 assert.equal(planned[3].date,first);
 return {term,first,last,anchor:first,mode:'five-opening-days',cardsPerVisit,planned};
}
export function grant(cards,issued,date,semester,eligible){
 if(!eligible.has(date)||eligible.get(date)!==semester||issued.has(date))return null;
 issued.add(date);
 assert(Number.isInteger(cards.count)&&cards.count>=0&&cards.count<=limit);
 const delivered=Math.min(cardsPerVisit,limit-cards.count);
 cards.count+=delivered;
 return delivered;
}
