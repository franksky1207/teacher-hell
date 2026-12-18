import {validateStudentAppearanceHistory} from "./student-appearance-journal.r-46636d3fc51078bd.js";
import {validatePrivateTimeHistory} from "./private-time-journal.r-8865a87d3cef0033.js";
import {indexedReference} from "./history-query.r-3167398ef2bdbf6b.js";
import {BALANCE_21D,BALANCE_21D_KEY,hasBalance21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {validatePhase20Avg} from "./phase20-avg-state.r-3167398ef2bdbf6b.js";
import {validateAcademicMovements} from "./academic-movement.r-8865a87d3cef0033.js";
import {isDirectCareer} from './phase20-rules.js';
import {PHASE20_RATING_KEY,validatePhase20RatingData,capturePhase20RatingOpening} from "./phase20-rating-data.r-5dc4b494a07ab653.js";
import {hasDirectTeacher,validateOpeningAbilities} from '../player/direct-abilities.js';
import {validateTeacherStateHistory} from "./teacher-state-policy.r-aeb9187944b9c4de.js";
import {validatePanelSettlementReads} from "./panel-settlement.r-3167398ef2bdbf6b.js";
import {validateTgCareerHistory} from "./tg-career-state.r-aeb9187944b9c4de.js";
import {validatePCareerHistory} from "./p-career-state.r-8865a87d3cef0033.js";
import { projectIssues } from './issues.js';
import { validateAftercareHistory } from "./aftercare.r-aeb9187944b9c4de.js";
import { validateCohortCompletions } from "./cohort.r-aeb9187944b9c4de.js";
import { validatePrehistoryOpening } from "../world/prehistory.r-5dc4b494a07ab653.js";
import { validateCareerCompletion } from "./career.r-aeb9187944b9c4de.js";
import { validateHomeroom } from "./homeroom.r-aeb9187944b9c4de.js";
import { validateSemesterReviews } from "./reviews.r-8865a87d3cef0033.js";
import { validateAnnualObservations } from "./annual.r-aeb9187944b9c4de.js";
import { validateInstitutionHistory,mayReadProcedureFact } from "./procedures.r-8865a87d3cef0033.js";
import { withCheckedAcademicHistory } from "./academics.r-aeb9187944b9c4de.js";
import { validateCampusHistory } from "./campus.r-aeb9187944b9c4de.js";
import { validateNpcHistory } from "./autonomy.r-aeb9187944b9c4de.js";
import { validateStoryHistory } from "./story.r-aeb9187944b9c4de.js";
import { validateEventSelectionHistory } from "./event-selection.r-aeb9187944b9c4de.js";
import { isFormal, validateFormalPlan, planPosition } from "./schedule.r-aeb9187944b9c4de.js";
/** Authoritative world extension of Foundation v1; no disk or calendar generation. */
import { createId, validateFoundationEnvelope, validateId, validateMoment } from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import { canonicalData, validateSettlement } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { assertShape, identifier } from '../player/panel.js';
import { nextGameDate } from "../evolution/time.r-5dc4b494a07ab653.js";
import { probability } from '../numeric/math.js';

/** Story queries use order boundaries, not revision-only world caches. */
export { storyHistoryView } from "./story-history-view.r-3167398ef2bdbf6b.js";

export const WORLD_KEY = 'teacher-hell/world';
export const ATTEMPT_LINEAGE_KEY = 'teacher-hell/attempt-lineage';
export const HISTORY_CODES = Object.freeze(Array.from({length:10},(_,i)=>Array.from({length:6},(_,j)=>`H${String(i+1).padStart(2,'0')}-${j+1}`)).flat());
export class WorldError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.name='WorldError'; this.code=code; }
}
export function ensure(condition, code, message) { if (!condition) throw new WorldError(code,message); }
export const same = (a,b) => canonicalData(a) === canonicalData(b);
export const runtimeOf = world => world.extensions[WORLD_KEY];
/** Identity tombstones only. Discarded facts, decisions and numeric receipts never
 * become part of the successful world merely to prevent an attempt ID being reused. */
