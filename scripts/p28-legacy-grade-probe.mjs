/** Research-only readonly projection on a strictly restored, unmodified V3.
 * Usage: node scripts/p28-legacy-grade-probe.mjs FILE [TERM] [ROUND] */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {restoreSave,encodeSave} from '../src/storage/format.js';
import {academicState,readRankings,readGrades} from '../src/runtime/academics.js';
import {runtimeOf} from '../src/runtime/model.js';
import {curriculum,score,ranks} from '../src/academics/rules.js';
import {projectClassSummary} from '../src/runtime/notebook-class-summary.js';
import {projectPublishedAssessments} from '../src/runtime/notebook-assessment.js';
import {assessmentCalendar} from '../src/calendar/calendar.js';

const [file,term='2026:autumn',roundText='1']=process.argv.slice(2), round=Number(roundText);
const primary=new Set(['國文','英文','數學','數學A','數學B','歷史','地理','公民','物理','化學','生物','地球科學']);
const hash=s=>createHash('sha256').update(s).digest('hex');
const raw=readFileSync(file,'utf8'),start=performance.now(),save=restoreSave(raw),restored=performance.now();
assert.equal(encodeSave(save),raw,'canonical original history and RNG unchanged');
const w=save.world,rt=runtimeOf(w),a=academicState(w),t=a.terms[term], registry=w.numeric.evolution.world.registry;
const rowOf=new Map(t.rows.map(r=>[r.id,r]));
const home=registry.homeClassId,original=readRankings(w,term,round),originalMap=new Map(original.map(x=>[x.id,x]));
const p=assessmentCalendar(term,t.grade,rt.plan.calendarVersion);
const v=p.examPublications.find(x=>x.round===round);assert.ok(v&&v.date<=w.position.date,'Only published rows may be projected');
const open=rt.history.find(h=>h.type==='academic'&&h.data.input.action==='open'&&h.data.input.termId===term);
const receipt=rt.history.filter(h=>h.type==='academic'&&h.data.input.action==='assess'&&h.data.input.termId===term&&h.data.input.round===round);
assert.equal(receipt.length,1);
const oi=open.data.input;
const peerCourses=curriculum(oi.grade,'undecided',oi.offered??null,oi.teaching??null,open.data.version,term.split(':')[1]);
for(const r of t.light)if(r.courses)assert.deepEqual(r.courses,peerCourses);
const evidence=new Map(receipt[0].data.result.marks.map(r=>[r.id,r]));
assert.equal(evidence.size,original.length);
const proc=performance.now();
const groups=new Map();
const pathRow=original.map(r=>{
 const registered=rowOf.get(r.id)?.courses??peerCourses;
 const marks=structuredClone(evidence.get(r.id).marks);
 const total=(cs)=>score(cs.reduce((n,c)=>n+marks[c.subject]*c.credits,0)/cs.reduce((n,c)=>n+c.credits,0));
 assert.equal(total(registered),r.average,'historical credits reproduce actual all-course average');
 const admitted=registered.filter(c=>primary.has(c.subject));
 assert.ok(admitted.length&&admitted.every(c=>Number.isFinite(marks[c.subject])));
 const key=JSON.stringify(admitted.map(c=>[c.subject,c.credits]).sort((a,b)=>a[0].localeCompare(b[0])));
 const next={id:r.id,classId:r.classId,rankingMetric:total(admitted),marks:Object.fromEntries(admitted.map(c=>[c.subject,marks[c.subject]]))};
 for(const [s,m] of Object.entries(next.marks))assert.equal(m,r.marks[s]);
 const x=groups.get(key)??[];x.push(next);groups.set(key,x);return next;
});
const gradeRanks=new Map([...groups.values()].flatMap(ranks).map(r=>[r.id,r.rank]));
const classRanks=new Map();
for(const rows of groups.values())for(const id of new Set(rows.map(r=>r.classId)))
 for(const row of ranks(rows.filter(r=>r.classId===id)))classRanks.set(row.id,row.rank);
const homeRows=pathRow.filter(r=>r.classId===home),student=homeRows[0];
const pub=projectClassSummary({world:w,academic:a,students:[],summer:null}).find(r=>r.key===term+':'+round);
const notebook=projectPublishedAssessments(w,a,[],student.id);
assert.equal(pub.rows.length,homeRows.length);
assert.deepEqual(readGrades(w,student.id,term).assessments.find(x=>x.round===round).marks,originalMap.get(student.id).marks);
assert.deepEqual(notebook.individual.find(x=>x.key===pub.key).marks,originalMap.get(student.id).marks);
const results={
 date:w.position.date,slot:w.position.slotId,revision:rt.revision,term,round,previewPolicy:'exact registered core IDs only (research, not deployed)',
 sha256:hash(raw),roundTripBytes:Buffer.byteLength(raw),coldRestoreMs:Math.round(restored-start),projectionAndParityMs:Math.round(performance.now()-proc),
 recordedHome:homeRows.length,recordedPeers:pathRow.length-homeRows.length,groups:groups.size,
 assessmentAt:receipt[0].at,paperPolicy:receipt[0].data.input.paperPolicy??null,publication:v.date,
 priorSubjects:pub.subjects,projectedSubjects:Object.keys(student.marks),exampleRecord:'first home-class row of receipt',
 example:{oldAverage:originalMap.get(student.id).average,newAverage:student.rankingMetric,oldGradeRank:originalMap.get(student.id).gradeRank,newGradeRank:gradeRanks.get(student.id)},
 changedAverage:homeRows.filter(r=>r.rankingMetric!==originalMap.get(r.id).average).length,
 changedClassRank:homeRows.filter(r=>classRanks.get(r.id)!==originalMap.get(r.id).classRank).length,
 changedGradeRank:homeRows.filter(r=>gradeRanks.get(r.id)!==originalMap.get(r.id).gradeRank).length,
 archivedPeersReconstructible:peerCourses.length>0,
 protected:{sameV3:encodeSave(save)===raw,noRngCalls:true,persistedHistoryMutated:false}
};
assert.ok(results.protected.sameV3);
console.log(JSON.stringify(results));
