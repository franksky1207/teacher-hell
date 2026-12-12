/** Calendar-led, read-only class register. No score has a second source. */
import {assessmentCalendar} from '../calendar/calendar.js';
import {addDays} from '../calendar/civil.js';
import {admissionCalendar} from '../calendar/admissions.js';
import {POST_GRADUATION_MILESTONES} from '../calendar/post-graduation.js';
import {GSAT_SUBJECTS} from '../academics/gsat-score.js';
import {AST_SUBJECTS} from '../academics/ast-score.js';
import {seatNumbers} from './seats.js';

const marks=row=>row.marks??Object.fromEntries(row.courses.map(c=>[c.subject,c.mark]));
export function projectClassSummary({world,academic,students,summer}){
 const {registry}=world.numeric.evolution.world;
 const {calendarVersion}=world.extensions['teacher-hell/world'].plan;
 const now=world.position.date,classId=registry.homeClassId;
 const labels=new Map(students.map(s=>[s.id,s]));
 const seats=registry.classes?.[classId]?seatNumbers(registry,classId):new Map();
 const label=id=>labels.get(id)??{id,seatNo:seats.get(id),name:registry.profiles?.[id]?.displayName??'學生'};
 const rows=records=>records.map(({id,marks})=>({...label(id),marks})).sort((a,b)=>(a.seatNo??Infinity)-(b.seatNo??Infinity)||a.id.localeCompare(b.id));
 const exams=[];
 for(const t of Object.values(academic.terms)){
  const policy=assessmentCalendar(t.termId,t.grade,calendarVersion);
  for(const p of [...policy.examPublications,{round:'semester',date:policy.publicationDate??addDays(policy.ordinaryAssessmentDates.at(-1),1)}]){
   const semester=p.round==='semester',data=semester?(t.closed&&(!t.assessmentPolicy||t.publishedAt)?t.results:null):t.assessments.find(a=>a.round===p.round)?.marks;
   const published=!!data&&now>=(semester&&t.publishedAt?t.publishedAt:p.date);
   const records=published?data.filter(row=>row.classId===classId).map(row=>({id:row.id,marks:marks(row)})):[];
   const name=semester?'學期成績':policy.exams.find(e=>e.round===p.round)?.kind==='graduation-exam'?'畢業考': ['','一段','二段','三段'][p.round];
   const [year,half]=t.termId.split(':');
   exams.push({key:t.termId+':'+p.round,label:(half==='spring'?Number(year)-1:year)+'學年度'+(half==='spring'?'下':'上')+'學期・'+name,date:p.date,published,subjects:[...new Set(records.flatMap(row=>Object.keys(row.marks)))],rows:rows(records)});
  }
 }
 const entrance=academic.entrance;
 const gsatDay=admissionCalendar(registry.cohortStart,calendarVersion).find(n=>n.kind==='gsat-release');
 if(gsatDay&&Object.values(academic.terms).some(t=>t.grade===3)){
  const released=now>=gsatDay.date&&entrance?.completed.some(n=>n.kind==='gsat-release'&&n.date<=now);
  const records=released?Object.values(entrance.students).filter(p=>p.gsat?.published&&p.gsat.publishedAt<=now&&(!entrance.gsatSittingIds||entrance.gsatSittingIds.includes(p.personId))).map(p=>({id:p.personId,marks:p.gsat.results??p.gsat.subjects??{}})):[];
  exams.push({key:'gsat',label:'學測',date:gsatDay.date,published:!!released,subjects:[...GSAT_SUBJECTS],rows:rows(records)});
 }
 if(summer||gsatDay&&Object.values(academic.terms).some(t=>t.grade===3)){
  const date=POST_GRADUATION_MILESTONES.find(n=>n.id==='ast-score-release').date,published=!!summer?.publication&&summer.date>=date;
  const records=published?Object.entries(summer.publication).filter(([,record])=>record.published&&record.date===date).map(([id,record])=>({id,marks:record.subjects})):[];
  exams.push({key:'ast',label:'分科測驗',date,published,subjects:Object.keys(AST_SUBJECTS).filter(subject=>records.some(row=>Object.hasOwn(row.marks,subject))),rows:rows(records)});
 }
 return exams.sort((a,b)=>a.date.localeCompare(b.date));
}
