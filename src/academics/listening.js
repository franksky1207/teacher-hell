/** English listening grades never participate in numeric school/entrance averages. */
const LEVELS=['F','C','B','A'];
export const SECOND_LISTENING_POLICY='tw-senior-listening-second-best-v1';
export const listeningLevel=score=>score>=80?'A':score>=65?'B':score>=50?'C':'F';
export const listeningScore=(mastery,preparation,rng)=>Math.max(0,Math.min(100,Math.round(mastery*.7+preparation*.3+rng.uniform(-5,5))));
export const eligibleListening=p=>Boolean(p&&p.intent!=='work'&&!p.confirmed);
export function bestPublishedListening(person,date=null){
 const usable=row=>row?.published===true&&LEVELS.includes(row.level)&&(!date||typeof row.publishedAt==='string'&&row.publishedAt<=date);
 const first=usable(person.listening)?person.listening:null;
 const second=usable(person.listeningSecond)?person.listeningSecond:null;
 return second&&(!first||LEVELS.indexOf(second.level)>LEVELS.indexOf(first.level))?second:first;
}
// Preserve the exact legacy projection on historical summer-intake receipts.
export const listeningForAdmissions=person=>person.listeningSecond?bestPublishedListening(person)??undefined:person.listening;
