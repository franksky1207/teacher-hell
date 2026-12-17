/** Calendar-led, read-only class register. No score has a second source. */
import {assessmentCalendar} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {addDays} from '../calendar/civil.js';
import {admissionCalendar} from "../calendar/admissions.r-aeb9187944b9c4de.js";
import {POST_GRADUATION_MILESTONES} from "../calendar/post-graduation.r-5dc4b494a07ab653.js";
import {GSAT_SUBJECTS} from "../academics/gsat-score.r-5dc4b494a07ab653.js";
import {completeGsatResults,ORIGINAL_SCHOOL_GSAT_POLICY} from "../academics/gsat-journal.r-3167398ef2bdbf6b.js";
import {AST_SUBJECTS} from "../academics/ast-score.r-5dc4b494a07ab653.js";
import {ranking,publishedExamRows} from "../academics/learning.r-aeb9187944b9c4de.js";
import {FICTIONAL_UNIVERSITIES} from "../academics/fictional-programmes.r-5dc4b494a07ab653.js";
import {EIGHT_CAMPUS_POLICY,competitionForBinding} from "../academics/campus-competition.r-5dc4b494a07ab653.js";
import {seatNumbers} from './seats.js';

// The national result may include a spring transfer's verified original-school
// record. Listing it here does not add that student to our January sitting.
function belongsToPublishedGsat(e,p){
 if(!e.gsatSittingIds||e.gsatSittingIds.includes(p.personId))return true;
 const record=p.gsat, external=record.originalSchool;
 return external?.policy===ORIGINAL_SCHOOL_GSAT_POLICY&&
  typeof external.resultReceiptId==='string'&&external.resultReceiptId.length>0&&completeGsatResults(record.results);
}

const marks=row=>row.marks??Object.fromEntries(row.courses.map(c=>[c.subject,c.mark]));
export function projectClassSummary({world,academic,students,summer}){
 const {registry}=world.numeric.evolution.world;
 const {calendarVersion}=world.extensions['teacher-hell/world'].plan;
 const now=world.position.date,classId=registry.homeClassId;
 const labels=new Map(students.map(s=>[s.id,s]));
 const seats=registry.classes?.[classId]?seatNumbers(registry,classId):new Map();
 const label=id=>labels.get(id)??{id,seatNo:seats.get(id),name:registry.profiles?.[id]?.displayName??'學生'};
 const rows=records=>records.map(({id,...record})=>({...label(id),...record})).sort((a,b)=>(a.seatNo??Infinity)-(b.seatNo??Infinity)||a.id.localeCompare(b.id));
 const exams=[];
 const start=registry.cohortStart??world.extensions['teacher-hell/world'].plan.startYear??2026;
 const terms=Array.from({length:6},(_,i)=>{
  const termId=(start+Math.ceil(i/2))+':'+(i%2?'spring':'autumn');
  return academic.terms[termId]??{termId,grade:Math.floor(i/2)+1,assessments:[]};
 });
 for(const t of terms){
  const policy=assessmentCalendar(t.termId,t.grade,calendarVersion);
  for(const p of [...policy.examPublications,{round:'semester',date:policy.publicationDate??addDays(policy.ordinaryAssessmentDates.at(-1),1)}]){
   const semester=p.round==='semester',data=semester?(t.closed&&(!t.assessmentPolicy||t.publishedAt)?t.results:null):t.assessments.some(a=>a.round===p.round)?publishedExamRows(t,p.round):null;
   const published=!!data&&now>=(semester&&t.publishedAt?t.publishedAt:p.date);
   const ranks=published?new Map(ranking(t,p.round,null,{published:true}).map(row=>[row.id,row])):null;
   const records=published?data.filter(row=>row.classId===classId).map(row=>{
    const official=ranks.get(row.id);
    return {id:row.id,marks:marks(row),average:row.average,classRank:official?.classRank,gradeRank:official?.gradeRank};
   }):[];
   const name=semester?'學期成績':policy.exams.find(e=>e.round===p.round)?.kind==='graduation-exam'?'畢業考': ['','一段','二段','三段'][p.round];
   const [year,half]=t.termId.split(':');
   exams.push({key:t.termId+':'+p.round,termId:t.termId,round:p.round,examLabel:semester?name:name==='畢業考'?name:['','第一次段考','第二次段考','第三次段考'][p.round],label:(half==='spring'?Number(year)-1:year)+'學年度'+(half==='spring'?'下':'上')+'學期・'+name,date:p.date,published,subjects:[...new Set(records.flatMap(row=>Object.keys(row.marks)))],rows:rows(records)});
  }
 }
 const entrance=academic.entrance;
 const gsatDay=admissionCalendar(registry.cohortStart,calendarVersion).find(n=>n.kind==='gsat-release');
 if(gsatDay){
  const released=now>=gsatDay.date&&entrance?.completed?.some(n=>n.kind==='gsat-release'&&n.date<=now);
  const records=released?Object.values(entrance.students).filter(p=>p.gsat?.published&&p.gsat.publishedAt<=now&&belongsToPublishedGsat(entrance,p)).map(p=>({id:p.personId,marks:p.gsat.results??p.gsat.subjects??{}})):[];
  exams.push({key:'gsat',label:'學測',date:gsatDay.date,published:!!released,subjects:[...GSAT_SUBJECTS],rows:rows(records)});
 }
 if(summer||gsatDay){
  const date=POST_GRADUATION_MILESTONES.find(n=>n.id==='ast-score-release').date,published=!!summer?.publication&&summer.date>=date;
  const records=published?Object.entries(summer.publication).filter(([,record])=>record.published&&record.date===date).map(([id,record])=>({id,marks:record.subjects})):[];
  exams.push({key:'ast',label:'分科測驗',date,published,subjects:Object.keys(AST_SUBJECTS).filter(subject=>records.some(row=>Object.hasOwn(row.marks,subject))),rows:rows(records)});
 }
 return exams.sort((a,b)=>a.date.localeCompare(b.date));
}

