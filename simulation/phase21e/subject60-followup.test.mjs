import { test } from 'node:test';
import assert from 'node:assert/strict';
import snapshot from './subject60-study-snapshot.json' with {type:'json'};
import config from './subject-distribution-programmes.json' with {type:'json'};
import { exam, capability, SUBJECT_MAP, simulateDistribution, to60 } from './subject-distribution-study.mjs';
import { configuredProgrammes, prequalify, compare } from './subject60-followup.mjs';

test('all 30 unchanged abstract IDs; only verified non-practical rows have an assessment template',()=>{
 const ps=configuredProgrammes(config);
 assert.equal(ps.filter(p=>p.researchRoute==='general-distribution').length,19);
 assert.equal(ps.filter(p=>p.researchRoute==='blocked-skill'&&!p.assess).length,5);
 assert.equal(ps.filter(p=>p.kind==='technical'&&!p.assess).length,6);
 assert.equal(ps.find(p=>p.id==='group7-tier0').registrationFloor,50);
 assert.ok(ps.every(p=>p.assess===null||p.assess.some(([s])=>Object.hasOwn(SUBJECT_MAP,s))));
});
test('required GSAT subject gates are conjunctive or explicitly alternative; evidence for listening is required',()=>{
 const get=id=>configuredProgrammes(config).find(p=>p.id===id);
 assert.equal(prequalify({gsat:{subjects:{國文:10,英文:7}}},get('group4-tier0')),false);
 assert.equal(prequalify({gsat:{subjects:{國文:10,英文:8}}},get('group4-tier0')),true);
 assert.equal(prequalify({gsat:{subjects:{數學A:1,數學B:2}}},get('group7-tier1')),true);
 assert.equal(prequalify({gsat:{subjects:{數學A:3,數學B:1}}},get('group7-tier1')),false);
 assert.equal(prequalify({listening:{published:false,level:'B'}},get('group4-tier1')),false);
});
test('snapshot exactly reproduces historical 7/19/1 study and earlier dispositions',()=>{
 const r=simulateDistribution(snapshot.cohorts);
 assert.deepEqual(r.totals,{'earlier-confirmed':133,'distribution-admitted':7,juneRegistered:13,julyReceivedScores:7,withValidDistributionChoices:7,'internal-protection':19,'eligible-unplaced':1});
});
test('capability and keyed exam noise are invariant when only grade scale or formula changes',()=>{
 const {seed,students:[p]}=snapshot.cohorts[0], s='地理';
 const a=exam(seed,p,[s])[s],b=exam(seed,p,[s],{width:()=>1.3})[s];
 const c=exam(seed,p,[s],{center:58})[s];
 assert.equal(a.raw,b.raw);assert.equal(c.raw-a.raw,3);assert.ok(capability(p,s)>0);
 assert.equal(to60(10,2),5);assert.equal(to60(10.01,2),6);assert.equal(to60(0,2),0);
 assert.equal(to60(100,1),60);assert.equal(to60(null,2),null);
});
test('paired pipelines do not conflate modeled allocation with earlier confirmed admissions or standbys',()=>{
 const own=new Set(Object.keys(SUBJECT_MAP)), fake={subjectMeanNormalized:Object.fromEntries([...own].map(s=>[s,1.4])),gsatMeanNormalized60:{國文:1.3,英文:1.5,數學A:1.5,數學B:1.58,社會:1.38,自然:1.54}};
 const x=compare(snapshot,fake,config).models;
 for(const m of [x['A-historical'],x['B-reference-widths'],x['C-slope-1.35']]){
  assert.ok(Object.values(m.distribution).every(d=>d.histogram.reduce((a,b)=>a+b,0)===160));
  assert.equal(Object.values(m.placement.routes).reduce((a,b)=>a+b,0),160);
 }
 assert.deepEqual(x['A-historical'].distribution['地理'].raw,x['B-reference-widths'].distribution['地理'].raw);
 const r=x['D-programme-review'].placement;
 assert.equal(r.routes['other-legal-verified'],0);
 assert.equal(r.routes.application,84);
 assert.ok(r.cohorts.every(c=>c.entries.every(e=>!e.confirmation||e.juneRegistered)));
});

test('recorded replay keeps the last student as verified study equivalence with only proxy choices and scores',async()=>{
 const {default:r}=await import('./subject60-followup-results.json',{with:{type:'json'}});
 const f=r.models['D-programme-review'].placement,c=f.cohorts.find(x=>x.seed===2400189059),e=c.entries.find(x=>x.id.endsWith(':33'));
 assert.equal(e.basis,'equivalent-full-study-transcript');
 assert.equal(e.choiceEvidence,'research-proxy-intent');
 assert.equal(e.examEvidence,'research-proxy-subjects');
 assert.equal(e.confirmation.programmeId,'group7-tier0');
 assert.equal(f.routes['research-distribution'],12);
 assert.equal(f.routes['internal-protection'],15);
 assert.equal(r.diagnostics.officialAugustChoiceConfirmed,0);
 assert.deepEqual(r.DWithReferenceFormula.routes,f.routes);
 assert.deepEqual(r.sensitivityWithoutUnverified115['D-programme-review'].placement.routes,f.routes);
});
