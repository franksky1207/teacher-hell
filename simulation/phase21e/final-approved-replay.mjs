/** Validate the final design against the already saved four seeds. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {SEEDS,GSAT,SUBJECT,astScale,gsatScale,scoreGsat,gsatGrade,subjectGrade} from './final-approved-model.mjs';
import {PROGRAMMES} from '../../src/academics/admissions.js';
import {policy} from './admission-policy.mjs';
import {simulateDistribution} from './subject-distribution-study.mjs';
import {configuredProgrammes,prequalify} from './subject60-followup.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
export function run(){
 const {cohorts}=read('./subject60-study-snapshot.json'), input=read('./final-approved-gsat-input.json'), reg=read('./final-approved-admission-regression.json');
 assert.deepEqual(SEEDS,cohorts.map(c=>c.seed));
 assert.deepEqual(input.order,Object.keys(GSAT));
 const changes=[], scores={};
 for(const [i,c] of cohorts.entries()){
  assert.equal(c.students.length,40);assert.equal(input.cohorts[i].seed,c.seed);
  scores[c.seed]={};
  for(const [j,p] of c.students.entries()){
   const S={},G={},old=p.gsat.subjects;
   for(const [k,s] of input.order.entries()){
    S[s]=scoreGsat(s,...input.cohorts[i].students[j][k]);
    G[s]=gsatGrade(S[s],s);
    if(G[s]!==old[s])changes.push({seed:c.seed,id:p.personId,subject:s,before:old[s],after:G[s]});
   }
   scores[c.seed][p.personId]=S;
   p.gsat={...p.gsat,subjectPerformance:S,subjects:G,score:Math.round(Object.values(S).reduce((a,b)=>a+b,0)/6)};
   const patch=reg.qualificationChanges.find(q=>q.seed===c.seed&&q.id===p.personId);
   if(patch)Object.assign(p,patch.fields);
  }
 }
 const config=read('./subject-distribution-programmes.json'), programmes=configuredProgrammes(config);
 const d=simulateDistribution(cohorts,{center:SUBJECT.center,slope:SUBJECT.slope,subjectGrade,gsatGrade:(S,s)=>gsatGrade(S,s,60),programmes,prequalify,diagnostics:true});
 const earlier={stars:0,application:0,technical:0,special:0};
 const projection=d.cohorts.map(({seed,counts,entries})=>{
  for(const e of entries)if(e.outcome==='earlier-confirmed')earlier[e.prior.route]++;
  const projected=entries.filter(e=>e.confirmation);
  for(const e of projected){
   assert.ok(e.basis&&e.juneRegistered&&e.optionIds.includes(e.confirmation.programmeId));
   assert.equal(e.prior,null);
  }
  for(const p of programmes)assert.ok(projected.filter(e=>e.confirmation.programmeId===p.id).length<=p.capacity);
  return {seed,counts,projected};
 });
 for(const k of Object.keys(earlier))assert.equal(earlier[k],reg.summary[k].final);
 assert.ok(Object.values(reg.summary.seedCounts).every(s=>s.cohortRankingSize===400));
 const compiledAdmission=Object.fromEntries(PROGRAMMES.map(c=>[c.id,policy(c,null)]));
 return {specVersion:'21e-approved-20261211',n:160,seeds:SEEDS,gsatParameters:GSAT,subjectParameters:SUBJECT,astScale,gsatScale,
  compiledAdmission,gsatGradeChanges:changes,admissionConfirmationChanges:reg.qualificationChanges.map(({seed,id})=>({seed,id})),
  earlier,distribution:d.totals,projected:projection,evidence:{verifiedOfficialJulyScores:0,verifiedOfficialAugustPreferences:0,verifiedStandaloneBackupConfirmations:0},scores};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const o=run();
 if(process.argv.includes('--scores'))console.log(JSON.stringify(o.scores));
 else{delete o.scores;console.log(JSON.stringify(o));}
}
