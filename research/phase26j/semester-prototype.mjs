/** Isolated only: no runtime import from this directory. Never writes a save.
 * A prototype starts from a fully validated, frozen v3 envelope. It cannot
 * mint trust for JSON, another worker, a superseded slot, or another world.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root,source,out]=process.argv.slice(2);
assert.ok(root&&source&&out);
assert.notEqual(resolve(source),resolve(out));
const load=path=>import(pathToFileURL(resolve(root,path)));
const { restoreOwnedText }=await load('src/storage/format.js');
const { WORLD_KEY,runtimeOf }=await load('src/runtime/model.js');
const { academicVersion,academicState,applyAcademic,readGradesFromProjection,readAdmissions }=await load('src/runtime/academics.js');
const { restoreRandom }=await load('src/numeric/random.js');
const { assessmentCalendar }=await load('src/calendar/calendar.js');
const digest=x=>createHash('sha256').update(x).digest('hex');
async function sourceDigest(){
 const h=createHash('sha256');
 for await(const chunk of createReadStream(source))h.update(chunk);
 return h.digest('hex');
}
const expected='60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37';
assert.equal(await sourceDigest(),expected);
const {world}=await restoreOwnedText(()=>readFile(source,'utf8'),{transactionSource:true});
const r=runtimeOf(world),journal=r.history;
assert.equal(r.revision,16944);assert.equal(journal.length,53440);
assert.ok(Object.isFrozen(journal)&&Object.isFrozen(world.identity)&&Object.isFrozen(world.random));
// Academic replay uses historical inputs and receipts only. A dated view below
// exists only to verify publication gating, not to invent a playable past world.
const version=academicVersion(world),signature=(x)=>JSON.stringify([x.identity.careerId,x.identity.attemptId,
 runtimeOf(x).revision,x.versions.rules,runtimeOf(x).plan.calendarVersion,academicVersion(x),x.random.academics]);
const trustedSignature=signature(world),minted=new WeakMap();
function freeze(value){
 if(!value||typeof value!=='object'||Object.isFrozen(value))return;
 for(const v of Object.values(value))freeze(v);
 Object.freeze(value);
}
const syntheticView=(x,entries,at=x.position)=>({...x,position:at,extensions:{...x.extensions,[WORLD_KEY]:{...runtimeOf(x),history:entries}}});
function boundary(marker){
 assert.equal(marker?.type,'semester-review');
 assert.equal(journal[marker.order-1],marker);
 assert.equal(marker.data.untilOrder,marker.order-1);
 function owned(entry){
  const owner=r.commits.find(c=>c.id===entry.operationId&&c.attemptId===entry.attemptId);
  assert.ok(owner?.historyIds.includes(entry.id));
 }
 owned(marker);
 const start=performance.now();
 let cutoff=marker,segment=journal.slice(0,cutoff.order),state=academicState(syntheticView(world,segment));
 let term=state.terms[marker.data.periodId];
 assert.ok(term?.closed&&Array.isArray(term.results)&&term.results.length);
 assert.ok(segment.some(h=>h.type==='academic'&&h.data.input.action==='close'&&h.data.input.termId===term.termId));
 const policy=assessmentCalendar(term.termId,term.grade,r.plan.calendarVersion);
 const publishDate=policy.publicationDate??(term.completeRecords&&policy.ordinaryAssessmentDates?.at(-1)?
  new Date(Date.parse(policy.ordinaryAssessmentDates.at(-1)+'T00:00:00Z')+86400000).toISOString().slice(0,10):null);
 // A teacher's retrospective isn't the publication event. Use a later
 // genuine completed slot if publication eligibility/required receipts lag it.
 if((publishDate&&marker.at.date<publishDate)||(term.assessmentPolicy&&(!term.publishedAt||!term.review))){
  const release=term.assessmentPolicy&&!term.publishedAt?journal.find(h=>h.type==='academic'&&h.data.input.action==='release'&&h.data.input.termId===term.termId):marker;
  const review=term.assessmentPolicy&&!term.review?journal.find(h=>h.type==='academic'&&h.data.input.action==='review'&&h.data.input.termId===term.termId):marker;
  assert.ok(release&&review);
  cutoff=journal.find(h=>h.type==='slot-complete'&&h.order>=Math.max(marker.order,release.order,review.order)&&(!publishDate||h.at.date>=publishDate));
  assert.ok(cutoff,'no persisted completed slot after the calendar and release/review gates');
  owned(cutoff);
  segment=journal.slice(0,cutoff.order);state=academicState(syntheticView(world,segment));term=state.terms[term.termId];
 }
 if(term.assessmentPolicy)assert.ok(term.publishedAt&&cutoff.at.date>=term.publishedAt&&term.review);
 const cost=performance.now()-start;
 const academicRows=segment.filter(h=>h.type==='academic');
 const token=Object.freeze({});
 const sealStart=performance.now();freeze(state);const sealMs=performance.now()-sealStart;
 minted.set(token,{state,marker:cutoff,head:academicRows.at(-1)?.data.randomAfter,prefixLength:segment.length});
 return {token,cutoff,cost,sealMs,academicRows:academicRows.length,term,publishDate};
}
function resume(token,candidate){
 const stored=minted.get(token);
 assert.ok(stored&&candidate===world&&runtimeOf(candidate).history===journal&&signature(candidate)===trustedSignature,
  'proof only serves the original frozen and validated source');
 assert.equal(journal[stored.prefixLength-1],stored.marker);
 const state=structuredClone(stored.state);
 const started=performance.now();let replayed=0;
 for(let i=stored.prefixLength;i<journal.length;i++){
  const row=journal[i];assert.equal(row.order,i+1);
  if(row.type!=='academic')continue;
  replayed++;const d=row.data,rng=restoreRandom(d.randomBefore);
  const actual=applyAcademic(state,structuredClone(d.input),rng,d.version);
  assert.deepEqual(actual,d.result);assert.deepEqual(rng.snapshot(),d.randomAfter);
 }
 return {state,replayed,replayMs:performance.now()-started};
}
const fullStart=performance.now(),independent=academicState(world),fullMs=performance.now()-fullStart;
const markers=journal.filter(h=>h.type==='semester-review');
assert.ok(markers.length>0);
const tests=[];
for(const marker of [markers[0],markers.at(-1)].filter((h,i,a)=>a.indexOf(h)===i)){
 const seed=boundary(marker);
 const result=resume(seed.token,world);
 assert.deepEqual(result.state,independent);
 const id=seed.term.rows.find(row=>seed.term.results.some(result=>row.id===result.id)).id;
 const before=readGradesFromProjection(world,id,seed.term.termId,independent);
 const after=readGradesFromProjection(world,id,seed.term.termId,result.state);
 assert.deepEqual(after,before);
 if(seed.publishDate){
  const dayBefore=new Date(Date.parse(seed.publishDate+'T00:00:00Z')-86400000).toISOString().slice(0,10);
  const dated=syntheticView(world,journal,{...world.position,date:dayBefore});
  const concealed=readGradesFromProjection(dated,id,seed.term.termId,result.state);
  assert.equal(concealed.semester,null);
  assert.ok(after.semester);
 }
 assert.deepEqual(readAdmissions(world,null,result.state),readAdmissions(world,null,independent));
 for(const bad of [{...world},{...world,identity:{...world.identity,careerId:'other'}},
  {...world,identity:{...world.identity,attemptId:'other'}},syntheticView(world,journal.slice(1)),
  {...world,random:{...world.random,academics:{tampered:true}}},
  {...syntheticView(world,journal),extensions:{...world.extensions,[WORLD_KEY]:{...r,revision:r.revision+1}}},
  {...world,numeric:{...world.numeric,evolution:{...world.numeric.evolution,world:{...world.numeric.evolution.world,registry:{...world.numeric.evolution.world.registry,enrollments:[]}}}}}])
  assert.throws(()=>resume(seed.token,bad),/original frozen/);
 assert.throws(()=>resume(structuredClone(seed.token),world),/original frozen/);
 assert.throws(()=>boundary(journal.find(h=>h.type==='academic')),/academic/);
 minted.delete(seed.token);
 assert.throws(()=>resume(seed.token,world),/original frozen/);
 tests.push({period:marker.data.periodId,retrospectiveDate:marker.at.date,boundaryDate:seed.cutoff.at.date,firstPublicationNotBefore:seed.publishDate,
  historyPrefix:seed.cutoff.order,academicPrefix:seed.academicRows,academicSuffix:result.replayed,
  buildMs:seed.cost,sealMs:seed.sealMs,resumeWithResultAndRngChecksMs:result.replayMs,equal:true});
}
assert.equal(await sourceDigest(),expected);
await writeFile(out,JSON.stringify({scope:'in-process prototype only; immutable exact trusted source, no persistent snapshot, no production use',
 sourceSha256:expected,revision:r.revision,history:journal.length,academicRows:journal.filter(h=>h.type==='academic').length,
 fullProjectionMs:fullMs,independentAcademicSha256:digest(JSON.stringify(independent)),tests,
 rejected:['foreign identity','foreign attempt','replaced prefix','changed RNG','changed revision','changed registry','copied world','forged/serialized token','unsettled marker','expired proof']},null,2)+'\n');
