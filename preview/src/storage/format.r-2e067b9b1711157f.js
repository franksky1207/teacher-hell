import {initializeCompilerHistory} from "../runtime/history-query.r-3167398ef2bdbf6b.js";
import {retainCheckedAcademicProjection} from "../runtime/academics.r-2e067b9b1711157f.js";
import {consumeExperimentalSuccessor} from "../runtime/transactions.r-2e067b9b1711157f.js";
import {validateSummerSection} from "./summer.r-2e067b9b1711157f.js";
import {careerResult} from "../runtime/career.r-2e067b9b1711157f.js";
import {frozenTeacherArchiveOfValidatedWorld,frozenTeacherSaveSection} from "../runtime/post-graduation.r-2e067b9b1711157f.js";
import {DIRECT_RULES,LEGACY_RULES,isDirectCareer,isIntegratedDirectCareer} from '../runtime/phase20-rules.js';
import {PHASE20_RATING_KEY} from "../runtime/phase20-rating-data.r-5dc4b494a07ab653.js";
import { semesterRetry,validateCheckedRetryPair,sameCheckedJson } from "../runtime/retry-checkpoint.r-2e067b9b1711157f.js";
import { HOMEROOM_KEY } from "../runtime/homeroom.r-2e067b9b1711157f.js";
import { isFormal } from "../runtime/schedule.r-2e067b9b1711157f.js";
/** Versioned, complete save payload. No migration guesses and no replay on restore. */
import { validateWorldState, parseStoredTransactionSource, sealStoredTransactionDraft, runtimeOf, ensure, same } from "../runtime/model.r-2e067b9b1711157f.js";
import { canonicalData } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { ANNUAL_KEY } from "../runtime/annual.r-2e067b9b1711157f.js";
export const SAVE_VERSION=3;
export const SAVE_KIND='teacher-hell-save';
const checkedTransactionReads=new WeakSet(),openingClaims=new WeakMap();
function checkedSave(input,detach,fromLiveCommit=false,onVerifiedSummer,knownOpening=null,retainAcademic=false) {
  const value=typeof input==='string'?JSON.parse(input):input;
  ensure(value&&value.kind===SAVE_KIND&&value.version===SAVE_VERSION,'VERSION','Unsupported save format/version');
  const envelope=Object.keys(value).sort().join(',');
  ensure(['kind,opening,version,world','kind,opening,postGraduation,version,world'].includes(envelope),'SCHEMA','Unexpected save fields');
  const world=value.world,opening=value.opening;
  return validateWorldState(world,academicProof=>{
  // The witness covers only the snapshot's own validation. All dependencies
  // between it and the proposal below are checked, even with a witness.
  // Capturing a new opening intentionally points at this exact sealed
  // proposal. Its full world audit just ran. Only this resident live path
  // can reuse that audit; all opening and pair checks below still run.
  const sameResidentOpening=fromLiveCommit&&retainAcademic==='proposal'&&opening===world&&Object.isFrozen(world);
  if(opening!==null&&opening!==knownOpening&&!sameResidentOpening)validateWorldState(opening);
  for(const saved of [world,opening].filter(Boolean))ensure([LEGACY_RULES,DIRECT_RULES].includes(saved.versions.rules),'VERSION','Unsupported rules version');
  if(isDirectCareer(world))ensure(opening,'SNAPSHOT','Direct profile requires its opening checkpoint');
  if(opening){
    ensure(opening.versions.rules===world.versions.rules,'VERSION','Opening and world use different rule generations');
    if(isDirectCareer(world))ensure(world.extensions[PHASE20_RATING_KEY]&&opening.extensions[PHASE20_RATING_KEY]&&same(opening.extensions[PHASE20_RATING_KEY]?.opening,world.extensions[PHASE20_RATING_KEY]?.opening),'SNAPSHOT','Immutable career rating baseline differs between checkpoints');
  }
  if(world.extensions[HOMEROOM_KEY])ensure(opening,'SNAPSHOT','Formal continuity saves require their legal opening');
  if(opening){
    if(!semesterRetry(world)&&(world.extensions[HOMEROOM_KEY]||opening.extensions[HOMEROOM_KEY]))ensure(!!world.extensions[HOMEROOM_KEY]&&!!opening.extensions[HOMEROOM_KEY]&&same(world.extensions[HOMEROOM_KEY],opening.extensions[HOMEROOM_KEY]),'SNAPSHOT','Homeroom opening differs');
    if(!semesterRetry(world)&&(world.extensions[ANNUAL_KEY]||opening.extensions[ANNUAL_KEY]))ensure(!!world.extensions[ANNUAL_KEY]&&!!opening.extensions[ANNUAL_KEY]&&same(world.extensions[ANNUAL_KEY],opening.extensions[ANNUAL_KEY]),'SNAPSHOT','Annual observation opening differs from the saved opening');
    if(isDirectCareer(world)){
      const effective=w=>[...runtimeOf(w).numericArchives.flatMap(a=>a.receipts),...w.numeric.receipts];
      const prefix=effective(opening);
      const receipts=effective(world);
      ensure(prefix.every((r,i)=>sameCheckedJson(r,receipts[i])),'SNAPSHOT','Opening ability receipts are not a prefix of this world');
      const before=receipts.slice(prefix.length).find(r=>r.tgTeacherAbilities)?.tgTeacherAbilities.before??world.numeric.evolution.world.player.abilities;
      ensure(same(before,opening.numeric.evolution.world.player.abilities),'SNAPSHOT','Direct abilities differ from their opening checkpoint');
    }
    // Semester retry already compares these same complete canonical prefixes.
    validateCheckedRetryPair(opening,world);
    const wp=runtimeOf(world).plan,op=runtimeOf(opening).plan;
    ensure(isFormal(wp)===isFormal(op)&&(!isFormal(wp)||(wp.validation===op.validation&&wp.id===op.id&&same(wp.career??null,op.career??null)&&wp.calendarVersion===op.calendarVersion&&wp.startYear===op.startYear&&wp.subject===op.subject)),'SNAPSHOT','Snapshot calendar differs from current world');
    ensure(['careerId','playerId','schoolId'].every(k=>opening.identity[k]===world.identity[k]),'SNAPSHOT','Opening belongs to another career/person/school');
    ensure(runtimeOf(opening).revision<=runtimeOf(world).revision,'SNAPSHOT','Opening is newer than world');
    if(!semesterRetry(world))for(const field of ['commits','history'])ensure(runtimeOf(opening)[field].every((entry,index)=>sameCheckedJson(entry,runtimeOf(world)[field][index])),'SNAPSHOT','Opening history is not a prefix of this world');
  }
  const frozen=isIntegratedDirectCareer(world)&&Boolean(careerResult(world));
  if(frozen)ensure(!careerResult(opening),'SNAPSHOT','June completion must preserve the earlier opening checkpoint');
  const anchor=frozen?frozenTeacherArchiveOfValidatedWorld(world):null;
  const finalSection=anchor?(value.postGraduation?.admissions?
    validateSummerSection(value,anchor,onVerifiedSummer,academicProof):frozenTeacherSaveSection(anchor)):null;
  // Only creation from a verified live transaction may add the June section.
  // Imported payloads cannot omit it, invent receipts, or change the rating.
  if(!fromLiveCommit||Object.hasOwn(value,'postGraduation'))
    ensure(finalSection?same(value.postGraduation??null,finalSection):!Object.hasOwn(value,'postGraduation'),
      'POST_GRADUATION','Save has no valid frozen June section or has invalid admission receipts');
  if(retainAcademic){const proposal=retainAcademic==='proposal',readOnly=retainAcademic==='readOnly';
   retainCheckedAcademicProjection(world,academicProof,{proposal,readOnly});
   if(!readOnly)initializeCompilerHistory(world,{proposal});}
  return {kind:SAVE_KIND,version:SAVE_VERSION,world:detach?structuredClone(world):world,opening:opening===null?null:detach?structuredClone(opening):opening,
    ...(finalSection?{postGraduation:finalSection}:{})};
  });
}
// An input JSON string is parsed into a fresh, unaliased object. Re-cloning
// two full careers after the same validation cannot add isolation.
export const restoreSave=input=>checkedSave(input,typeof input!=='string');
 // A new object built from the complete, hash-verified materialized records
 // still goes through all existing V3 rule validation. Avoid duplicating it
 // solely to route it through the old JSON-string reader.
 export function restoreMaterializedV3(fresh,{transactionSource=false,retainAcademic=transactionSource,onVerifiedSummer}={}){
   if(transactionSource){sealStoredTransactionDraft(fresh.world);if(fresh.opening)sealStoredTransactionDraft(fresh.opening,{world:false});}
   const saved=checkedSave(fresh,false,false,onVerifiedSummer,null,retainAcademic);
   if(transactionSource&&saved.opening){Object.freeze(saved);checkedTransactionReads.add(saved);}
   return saved;
 }
