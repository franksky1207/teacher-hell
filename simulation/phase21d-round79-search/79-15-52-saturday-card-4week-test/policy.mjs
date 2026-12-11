import assert from 'node:assert/strict';
export const term='2028:autumn';
export const limit=20;
const ms=date=>Date.parse(date+'T00:00:00Z');
export function buildSchedule(days,first,last){
 const window=days.filter(d=>d.date>=first&&d.date<=last);
 const eligible=d=>d.calendar.kind==='grade3-saturday'&&d.calendar.grade===3&&d.calendar.term?.id===term;
 const anchor=window.find(eligible)?.date;
 assert(anchor);
 const planned=window.filter(d=>d.date>=anchor&&(ms(d.date)-ms(anchor))%2419200000===0).map(d=>{
  assert.equal(new Date(ms(d.date)).getUTCDay(),6);
  const active=eligible(d);
  if(active){assert.equal(d.calendar.slots[0]?.id,'morning');assert.equal(d.holidayRecovery,false);}
  return {date:d.date,kind:d.calendar.kind,active};
 });
 return {term,first,last,anchor,intervalDays:28,planned};
}
export function grant(cards,issued,date,semester,eligible){
 if(semester!==term||!eligible.has(date)||issued.has(date))return null;
 issued.add(date);
 assert(Number.isInteger(cards.count)&&cards.count>=0&&cards.count<=limit);
 if(cards.count===limit)return 'full';
 cards.count++;
 return 'granted';
}
