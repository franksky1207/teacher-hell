import {firstJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
import {postCareerContinuation,postCareerPlacements} from "../academics/admissions.r-3167398ef2bdbf6b.js";
import {STABLE_ANONYMOUS_COHORT} from "../academics/learning.r-5dc4b494a07ab653.js";
import {isDirectCareer} from './phase20-rules.js';
import {PHASE20_RATING_KEY,validatePhase20RatingData} from "./phase20-rating-data.r-5dc4b494a07ab653.js";
import {projectPhase20Rating} from "./phase20-rating.r-5dc4b494a07ab653.js";
import { acceptsMissingHandling } from "./annual.r-8865a87d3cef0033.js";
import { institutionState } from "./procedures.r-8865a87d3cef0033.js";
import { planMode,THREE_YEAR } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { yearData } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { sourceReader } from "../assessment/evidence.r-5dc4b494a07ab653.js";
import { loadYear } from "../assessment/annual.r-5dc4b494a07ab653.js";
import { relationshipMetric } from "./annual.r-8865a87d3cef0033.js";
import { academicState,checkedAcademicProjection,readAcademicQualification } from "./academics.r-8865a87d3cef0033.js";
/** Read-only N7 bridge. The validated world journal remains the sole authority.
 * No saved parallel world, fabricated annual successes, or implicit host clock. */
import { rateThreeYearCareer } from "../assessment/career.r-5dc4b494a07ab653.js";
import { mean,development,CAREER_LIMITS } from '../assessment/grading.js';
import { canonicalData } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { ABILITY_NAMES } from '../player/panel.js';

const runtime=w=>w.extensions['teacher-hell/world'];
const need=(ok,message)=>{if(!ok)throw new RangeError(`CAREER: ${message}`);};
const equal=(a,b)=>canonicalData(a)===canonicalData(b);
export const careerResult=w=>firstJournalRow(w,'career-completion')??null;

/** Only reports already checked by validateAnnualObservations enter this adapter.
 * Shared records are referenced; just cohort headers and remapped rows are small projections. */
export function careerEvidence(w,{years:span=3}={}){
 need(span===3,'only three-year source evidence is supported');
 const r=runtime(w),reports=r.history.filter(h=>h.type==='annual-success').sort((a,b)=>a.data.year-b.data.year),records=new Map(),yearRefs=[],cohortRefs=[],sources=[];
 const n=w.numeric.evolution.world,registry=n.registry;
 const affiliationYear=date=>{const y=Number(date.slice(0,4));return Math.max(1,Math.min(span,y-r.plan.startYear+(date>=yearData(y).summerCamp?1:0)));};
 const put=row=>{need(!records.has(row.id),'duplicate canonical evidence ID');records.set(row.id,row);return row.id;};
 const cohorts=new Map();
 for(const h of reports){
  const d=h.data;need(d.status==='success'&&d.attemptId===h.attemptId&&d.year===d.end.year,'annual ownership differs');
  const canonical=registry.cohorts.find(c=>c.classId===d.end.classroom.id);need(canonical,'annual class lacks canonical cohort');
  const index=Math.floor((d.year-1)/3),id=`career:${w.identity.careerId}:cohort:${index+1}`;
  let cohort=cohorts.get(index);
  if(!cohort){cohort={id,kind:'cohort',provenance:'formal',playerId:w.identity.playerId,schoolId:w.identity.schoolId,years:[index*3+1,index*3+2,index*3+3],studentIds:[],importance:1,enrollmentRefs:[]};cohorts.set(index,cohort);cohortRefs.push(id);put(cohort);}
  need(canonical.startYear===r.plan.startYear+index*3,'cohort date mismatch');
  need(new Set(d.evidence.records.map(row=>row.id)).size===d.evidence.records.length,'duplicate annual evidence ID');
  const old=d.evidence.records.find(row=>row.kind==='cohort');
  for(const studentId of old.studentIds)if(!cohort.studentIds.includes(studentId))cohort.studentIds.push(studentId);
  for(const row of d.evidence.records){
   if(row.kind==='cohort')continue;
   if(row.kind==='enrollment')continue; // Canonical dated registry chain below replaces annual transient projection.
   put(Object.hasOwn(row,'cohortId')?{...row,cohortId:id}:row);
  }
  yearRefs.push(d.evidence.summaryRef);
  for(const source of d.evidence.sources)sources.push({...source,annualId:h.id,year:d.year});
 }
 // Every membership has a dated causal affiliation. Natural persons are never regenerated.
 for(const [index,c] of cohorts){
  const classId=reports.find(h=>Math.floor((h.data.year-1)/3)===index).data.end.classroom.id;
  for(const entry of registry.enrollments.filter(e=>e.classId===classId&&c.studentIds.includes(e.personId))){
   const fromYear=Math.max(index*3+1,affiliationYear(entry.from)),untilYear=Math.min(index*3+3,entry.until?affiliationYear(entry.until):index*3+3);
   // Registry affiliation is independently validated by the school history, including its causal basis.
   const prior=registry.enrollments.filter(e=>e.personId===entry.personId&&e.id!==entry.id&&e.from<entry.from).at(-1);
   const basisFactId=`career:enrollment-basis:${entry.id}`,id=`career:enrollment:${entry.id}`,change=entry.reason==='initial'?null:r.history.findLast(h=>h.type==='school'&&h.data.change.personId===entry.personId&&h.at.date===entry.from)?.data.change;
   const reason=entry.reason==='initial'?'initial':['repeat','return'].includes(change?.action)?change.action:'transfer';
   put({id:basisFactId,kind:'fact',provenance:'formal',playerId:w.identity.playerId,schoolId:w.identity.schoolId,year:fromYear,attemptId:reports.find(h=>h.data.year===Math.min(fromYear,reports.length))?.attemptId??w.identity.attemptId,confirmed:true,subjectIds:[entry.personId]});
   put({id,kind:'enrollment',provenance:'formal',playerId:w.identity.playerId,schoolId:w.identity.schoolId,personId:entry.personId,cohortId:c.id,fromYear,untilYear:Math.max(fromYear,untilYear),basisFactId,previousEnrollmentId:prior?`career:enrollment:${prior.id}`:null,reason});c.enrollmentRefs.push(id);
   sources.push({id,basis:'validated-school-registry',enrollmentId:entry.id,year:fromYear,status:entry.status??null,originalReason:entry.reason});
  }
 }
 // One currently effective committee finding per case. An overturned finding
 // stays in the original annual history/ending sources, but is not scored again.
 const committeeSources=sources.filter(s=>s.criterion==='competent-committee-finding'),committeeIds=new Set(committeeSources.flatMap(s=>s.historyIds)),committeeHistory=new Map(),latestCases=new Map();
 for(const h of r.history){if(committeeIds.has(h.id))committeeHistory.set(h.id,h);if(h.type==='institution'&&h.data.result?.rule)latestCases.set(h.data.result.id,h.data.result);}
 for(const source of committeeSources){
  const original=committeeHistory.get(source.historyIds[0])?.data.result;if(!original)continue;
  const latest=latestCases.get(original.id);if(latest&&(!equal(latest.decisionAt,original.decisionAt)||latest.finding!==original.finding)){
   const owner=reports.find(h=>h.id===source.annualId),summary=records.get(owner.data.evidence.summaryRef);
   records.set(summary.id,{...summary,evidenceRefs:summary.evidenceRefs.filter(id=>id!==source.id)});source.scoring='superseded-committee-finding';
  }
 }
 // New outcome kinds are narrow observations, using the existing N7 rubric.
 // Each underlying achievement has exactly one scoring owner. Final states are
 // already owned by N7 quality, so historical quality excludes the third-year endpoint.
 function observe(h,kind,key,value,source,significant=false,subjectId=w.identity.playerId){
  const summary=records.get(h.data.evidence.summaryRef),header={provenance:'formal',playerId:w.identity.playerId,schoolId:w.identity.schoolId,year:h.data.year,attemptId:h.attemptId},factId=`career:${h.id}:${key}:fact`,id=`career:${h.id}:${key}`;
  put({id:factId,kind:'fact',...header,confirmed:true,subjectIds:[...new Set([w.identity.playerId,subjectId])]});
  put({id,kind,...header,factId,cohortId:summary.cohortId,subjectId,importance:1,responsibility:1,quality:value,completion:value,accountability:value,significant});
  // Never mutate the archived annual summary or its rating.
  records.set(summary.id,{...summary,evidenceRefs:[...summary.evidenceRefs,id]});sources.push({id,factId,annualId:h.id,...source});
 }
 for(const h of reports){
  if(h.data.year<span)observe(h,'quality','historical-quality',mean(Object.values(h.data.end.states)),{criterion:'historical-six-state-endpoint',snapshotRef:h.data.end.id});
  observe(h,'continuity','legal-coverage',100*h.data.coverage.completed/h.data.coverage.slots,{criterion:'validated-legal-slot-coverage',coverageRef:h.id});
 }
 // Legal summers belong to the continuous career even though next year's
 // annual challenge opens in autumn. Compare already-saved relation witnesses;
 // score only interactions known to the player, never unobserved backstage drift.
 const knownFactIds=new Set();for(const f of r.facts)if(f.witnessIds.includes(w.identity.playerId))knownFactIds.add(f.id);
 const disclosed=new Map(r.disclosures.filter(d=>d.actorId===w.identity.playerId).map(d=>[d.factId,d.order]));
 for(const opening of r.history.filter(h=>h.type==='academic-opening')){
  const year=opening.data.annual.start.year,owner=reports.find(h=>h.data.year===year),previous=reports.find(h=>h.data.year===year-1);if(!owner||!previous)continue;
  const before=new Map(previous.data.endRelations.map(e=>[e.id,e])),after=new Map(opening.data.annual.relations.map(e=>[e.id,e])),groups=new Map();
  for(const h of r.history)if(h.order>previous.order&&h.order<opening.order&&h.type==='effect')for(const c of h.data.observed??[])if(c.target.kind==='relationship'&&after.has(c.target.id)){
   const rows=groups.get(c.target.id)??[];rows.push({h,c});groups.set(c.target.id,rows);
  }
  for(const [id,changes] of groups){
   const known=changes.filter(({h})=>h.factIds.some(id=>knownFactIds.has(id)||(disclosed.get(id)??Infinity)<=owner.order));if(!known.length)continue;
   const edge=after.get(id);let old=before.get(id)?.values;
   if(!old){old={...edge.values};for(const {c} of [...changes].reverse())old[c.code]=c.before;}
   const subject=edge.fromId===w.identity.playerId?edge.toId:edge.fromId;
   observe(owner,'relationship',`summer:${id}`,relationshipMetric(old,edge.values),{criterion:'observed-directed-relationship',nature:'recorded-directed-perception',direction:{fromId:edge.fromId,toId:edge.toId},historyIds:[...new Set(known.map(({h})=>h.id))],openingRef:opening.id,previousAnnualRef:previous.id},false,subject);
  }
 }
 // Protected activity cohesion outcomes are distinct from academic marks,
 // classroom order/cooperation, and committee handling. Delta is an actual N6 clamp.
 const activityOps=new Set(r.history.filter(h=>h.type==='campus'&&h.data.slot.activityIds.length).map(h=>h.operationId)),effectsByOperation=new Map();
 for(const h of r.history)if(h.type==='effect'&&activityOps.has(h.operationId)){const rows=effectsByOperation.get(h.operationId)??[];rows.push(...(h.data.observed??[]).filter(c=>c.target.kind==='classroom'&&c.code==='6-3'));effectsByOperation.set(h.operationId,rows);}
 for(const h of r.history)if(h.type==='campus'&&h.data.slot.activityIds.length){
  const owner=reports.find(report=>report.order>h.order);
  if(!owner||h.order>owner.order)continue;
  const changes=(effectsByOperation.get(h.operationId)??[]).filter(c=>c.target.kind==='classroom'&&c.code==='6-3');
  if(changes.length)observe(owner,'contribution',`activity:${h.id}`,mean(changes.map(c=>development(c.before,c.after))),{criterion:'protected-activity-cohesion-result',historyIds:[h.id],eventIds:h.data.operations.filter(o=>o.type==='open-event').map(o=>o.event.id)});
 }
 return {version:1,yearRefs,cohortRefs,records,sources,source:{provenance:'formal',resolve:id=>records.get(id)}};
}

/** Fixed prose fragments compose only already-established observations. Not an event engine. */
export function composeCareerEnding({rating,start,end,events=[],opinions=[],relationships=[],unresolved=[],years=3}){
 const fragments=[{layer:'objective',text:'三個學年的正式紀錄在這裡合攏；未結的事情沒有因此消失。',refs:[start.id,end.id]}];
 const growing=ABILITY_NAMES.filter(n=>end.abilities[n]>start.abilities[n]);
 if(growing.length)fragments.push({layer:'objective',text:`與生涯起點相比，${growing.join('、')}有所成長。`,refs:[start.id,end.id]});
 if(end.states.精神<35||end.states.掌控<30)fragments.push({layer:'objective',text:'從最後的掌控與精神紀錄，也看得出這段工作的消耗。',refs:[end.id]});
 if(growing.length&&end.states.聲望<40)fragments.push({layer:'objective',text:'能力的累積，沒有換來同樣高的聲望。',refs:[start.id,end.id]});
 for(const e of events.slice(0,10))fragments.push({layer:'known-fact',text:e.description,refs:[e.id]});
 for(const o of opinions.slice(0,10))fragments.push({layer:'subjective-known',text:o.statement,personId:o.sourceId,refs:[o.id,o.versionId]});
 for(const rel of relationships.slice(0,10))fragments.push({layer:'recorded-perception',text:`${rel.name}與教師之間留下${rel.quality>=70?'偏向支持':rel.quality<40?'緊張':'複雜'}的關係紀錄；這不是對事實的裁決。`,personId:rel.personId,refs:[rel.ref]});
 if(unresolved.length)fragments.push({layer:'known-unresolved',text:`仍有${unresolved.length}件已知事項未結，總評不替它們寫下結果。`,refs:unresolved.map(x=>x.id)});
 return {version:1,fragments,text:fragments.map(f=>f.text).join('\n'),grade:rating.grade};
}

export const compileThreeYearCareerCompletion=w=>isDirectCareer(w)?completeDirect(w):compileCompletion(w);
const ARCHIVED_DIRECT_ENDING='已完成三年導師任期，六學期與結屆紀錄已封存；尚未計算三年總評。';
const PROJECTED_DIRECT_ENDING='已完成三年導師任期，六學期與結屆紀錄已封存。';
function completeDirect(w,academicProof){
 const h=runtime(w).history,registry=w.numeric.evolution.world.registry;
 const reports=h.filter(x=>x.type==='annual-success'),reviews=h.filter(x=>x.type==='semester-review');
 const archive=h.find(x=>x.type==='cohort-completion'),terminal=w.extensions[PHASE20_RATING_KEY]?.terminal;
 need(!careerResult(w)&&w.position.date==='2029-06-29'&&reports.length===3&&
   reports.every((row,i)=>row.data.year===i+1&&row.data.evidence===null)&&reviews.length===6&&
   reviews.every(row=>h.some(read=>read.type==='semester-review-read'&&read.data.reviewId===row.id)),
   'direct completion requires all six reviewed terms');
 need(h.filter(x=>x.type==='aftercare-week-summary').length===4&&
   h.filter(x=>x.type==='p-career-complete'&&x.data.storyId?.startsWith('P6-')).length===4,'direct completion requires four completed P6 weeks');
 need(archive&&terminal?.classId===archive.data.classId&&registry.homeClassId===archive.data.classId&&
   w.numeric.evolution.world.classroom.studentIds.length===0,'direct completion lacks the original class archive');
 const academic=checkedAcademicProjection(w,academicProof)??academicState(w),seniorSpring=academic.terms[`${academic.entrance?.cohort+3}:spring`];
 // The enrolled academic contract is journaled at term opening. Preserve
 // old terminal receipts on replay; new careers use the revised eligibility.
 const continuation=seniorSpring?.anonymousPolicy===STABLE_ANONYMOUS_COHORT?
  postCareerContinuation(academic,archive.data.outcomes):null;
 const placement=continuation?.placements??postCareerPlacements(academic.entrance,archive.data.outcomes.filter(o=>o.qualification.eligible).map(o=>o.personId));
 const summary=ARCHIVED_DIRECT_ENDING;
 return {version:2,careerId:w.identity.careerId,years:3,mode:THREE_YEAR,at:structuredClone(w.position),
   ...(placement?{postCareerPlacements:placement}:{}),...(continuation?{postCareerEligibility:continuation.eligibility}:{}),annualIds:reports.map(row=>row.id),rating:{status:'pending',grade:null,score:null},cohorts:[{classId:archive.data.classId,
    qualificationRef:archive.id,qualification:cohortQualification(w,archive.data.outcomes.map(row=>row.personId),archive,null,reports.at(-1).id)}],
   reviewIds:reviews.map(row=>row.id),states:structuredClone(terminal.states),abilities:Object.fromEntries(ABILITY_NAMES.map(k=>{
    const start=w.extensions['teacher-hell/semester-reviews'].abilities[k],end=terminal.abilities[k];return [k,{start,end,delta:end-start}];
   })),people:[],events:[],opinions:[],unresolved:[],ending:{version:1,fragments:[{layer:'objective',text:summary,refs:[archive.id]}],text:summary,grade:null}};
}

function compileCompletion(w){
 const span=3;
 const r=runtime(w);need(!careerResult(w),'already completed');
 const reports=r.history.filter(h=>h.type==='annual-success').sort((a,b)=>a.data.year-b.data.year);
 need(w.position.serviceYear===span&&reports.length===span&&reports.every((h,i)=>h.data.year===i+1&&h.data.status==='success'),'three legal successful years required');
 need(planMode(r.plan)===THREE_YEAR,'three-year career mode required');
 need(!r.history.some(h=>h.type==='annual-failure'&&h.data.year===span),'failed final year');
 const evidence=careerEvidence(w),rating=rateThreeYearCareer({yearRefs:evidence.yearRefs,cohortRefs:evidence.cohortRefs},evidence.source);
 need(acceptsMissingHandling(rating),'formal N7 evidence is insufficient');
 const first=reports[0].data.evidence.records.find(x=>x.id===evidence.records.get(evidence.yearRefs[0]).startRef),end=reports[span-1].data.end;
 const known=new Set(r.disclosures.filter(d=>d.actorId===w.identity.playerId).map(d=>d.factId));
 const visible=f=>known.has(f.id)||f.witnessIds.includes(w.identity.playerId);
 const important=new Map();
 for(const h of r.history)if(h.type==='semester-review')for(const event of h.data.events){const old=important.get(event.eventId);if(!old||event.score>old.score)important.set(event.eventId,event);}
 const representatives=[...new Set([...important.values()].sort((a,b)=>(b.score??0)-(a.score??0)||String(a.eventId).localeCompare(String(b.eventId))).flatMap(e=>e.factIds))];
 const wantedFacts=new Set(representatives),facts=new Map(),knownEvents=new Set();
 for(const f of r.facts){if(wantedFacts.has(f.id))facts.set(f.id,f);if(visible(f))knownEvents.add(f.eventId);}
 const events=representatives.map(id=>facts.get(id)).filter(f=>f&&visible(f)).slice(0,10).map(f=>({id:f.id,eventId:f.eventId,description:f.description,subjectIds:[...f.subjectIds],at:structuredClone(f.occurredAt)}));
 const opinions=[];
 for(let i=r.knowledge.length-1;i>=0&&opinions.length<10;i--){const k=r.knowledge[i];if(k.actorId!==w.identity.playerId)continue;const c=r.claims.find(c=>c.id===k.claimId&&c.versionId===k.versionId);if(c)opinions.unshift({id:c.id,versionId:c.versionId,statement:c.statement,sourceId:c.sourceId});}
 // One stable person may retain contrasting observations over time; never expose raw NPC fields.
 const relationships=evidence.sources.filter(s=>s.criterion==='observed-directed-relationship'&&s.direction.fromId!==w.identity.playerId).map(s=>{const row=evidence.records.get(s.id);return {personId:row.subjectId,name:w.numeric.evolution.world.registry.profiles[row.subjectId]?.displayName??row.subjectId,ref:s.id,quality:row.quality};});
 const selected=[...relationships.filter(x=>x.quality>=70).slice(-5),...relationships.filter(x=>x.quality<40).slice(-5)];
 const states=new Map(r.history.filter(h=>h.type==='story').map(h=>[h.eventId,h]));
 const unresolved=[...states.values()].filter(h=>h.data.state.mode!=='ended'&&knownEvents.has(h.eventId)).map(h=>({id:h.id,eventId:h.eventId}));
 if(span===3){
  const institution=institutionState(w);
  const addPending=(entry,kind)=>{
   const source=r.history.findLast(h=>h.type==='institution'&&h.data.result?.id===entry.id);
   if(source)unresolved.push({id:source.id,[kind+'Id']:entry.id});
  };
  for(const c of institution.cases){const origin=r.facts.find(f=>f.id===c.originFactId);if(c.status!=='closed'&&origin&&visible(origin))addPending(c,'case');}
  for(const d of institution.duties)if(d.holderId===w.identity.playerId&&!d.endedAt&&['active','pending-resolution'].includes(d.status))addPending(d,'duty');
 }
 const academic=academicState(w);
 const ending=composeCareerEnding({rating,start:first,end,events,opinions,relationships:selected,unresolved,years:span});
 if(span===3){
  const archive=r.history.find(h=>h.type==='cohort-completion'&&h.data.classId===first.classroom.id);
  need(archive&&archive.data.outcomes.length>0,'three-year qualification archive required');
  const n=w.numeric.evolution.world,registry=n.registry;
  need(r.plan.validation==='fixed-calendar-v2'&&registry.cohorts.length===1&&registry.cohorts[0].classId===first.classroom.id&&n.classroom.id===first.classroom.id&&n.classroom.studentIds.length===0,'three-year original class must be archived without replacement');
  need(registry.academicYear===r.plan.startYear+2&&registry.assignments.some(a=>a.personId===w.identity.playerId&&a.roleId===9&&a.classId===first.classroom.id&&a.until===w.position.date),'three-year duty must end on its real completion date');
  need(!registry.enrollments.some(e=>e.classId===first.classroom.id&&e.until===null),'original class still contains active enrollments');
  const graduated=archive.data.outcomes.filter(o=>o.qualification.eligible).length,delayed=archive.data.outcomes.length-graduated;
  ending.fragments.push({layer:'objective',text:archive.data.outcomes.some(o=>o.qualification.version===2)?`本屆實際結屆學生中，${graduated}人符合畢業資格，${archive.data.outcomes.filter(o=>o.qualification.certificateEligible).length}人符合修業證明資格，${archive.data.outcomes.filter(o=>!o.qualification.eligible&&!o.qualification.certificateEligible).length}人尚未完成證書資格；未自動判定為延修。`:`本屆實際結屆學生中，${graduated}人符合畢業資格，${delayed}人依學籍制度延修。`,refs:[archive.id]},{layer:'objective',text:rating.status==='rated'?`三年正式總評為${rating.grade}，原始總分${rating.score}。`:'已完成三年任期；處理表現證據不足，未計總評。',refs:reports.map(h=>h.id)});
  ending.text=ending.fragments.map(f=>f.text).join('\n');
  if(rating.details)rating.details.scale={years:3,cohorts:1,qualityObservations:2,weights:{...CAREER_LIMITS}};
 }
 return {version:1,careerId:w.identity.careerId,years:span,...(span===3?{mode:THREE_YEAR}:{}),at:structuredClone(w.position),annualIds:reports.map(h=>h.id),rating,
  cohorts:evidence.cohortRefs.map(id=>{const c=evidence.records.get(id),years=reports.filter(h=>c.years.includes(h.data.year)),archive=r.history.find(h=>h.type==='cohort-completion'&&h.data.classId===years[0].data.end.classroom.id);return {id,years:c.years,students:c.studentIds.length,classId:years[0].data.end.classroom.id,annualIds:years.map(h=>h.id),qualificationRef:archive?.id??null,qualification:cohortQualification(w,c.studentIds,archive,academic,years.at(-1).id)};}),
  abilities:Object.fromEntries(ABILITY_NAMES.map(n=>[n,{start:first.abilities[n],end:end.abilities[n],delta:end.abilities[n]-first.abilities[n]}])),states:structuredClone(end.states),
  people:selected.map(({quality,...p})=>p),events,opinions,unresolved,ending};
}
export function validateCareerCompletion(w,academicProof){
 const r=runtime(w),entries=r.history.filter(h=>h.type==='career-completion'),requests=r.commits.filter(c=>JSON.parse(c.request).operations?.some(o=>o.type==='settle-school-year'&&r.history.some(h=>h.type==='annual-success'&&h.data.year===3&&h.operationId===c.id)));
 need(entries.length<=1&&entries.length===requests.length,'missing or repeated completion');
 if(!entries.length)return;
 const h=entries[0],owner=requests[0],request=JSON.parse(owner.request);
 need(owner.id===h.operationId&&owner.attemptId===h.attemptId&&request.operations.length===1&&request.actorId===w.identity.playerId,'completion ownership differs');
 { // Every accepted completion belongs to the same final three-year settlement.
  const own=r.history.filter(s=>s.operationId===h.operationId&&s.attemptId===h.attemptId),annual=own.filter(s=>s.type==='annual-success'),archives=own.filter(s=>s.type==='cohort-completion');
  need(request.operations[0].type==='settle-school-year'&&annual.length===1&&annual[0].data.year===3&&archives.length===1&&annual[0].order<archives[0].order&&archives[0].order<h.order&&own.at(-1)===h,'three-year terminal must be the same ordered annual/cohort/completion transaction');
  need(own[0]===annual[0]&&equal(h.at,annual[0].at)&&equal(h.at,archives[0].at),'three-year completion changed its boundary');
  need(!own.some(s=>s.type==='school'&&['school-year','school-cohort'].includes(s.data.change.type)),'three-year terminal cannot advance or replace the class');
 }

 const before={...w,extensions:{...w.extensions,'teacher-hell/world':{...r,history:r.history.slice(0,h.order-1)}}};
 need(equal(isDirectCareer(before)?completeDirect(before,academicProof):compileCompletion(before),h.data),'saved N7 completion or ending changed');
 need(!r.history.some(e=>e.order>h.order),'completed career is frozen');
}
export function readCareerCompletion(w){
 const h=careerResult(w);if(!h)return null;
 const {details,...rating}=h.data.rating;
 const result={id:h.id,...structuredClone({...h.data,rating})};
 if(!isDirectCareer(w))return result;
 // The 20-E receipt remains immutable (including pre-20-F v3 completions).
 // The 20-F read model derives scores only from the original archive inputs.
 const archive=h.data.cohorts[0];
 const data=validatePhase20RatingData(w.extensions[PHASE20_RATING_KEY],w.identity.careerId,archive.classId,w);
 const ratingBreakdown=projectPhase20Rating(data);
 // Project the current ending copy without rewriting the historical receipt.
 const fragments=result.ending.fragments.map(fragment=>fragment.text===ARCHIVED_DIRECT_ENDING
  ?{...fragment,text:PROJECTED_DIRECT_ENDING}:fragment);
 const ending={...result.ending,grade:ratingBreakdown.grade,fragments,text:fragments.map(f=>f.text).join('\n')};
 return {...result,ending,rating:{status:ratingBreakdown.status,grade:ratingBreakdown.grade,score:ratingBreakdown.score},ratingBreakdown};
}

function cohortQualification(w,studentIds,archive,academic,lastAnnualId){
 if(archive)return {status:'archived',eligible:archive.data.outcomes.filter(o=>o.qualification.eligible).length,notYetEligible:archive.data.outcomes.filter(o=>!o.qualification.eligible).length,sourceRef:archive.id};
 const recorded=new Set(Object.values(academic.terms).flatMap(t=>(t.results??[]).map(r=>r.id)));
 if(!studentIds.every(id=>recorded.has(id)))return {status:'unavailable',eligible:null,notYetEligible:null,sourceRef:lastAnnualId};
 const rows=studentIds.map(id=>readAcademicQualification(w,id,academic));
 return {status:'current-qualification',eligible:rows.filter(q=>q.eligible).length,notYetEligible:rows.filter(q=>!q.eligible).length,sourceRef:lastAnnualId};
}