export function worldAttemptIds(world){
  const r=runtimeOf(world);
  return [...new Set([...(world.extensions[ATTEMPT_LINEAGE_KEY]?.attemptIds??[]),world.identity.attemptId,...r.commits.map(c=>c.attemptId),...r.numericArchives.map(a=>a.attemptId),...r.history.filter(h=>h.type==='retry').flatMap(h=>h.data.attemptIds??[])])];
}
function validateAttemptLineage(world){
  const lineage=world.extensions[ATTEMPT_LINEAGE_KEY],lastRetry=runtimeOf(world).history.findLast(h=>h.type==='retry');
  if(!lineage){ensure(!lastRetry?.data.attemptIds&&!runtimeOf(world).commits.some(c=>JSON.parse(c.request).attemptIds),'ATTEMPT','Retry identity lineage is missing');return;}
  assertShape(lineage,['version','attemptIds']);
  ensure(lineage.version===1&&Array.isArray(lineage.attemptIds)&&lineage.attemptIds.length>1,'ATTEMPT','Invalid retry identity lineage');
  unique(lineage.attemptIds,id=>id,'attempt lineage');lineage.attemptIds.forEach(id=>validateId(id,'attempt'));
  ensure(same(lineage.attemptIds,lastRetry?.data.attemptIds)&&lineage.attemptIds.at(-1)===world.identity.attemptId,'ATTEMPT','Retry identity lineage differs from its receipt');
  const receipt=runtimeOf(world).commits.find(c=>c.id===lastRetry.operationId&&c.attemptId===lastRetry.attemptId);
  ensure(same(lineage.attemptIds,JSON.parse(receipt.request).attemptIds),'ATTEMPT','Retry identity lineage differs from its request');
  ensure(worldAttemptIds(world).every(id=>lineage.attemptIds.includes(id)),'ATTEMPT','Retry identity lineage omits an established attempt');
}
export const key = (...parts) => JSON.stringify(parts);
export const momentOf = world => ({date:world.position.date,slotId:world.position.slotId});
export function unique(rows, select, label) {
  const ids=rows.map(select); ensure(new Set(ids).size===ids.length,'DUPLICATE',label);
}
export function actorExists(world,id) {
  identifier(id); return id===world.identity.playerId || Object.hasOwn(world.numeric.evolution.world.people,id);
}
export function knownActor(world,id) { ensure(actorExists(world,id),'REFERENCE',`Unknown actor ${id}`); }
const validationReferences=new WeakMap();
const draftReferences=new WeakMap();
const draftRows=()=>({rows:null,length:0,first:new Map()});
function appendIndex(index,rows,select,visit=null){
  if(index.rows!==rows||rows.length<index.length){
    index.rows=rows;index.length=0;index.first.clear();
  }
  for(;index.length<rows.length;index.length++){
    const row=rows[index.length],id=select(row);
    if(!index.first.has(id))index.first.set(id,row);
    visit?.(row,index.length);
  }
  return index.first;
}
/** Sequence-owned draft only. Rows may append; knowledge belief values may be
 * edited in place. Neither row indexes nor knowledge copies leave the draft. */