const campusNames=new Map(FICTIONAL_UNIVERSITIES.map(c=>[c.id,c]));
const activeOffers=new Set(['regular','waitlist','allocated','confirmed','declined','withdrawn']);
export function projectClassAdmissions({academic,students,now,summer,readSummerDestination}){
 const e=academic.entrance;
 function programme(record,eight){
  const b=record.programmeBinding,school=campusNames.get(b?.universityId);
  const department=school?.departments.find(d=>d.id===b.departmentId);
  const competition=eight?competitionForBinding(b):null;
  return {university:department?school.name:null,department:department?.name??null,
   schoolLevel:competition?.school.level??null,departmentLevel:competition?.level??null};
 }
 return students.map(student=>{
  const id=student.id,p=e?.students[id],destination=readSummerDestination(summer,id);
  const confirmed=p?.confirmed?.date<=now?p.confirmed:null;
  let results=[];
  if(destination){
   results=[{...programme(destination,summer?.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY),route:destination.route??(destination.programmeId?'distribution':null),status:destination.status}];
  }else if(confirmed){
   results=[{...programme(confirmed,e.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY),route:confirmed.route,status:'confirmed'}];
  }else{
   results=(p?.offers??[]).filter(o=>o.publishedAt&&o.publishedAt<=now&&activeOffers.has(o.publishedStatus??o.status)).map(o=>({
    ...programme(o,e?.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY),route:o.route,status:o.status,
   }));
  }
  const waiting=p?.subject?.registered?(summer?.publication?.[id]?'等待分發或後續招生結果':'等待分科成績'):
   p?.employmentChoice?'就業選擇已記錄':e?.completed?.some(n=>n.kind==='application-confirm')?'等待後續招生結果':'尚未有錄取公告';
  return {...student,results,waiting};
 }).sort((a,b)=>(a.seatNo??Infinity)-(b.seatNo??Infinity));

}
