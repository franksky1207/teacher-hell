/** Public summaries of recorded academic results. No learner generation or RNG. */
import {assessmentCalendar} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {addDays} from '../calendar/civil.js';
import {ranking,publishedExamRows} from "../academics/learning.r-aeb9187944b9c4de.js";
import {ranks} from '../academics/rules.js';
const average=items=>items.length?items.reduce((a,b)=>a+b,0)/items.length:null;
const valid=Number.isFinite;
const key='teacher-hell/world';
const courseMarks=row=>row?.marks??Object.fromEntries((row?.courses??[]).filter(c=>valid(c.mark)).map(c=>[c.subject,c.mark]));
export function projectPublishedAssessments(world,academic,students,selectedId=null) {
 const registry=world.numeric.evolution.world.registry;
 if(!registry)return {exams:[],individual:[]};
 const classId=registry.homeClassId,version=world.extensions[key].plan.calendarVersion,now=world.position.date;
 const outcomes=[];
 for(const t of Object.values(academic.terms)){
  const datePolicy=assessmentCalendar(t.termId,t.grade,version);
  for(const sample of [...t.assessments.filter(a=>a.round!==0).map(a=>{
   const e=datePolicy.examPublications.find(e=>e.round===a.round);
   return {round:a.round,date:e?.date,rows:publishedExamRows(t,a.round),label:a.round===2&&t.assessmentPolicy?'畢業考':({1:'一段',2:'二段',3:'三段'})[a.round]};
  }),...(t.closed&&t.results?[{round:'semester',date:t.publishedAt??(!t.assessmentPolicy?addDays(datePolicy.ordinaryAssessmentDates.at(-1),1):null),rows:t.results,label:'學期成績'}]:[])]){
   if(!sample.date||sample.date>now)continue;
   const all=ranking(t,sample.round,null,{published:true});
   const ranked=new Map(all.map(row=>[row.id,row]));
   const records=sample.rows.filter(m=>m.classId===classId);
   const homeroom=new Map(records.map(m=>[m.id,m]));
   const sections=[...new Set(records.flatMap(row=>Object.keys(courseMarks(row))))];
   const subjects={};
   // Final anonymous course values are purposely discarded by the existing
   // academic contract. No inference from their visible weighted averages.
   for(const name of ['加權平均',...sections]){
    const value=row=>name==='加權平均'?row.average:courseMarks(row)[name];
    const scoped=sample.rows.filter(m=>valid(value(m))&&valid(m.average));
    const classRows=scoped.filter(m=>m.classId===classId);
    const byClass=new Map();
    for(const row of scoped){
     const group=byClass.get(row.classId)??[];
     group.push(value(row));byClass.set(row.classId,group);
    }
    const available=sample.round!=='semester'||name==='加權平均';
    const classCompare=available?ranks([...byClass].map(([id,values])=>({id,rankingMetric:average(values)}))):[];
    const classRanks=new Map(ranks(classRows.map(row=>({id:row.id,rankingMetric:value(row)}))).map(row=>[row.id,row.rank]));
    const scores=classRows.map(value),bins=Array(10).fill(0);
    for(const m of scores)bins[Math.max(0,Math.min(9,Math.floor(m/10)))]++;
    subjects[name]={classAverage:average(scores),gradeAverage:available?average(scoped.map(value)):null,
     gradeClassRank:classCompare.find(row=>row.id===classId)?.rank??null,
     gradeClassCount:classCompare.length||null,bins,
     rows:(t.completeRecords?students.filter(s=>homeroom.has(s.id)&&valid(value(homeroom.get(s.id)))):students).map(s=>({id:s.id,seat:s.seatNo,name:s.name,mark:homeroom.has(s.id)?value(homeroom.get(s.id))??null:null,rank:classRanks.get(s.id)??null}))};
   }
   const row=selectedId?ranked.get(selectedId):null;
   outcomes.push({key:t.termId+':'+sample.round,termId:t.termId,label:sample.label,date:sample.date,subjects,
    person:row?{classRank:row.classRank,gradeRank:row.gradeRank,gradePopulation:row.gradePopulation,classPopulation:row.classPopulation,marks:courseMarks(row)}:null});
  }
 }
 outcomes.sort((a,b)=>a.date.localeCompare(b.date));
 return {exams:outcomes.map(({person,...sample})=>{
  if(!selectedId)return sample;
  return {...sample,subjects:Object.fromEntries(Object.entries(sample.subjects).map(([name,{rows,...summary}])=>[name,summary]))};
 }),individual:outcomes.filter(x=>x.person).map(({key,label,date,termId,person})=>({key,label,date,termId,...person}))};
}