export function withDraftReferenceIndexes(world,run){
  if(draftReferences.has(world))return run();
  const knowledge=runtimeOf(world).knowledge;
  draftReferences.set(world,{events:draftRows(),facts:draftRows(),claims:draftRows(),knowledge:draftRows(),
    byFact:new Map(),knowledgeOrder:runtimeOf(world).history.length,knowledgeRows:knowledge,
    knowledgeLength:knowledge.length,eventRows:world.events});
  const release=()=>draftReferences.delete(world);
  try{
    const result=run();
    if(typeof result?.then==='function')return Promise.resolve(result).finally(release);
    release();return result;
  }catch(error){release();throw error;}
}
function knowledgeIndex(world,draft){
  const rows=runtimeOf(world).knowledge,index=draft.knowledge;
  if(index.rows!==rows||rows.length<index.length)draft.byFact.clear();
  return appendIndex(index,rows,k=>key(k.actorId,k.claimId,k.versionId),(k,i)=>{
    let items=draft.byFact.get(k.factId);
    if(!items){items=[];draft.byFact.set(k.factId,items);}
    items.push([i,k]);
  });
}
export function findEvent(world,id) {
  const validation=validationReferences.get(world),draft=draftReferences.get(world);
  const value=validation?validation.events.get(id):draft?appendIndex(draft.events,world.events,e=>e.id).get(id):indexedReference(world,'events',id);
  ensure(value,'REFERENCE',`Unknown event ${id}`);return value;
}
export function findFact(world,id) {
  const r=runtimeOf(world),validation=validationReferences.get(world),draft=draftReferences.get(world);
  const value=validation?validation.facts.get(id):draft?appendIndex(draft.facts,r.facts,f=>f.id).get(id):indexedReference(world,'facts',id);
  ensure(value,'REFERENCE',`Unknown fact ${id}`);return value;
}
export function findClaim(world,id,version) {
  const r=runtimeOf(world),draft=!validationReferences.has(world)&&draftReferences.get(world);
  const value=draft?appendIndex(draft.claims,r.claims,c=>key(c.id,c.versionId)).get(key(id,version)):indexedReference(world,'claims',id,version);
  ensure(value,'REFERENCE',`Unknown claim/version ${id}/${version}`);return value;
}
export function findKnowledge(world,actor,id,version) {
  const draft=!validationReferences.has(world)&&draftReferences.get(world);
  return draft?knowledgeIndex(world,draft).get(key(actor,id,version)):indexedReference(world,'knowledge',actor,id,version);
}
export function validatePosition(p) {
  assertShape(p,['date','slotId','schoolYearId','openingId','serviceYear','statisticsPeriodId']);
  validateMoment({date:p.date,slotId:p.slotId});
  for(const name of ['schoolYearId','openingId','statisticsPeriodId'])identifier(p[name]);
  ensure(Number.isInteger(p.serviceYear)&&p.serviceYear>=1&&p.serviceYear<=30,'TIME','Invalid service year');
}
export function validatePlan(plan) {
  if(isFormal(plan))return validateFormalPlan(plan);
  assertShape(plan,['id','validation','positions','cursor']);identifier(plan.id);
  ensure(plan.validation==='unverified','CALENDAR','Only explicitly unverified supplied schedules are supported before batch 04');
  ensure(Array.isArray(plan.positions)&&plan.positions.length>0,'TIME','Explicit positions required');
  ensure(Number.isInteger(plan.cursor)&&plan.cursor>=0&&plan.cursor<plan.positions.length,'TIME','Invalid plan cursor');
  const seen=new Set();
  plan.positions.forEach((p,i)=>{
    validatePosition(p);const stamp=key(p.date,p.slotId);
    ensure(!seen.has(stamp),'TIME','Repeated date/slot in supplied plan');seen.add(stamp);
    if(i){
      const previous=plan.positions[i-1];
      ensure(p.date===previous.date||p.date===nextGameDate(previous.date),'TIME','Positions must cover consecutive civil dates');
      const sameYear=p.serviceYear===previous.serviceYear&&p.schoolYearId===previous.schoolYearId&&p.openingId===previous.openingId;
      ensure(sameYear||(p.date!==previous.date&&p.serviceYear===previous.serviceYear+1&&p.schoolYearId!==previous.schoolYearId&&p.openingId!==previous.openingId),'TIME','Inconsistent opening labels');
    }
  });
}
export function stamp(world,at,cursor) {
  validateMoment(at);
  const plan=runtimeOf(world).plan;
  ensure(Number.isInteger(cursor)&&cursor>=0&&cursor<=plan.cursor,'TIME','Invalid recorded cursor');
  const moments=validationReferences.get(world)?.moments;
  let expected=moments?.get(cursor);
  if(!expected){
    const {date,slotId}=planPosition(plan,cursor);expected={date,slotId};
    if(moments){if(moments.size===64)moments.delete(moments.keys().next().value);moments.set(cursor,expected);}
  }
  // validateMoment already requires exactly these two own string fields.
  ensure(at.date===expected.date&&at.slotId===expected.slotId,'TIME','Recorded moment differs from supplied order');
}
/** All historical sources must precede acquisition, including within one slot. */
export function validateSource(world,actor,factId,claimId,versionId,source,at,cursor,order) {
  assertShape(source,['kind','actorId','basisFactId']);knownActor(world,actor);knownActor(world,source.actorId);
  ensure(mayReadProcedureFact(world,actor,factId,order),'KNOWLEDGE','Confidential procedure information requires explicit access');
  const fact=findFact(world,factId),basis=findFact(world,source.basisFactId);
  ensure(basis.order<order&&fact.order<order&&basis.cursor<=cursor&&fact.cursor<=cursor,'KNOWLEDGE','Source/fact was not available yet');
  ensure(basis.occurredAt.date<=at.date,'KNOWLEDGE','Source occurs after acquisition');
  if(source.kind==='observation') {
    ensure(source.actorId===actor&&basis.id===fact.id&&fact.witnessIds.includes(actor),'KNOWLEDGE','Actor did not witness this fact');
  } else if(source.kind==='communication') {
    const sender=claimId===null ? runtimeOf(world).disclosures.find(d=>d.actorId===source.actorId&&d.factId===factId) : findKnowledge(world,source.actorId,claimId,versionId);
    ensure(sender&&sender.order<order&&sender.cursor<=cursor,'KNOWLEDGE','Sender does not possess this information');
    if(basis.data.storySourceVersion===1)ensure(basis.cursor===cursor&&basis.occurredAt.date===at.date&&basis.data.transmission?.factId===factId&&basis.data.transmission?.fromId===source.actorId&&basis.data.transmission?.toId===actor&&(claimId===null?!basis.data.transmission.claimId:basis.data.transmission.claimId===claimId&&basis.data.transmission.versionId===versionId),'KNOWLEDGE','Explicit current transmission required');
    ensure(source.actorId!==actor&&basis.data.type==='contact'&&basis.subjectIds.includes(actor)&&basis.subjectIds.includes(source.actorId),'KNOWLEDGE','No established communication contact');
  } else if(source.kind==='document') {
    ensure(source.actorId===actor&&basis.data.type==='access'&&basis.subjectIds.includes(actor),'KNOWLEDGE','No document access');
    const allowed=claimId===null ? basis.data.factIds?.includes(factId) : basis.data.claimRefs?.some(c=>c.id===claimId&&c.versionId===versionId);
    ensure(allowed,'KNOWLEDGE','Document does not grant the requested information');
  } else throw new WorldError('KNOWLEDGE','Unknown information source');
}
/** Carrier knowledge is a checked reference projection, not another knowledge store. */
export function knowledgeReferences(world,event) {
  const ids=new Set(event.facts.map(f=>f.id));
  const draft=!validationReferences.has(world)&&draftReferences.get(world);
  let rows=runtimeOf(world).knowledge;
  if(draft){
    knowledgeIndex(world,draft);
    const candidates=[];
    for(const id of ids)for(const candidate of draft.byFact.get(id)??[])candidates.push(candidate);
    // A linked fact need not be listed in acquisition order on its carrier.
    rows=candidates.sort((a,b)=>a[0]-b[0]).map(([,k])=>k);
  }
  return rows.filter(k=>ids.has(k.factId)&&event.participantIds.includes(k.actorId)).map(k=>({
    actorId:k.actorId,factId:k.factId,claimId:k.claimId,versionId:k.versionId,sourceId:k.source.actorId,
    acquiredAt:k.acquiredAt,believed:k.belief==='believed',
  }));
}
/** Opened events have empty facts/knowledge. Only the journaled mutations below
 * may then affect the carrier projection. Retain a full refresh outside a draft. */