// Slow validation does not need to keep the full decoded envelope string.
export async function restoreOwnedText(loadText,{onVerifiedSummer,transactionSource=false,retainAcademic=transactionSource}={}){
  let text=await loadText();
  ensure(typeof text==='string','FORMAT','Expected save JSON text');
  const parsed=transactionSource?parseStoredTransactionSource(text):JSON.parse(text);text=null;
  const saved=checkedSave(parsed,false,false,onVerifiedSummer,null,retainAcademic);
  if(transactionSource&&saved.opening){
    // The transaction parser freezes nested data. Seal the new wrapper too,
    // so checked references cannot be replaced after validation.
    Object.freeze(saved);
    checkedTransactionReads.add(saved);
  }
  return saved;
}
/** Inspect a fully validated save without altering it or guessing missing values. */
export function savedRuleGeneration(payload){
 return isDirectCareer(checkedSave(payload,false).world)?'direct':'legacy';
}
export const createSave=(world,opening=null)=>checkedSave({kind:SAVE_KIND,version:SAVE_VERSION,world,opening},true,true);
/** Used only after the IDB adapter has claimed a strict, exact slot read. */
export function claimCheckedOpening(source){
  if(!checkedTransactionReads.delete(source)||source.opening.identity.attemptId!==source.world.identity.attemptId)return null;
  const claim=Object.freeze({});
  openingClaims.set(claim,source);
  return claim;
}
/** An absent, spent, or nonmatching proof always takes the original validator. */
export function createSaveForStoredTransaction(world,opening,claim,{resident=false}={}){
  const source=openingClaims.get(claim);
  openingClaims.delete(claim);
  const prior=source?.world,prev=prior?.identity,next=world?.identity;
  const reusable=prior&&opening===source.opening&&
    ['careerId','attemptId','playerId','schoolId'].every(k=>prev[k]===next?.[k])&&
    opening.identity.attemptId===prev.attemptId&&
    prior.versions.rules===world.versions.rules&&runtimeOf(prior).revision+1===runtimeOf(world).revision;
  // A real, single-use native claim names the exact old world, not a
  // caller-supplied token. A changed opening or terminal save stays strict.
  if(resident&&reusable&&!careerResult(world)&&consumeExperimentalSuccessor(world,prior)){
    const saved=Object.freeze({kind:SAVE_KIND,version:SAVE_VERSION,world,opening});
    checkedTransactionReads.add(saved);
    return saved;
  }
  if(!resident)return checkedSave({kind:SAVE_KIND,version:SAVE_VERSION,world,opening},true,true,undefined,reusable?opening:null);
  // The caller hands over the draft already isolated from its source by the
  // formal transaction engine. Freeze before validating or issuing credentials.
  const owned=sealStoredTransactionDraft(world);
  const saved=checkedSave({kind:SAVE_KIND,version:SAVE_VERSION,world:owned,
    opening:reusable||opening===world?opening:opening===null?null:sealStoredTransactionDraft(structuredClone(opening),{world:false})},false,true,undefined,reusable?opening:null,'proposal');
  if(saved.opening){Object.freeze(saved);checkedTransactionReads.add(saved);}
  return saved;
}
export function saveToken(record) {
  if(record===undefined)return null;
  ensure(Number.isSafeInteger(record.generation)&&record.generation>0,'VERSION','Invalid storage generation');
  const w=record.payload.world;
  return {generation:record.generation,careerId:w.identity.careerId,attemptId:w.identity.attemptId,revision:runtimeOf(w).revision};
}
export function sameToken(a,b){return same(a,b);}
// Encoding is read-only: all original checks still run, without allocating a
// disposable complete world/opening pair merely to turn it into JSON.
export const encodeSave=payload=>JSON.stringify(checkedSave(payload,false));
export const sameRequest=(a,b)=>canonicalData(a)===canonicalData(b);
