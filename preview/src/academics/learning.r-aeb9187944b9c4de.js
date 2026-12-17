/** Academic state is independent of the 48 personality/state fields. */
import {COMPLETE_RECORDS,completeSubjects,validMark} from "./complete-records.r-5dc4b494a07ab653.js";
import { assessmentPolicy,isSeniorTerm } from './policy.js';
import { need,score,semesterScore,creditResult,rulesFor,curriculum,ranks,academicSubjects,subjectFamily } from './rules.js';
import {MAIN_SUBJECT_EXAMS, NON_PAPER_COURSEWORK, mainExamCourses, mainExamAggregate} from "./exam-subjects.r-aeb9187944b9c4de.js";
export const GENERAL_HIGH_SCHOOL_PATHS='general-high-school-paths-v1';
export const FIXED_ANONYMOUS_TERM='fixed-anonymous-term-v1';
export const STABLE_ANONYMOUS_COHORT='stable-anonymous-cohort-v1';
export const emptyAcademics=(version=2)=>{need([1,2].includes(version),'academic state version');return {...version===2?{version:2}:{},students:{},terms:{},influences:[],admissions:[]};};
export const INITIAL_ACADEMIC_LEVEL='school-opening-level-45-95-v1';
export const INITIAL_ACADEMIC_KEY='teacher-hell/academic-initial-level';
export const MASTERY_PAPER='mastery-paper-v1';
const jitter=(rng,width)=>(rng.next()+rng.next()-1)*width;
export function createLearner(rng,version=2,paths=null,initialLevel=null){
 need(initialLevel===null||version===2&&initialLevel===INITIAL_ACADEMIC_LEVEL,'initial academic level policy');
 const low=initialLevel===INITIAL_ACADEMIC_LEVEL?45:35,high=low+50;
 const level=version===2?(rng.uniform(low,high)+rng.uniform(low,high)+rng.uniform(low,high))/3:rng.uniform(low,high);const learner={subjects:Object.fromEntries((version===2?academicSubjects():['國文','英文','數學','數學A','數學B','地理','歷史','物理','化學','公民','生物','地球科學','專題選修','體育','藝術','生活科技','校訂選修','選修探索']).map(s=>{const baseline=score(level+jitter(rng,22));return [s,{baseline,...version===2?{mastery:baseline}:{},state:score(65+jitter(rng,15)),participation:score(65+jitter(rng,15)),attendance:100}];})),status:'general',track:'undecided',aspiration:(paths===GENERAL_HIGH_SCHOOL_PATHS?['university','university','technical']:['university','work','technical'])[rng.integer(0,2)]};if(version===2)for(const [name,subject] of Object.entries(learner.subjects)){const parent=learner.subjects[subjectFamily(name)];if(parent&&parent!==subject){subject.baseline=score(parent.baseline+jitter(rng,6));subject.mastery=subject.baseline;}}return learner;}