const knowledgeMutation=new Set(['knowledge','belief','fact','link']);
export function syncWorldKnowledgeReferences(world){
  const draft=draftReferences.get(world),r=runtimeOf(world);
  if(draft){
    const changed=draft.knowledgeRows!==r.knowledge||draft.knowledgeLength!==r.knowledge.length||draft.eventRows!==world.events||
      draft.knowledgeOrder>r.history.length;
    let relevant=changed;
    for(let i=draft.knowledgeOrder;!relevant&&i<r.history.length;i++)relevant=knowledgeMutation.has(r.history[i].type);
    draft.knowledgeRows=r.knowledge;draft.knowledgeLength=r.knowledge.length;draft.eventRows=world.events;
    draft.knowledgeOrder=r.history.length;
    if(!relevant||!changed&&!r.knowledge.length)return;
  }
  for(const event of world.events)event.knowledge=knowledgeReferences(world,event);
}
// Only fresh JSON parsed here can enter the validation hand-off. No caller
// object, metadata, flag or previously cached world can assert this proof.
import {beginDraft,finishDraft} from "./tracked-cow.r-3167398ef2bdbf6b.js";
const immutableInputs=new WeakSet(),checkedInputs=new WeakSet(),ledgerOrigins=new WeakMap();
const experimentalCowBase=new WeakMap();
export function commitCompilerCow(world,{retainLedgerProof=true}={}){
 const base=experimentalCowBase.get(world);
 if(!base)return world;
 experimentalCowBase.delete(world);
 const started=performance.now(),clean=finishDraft(world),r=runtimeOf(base);
 if(retainLedgerProof)ledgerOrigins.set(clean,{history:r.history,commits:r.commits,identity:base.identity,versions:base.versions,revision:r.revision});
 globalThis.phase26gPerf?.('cow-materialize',started,{revision:runtimeOf(clean).revision});
 return clean;
}
function sealTransactionData(node,shared=null){
  if(node===null||typeof node!=='object'||Object.isFrozen(node))return;
  const prefix=shared?.get(node),values=Object.values(node);
  for(let i=0;i<values.length;i++){
    if(!prefix||i>=prefix.length||values[i]!==prefix[i])sealTransactionData(values[i],shared);
  }
  Object.freeze(node);
}
export function parseStoredTransactionSource(text){
  const value=JSON.parse(text);
  sealTransactionData(value);
  if(value?.world&&typeof value.world==='object')immutableInputs.add(value.world);
  return value;
}
/** Seal the private engine-created draft. Freezing does not validate anything;
 * only validateWorldState can certify this exact owned object for a draft. */
export function sealStoredTransactionDraft(value,{world=true}={}){
  const origin=world?ledgerOrigins.get(value):null,r=origin?runtimeOf(value):null;
  // Exact previously sealed rows do not need another recursive tree walk.
  const shared=origin?new Map([[r.history,origin.history],[r.commits,origin.commits]]):null;
  sealTransactionData(value,shared);
  if(world)immutableInputs.add(value);
  return value;
}
export function cloneCheckedTransactionSource(world,{shareLedger=false}={}){
  ensure(checkedInputs.delete(world),'UNVERIFIED_TRANSACTION','Expected an unspent, strictly validated transaction source');
  if(!shareLedger)return structuredClone(world);
  // Under the retained transaction contract the formal compiler may append,
  // but never change an existing ledger row. Share only these frozen rows;
  // other systems still own detached mutable data in the draft.
  const output=beginDraft(world);experimentalCowBase.set(output,world);return output;
}
function checkedLedgerPrefix(world,prior){
  if(!prior)return null;
  const r=runtimeOf(world);
  ensure(Object.isFrozen(world)&&Object.isFrozen(r.history)&&Object.isFrozen(r.commits)&&
    same(world.identity,prior.identity)&&same(world.versions,prior.versions)&&r.revision===prior.revision+1&&
    r.commits.length===prior.commits.length+1&&r.history.length>=prior.history.length,
    'LEDGER','A verified ledger successor must append to the same career and attempt');
  return prior;
}
// TEST-002: accept exactly this frozen successor of the native claimed world.
 // Ownership was established at the strict read or prior successful IDB write.
