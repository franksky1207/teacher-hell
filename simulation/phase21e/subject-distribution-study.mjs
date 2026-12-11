/** Isolated numerical prototype. No runtime calendar or official result is written. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PROGRAMMES} from '../../src/academics/admissions.js';
import {keyedRandom} from './admission-policy.mjs';

const widths=JSON.parse(readFileSync(new URL('./ceec-111-115.json',import.meta.url),'utf8'));
const gsatWidths=Object.fromEntries(widths.subjects.map((s,i)=>[s,widths.normalizedMean[i]/4]));
export const SUBJECT_MAP=Object.freeze({'數學甲':'數學A','數學乙':'數學B','歷史':'歷史','地理':'地理','公民與社會':'公民','物理':'物理','化學':'化學','生物':'生物'});
const templates={1:[['國文',1],['英文',1],['歷史',2],['地理',1]],2:[['英文',1],['數學甲',2],['物理',2],['化學',1]],3:[['國文',1],['英文',1],['數學乙',2],['公民與社會',1]],8:[['英文',1],['數學甲',1],['化學',2],['生物',2]]};
export const programmePolicy=PROGRAMMES.map(p=>{const t=Number(p.id.at(-1));return {...p,assess:templates[p.group]??null,registrationFloor:((p.group===8?[140,156,172]:[72,100,132])[t]??null),excluded:templates[p.group]?null:p.kind==='technical'?'separate-technical-channel':'official-skills-exam-unrepresented'};});
const programmes=new Map(programmePolicy.map(p=>[p.id,p]));
const band=n=>Number.isFinite(n)&&n>=0&&n<=100;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function to60(raw,width){return band(raw)&&Number.isFinite(width)&&width>0?(raw===0?0:Math.min(60,Math.max(1,Math.ceil(raw/width-1e-10)))):null;}
function verified(p){const e=p.eligibility,school=e?.secondarySchool;
 return e?.educationEligibility==='high-school-diploma'&&school?.graduated===true||
  e?.educationEligibility==='equivalent-full-study-transcript'&&school?.graduated===false&&new Set(school?.transcriptTermIds??[]).size===6;}
const medical=(p,c)=>c.group!==8||p.listening?.published===true&&['A','B'].includes(p.listening.level);
function preferences(p,policy){
 const programmes=new Map(policy.map(c=>[c.id,c]));
 const ids=p.subject.distributionProgrammeIds??p.distributionProgrammeIds;
 if(Array.isArray(ids))return [...new Set(ids)].map(id=>programmes.get(id)).filter(Boolean);
 const priority=[p.group,p.secondaryGroup];
 return policy.filter(c=>c.kind==='university'&&priority.includes(c.group)).sort((a,b)=>
  priority.indexOf(a.group)-priority.indexOf(b.group)||Math.abs(a.threshold-p.gsat.score)-Math.abs(b.threshold-p.gsat.score)||cmp(a.id,b.id));
}
export function capability(p,s){
 const school=p.academicSubjects??{};
 const rows=Object.values(school).filter(r=>[r.state,r.participation,r.attendance].every(band));
 const H=p.subjectStudyH??(rows.length?mean(rows.map(r=>mean([r.state,r.participation,r.attendance]))):null);
 const M=school[SUBJECT_MAP[s]]?.mastery;
 return [M,H,p.preparation].every(band) ? .65*M+.20*p.preparation+.15*H:null;
}
export function exam(seed,p,names,options={}){
 const records={};
 for(const s of new Set(names)){
  if(!Object.hasOwn(SUBJECT_MAP,s))continue;
  if(p.subject?.absentSubjects?.includes(s)){records[s]={raw:0,grade:0,status:'absent-registered'};continue;}
  const {center=55,slope=1.2,width=()=>1.5}=options;
  const B=capability(p,s);
  if(B===null)continue;
  const epsilon=keyedRandom(seed,'july-subject-v1',p.personId,s).uniform(-5,5);
  const raw=Math.max(0,Math.min(100,Math.round(100*(center+slope*(B-75)+epsilon))/100));
  const grade=options.subjectGrade?options.subjectGrade(raw,s):to60(raw,width(s));
  records[s]={raw,grade,status:'present'};
 }
 return records;
}
function assess(p,c,marks,gsatGrade){
 const vector=c.assess.map(([s,w])=>{const m=marks[s],raw=m?.raw??p.gsat.subjectPerformance?.[s];
  return {s,w,raw,grade:m?.grade??(Object.hasOwn(SUBJECT_MAP,s)?null:gsatGrade(raw,s))};});
 if(vector.some(x=>x.grade===null)||(c.registrationFloor!=null&&vector.reduce((n,x)=>n+x.grade,0)<=c.registrationFloor))return null;
 return {id:c.id,score:vector.reduce((n,x)=>n+x.w*x.grade,0),vector};
}
const ordered=(a,b)=>b.offer.score-a.offer.score||
 cmp(a.offer.vector.map(x=>String(60-x.grade).padStart(2,'0')).join(''),b.offer.vector.map(x=>String(60-x.grade).padStart(2,'0')).join(''))||
 cmp(a.offer.vector.map(x=>String(10000-Math.round(x.raw*100)).padStart(5,'0')).join(''),b.offer.vector.map(x=>String(10000-Math.round(x.raw*100)).padStart(5,'0')).join(''))||
 a.tie-b.tie||cmp(a.id,b.id);
export function simulateDistribution(cohorts,options={}){
 const policy=options.programmes??programmePolicy, gsatGrade=options.gsatGrade??((raw,s)=>to60(raw,(options.gsatWidth??(s=>gsatWidths[s]))(s)));
 const programmes=new Map(policy.map(c=>[c.id,c]));
 const totals={},all=[];
 for(const {seed,students} of cohorts){
  const entries=[],q=[],held=new Map(),counts={};
  for(const p of [...students].sort((a,b)=>cmp(a.personId,b.personId))){
   if(entries.some(e=>e.id===p.personId))throw Error('duplicate cohort student');
   const prior=p.placement?.source==='confirmed-offer'?p.placement:null;
   const e={id:p.personId,band:p.band??null,basis:verified(p)?p.eligibility.educationEligibility:null,prior,juneRegistered:p.subject?.registered===true,julyExam:null,outcome:null,optionIds:[],confirmation:null};entries.push(e);
   e.outcome=p.graduationFlow==='employment'?'employment':prior&&p.confirmed&&e.basis&&p.eligibility.admission?.routeEligibility==='confirmed'?'earlier-confirmed':!e.basis||p.confirmed?'eligibility-undetermined':null;
   if(e.outcome||!e.juneRegistered)continue;
   if(p.intent!=='university'||!p.gsat?.published||!p.gsat?.registered){e.distributionReason='route-ineligible';continue;}
   const candidates=preferences(p,policy);
   const choices=candidates.filter(c=>c.assess&&medical(p,c)&&(!options.prequalify||options.prequalify(p,c)));
   if(options.diagnostics){
    e.choiceEvidence=Array.isArray(p.subject.distributionProgrammeIds??p.distributionProgrammeIds)?'snapshot-choice':'research-proxy-intent';
    e.preferenceDiagnostics=candidates.map(c=>({id:c.id,route:c.researchRoute??null,blocked:c.excluded??(!medical(p,c)?'existing-medical-listening':options.prequalify&&!options.prequalify(p,c)?'gsat15-or-listening-gate':null),valid:choices.includes(c)}));
   }
   if(!choices.length){e.distributionReason=options.prequalify?'no-choice-passed-verified-criteria':'unsupported-programme-or-missing-medical-qualification';continue;}
   const names=p.subject.registeredSubjects??choices.flatMap(c=>c.assess.map(([s])=>s).filter(s=>Object.hasOwn(SUBJECT_MAP,s)));
   if(options.diagnostics)e.examEvidence=Array.isArray(p.subject.registeredSubjects)?'snapshot-registered-subjects':'research-proxy-subjects';
   e.julyExam=exam(seed,p,names,options);
   const offers=choices.map(c=>assess(p,c,e.julyExam,gsatGrade)).filter(Boolean);e.optionIds=offers.map(x=>x.id);
   if(!offers.length){e.distributionReason='incomplete-scores-or-registration-floor';continue;}
   q.push({id:p.personId,e,offers,i:0});
  }
  for(let i=0;i<q.length;i++){
   const state=q[i],offer=state.offers[state.i++];if(!offer)continue;
   const pool=held.get(offer.id)??[];
   pool.push({...state,state,offer,tie:keyedRandom(seed,'august-complete-tie',state.id,offer.id).nextUint32()});pool.sort(ordered);
   if(pool.length>programmes.get(offer.id).capacity)q.push(pool.pop().state);
   held.set(offer.id,pool);
  }
  for(const pool of held.values())for(const {e,offer} of pool){e.outcome='distribution-admitted';e.confirmation={programmeId:offer.id,route:'exam-distribution',weightedTotal:offer.score};}
  for(const e of entries){
   const p=students.find(p=>p.personId===e.id);
   if(!e.outcome){
    if(e.basis==='high-school-diploma'&&p.placement?.source==='guaranteed-continuation'&&programmePolicy.some(c=>c.id===p.placement.programmeId&&c.group!==8&&!(c.group>=4&&c.group<=7))){e.outcome='internal-protection';e.protectionProgramme=p.placement.programmeId;}
    else e.outcome='eligible-unplaced';
   }
   counts[e.outcome]=(counts[e.outcome]??0)+1;
   for(const [k,yes] of [['juneRegistered',e.juneRegistered],['julyReceivedScores',e.julyExam&&Object.keys(e.julyExam).length],['withValidDistributionChoices',e.optionIds.length]])if(yes)counts[k]=(counts[k]??0)+1;
  }
  for(const [k,n] of Object.entries(counts))totals[k]=(totals[k]??0)+n;
  all.push({seed,counts,entries});
 }
 return {totals,cohorts:all};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const data=JSON.parse(readFileSync(process.argv[2]??0,'utf8'));
 const output=data.cohorts?simulateDistribution(data.cohorts):Object.fromEntries(Object.entries(data).map(([k,v])=>[k,simulateDistribution(v.cohorts)]));
 if(process.argv.includes('--compact')){
  assert(!data.cohorts,'compact output requires named scenarios');
  for(const [mode,result] of Object.entries(output))for(const cohort of result.cohorts){
   const {seed,entries}=cohort, source=data[mode].cohorts.find(c=>c.seed===seed).students;
   assert.equal(entries.length,source.length);assert.equal(new Set(entries.map(e=>e.id)).size,source.length);
   cohort.gradeBands={};
   for(const e of entries){
    assert.ok(['earlier-confirmed','distribution-admitted','internal-protection','eligible-unplaced','eligibility-undetermined','employment'].includes(e.outcome));
    if(e.confirmation){
     const p=source.find(p=>p.personId===e.id);
     assert(!p.confirmed&&e.juneRegistered&&e.basis&&e.optionIds.includes(e.confirmation.programmeId));
     assert(entries.filter(x=>x.confirmation?.programmeId===e.confirmation.programmeId).length<=programmes.get(e.confirmation.programmeId).capacity);
    }
    const counts=cohort.gradeBands[e.band]??={};counts[e.outcome]=(counts[e.outcome]??0)+1;
   }
   cohort.entries=entries.filter(e=>e.outcome!=='earlier-confirmed');
  }
  console.log(JSON.stringify({programmes:programmePolicy,models:output}));
 }else console.log(JSON.stringify(output,null,2));
}
