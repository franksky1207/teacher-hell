import {beginDraft,finishDraft} from "./transaction-cow.r-3167398ef2bdbf6b.js";
import {BALANCE_21D,FLOOR_21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {hasDirectTeacher,withDirectAbilities} from '../player/direct-abilities.js';
import {cStoryAbilityTransition} from '../player/c-story-abilities.js';
import {P_STATE_VERSION,pTeacherTransition,validatePTeacherDelta,validateTgTeacherDelta,tgTeacherTransition,zeroPOffset,directTeacherTransition,teacherPolicyTransition,storyAbilityAverage,scaledStoryStateTransition,rescueCardTransition} from "../player/p-state.r-5dc4b494a07ab653.js";
import { assertShape, identifier, STATE_NAMES } from '../player/panel.js';
import { finite, applyDelta } from '../numeric/math.js';
import { createRandom, restoreRandom } from '../numeric/random.js';
import { validateEvolution, restoreEvolution, advanceDay, gameDate } from "../evolution/time.r-5dc4b494a07ab653.js";
import { deriveWorldPanel } from "../social/reputation.r-5dc4b494a07ab653.js";
import { validateChange } from './targets.js';
import { shockDelta, validateShock, validateRecovery } from './model.js';

const clone=value=>structuredClone(value);
/** Same strict JSON-data boundary as canonicalData, without constructing a
 * discarded full-career string when a caller only needs type validation. */
export function validateData(value){
  if(value===null||['boolean','string'].includes(typeof value))return;
  if(typeof value==='number'){finite(value);return;}
  if(Array.isArray(value)){
    if(Object.getPrototypeOf(value)!==Array.prototype||Reflect.ownKeys(value).length!==value.length+1)throw new TypeError('Dense data arrays required');
    for(let i=0;i<value.length;i++){
      const d=Object.getOwnPropertyDescriptor(value,String(i));
      if(!d||!d.enumerable||!Object.hasOwn(d,'value'))throw new TypeError('Array data properties required');
      validateData(d.value);
    }
    return;
  }
  // In an unconstrained JSON object the schema is its own enumerable data
  // keys. One descriptor walk proves the same shape and validates every child.
  if(!value||typeof value!=='object'||Object.getPrototypeOf(value)!==Object.prototype)throw new TypeError('Invalid player object shape');
  for(const key of Reflect.ownKeys(value)){
    const d=Object.getOwnPropertyDescriptor(value,key);
    if(typeof key!=='string'||!d?.enumerable||!Object.hasOwn(d,'value'))throw new TypeError('Invalid player object shape');
    validateData(d.value);
  }
}
// Canonical JSON data only: rejects getters, symbols, undefined and non-finite numbers.
export function canonicalData(value) {
  if (value===null || typeof value==='boolean' || typeof value==='string') return JSON.stringify(value);
  if (typeof value==='number') {finite(value);return JSON.stringify(value);}
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value)!==Array.prototype || Reflect.ownKeys(value).length!==value.length+1) throw new TypeError('Dense data arrays required');
    for(let i=0;i<value.length;i++) {
      const d=Object.getOwnPropertyDescriptor(value,String(i));
      if(!d||!d.enumerable||!Object.hasOwn(d,'value')) throw new TypeError('Array data properties required');
    }
    return `[${Array.from(value,v=>canonicalData(v)).join(',')}]`;
  }
  assertShape(value,Object.keys(value ?? {}));
  return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${canonicalData(value[key])}`).join(',')}}`;
}
function requestShape(request) {
  const encoded=canonicalData(request);
  assertShape(request,['attemptId','id','sequence','date','operation']);
  identifier(request.attemptId);identifier(request.id);gameDate(request.date);
  if (!Number.isSafeInteger(request.sequence)||request.sequence<1) throw new RangeError('Positive confirmation sequence required');
  return encoded;
}
function validateOperation(world,operation,receiptDate=null) {
  const balanced=Object.hasOwn(operation,'balance');
  if(balanced&&(operation.balance!==BALANCE_21D||!hasDirectTeacher(world)))throw new RangeError('Unknown direct balance policy');
  if (operation.type==='direct') {
    assertShape(operation,['type','changes']);
    if(!Array.isArray(operation.changes)) throw new TypeError('Changes required');
    for(const change of operation.changes) {validateChange(world,change,{receiptDate});finite(change.delta);}
  } else if(operation.type==='shock') {
    assertShape(operation,['type','effects']);
    if(!Array.isArray(operation.effects)) throw new TypeError('Shock effects required');
    for(const effect of operation.effects) {
      assertShape(effect,['target','code','severity','direction','scale']);validateShock(effect);
      validateChange(world,{target:effect.target,code:effect.code,delta:0},{receiptDate});
    }
  } else if(operation.type==='recovery') {
    assertShape(operation,['type','context']);validateRecovery(operation.context);
  } else if(operation.type==='p-teacher-state'||operation.type==='tg-teacher-state'){
    const p=operation.type==='p-teacher-state',scaled=Object.hasOwn(operation,'abilityAverage');
    assertShape(operation,['type',p?'category':'storyType','raw',...(scaled?['abilityAverage']:[]),...(balanced&&scaled?['balance']:[])]);
    if(scaled&&(!hasDirectTeacher(world)||!Number.isFinite(operation.abilityAverage)||operation.abilityAverage<0||operation.abilityAverage>100))
      throw new RangeError('Story state scaling requires a direct profile and a legal ability average');
    (p?validatePTeacherDelta:validateTgTeacherDelta)(p?operation.category:operation.storyType,operation.raw);

  } else if(operation.type==='rescue-card-use'){
    assertShape(operation,['type','state',...(balanced?['balance']:[])]);
    if(!hasDirectTeacher(world)||!STATE_NAMES.includes(operation.state))throw new RangeError('Invalid rescue card target');
  } else if(operation.type==='teacher-state-policy'){
    const hasDifficulty=Object.hasOwn(operation,'difficulty');
    assertShape(operation,['type','kind',...(hasDifficulty?['difficulty']:[])]);
    if(!['adopt','holiday','semester'].includes(operation.kind))throw new RangeError('Unknown teacher state policy');
    if(hasDifficulty&&(!hasDirectTeacher(world)||operation.kind!=='semester'||!Object.hasOwn(FLOOR_21D,operation.difficulty)))
      throw new RangeError('Invalid semester difficulty');
  } else if(operation.type==='tg-teacher-abilities'){
    assertShape(operation,['type','raw']);
    if(!hasDirectTeacher(world))throw new RangeError('Direct story abilities require the direct teacher contract');
    cStoryAbilityTransition(world.player.abilities,operation.raw);
  } else throw new RangeError('Unknown numerical operation');
}
export function validateSettlement(state,{historical=false,openingAbilities=null}={}) {
  assertShape(state,['version','attemptId','evolution','random','receipts']);
  if(state.version!==1) throw new RangeError('Unknown settlement version');
  identifier(state.attemptId);validateEvolution(state.evolution);restoreRandom(state.random);
  if (!Array.isArray(state.receipts)) throw new TypeError('Ordered receipts required');
  const ids=new Set(),windows=new Map();let priorDate=null;
  let lastAbilities=null;
  const initialAbilities=openingAbilities??state.receipts.find(r=>r?.tgTeacherAbilities)?.tgTeacherAbilities.before??state.evolution.world.player.abilities;
  for (let i=0;i<state.receipts.length;i++) {
    const r=state.receipts[i];
    assertShape(r,['id','sequence','date','request','changes','recovery',...(Object.hasOwn(r,'pTeacherState')?['pTeacherState']:[]),...(Object.hasOwn(r,'tgTeacherAbilities')?['tgTeacherAbilities']:[]),...(Object.hasOwn(r,'tgTeacherState')?['tgTeacherState']:[]),...(Object.hasOwn(r,'teacherStatePolicy')?['teacherStatePolicy']:[]),...(Object.hasOwn(r,'rescueCardState')?['rescueCardState']:[])]);identifier(r.id);gameDate(r.date);
    if(r.sequence!==i+1||ids.has(r.id)||r.date>state.evolution.clock.date||(priorDate!==null&&r.date<priorDate)) throw new RangeError('Invalid receipt order');
    ids.add(r.id);priorDate=r.date;
    const request=JSON.parse(r.request);
    if(requestShape(request)!==r.request||request.attemptId!==state.attemptId||request.id!==r.id||request.sequence!==r.sequence||request.date!==r.date) throw new RangeError('Receipt identity mismatch');
    validateOperation(state.evolution.world,request.operation,r.date);
    if ((request.operation.type==='recovery') !== (r.recovery!==null)) throw new RangeError('Recovery receipt type mismatch');
    for(const [type,field] of [['p-teacher-state','pTeacherState'],['tg-teacher-state','tgTeacherState']]){
      if((request.operation.type===type)!==Object.hasOwn(r,field))throw new RangeError('Story teacher state receipt type mismatch');
      if(request.operation.type!==type)continue;
      const op=request.operation,receipt=r[field],scaled=Object.hasOwn(op,'abilityAverage');
      if(!receipt||r.changes.length!==0)throw new RangeError('Invalid teacher state receipt');
      // 20-D records the state effect before the same result's ability effect,
      // so the current ability chain here is the pre-result authority.
      if(scaled&&op.abilityAverage!==storyAbilityAverage(lastAbilities??initialAbilities))
        throw new RangeError('Story state multiplier differs from pre-result abilities');
      const expected=scaled?scaledStoryStateTransition(op.raw,receipt.before,op.abilityAverage,op.balance):
        receipt.version===2?directTeacherTransition(op.raw,receipt.before):
        (type==='p-teacher-state'?pTeacherTransition:tgTeacherTransition)(op.category??op.storyType,op.raw,receipt.base,receipt.previousOffset);
      if(canonicalData(receipt)!==canonicalData(expected))throw new RangeError('Story teacher state receipt changed');
    }
    const abilities=r.tgTeacherAbilities;
    if((request.operation.type==='tg-teacher-abilities')!==Object.hasOwn(r,'tgTeacherAbilities')||
       Object.hasOwn(r,'tgTeacherAbilities')&&(!abilities||r.changes.length!==0||
        canonicalData(abilities)!==canonicalData(cStoryAbilityTransition(abilities.before,request.operation.raw))||
        (lastAbilities??openingAbilities)!==null&&canonicalData(abilities.before)!==canonicalData(lastAbilities??openingAbilities)))
      throw new RangeError('T/G teacher ability receipt changed');
    if(abilities)lastAbilities=abilities.after;
    if((request.operation.type==='teacher-state-policy')!==Object.hasOwn(r,'teacherStatePolicy')||
       r.teacherStatePolicy&&(r.changes.length!==0||canonicalData(r.teacherStatePolicy)!==canonicalData(teacherPolicyTransition(request.operation.kind,r.teacherStatePolicy.before,request.operation.difficulty))))throw new RangeError('Invalid teacher state policy receipt');
    if((request.operation.type==='rescue-card-use')!==Object.hasOwn(r,'rescueCardState')||
       Object.hasOwn(r,'rescueCardState')&&(!r.rescueCardState||r.changes.length||
        canonicalData(r.rescueCardState)!==canonicalData(rescueCardTransition(request.operation.state,r.rescueCardState.before,request.operation.balance))))
      throw new RangeError('Invalid rescue card numerical receipt');
    if (request.operation.type==='direct' && canonicalData(request.operation.changes)!==canonicalData(r.changes)) throw new RangeError('Direct receipt changed');
    if (request.operation.type==='recovery') {
      if(!windows.has(r.date)) windows.set(r.date,[]);
      const c=request.operation.context;windows.get(r.date).push([c.startHour,c.startHour+c.hours]);
    }
    if(!Array.isArray(r.changes)) throw new TypeError('Receipt changes required');
    for(const change of r.changes) {validateChange(state.evolution.world,change,{receiptDate:r.date});finite(change.delta);}
    if (r.recovery!==null) {
      assertShape(r.recovery,['favorableAttempt','opportunity','improved','worsened']);
      if(typeof r.recovery.favorableAttempt!=='boolean'||typeof r.recovery.opportunity!=='boolean') throw new TypeError('Invalid recovery audit');
      for(const list of [r.recovery.improved,r.recovery.worsened]) if(!Array.isArray(list)||new Set(list).size!==list.length||list.some(name=>!STATE_NAMES.includes(name))) throw new RangeError('Invalid recovery state audit');
    }
  }
  if(!historical&&lastAbilities!==null&&canonicalData(lastAbilities)!==canonicalData(state.evolution.world.player.abilities))
    throw new RangeError('Direct teacher abilities differ from the last committed result');
  for(const day of windows.values()) {
    day.sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<day.length;i++) if(day[i][0]<day[i-1][1]) throw new RangeError('Overlapping recovery receipts');
  }
  return state;
}
/** Use a restored opening world and a new attemptId for a retry; never reuse old receipts. */
export function startSettlement(evolution,{seed,attemptId}) {
  return validateSettlement({version:1,attemptId,evolution:restoreEvolution(evolution),random:createRandom(seed).snapshot(),receipts:[]});
}
export function restoreSettlement(saved) {
  const state=typeof saved==='string'?JSON.parse(saved):saved;
  validateSettlement(state);return clone(state);
}
function resolveOperation(world,operation,rng) {
  if(operation.type==='direct') {
    assertShape(operation,['type','changes']);
    if(!Array.isArray(operation.changes)) throw new TypeError('Changes required');
    operation.changes.forEach(change=>{validateChange(world,change);finite(change.delta);});
    return {changes:clone(operation.changes),recovery:null};
  }
  if(operation.type==='shock') {
    assertShape(operation,['type','effects']);
    if(!Array.isArray(operation.effects)) throw new TypeError('Shock effects required');
    return {changes:operation.effects.map(effect=>{
      assertShape(effect,['target','code','severity','direction','scale']);
      const change={target:effect.target,code:effect.code,delta:shockDelta(effect,rng)};
      validateChange(world,change);return change;
    }),recovery:null};
  }
  if(operation.type==='tg-teacher-abilities'){
    assertShape(operation,['type','raw']);
    if(!hasDirectTeacher(world))throw new RangeError('Direct story abilities require the direct teacher contract');
    const transition=cStoryAbilityTransition(world.player.abilities,operation.raw);
    world.player=withDirectAbilities(world.player,transition.after);
    return {changes:[],recovery:null,tgTeacherAbilities:transition};
  }
  if(operation.type==='p-teacher-state'||operation.type==='tg-teacher-state'){
    const p=operation.type==='p-teacher-state';
    validateOperation(world,operation);
    if(!world.teacherStates)throw new RangeError('Teacher states must be initialized before story settlement');
    const direct=hasDirectTeacher(world);
    if(direct&&operation.abilityAverage!==storyAbilityAverage(world.player.abilities))
      throw new RangeError('New direct story effects require the pre-result ability average');
    const transition=direct?scaledStoryStateTransition(operation.raw,world.teacherStates,operation.abilityAverage,operation.balance):
      directTeacherTransition(operation.raw,world.teacherStates);
    world.teacherStates=transition.after;
    return {changes:[],recovery:null,[p?'pTeacherState':'tgTeacherState']:transition};
  }
  if(operation.type==='rescue-card-use'){
    validateOperation(world,operation);
    const transition=rescueCardTransition(operation.state,world.teacherStates,operation.balance);
    world.teacherStates=transition.after;
    return {changes:[],recovery:null,rescueCardState:transition};
  }
  if(operation.type==='teacher-state-policy'){
    validateOperation(world,operation);
    const adopting=operation.kind==='adopt';
    if(adopting===!!world.teacherStates)throw new RangeError('Invalid teacher state adoption or recovery');
    const panel=adopting?deriveWorldPanel(world):null;
    const transition=teacherPolicyTransition(operation.kind,adopting?Object.fromEntries(STATE_NAMES.map(k=>[k,panel[k]])):world.teacherStates,operation.difficulty);
    delete world.pTeacherState;
    world.teacherStates=transition.after;
    return {changes:[],recovery:null,teacherStatePolicy:transition};
  }
  throw new RangeError('Unknown numerical operation');
}
/** Shared numerical transaction path. Only caller-owned validated state enters here. */
function prepareConfirmed(saved,request,lookup,compilerOwned=false) {
  requestShape(request);
  if(request.attemptId!==saved.attemptId) throw new RangeError('Wrong school-year attempt');
  const encoded=canonicalData(request),prior=lookup(request.id);
  if(prior) {
    if(prior.request!==encoded) throw new RangeError('Confirmed result cannot be changed');
    return null;
  }
  if(request.sequence!==saved.receipts.length+1||request.date!==saved.evolution.clock.date||(saved.evolution.clock.lastNaturalDate!==request.date&&!(request.operation.type==='teacher-state-policy'&&request.operation.kind==='adopt'))) throw new RangeError('Result confirmation must match next sequence and current date');
  if(request.operation.type==='recovery')throw new RangeError('Random recovery is retired; old receipts are read-only');
  // Only the formal in-memory compiler can share its sealed source.
  // Standalone and untrusted settlement still take the original route.
  const before=performance.now();
  const cow=compilerOwned&&Object.isFrozen(saved.evolution);
  const draft=cow?beginDraft(saved.evolution):clone(saved.evolution),rng=restoreRandom(saved.random),world=draft.world;
  globalThis.phase26gPerf?.('numeric-draft',before,{cow});
  // Detach effect targets too: later caller edits must never change locked receipts.
  const {changes,recovery,pTeacherState,tgTeacherState,tgTeacherAbilities,teacherStatePolicy,rescueCardState}=resolveOperation(world,clone(request.operation),rng);
  for(const change of changes) {
    const record=validateChange(world,change);finite(change.delta);
    record[change.code]=applyDelta(record[change.code],change.delta);
  }
  const validateStart=performance.now(),evolution=cow?finishDraft(draft):draft;
  validateEvolution(evolution);
  globalThis.phase26gPerf?.('numeric-finalize-validate',validateStart,{cow});
  const receipt={id:request.id,sequence:request.sequence,date:request.date,request:encoded,changes,recovery,...(pTeacherState?{pTeacherState}:{}),...(tgTeacherState?{tgTeacherState}:{}),...(tgTeacherAbilities?{tgTeacherAbilities}:{}),...(teacherStatePolicy?{teacherStatePolicy}:{}),...(rescueCardState?{rescueCardState}:{})};
  return {evolution,random:rng.snapshot(),receipt};
}
/** Pure import-safe path: audit the supplied ledger; publish only a complete envelope. */
export function settleResult(saved,request) {
  validateSettlement(saved);
  const prepared=prepareConfirmed(saved,request,id=>saved.receipts.find(r=>r.id===id));
  if(!prepared)return clone(saved);
  return {version:1,attemptId:saved.attemptId,evolution:prepared.evolution,random:prepared.random,receipts:[...clone(saved.receipts),prepared.receipt]};
}