export function certifyExperimentalTransition(world,prior) {
  const origin=ledgerOrigins.get(world),before=runtimeOf(prior);
  if(!origin||origin.history!==before.history||origin.commits!==before.commits)return false;
  const started=performance.now(),after=runtimeOf(world),checkpoint=checkedLedgerPrefix(world,origin);
  ensure(checkpoint&&immutableInputs.delete(world),'LEDGER','Expected a frozen compiler successor');
  ledgerOrigins.delete(world);
  const receipt=after.commits.at(-1),offset=before.history.length;
  ensure(receipt.revision===after.revision&&receipt.attemptId===world.identity.attemptId&&
    receipt.historyIds.length===after.history.length-offset&&
    (offset===0||after.history[offset-1]===before.history[offset-1])&&
    (before.commits.length===0||after.commits[before.commits.length-1]===before.commits.at(-1)),
    'LEDGER','Compiler receipt does not match the committed ledger boundary');
  for(let i=offset;i<after.history.length;i++){
    const h=after.history[i];
    ensure(h.operationId===receipt.id&&h.attemptId===receipt.attemptId&&h.id===receipt.historyIds[i-offset],
      'LEDGER','Appended history does not belong to the compiler receipt');
  }
  checkedInputs.add(world);
  globalThis.phase26gPerf?.('experimental-delta-validation',started,{revision:after.revision,
    newHistory:after.history.length-offset,oldHistoryValidated:0});
  return true;
}
export function validateWorldState(world,onVerified=null) {
  const owned=immutableInputs.delete(world),origin=ledgerOrigins.get(world);
  // One use even if earlier unrelated checks throw.
  ledgerOrigins.delete(world);
  const prefix=checkedLedgerPrefix(world,origin);
  const checked=validateWorldStateInternal(world,onVerified,prefix);
  // The save validator performs its opening, ancestry and summer checks in
  // onVerified. Do not issue a proof if that callback or any world check fails.
  if(owned)checkedInputs.add(world);
  return checked;
}
function validateWorldStateInternal(world,onVerified,prefix=null) {
  validateFoundationEnvelope(world);
  validateInstitutionHistory(world);
  return withCheckedAcademicHistory(world,academicProof=>{
  validateCampusHistory(world,academicProof);validateAftercareHistory(world,academicProof);
  const r=runtimeOf(world),school=world.numeric.evolution.world.registry;
  if(school){
    for(const record of [...school.enrollments,...school.assignments])ensure(record.from<=world.position.date&&(record.until===null||record.until<=world.position.date),'TIME','School history extends into the future');
    for(const t of school.transfers)ensure(t.createdAt<=world.position.date&&(t.completedAt===null||t.completedAt<=world.position.date),'TIME','Transfer result extends into the future');
  }
  assertShape(r,['version','revision','plan','facts','claims','knowledge','disclosures','history','commits','stages','effects','numericArchives',...(Object.hasOwn(r,'privateTime')?['privateTime']:[]),...(Object.hasOwn(r,'studentAppearance')?['studentAppearance']:[])]);
  ensure(r.version===1&&Number.isSafeInteger(r.revision)&&r.revision>=0,'VERSION','Unknown world runtime version/revision');
  validatePlan(r.plan);if(r.plan.validation==='fixed-calendar-v2')ensure(world.numeric.evolution.world.player.year===world.position.serviceYear,'TIME','Three-year numeric play year differs from calendar');if(isFormal(r.plan))ensure(!Object.hasOwn(world.random,'schedule'),'RANDOM','Obsolete random stream');ensure(same(world.position,planPosition(r.plan)),'TIME','Position is not the plan cursor');
  for(const name of ['facts','claims','knowledge','disclosures','history','commits','stages','effects','numericArchives'])ensure(Array.isArray(r[name]),'SCHEMA',`${name} must be an array`);
  // Bind opt-in identity to its existing initialization ledger, so changing all plan
  // tags together cannot silently reinterpret an initialized three-year world as v1.
  const initialization=r.commits[0];
  if(initialization){
    validateId(initialization.id,'operation');const parts=JSON.parse(initialization.id.slice('operation:'.length)),marked=parts[1]==='initialize-three-year-school';
    if(r.plan.validation==='fixed-calendar-v2')ensure(initialization.id===createId('operation',[world.identity.careerId,'initialize-three-year-school',String(r.plan.startYear),r.plan.career.difficulty,...(r.plan.career.version===2?['background-v1',String(r.plan.career.backgroundSeed)]:[]),...(hasBalance21D(world)?[BALANCE_21D]:[])]),'MODE','Three-year identity differs from its initialization ledger');
    else ensure(!marked,'MODE','Three-year initialization cannot become a legacy world');
  }
  const numericWorld=world.numeric.evolution.world,experienced=numericWorld.player.version===2;
  const direct=isDirectCareer(world);
  ensure(!Object.hasOwn(world.extensions,BALANCE_21D_KEY)||direct&&hasBalance21D(world),'VERSION','Invalid 21-D balance identity');
  ensure(direct===hasDirectTeacher(numericWorld),'VERSION','Teacher profile and save rule generation differ');
  if(direct&&r.revision>0){
    ensure(r.plan.validation==='fixed-calendar-v2'&&r.plan.career,'MODE','Direct profiles require the formal three-year calendar');
    const c=r.plan.career;
    ensure(!!numericWorld.background===(c.difficulty!=='hard'),'MODE','Direct veteran provenance differs from difficulty');
    if(numericWorld.background)ensure(numericWorld.background.subject===r.plan.subject&&numericWorld.player.origin.seed===c.backgroundSeed&&numericWorld.player.origin.count===(c.difficulty==='normal'?4:6),'MODE','Direct background differs from career');
    const rating=world.extensions[PHASE20_RATING_KEY];
    ensure(rating,'SCHEMA','Direct profile requires a verified rating opening');
    validatePhase20RatingData(rating,world.identity.careerId,numericWorld.registry?.cohorts.find(c=>c.startYear===r.plan.startYear)?.classId,world);
    if(r.revision===1&&world.position.date==='2026-07-20'&&world.position.slotId==='early'){
      validateOpeningAbilities(numericWorld.player.abilities,r.plan.career.difficulty);
      ensure(same(rating.opening,capturePhase20RatingOpening(world).opening),'SCHEMA','Rating opening differs from actual inputs');
    }
  }else ensure(!Object.hasOwn(world.extensions,PHASE20_RATING_KEY),'VERSION','Legacy save cannot claim a new opening rating baseline');
  if(!direct&&r.plan.career?.version===2&&r.revision>0){
    const c=r.plan.career;
    ensure(numericWorld.school.mode==='private','MODE','Formal T2 careers require the same private school');
    ensure(experienced===(c.difficulty!=='hard'),'MODE','Experienced initialization differs from difficulty');
    if(experienced)ensure(numericWorld.background.subject===r.plan.subject&&numericWorld.player.origin.seed===c.backgroundSeed&&numericWorld.player.origin.count===(c.difficulty==='normal'?4:6),'MODE','Background origin differs from career');
  }else ensure(!experienced,'MODE','Experienced sources require their explicit T2 career identity');
  if(world.numeric.evolution.clock.lastNaturalDate===null)validatePrehistoryOpening(numericWorld);
  unique(r.facts,f=>f.id,'fact IDs');unique(r.claims,c=>key(c.id,c.versionId),'claim versions');
  unique(r.knowledge,k=>key(k.actorId,k.claimId,k.versionId),'knowledge keys');unique(r.disclosures,d=>key(d.actorId,d.factId),'disclosures');
  unique(r.history,h=>h.id,'history IDs');unique(r.effects,e=>e.id,'effect IDs');unique(r.stages,s=>s.id,'stage IDs');
  unique(r.numericArchives,a=>a.attemptId,'numeric archives');
  // This synchronous validation owns immutable input references. Keep every row
  // audit, while avoiding repeated linear searches through a three-year journal.
  const firstIds=rows=>{const map=new Map();for(const row of rows)if(!map.has(row.id))map.set(row.id,row);return map;},priorReferences=validationReferences.get(world);
  validationReferences.set(world,{events:firstIds(world.events),facts:firstIds(r.facts),moments:new Map()});
  try {
  const history=new Map(r.history.map(h=>[h.id,h]));
  // Temporary first-match indexes only: every source row is still audited below.
  const stages=new Map(r.stages.map(s=>[s.id,s])),effects=new Map(r.effects.map(e=>[e.id,e])),effectReceipts=new Set(r.effects.map(e=>key(e.attemptId,e.numericReceiptId))),results=new Map(),resultHistory=new Map();
  for(const event of world.events)for(const result of event.results)if(!results.has(result.id))results.set(result.id,result);
  for(const h of r.history)if(h.type==='result'&&!resultHistory.has(h.data.resultId))resultHistory.set(h.data.resultId,h);

  r.commits.forEach((commit,i)=>{
    // The immutable old row's grammar, JSON command and draw shapes have
    // already been validated. Its links to the live world still run below.
    if(prefix&&i<prefix.commits.length)ensure(commit===prefix.commits[i],'LEDGER','Verified commit prefix was changed');
    else {
    assertShape(commit,['id','attemptId','revision','request','historyIds','numericReceiptIds','draws']);
    validateId(commit.id,'operation');identifier(commit.attemptId);
    ensure(commit.revision===i+1,'LEDGER','Nonconsecutive world revision');
    const request=JSON.parse(commit.request);
    ensure(canonicalData(request)===commit.request&&request.id===commit.id&&request.attemptId===commit.attemptId,'LEDGER','Operation receipt identity mismatch');
    ensure((request.expectedRevision??request.openingRevision)===i,'LEDGER','Receipt base revision mismatch');
    for(const list of [commit.historyIds,commit.numericReceiptIds,commit.draws])ensure(Array.isArray(list),'LEDGER','Invalid receipt lists');
    unique(commit.historyIds,id=>id,'receipt history');unique(commit.numericReceiptIds,id=>id,'receipt effects');unique(commit.draws,d=>d.id,'receipt draws');
    for(const draw of commit.draws){
      identifier(draw.id);identifier(draw.stream);
      if(Object.hasOwn(draw,'poolSize')){
        assertShape(draw,['id','stream','index','poolSize','totalWeight','selectedKey','selectedWeight',...(Object.hasOwn(draw,'candidate')?['candidate']:[])]);identifier(draw.selectedKey);
        ensure(draw.stream==='events'&&Number.isSafeInteger(draw.poolSize)&&draw.poolSize>0&&Number.isInteger(draw.index)&&draw.index>=0&&draw.index<draw.poolSize&&Number.isFinite(draw.totalWeight)&&draw.totalWeight>0&&Number.isFinite(draw.selectedWeight)&&draw.selectedWeight>0&&draw.selectedWeight<=draw.totalWeight,'LEDGER','Invalid compact event draw');
      }else{assertShape(draw,['id','stream','index','weights',...(Object.hasOwn(draw,'binding')?['binding','bindingContract','options']:[])]);if(Object.hasOwn(draw,'binding'))ensure(draw.stream==='events'&&draw.id.startsWith('event-root:')&&draw.bindingContract===1&&Array.isArray(draw.options)&&typeof draw.binding==='string','LEDGER','Invalid root draw binding');ensure(Array.isArray(draw.weights)&&draw.weights.length>0&&draw.weights.every(n=>Number.isFinite(n)&&n>=0)&&Number.isInteger(draw.index)&&draw.index>=0&&draw.index<draw.weights.length&&draw.weights[draw.index]>0,'LEDGER','Invalid recorded draw');}
    }
    }
    for(const id of commit.historyIds)ensure(history.get(id)?.operationId===commit.id&&history.get(id)?.attemptId===commit.attemptId,'LEDGER','Missing commit history');
  });
  unique(r.commits,c=>key(c.attemptId,c.id),'operation IDs');ensure(r.commits.length===r.revision,'LEDGER','Commit count/revision mismatch');
  const commits=new Map(r.commits.map(c=>[key(c.attemptId,c.id),c]));
  r.history.forEach((h,i)=>{
    if(prefix&&i<prefix.history.length)ensure(h===prefix.history[i],'LEDGER','Verified history prefix was changed');
    else {
      assertShape(h,['id','order','operationId','attemptId','type','eventId','stageId','factIds','at','cursor','data']);
      validateId(h.id,'history');ensure(h.order===i+1,'LEDGER','History order mismatch');
    }
    // The current calendar, event/fact links, ownership and chronology are
    // cross-system checks and do not inherit pure row-shape proof.
    stamp(world,h.at,h.cursor);
    ensure(commits.get(key(h.attemptId,h.operationId))?.historyIds.includes(h.id),'LEDGER','Unowned history');
    ensure(i===0||h.cursor>=r.history[i-1].cursor,'TIME','History moved backwards');
    if(h.eventId!==null)findEvent(world,h.eventId);
    for(const id of h.factIds)findFact(world,id);
  });
  for(const f of r.facts){
    assertShape(f,['id','eventId','stageId','subjectIds','witnessIds','description','occurredAt','cursor','order','categoryCodes','causeIds','data']);identifier(f.description);
    validateId(f.id,'fact');const event=findEvent(world,f.eventId);validateId(f.stageId,'stage');stamp(world,f.occurredAt,f.cursor);
    ensure(history.get(r.history[f.order-1]?.id)?.data.factId===f.id&&r.history[f.order-1]?.type==='fact','LEDGER','Fact lacks creation history');
    ensure(Array.isArray(f.subjectIds)&&f.subjectIds.length>0&&Array.isArray(f.witnessIds)&&Array.isArray(f.categoryCodes)&&Array.isArray(f.causeIds),'SCHEMA','Invalid fact lists');unique(f.subjectIds,id=>id,'fact subjects');
    ensure(stages.get(f.stageId)?.eventId===f.eventId&&stages.get(f.stageId).order<f.order,'REFERENCE','Fact has no preceding stage');
    unique(f.categoryCodes,c=>c,'history codes');unique(f.witnessIds,c=>c,'witnesses');unique(f.causeIds,c=>c,'causes');
    for(const id of f.subjectIds){knownActor(world,id);ensure(event.participantIds.includes(id),'REFERENCE','Fact subject not involved');}
    for(const id of f.witnessIds){knownActor(world,id);ensure(event.participantIds.includes(id),'REFERENCE','Witness not involved');}
    for(const code of f.categoryCodes)ensure(HISTORY_CODES.includes(code),'HISTORY','Unknown historical classification');
    for(const id of f.causeIds)ensure(findFact(world,id).order<f.order,'CAUSALITY','Cause must predate consequence');
    ensure(event.facts.some(ref=>same(ref,{id:f.id,subjectIds:f.subjectIds,occurredAt:f.occurredAt})),'REFERENCE','Fact reference differs from authority');
  }
  projectIssues(world);
  for(const c of r.claims){
    assertShape(c,['id','versionId','factId','statement','sourceId','at','cursor','order']);validateId(c.id,'claim');identifier(c.versionId);identifier(c.statement);knownActor(world,c.sourceId);stamp(world,c.at,c.cursor);
    ensure(findFact(world,c.factId).order<c.order,'CAUSALITY','Claim precedes fact');
    ensure(r.history[c.order-1]?.type==='claim'&&r.history[c.order-1]?.data.claimId===c.id,'LEDGER','Claim lacks history');
    ensure(r.claims.filter(a=>a.id===c.id).every(a=>a.factId===c.factId),'REFERENCE','Claim identity changed its fact');
  }
  for(const k of r.knowledge){
    assertShape(k,['actorId','factId','claimId','versionId','acquiredAt','cursor','order','source','belief','confidence']);
    const claim=findClaim(world,k.claimId,k.versionId);ensure(claim.factId===k.factId&&claim.order<k.order,'KNOWLEDGE','Invalid acquired claim');
    ensure(['believed','rejected','uncertain'].includes(k.belief),'KNOWLEDGE','Invalid belief');probability(k.confidence);stamp(world,k.acquiredAt,k.cursor);
    validateSource(world,k.actorId,k.factId,k.claimId,k.versionId,k.source,k.acquiredAt,k.cursor,k.order);
    const acquired=r.history[k.order-1];
    ensure(acquired?.type==='knowledge'&&acquired.data.actorId===k.actorId&&acquired.data.claimId===k.claimId&&acquired.data.versionId===k.versionId,'LEDGER','Knowledge lacks acquisition history');
    let current={belief:acquired.data.belief,confidence:acquired.data.confidence};
    ensure(['believed','rejected','uncertain'].includes(current.belief),'LEDGER','Invalid acquired belief');probability(current.confidence);
    for(const h of r.history)if(h.type==='belief'&&h.data.actorId===k.actorId&&h.data.claimId===k.claimId&&h.data.versionId===k.versionId){ensure(h.order>k.order&&same(h.data.before,current),'LEDGER','Broken belief revision chain');current=h.data.after;}
    ensure(same(current,{belief:k.belief,confidence:k.confidence}),'LEDGER','Belief differs from revision history');
  }
  unique(r.knowledge.filter(k=>k.belief==='believed'),k=>key(k.actorId,k.claimId),'unique certain claim conclusion');
  for(const d of r.disclosures){
    assertShape(d,['actorId','factId','at','cursor','order','source']);stamp(world,d.at,d.cursor);
    validateSource(world,d.actorId,d.factId,null,null,d.source,d.at,d.cursor,d.order);
    ensure(r.history[d.order-1]?.type==='disclosure'&&r.history[d.order-1]?.data.actorId===d.actorId&&r.history[d.order-1]?.factIds.includes(d.factId),'LEDGER','Disclosure lacks history');
  }
  for(const event of world.events){
    ensure(same(event.knowledge,knowledgeReferences(world,event)),'KNOWLEDGE','Carrier differs from knowledge authority');
    for(const ref of event.facts){const f=findFact(world,ref.id);ensure(same(ref,{id:f.id,subjectIds:f.subjectIds,occurredAt:f.occurredAt}),'REFERENCE','Conflicting fact reference');}
    ensure(stages.get(event.stageId)?.eventId===event.id,'REFERENCE','Missing current stage');
  }
  for(const stage of r.stages){assertShape(stage,['id','eventId','order']);validateId(stage.id,'stage');findEvent(world,stage.eventId);ensure(r.history[stage.order-1]?.stageId===stage.id,'LEDGER','Stage lacks history');}
  const receipts=new Map(world.numeric.receipts.map(receipt=>[key(world.numeric.attemptId,receipt.id),receipt]));
  let openingAbilities=direct?world.extensions['teacher-hell/semester-reviews']?.abilities??null:null;
  for(const archive of r.numericArchives){
    assertShape(archive,['attemptId','random','receipts']);ensure(archive.attemptId!==world.numeric.attemptId,'LEDGER','Current attempt also archived');
    validateSettlement({version:1,...archive,evolution:world.numeric.evolution},{historical:direct,openingAbilities});
    const lastAbility=archive.receipts.findLast(x=>x.tgTeacherAbilities)?.tgTeacherAbilities;
    if(direct&&lastAbility)openingAbilities=lastAbility.after;
    for(const receipt of archive.receipts)receipts.set(key(archive.attemptId,receipt.id),receipt);
  }
  if(direct&&r.numericArchives.length&&openingAbilities)ensure(same(openingAbilities,world.numeric.receipts.find(x=>x.tgTeacherAbilities)?.tgTeacherAbilities.before??numericWorld.player.abilities),'LEDGER','Retry changed the retained six-ability head');
  for(const effect of r.effects){
    assertShape(effect,['id','resultId','attemptId','numericReceiptId','order']);validateId(effect.id,'effect');
    const result=results.get(effect.resultId);
    ensure(result?.effectIds.includes(effect.id)&&receipts.has(key(effect.attemptId,effect.numericReceiptId)),'LEDGER','Unlinked numerical effect');
    const h=r.history[effect.order-1],receipt=receipts.get(key(effect.attemptId,effect.numericReceiptId));
    ensure(effect.id===effect.numericReceiptId&&h?.type==='effect'&&h.data.effectId===effect.id&&h.data.resultId===effect.resultId&&h.attemptId===effect.attemptId&&same(h.data.changes,receipt.changes),'LEDGER','Effect differs from numerical history');
    ensure(commits.get(key(h.attemptId,h.operationId))?.numericReceiptIds.includes(effect.numericReceiptId),'LEDGER','Unowned numerical receipt');
  }
  const resultKeys=[];
  for(const event of world.events)for(const result of event.results){
    const h=resultHistory.get(result.id);
    ensure(h&&h.eventId===event.id&&h.stageId===result.stageId&&h.factIds.includes(result.factId)&&stages.get(h.stageId)?.eventId===event.id,'LEDGER','Result lacks stage history');
    ensure(result.settlementId===createId('settlement',[h.attemptId,h.operationId]),'LEDGER','Result points to a different operation');
    resultKeys.push(key(event.id,h.stageId,result.factId,result.subjectId,result.facet));
    for(const id of result.effectIds)ensure(effects.get(id)?.resultId===result.id,'LEDGER','Missing numerical effect receipt');
  }
  unique(resultKeys,k=>k,'semantic result keys');
  validatePrivateTimeHistory(world,commits);
  validateStudentAppearanceHistory(world,commits,receipts);
  validateTgCareerHistory(world,commits);
  const pReceipts=validatePCareerHistory(world,commits,receipts),stateReceipts=validateTeacherStateHistory(world,commits,receipts);
  validatePanelSettlementReads(world,commits,receipts);
  for(const commit of r.commits)for(const id of commit.numericReceiptIds)ensure(effectReceipts.has(key(commit.attemptId,id))||pReceipts.has(key(commit.attemptId,id))||stateReceipts.has(key(commit.attemptId,id)),'LEDGER','Commit references missing effect');
  validateSemesterReviews(world);
  validateAnnualObservations(world,academicProof);validateCohortCompletions(world,academicProof);
  validateCareerCompletion(world,academicProof);
  validateAttemptLineage(world);
  validateEventSelectionHistory(world);
  validateStoryHistory(world);
  validateNpcHistory(world);
  validateHomeroom(world);
  validateAcademicMovements(world);validatePhase20Avg(world,commits);
  return onVerified?onVerified(academicProof):world;
  }finally{if(priorReferences)validationReferences.set(world,priorReferences);else validationReferences.delete(world);}
  });
}
export function restoreWorldState(saved) {
  const world=typeof saved==='string'?JSON.parse(saved):saved;
  validateWorldState(world);return structuredClone(world);
}