export function academicMark(learner,subject,difficulty,rng,ordinary=false,paperPolicy=null){const s=learner.subjects[subject];need(s,'unknown academic subject');if(s.mastery!==undefined)return score((ordinary?s.mastery*.45+s.participation*.35+s.attendance*.2:s.mastery-(paperPolicy===MASTERY_PAPER?difficulty*(1.5-s.mastery/100):difficulty))+(s.state-65)*.18+jitter(rng,ordinary?2:6));return score(s.baseline+(s.state-65)*.18+(ordinary?(s.participation-65)*.08-(100-s.attendance)*.25: -difficulty)+jitter(rng,ordinary?2:6));}
export function openTerm(state,input,rng){
 const {termId,year,grade,roster,classes,offered,anonymousPolicy,paths,initialLevel,completeRecords}=input;
 need(completeRecords===undefined||completeRecords===COMPLETE_RECORDS&&state.version===2,'unknown exam completeness policy');
 need((initialLevel??null)===(state.initialLevel??null)||!Object.keys(state.terms).length&&state.version===2&&initialLevel===INITIAL_ACADEMIC_LEVEL,'academic initial level cannot change across terms');
 if(initialLevel)state.initialLevel=initialLevel;
 need(paths===undefined&&!state.paths||state.version===2&&paths===GENERAL_HIGH_SCHOOL_PATHS&&(state.paths===paths||!Object.keys(state.terms).length),'academic paths policy');
 if(paths)state.paths=paths;
 need(anonymousPolicy===undefined||[FIXED_ANONYMOUS_TERM,STABLE_ANONYMOUS_COHORT].includes(anonymousPolicy)&&state.version===2,'unknown anonymous class policy');if(input.assessmentPolicy)need(grade===3&&termId.endsWith(':spring')&&input.assessmentWindow?.assessmentPolicy===input.assessmentPolicy,'term policy grade/semester');need(!state.terms[termId]&&roster.length>0,'term exists or empty roster');
 for(const e of roster){if(!state.students[e.personId])state.students[e.personId]=createLearner(rng,state.version??1,state.paths,state.initialLevel??null);for(const subject of Object.values(state.students[e.personId].subjects)){subject.attendance=100;delete subject.absence;}}
 const rows=roster.map(e=>({id:e.personId,enrollmentId:e.id,classId:e.classId,courses:curriculum(grade,state.students[e.personId].track,offered,input.teaching??null,state.version??1,termId.endsWith('spring')?'spring':'autumn')}));
 const stable=anonymousPolicy===STABLE_ANONYMOUS_COHORT;
 if(stable)state.anonymousStudents??={};
 const light=[];for(const c of classes)if(!roster.some(e=>e.classId===c.id))for(let i=0;i<c.size;i++){
  // Preserve the existing academic RNG footprint at term opening. Reuse the
  // prior learner instead of using this year's generated replacement.
  const generated=createLearner(rng,state.version??1,state.paths,state.initialLevel??null);
  const id=stable?`rank:cohort:${year-grade+1}:${c.id}:${i}`:`rank:${termId}:${c.id}:${i}`;
  const peer=stable?(state.anonymousStudents[id]??={subjects:generated.subjects}):generated;
  if(stable&&state.anonymousWithdrawn?.[id])continue;
  light.push({id,classId:c.id,...(!stable?{learner:peer}:{}),courses:curriculum(grade,'undecided',offered,input.teaching??null,state.version??1,termId.endsWith('spring')?'spring':'autumn')});
 }
 state.terms[termId]={termId,year,grade,...(anonymousPolicy?{peerExamCourses:light[0]?.courses??[]}:{}),...(completeRecords?{completeRecords}:{}),...(anonymousPolicy?{anonymousPolicy}:{}),...(input.assessmentPolicy?{assessmentPolicy:assessmentPolicy(input.assessmentPolicy).id,assessmentWindow:structuredClone(input.assessmentWindow)}:{}),ruleId:rulesFor(year,state.version??1).id,rows,light,assessments:[],closed:false};return {studentIds:rows.map(r=>r.id),lightCount:light.length};
}
const learnerFor=(state,row)=>state.students[row.id]??row.learner??state.anonymousStudents?.[row.id];
export function assess(state,input,rng){
 const t=state.terms[input.termId];need(t&&!t.closed&&assessmentPolicy(t.assessmentPolicy??null).rounds.includes(input.round),'assessment term/round');need(!t.assessments.some(a=>a.round===input.round),'assessment already recorded');
 const rows=t.rows.filter(row=>input.activeIds.includes(row.id));
 if(t.completeRecords)need(rows.length===input.activeIds.length&&new Set(input.activeIds).size===rows.length,'assessment roster is not complete');
 const main=input.examScope===MAIN_SUBJECT_EXAMS;
 need(input.examScope===undefined||main&&state.version===2&&input.round!==0,'invalid written exam policy');
 const all=[...rows,...t.light],courseOf=main?row=>mainExamCourses(row.courses):row=>row.courses;
 const subjects=[...new Set(all.flatMap(r=>courseOf(r).map(c=>c.subject)))].sort();
 const difficulty=Object.fromEntries(subjects.map(s=>[s,input.round===0?0:score(10+jitter(rng,8))-10]));
 // Instruction continues in every course, even where there is no paper.
 if(state.version===2)for(const row of (t.anonymousPolicy===FIXED_ANONYMOUS_TERM?rows:all)){const learner=learnerFor(state,row);for(const c of row.courses){const subject=learner.subjects[c.subject];subject.mastery=score(subject.mastery+(100-subject.mastery)*.045*(subject.state/100)*(subject.participation/100)*(subject.attendance/100));}}
 const marks=all.map(row=>{
  const courses=courseOf(row),record={id:row.id,classId:row.classId,marks:Object.fromEntries(courses.map(c=>[c.subject,academicMark(learnerFor(state,row),c.subject,difficulty[c.subject],rng,input.round===0,input.paperPolicy)]))};
  if(t.completeRecords)need((main||courses.length)&&completeSubjects(record.marks,courses.map(c=>c.subject)),'incomplete official assessment subjects');
  if(main)return {...record,...mainExamAggregate(record.marks,courses)};
  record.average=score(courses.reduce((n,c)=>n+record.marks[c.subject]*c.credits,0)/courses.reduce((n,c)=>n+c.credits,0));
  return record;
 });
 const result={round:input.round,difficulty,marks};
 if(main)(t.mainExamRounds??=[]).push(input.round);
 t.assessments.push(result);return result;
}
export function closeTerm(state,input){
 const t=state.terms[input.termId],policy=assessmentPolicy(t?.assessmentPolicy??null);need(t&&!t.closed&&t.assessments.length===policy.rounds.length&&policy.rounds.every(round=>t.assessments.some(a=>a.round===round)),'exact term policy assessments required');
 if(t.completeRecords)need(Array.isArray(input.activeIds)&&new Set(input.activeIds).size===input.activeIds.length&&
  input.activeIds.every(id=>t.rows.some(row=>row.id===id)),'invalid official semester roster');
 const multi=input.courseworkPolicy===NON_PAPER_COURSEWORK;
 need(multi===!!t.mainExamRounds?.length,'semester coursework policy must match written assessments');
 const byRound=policy.rounds.map(round=>new Map(t.assessments.find(a=>a.round===round).marks.map(m=>[m.id,m])));
 const result=[];for(const row of [...t.rows,...t.light]){
  if(state.students[row.id]&&input.activeIds&&!input.activeIds.includes(row.id))continue;
  const sets=byRound.map(index=>index.get(row.id));
  if(t.completeRecords&&(state.students[row.id]||multi))need(sets.every((set,i)=>set&&completeSubjects(set.marks,
   (t.mainExamRounds?.includes(policy.rounds[i])?mainExamCourses(row.courses):row.courses).map(c=>c.subject))),'incomplete official semester marks');
  if(sets.some(x=>!x))continue;
  const mainNames=multi?new Set(mainExamCourses(row.courses).map(c=>c.subject)):null;
  const courses=row.courses.map(c=>{
   const absence=state.students[row.id]?.subjects[c.subject]?.absence,blocked=absence&&(absence.unexcused+absence.personal-absence.exemptPersonal)*3>=absence.totalPeriods;
   const observation=multi&&!mainNames.has(c.subject)?learnerFor(state,row).subjects[c.subject]:null;
   const mark=blocked?0:observation?score(observation.mastery*.45+observation.participation*.35+observation.attendance*.2+(observation.state-65)*.18):semesterScore(sets[0].marks[c.subject],sets.slice(1).map(m=>m.marks[c.subject]),state.version??1,t.assessmentPolicy??null);
   return {...c,mark,...(isSeniorTerm(t)?{completed:false}:{}),...state.version===2?{originalMark:mark,registered:mark}:{},...creditResult(mark,c,rulesFor(t.year,state.version??1),state.students[row.id]?.status??'general',t.grade)};
  });
  const resultRow={id:row.id,classId:row.classId,courses,total:Math.round(courses.reduce((n,c)=>n+c.mark,0)*10)/10,weightedTotal:Math.round(courses.reduce((n,c)=>n+c.mark*c.credits,0)*10)/10,average:score(courses.reduce((n,c)=>n+c.mark*c.credits,0)/courses.reduce((n,c)=>n+c.credits,0)),signature:row.courses.map(c=>c.subject).sort().join('|')};if(!state.students[row.id])delete resultRow.courses;result.push(resultRow);
 }
 if(t.completeRecords)need(input.activeIds.every(id=>result.some(row=>row.id===id&&row.courses.every(c=>validMark(c.mark)))),'cannot close a partial semester');
 t.results=result;t.closed=true;if(state.version===2||isSeniorTerm(t))t.closedAt=input.date;
 // Academic history keeps marks. Only the stable cohort policy retains peer subject state separately; no NPC is created.
 for(const row of t.light){delete row.learner;delete row.courses;}
 return result;
}
// Legacy forecasts, journal and story authority keep their historical marks.
// The notebook and public grade reader opt into the uniform main-exam view.
export function publishedExamRows(term,round){
 const rows=term.assessments.find(a=>a.round===round)?.marks??[];
 if(round===0||!Array.isArray(term.peerExamCourses))return rows;
 // Term course assignments are fixed at opening (or initial roster sync).
 // Later sync changes only class/enrollment on existing rows; direction only
 // changes the learner track for future openings. Membership and class for a
 // historical exam come from the receipt rows, not the later roster.
 const coursesById=new Map(term.rows.map(row=>[row.id,row.courses]));
 return rows.map(row=>{
  const courses=mainExamCourses(coursesById.get(row.id)??term.peerExamCourses);
  const marks=Object.fromEntries(courses.map(c=>[c.subject,row.marks[c.subject]]));
  need(Object.values(marks).every(mark=>validMark(mark)),'published written exam is missing an official mark');
  return {...row,marks,...mainExamAggregate(marks,courses)};
 });
}
export function ranking(term,round='semester',activeIds=null,{published=false}={}){
 let rows=round==='semester'?(term.results??[]):(published?publishedExamRows(term,round):term.assessments.find(a=>a.round===round)?.marks??[]).map(m=>({...m,total:Math.round(Object.values(m.marks).reduce((a,b)=>a+b,0)*10)/10,average:m.average,signature:Object.keys(m.marks).sort().join('|')}));
 if(round!=='semester')rows=rows.filter(row=>Number.isFinite(row.average));
 if(activeIds)rows=rows.filter(r=>!term.rows.some(x=>x.id===r.id)||activeIds.includes(r.id));
 rows=rows.map(row=>({...row,rankingMetric:row.average}));
 const gradeGroups=new Map(),classGroups=new Map();for(const row of rows){for(const [map,key] of [[gradeGroups,'same-grade'],[classGroups,row.classId]]){const list=map.get(key)??[];list.push(row);map.set(key,list);}}
 const grades=new Map([...gradeGroups.values()].flatMap(list=>ranks(list).map(row=>[row.id,row]))),classes=new Map([...classGroups.values()].flatMap(list=>ranks(list).map(row=>[row.id,row])));
 return rows.map(row=>({...row,gradeRank:grades.get(row.id).rank,gradePopulation:grades.get(row.id).population,classRank:classes.get(row.id).rank,classPopulation:classes.get(row.id).population}));
}