/** Reassemble an atomically stored checkpoint and its append-only receipt rows. */
export function restoreSettlementCheckpoint(checkpoint,receipts) {
  assertShape(checkpoint,['version','attemptId','evolution','random','receiptCount']);
  if(!Number.isSafeInteger(checkpoint.receiptCount)||checkpoint.receiptCount<0||!Array.isArray(receipts)||receipts.length!==checkpoint.receiptCount) throw new RangeError('Checkpoint/receipt count mismatch');
  const {version,attemptId,evolution,random}=checkpoint;
  return restoreSettlement({version,attemptId,evolution,random,receipts});
}

/** Exclusive in-memory owner. Audit JSON once, then index immutable historical receipts.
 * Never accepts a trusted flag or exposes internal state. snapshot() is the save boundary.
 * No receipt is dropped; snapshots retain the original version-1 JSON contract.
 */
const nativeSettlementViews=new WeakMap();
// The native session is private to the formal stored compiler. Public
// settlement readers retain their independent checks and detached copies.
export const compilerDirectPanel=session=>nativeSettlementViews.has(session)?session.directPanel():null;
export const compilerSettlementSnapshot=session=>nativeSettlementViews.get(session)?.()??session.snapshot();
export function createCompilerSettlementSession(saved){
  if(!Object.isFrozen(saved)||!Object.isFrozen(saved.receipts))throw new TypeError('Numeric source is not immutable');
  return acquireSettlementSession(saved,true);
}
export function createSettlementSession(saved){return acquireSettlementSession(restoreSettlement(saved),false);}
function acquireSettlementSession(state,native){
  let ids=null,generation=0;
  const result=Object.freeze({
    cursor:()=>({attemptId:state.attemptId,date:state.evolution.clock.date,year:state.evolution.world.player.year,nextSequence:state.receipts.length+1}),
    snapshot:()=>clone(state),
    projectionGeneration:()=>generation,
    classroomStudentIds:()=>state.evolution.world.classroom.studentIds.slice(),
    hasDueTransfer:date=>state.evolution.world.registry?.transfers.some(t=>t.status==='scheduled'&&t.dueDate<=date)??false,
    directPanel:()=>state.evolution.world.player.abilities&&state.evolution.world.teacherStates&&!state.evolution.world.pTeacherState
      ?{...state.evolution.world.player.abilities,...state.evolution.world.teacherStates}:null,
    checkpoint:()=>{const t=performance.now(),out=clone({version:state.version,attemptId:state.attemptId,evolution:state.evolution,random:state.random,receiptCount:state.receipts.length});
      globalThis.phase26gPerf?.('v4-numeric-checkpoint-clone',t);return out;},
    world:()=>clone(state.evolution.world),
    teacherStates:()=>clone(state.evolution.world.teacherStates),
    advanceDay(input) {
      const t=performance.now();
      const {clock,world}=state.evolution, keys=Object.keys(input);
      const exactInput=keys.length===5&&['date','schoolYearId','openingId','serviceYear','teacherTenure'].every(k=>Object.hasOwn(input,k));
      // The existing same-day branch is an exact no-op on an already audited
      // snapshot. A date, attempt, identifier, or tenure mismatch always takes
      // advanceDay, including the original error checks.
      if(native&&Object.isFrozen(state.evolution)&&exactInput&&clock.lastNaturalDate===input.date&&
         input.date===clock.date&&input.schoolYearId===clock.schoolYearId&&input.openingId===clock.openingId&&
         input.serviceYear===world.player.year&&Number.isSafeInteger(input.teacherTenure)&&
         input.teacherTenure>=input.serviceYear&&(world.player.version!==2||
          input.teacherTenure===(world.player.origin.count===4?10:20)+input.serviceYear-1)){
       globalThis.phase26gPerf?.('v4-numeric-day',t,{sameDay:true,reused:true});
       return clone(clock);
      }
      const evolution=advanceDay(state.evolution,input);
      globalThis.phase26gPerf?.('v4-numeric-day',t,{sameDay:state.evolution.clock.lastNaturalDate===input.date});
      state={...state,evolution};generation++;
      return clone(evolution.clock);
    },
    settle(request) {
      ids??=new Map(state.receipts.map(r=>[r.id,r]));
      const prepared=prepareConfirmed(state,request,id=>ids.get(id),native);
      if(!prepared)return clone(ids.get(request.id));
      // All potentially rejecting numeric/structural checks completed before publication.
      state={...state,evolution:prepared.evolution,random:prepared.random};generation++;
      if(native)state={...state,receipts:[...state.receipts,prepared.receipt]};else state.receipts.push(prepared.receipt);
      ids.set(prepared.receipt.id,prepared.receipt);
      return clone(prepared.receipt);
    },
  });
  if(native)nativeSettlementViews.set(result,()=>state);
  return result;
}
export function settleResults(saved,requests) {
  if(!Array.isArray(requests)) throw new TypeError('Ordered requests required');
  let next=restoreSettlement(saved);
  for(const request of requests) next=settleResult(next,request);
  return next;
}
export function advanceSettlementDay(saved,input) {
  const next=restoreSettlement(saved);next.evolution=advanceDay(next.evolution,input);
  return validateSettlement(next);
}
/** Fast holiday is exactly the same daily fold: natural once, then explicit ordered results. */
export function advanceSchedule(saved,days) {
  if(!Array.isArray(days)) throw new TypeError('Explicit daily schedule required');
  let next=restoreSettlement(saved);
  for(const day of days) {
    assertShape(day,['natural','results']);
    next=advanceSettlementDay(next,day.natural);
    next=settleResults(next,day.results);
  }
  return next;
}
