// Scope source substitutions to the admissions engine in this research process only.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as policy from './admission-policy.mjs';
globalThis.__admissionResearch=policy;
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'Research source anchor changed: '+a);return s.replace(a,b);};
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(!url.endsWith('/src/academics/admissions.js'))return r;
 // Retain the exact archived control; globals are set only for deliberately isolated replays.
 let s=String(r.source);
 const mode='globalThis.__admissionMode';
 for(const [a,b] of [
  ["prerequisites(p,c)&&p.gsat.score>=c.threshold);if(!c)continue;",
   `prerequisites(p,c)&&globalThis.__admissionResearch.cut(p,c,${mode},'stars'));if(!c)continue;`],
  ["passed=p.gsat.score>=c.threshold&&prerequisites(p,c);",
   `passed=globalThis.__admissionResearch.cut(p,c,${mode},'stars')&&prerequisites(p,c);`],
  ["a.status=prerequisites(p,c)&&p.gsat.score>=c.threshold?'screened':'rejected';",
   `a.status=prerequisites(p,c)&&globalThis.__admissionResearch.cut(p,c,${mode})?'screened':'rejected';`],
  ["+rng.uniform(-4,4));a.interview=scoreFor(p,l,rng);",
   `+(${mode}?globalThis.__admissionResearch.keyedRandom(e.flowSeed,'portfolio',p.personId,a.programmeId):rng).uniform(-4,4));a.interview=scoreFor(p,l,${mode}?globalThis.__admissionResearch.keyedRandom(e.flowSeed,'interview',p.personId,a.programmeId):rng);`],
  ["merit=clamp(p.gsat.score*0.4+a.review*0.3+a.interview*0.3);a.status=merit>=c.interviewThreshold?'regular':merit>=c.interviewThreshold-5?'waitlist':'rejected';",
   `merit=globalThis.__admissionResearch.merit(p,a,c,${mode}),limit=globalThis.__admissionResearch.limit(c,${mode});a.status=merit>=limit?'regular':merit>=limit-5?'waitlist':'rejected';`],
  ["p.stars.interview=scoreFor(p,l,rng);",
   `p.stars.interview=scoreFor(p,l,${mode}?globalThis.__admissionResearch.keyedRandom(e.flowSeed,'stars8',p.personId,p.stars.programmeId):rng);`],
  ["node==='application-allocation'&&active(p)&&!p.restrictions.application",
   `node==='application-allocation'&&${mode}!=='subjects'&&active(p)&&!p.restrictions.application`],
  ["o.merit>=PROGRAMMES.find(c=>c.id===o.programmeId).interviewThreshold-2",
   `o.merit>=globalThis.__admissionResearch.limit(PROGRAMMES.find(c=>c.id===o.programmeId),${mode})-2`]
 ])s=once(s,a,b);
 s=once(s,"const participation={skills:students.filter(p=>p.skills)",
 `if(${mode}==='subjects'&&node==='application-screen')globalThis.__admissionResearch.firstStage(students,PROGRAMMES);
 if(${mode}==='subjects'&&node==='application-allocation')globalThis.__admissionResearch.allocate(students,PROGRAMMES,active,p=>!p.restrictions.application,date);
 if(node==='application-allocation'&&${mode}==='subjects')for(const p of students)if(p.allocation&&!changes.includes(p.personId))changes.push(p.personId);
 const participation={skills:students.filter(p=>p.skills)`);
 return {...r,source:s};
}});
