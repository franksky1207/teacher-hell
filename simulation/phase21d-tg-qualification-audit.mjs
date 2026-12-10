/** Count exact source-side T/G qualification types. This audits the
 * exploratory numerical coverage; it does not assume ineligible casts or
 * extrapolate event frequencies from an invented acceptance rate.
 */
import assert from 'node:assert/strict';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
const byType={},checkKinds={},roleShapes={},modes={},reasons={};
const IDs={};
for(const story of TG_CAREER_CATALOG){
 const q=TG_ACTIVE_QUALIFICATIONS[story.id];
 const type=story.type;
 const bucket=byType[type]??={total:0,missing:0,simpleRole:0,noChecks:0,simpleWithoutChecks:0,complex:0,checks:0};
 bucket.total++;
 if(!q||q.sha256!==story.sha256){bucket.missing++;continue;}
 const roles=q.roles??[],simple=roles.length===1&&roles[0].kind==='student'&&roles[0].mode==='onsite';
 const hasChecks=Boolean(q.checks?.length);
 if(simple)bucket.simpleRole++;else bucket.complex++;
 if(!hasChecks)bucket.noChecks++;else bucket.checks++;
 if(simple&&!hasChecks)bucket.simpleWithoutChecks++;
 for(const r of roles){
  const key=r.kind+':'+r.mode;
  modes[key]=(modes[key]??0)+1;
 }
 const shape=roles.map(r=>r.kind+':'+r.mode).sort().join('|')||'(none)';
 roleShapes[shape]=(roleShapes[shape]??0)+1;
 for(const c of q.checks??[])checkKinds[c.kind]=(checkKinds[c.kind]??0)+1;
 IDs[story.id]=simple&&!hasChecks?'simple':'other';
}
const total=Object.values(byType).reduce((sum,v)=>sum+v.total,0);
assert.equal(total,TG_CAREER_CATALOG.length);
console.log('NUMERIC_TG_QUALIFICATION_SOURCE_AUDIT '+JSON.stringify({status:'SOURCE_COUNT_ONLY',total,byType,checkKinds,
 topRoleShapes:Object.entries(roleShapes).sort((a,b)=>b[1]-a[1]).slice(0,25),
 modes,
 warning:'Source qualification shapes, NOT calculated daily legal candidates, NOT estimated eligibility probabilities or missing story frequency'}));
