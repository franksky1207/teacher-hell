/** 21-E paired research only; no game state is changed. */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { PROGRAMMES } from '../../src/academics/admissions.js';
import { SUBJECT_MAP, capability, exam, simulateDistribution } from './subject-distribution-study.mjs';
const read=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const subjects=Object.keys(SUBJECT_MAP);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,j=Math.floor(i);return s[j]+(i-j)*(s[Math.min(j+1,s.length-1)]-s[j]);};
const summary=a=>({n:a.length,mean:mean(a),sd:Math.sqrt(mean(a.map(n=>(n-mean(a))**2))),p10:q(a,.1),p50:q(a,.5),p90:q(a,.9)});
function rank(a){
 const ar=a.map((v,i)=>({v,i})).sort((x,y)=>x.v-y.v),out=[];
 for(let i=0;i<ar.length;){let j=i+1;while(j<ar.length&&ar[j].v===ar[i].v)j++;
  for(let k=i;k<j;k++)out[ar[k].i]=(i+j-1)/2;i=j;
 }return out;
}
const corr=(x,y)=>{const a=summary(x),b=summary(y);return a.sd&&b.sd?mean(x.map((v,i)=>(v-a.mean)*(y[i]-b.mean)))/(a.sd*b.sd):null;};
export const candidates=[['A-historical',55,1.2],['B-reference-widths',55,1.2],['sensitivity-center-52',52,1.2],['sensitivity-center-58',58,1.2],['sensitivity-slope-1',55,1],['C-slope-1.35',55,1.35]];
export function prequalify(p,c){
 const req=c.requirements??{},grades=p.gsat?.subjects??{};
 return Object.entries(req.gsat15All??{}).every(([s,mark])=>Number.isFinite(grades[s])&&grades[s]>=mark)
  &&(!req.gsat15Any||Object.entries(req.gsat15Any).some(([s,mark])=>Number.isFinite(grades[s])&&grades[s]>=mark))
  &&(!req.listeningLevels||p.listening?.published===true&&req.listeningLevels.includes(p.listening.level));
}
export function configuredProgrammes(data){
 assert.deepEqual(Object.keys(data.programmes).sort(),PROGRAMMES.map(p=>p.id).sort());
 return PROGRAMMES.map(p=>{
  const row=data.programmes[p.id],enabled=row.route==='general-distribution';
  if(enabled){
   assert.equal(p.kind,'university');assert.equal(row.requiresPractical,false);
   assert.ok(row.subjects.some(s=>s.exam==='subject')&&Number.isInteger(row.minimumRegistration?.minimum),p.id);
   assert.ok(row.subjects.every(s=>s.weight>0&&['gsat','subject'].includes(s.exam)));
  }
  return {...p,researchRoute:row.route,requirements:row.requirements,excluded:enabled?null:row.route,
   assess:enabled?row.subjects.map(s=>[s.name,s.weight]):null,registrationFloor:row.minimumRegistration?.minimum??null};
 });
}
const routeOrder=['stars','application','technical','special'];
function countsFor(result){
 const count=Object.fromEntries([...routeOrder,'research-distribution','other-legal-verified','internal-protection','unresolved','employment'].map(k=>[k,0]));
 const cohorts=result.cohorts.map(({seed,entries,counts})=>{
  for(const e of entries){
   const k=e.outcome==='earlier-confirmed'?e.prior.route:e.outcome==='distribution-admitted'?'research-distribution':
    ['internal-protection','employment'].includes(e.outcome)?e.outcome:'unresolved';
   assert.ok(Object.hasOwn(count,k),k);count[k]++;
  }
  return {seed,counts,entries:entries.filter(e=>e.outcome!=='earlier-confirmed'&&e.juneRegistered),unresolved:entries.filter(e=>e.outcome==='eligible-unplaced'||e.outcome==='eligibility-undetermined'),
   qualifications:{diploma:entries.filter(e=>e.basis==='high-school-diploma').length,equivalent:entries.filter(e=>e.basis==='equivalent-full-study-transcript').length,undetermined:entries.filter(e=>!e.basis).length}};
 });
 return {routes:count,cohorts,diagnostics:result.totals};
}
export function compare(snapshot,official,config){
 assert.deepEqual(snapshot.cohorts.map(c=>c.seed),[2400189059,3768721844,3948848584,4036858004]);
 assert.ok(snapshot.cohorts.every(c=>c.students.length===40&&new Set(c.students.map(p=>p.personId)).size===40));
 const {subjectMeanNormalized,gsatMeanNormalized60}=official;
 assert.ok(subjects.every(s=>subjectMeanNormalized[s]>0));
 const gs=s=>gsatMeanNormalized60[s];
 assert.ok(['國文','英文','數學A','數學B','社會','自然'].every(s=>gs(s)>0));
 const results={};
 for(const [key,center,slope] of candidates){
  const opts={center,slope,width:key==='A-historical'?()=>1.5:s=>subjectMeanNormalized[s]};
  const rows=snapshot.cohorts.flatMap(({seed,students})=>students.map(p=>({seed,p,records:exam(seed,p,subjects,opts)})));
  const distribution=Object.fromEntries(subjects.map(s=>{
   const rs=rows.map(({seed,p,records})=>({seed,id:p.personId,B:capability(p,s),...records[s]}));assert.ok(rs.every(r=>r.status==='present'&&Number.isInteger(r.grade)));
   const ordered=[...rs].sort((a,b)=>a.B-b.B||a.seed-b.seed||a.id.localeCompare(b.id)),raw=rs.map(x=>x.raw),gs=rs.map(x=>x.grade);
   const histogram=Array(61).fill(0);gs.forEach(g=>histogram[g]++);
   return [s,{width:opts.width(s),ability:summary(rs.map(x=>x.B)),raw:summary(raw),grade:summary(gs),histogram,zero:raw.filter(x=>x===0).length,capped:raw.filter(x=>x===100).length,grade60:histogram[60],rankRho:corr(rank(rs.map(x=>x.B)),rank(raw)),
    bands:[ordered.slice(0,53),ordered.slice(53,107),ordered.slice(107)].map(g=>({n:g.length,raw:mean(g.map(x=>x.raw)),grade:mean(g.map(x=>x.grade))})),
    seeds:Object.fromEntries(snapshot.cohorts.map(({seed})=>{const x=rs.filter(r=>r.seed===seed);return [seed,{raw:summary(x.map(r=>r.raw)),gradeMean:mean(x.map(r=>r.grade))}];}))}];
  }));
  // B changes only July widths. C uses the current verified GSAT 60 scale as well.
  results[key]={center,slope,distribution};
  if(['A-historical','B-reference-widths','C-slope-1.35'].includes(key)){
   const r=simulateDistribution(snapshot.cohorts,{...opts,diagnostics:true,...key.startsWith('C-')?{gsatWidth:gs}:{}});
   results[key].placement=countsFor(r);
  }
  if(key==='C-slope-1.35'){
   const r=simulateDistribution(snapshot.cohorts,{...opts,diagnostics:true,gsatWidth:gs,programmes:configuredProgrammes(config),prequalify});
   results['D-programme-review']={center,slope,width:'same as C',placement:countsFor(r),caveat:'志向衍生研究代理；沒有正式學力核驗、選考科、分發志願或備選報名收據。分發結果僅為有條件研究輸出。'};
  }
 }
 return {models:results,seeds:snapshot.cohorts.map(c=>c.seed),n:160,gradeScale:[0,60],snapshotBase:snapshot.base,formula:'S=clamp(center+slope*(0.65*M+0.20*P+0.15*H-75)+same-key U(-5,5),0,100); round to 2 decimals before grading'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const snapshot=read('./subject60-study-snapshot.json'),ast=read('./ceec-ast-111-115.json'),gsat=read('./ceec-gsat-distribution-111-115.json'),config=read('./subject-distribution-programmes.json');
 const dictionary=(names,values)=>Object.fromEntries(names.map((s,i)=>[s,values[i]]));
 const gsatMeanNormalized60=dictionary(gsat.subjects,gsat.normalizedMean60);
 const result=compare(snapshot,{gsatMeanNormalized60,subjectMeanNormalized:dictionary(ast.subjects,ast.normalizedMean)},config);
 const direct=compare(snapshot,{gsatMeanNormalized60,subjectMeanNormalized:dictionary(ast.subjects,ast.normalizedMeanDirectOfficialCheckOnly)},config);
 result.sensitivityWithoutUnverified115={};
 for(const key of ['B-reference-widths','C-slope-1.35','D-programme-review']){
  const m=direct.models[key];result.sensitivityWithoutUnverified115[key]={distribution:m.distribution&&Object.fromEntries(Object.entries(m.distribution).map(([s,d])=>[s,{width:d.width,gradeMean:d.grade.mean}])),placement:m.placement};
 }
 result.widthStatus=ast.status;
 result.diagnostics={
  officialJulyScoreConfirmed:0, officialAugustChoiceConfirmed:0,
  registeredStudyProxy:snapshot.cohorts.flatMap(c=>c.students).filter(p=>p.subject?.registered===true).length,
  officialStandaloneBackupApplicationsEvidence:0,
  caveat:'本快照沒有正式分科採計科、成績或分發登記證據；候選試算不能冒稱正式錄取。'
 };
 const dReference=simulateDistribution(snapshot.cohorts,{width:s=>result.models['B-reference-widths'].distribution[s].width,center:55,slope:1.2,gsatWidth:s=>gsatMeanNormalized60[s],programmes:configuredProgrammes(config),prequalify,diagnostics:true});
 result.DWithReferenceFormula=countsFor(dReference);
 console.log(JSON.stringify(result));
}
