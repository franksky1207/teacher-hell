/** A bounded exact-runtime feasibility case. No career runner, scenario
 * synthesis, state substitution, simulated date, or terminal save. */
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {preferUnusedOpeningNames} from '../../src/runtime/opening-name-memory.js';
import {pendingPhase21dNarration} from '../../src/runtime/phase21d-narration.js';
import {nextProgression} from '../../src/runtime/progression.js';
import {prepareWorldOperation,prepareWorldSequenceWithStories} from '../../src/runtime/transactions.js';
import {createId} from '../../src/contracts/foundation.js';
import {runtimeOf} from '../../src/runtime/model.js';
import {createSave,encodeSave} from '../../src/storage/format.js';

export const CASE = Object.freeze({seed:25025, difficulty:'normal', budget:8, day:'2026-07-20', slot:'early', maxMs:30000});
const operations = [
 'phase21d-narration-page','phase21d-narration-page','phase21d-narration-page',
 'phase21d-narration-page','phase21d-narration-page','p-adopt','academic','tg-career-draw',
];
const assert = (ok,message)=>{if(!ok)throw Error(message);};
const text = new TextEncoder();
const sha = async string=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',text.encode(string))),
 n=>n.toString(16).padStart(2,'0')).join('');
const hash = value=>sha(JSON.stringify(value));

export function freshOpening() {
 const {seed,difficulty}=CASE;
 const w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase25-headless-day1',
  taipeiDate:'2026-12-12',teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 assertBoundary(w,0);
 return w;
}

export function assertBoundary(w,completed) {
 assert(Number.isInteger(completed)&&completed>=0&&completed<=CASE.budget,'Fixed headless proof command cap');
 assert(w.position.date===CASE.day&&w.position.slotId===CASE.slot,'Fixed opening slot only');
 assert(runtimeOf(w).revision===completed+1,'Unexpected revision');
}

export function nextBoundedRequest(w,index) {
 assertBoundary(w,index);
 assert(index<CASE.budget,'Fixed headless proof command cap');
 const pending=pendingPhase21dNarration(w);
 let request;
 if(pending) {
  // Exact request shape submitted by game.js: one authorized reader page.
  const revision=runtimeOf(w).revision,type='phase21d-narration-page';
  request={id:createId('operation',[w.identity.attemptId,type,String(revision)]),
   attemptId:w.identity.attemptId,actorId:w.identity.playerId,expectedRevision:revision,
   preconditions:[],calendarContext:{kind:'routine'},operations:[{type,sourceId:pending.sourceId,page:pending.page+1}]};
 } else {
  const next=nextProgression(w,{enablePCareer:true,enableTGCareer:true,enableP6:true});
  assert(next.status==='action','Formal controller did not authorize the fixed next step');
  request=next.request;
 }
 assert(request?.operations?.length===1&&request.operations[0].type===operations[index],'Unexpected operation outside fixed proof');
 assert(index!==6||request.operations[0].action==='open','Only initial formal school opening allowed');
 return request;
}

export async function boundaryProof(w,request=null) {
 const r=runtimeOf(w),n=w.numeric.evolution.world;
 const [world,rng,roster,transactions,selected]=await Promise.all([
  hash(w),hash(w.random),hash({people:n.people,registry:n.registry,relationships:n.relationships}),
  hash({formal:r.commits,numeric:w.numeric.receipts}),hash(w.events),
 ]);
 return {position:w.position,revision:r.revision,world,rng,roster,transactions,selected,
  personCount:Object.keys(n.people).length,
  teacherAbilities:n.player.abilities,teacherStates:n.teacherStates,
  historyCount:r.history.length,numericReceiptCount:w.numeric.receipts.length,
  requestHash:request?await hash(request):null};
}

export const encodedProof = async encoded=>({bytes:text.encode(encoded).length,sha256:await sha(encoded)});

export async function runDirect() {
 const start=performance.now(),opening=freshOpening();
 // The native Worker applies the same formally supported opening-only name
 // de-duplication with the empty ledger of our new browser context.
 preferUnusedOpeningNames(opening,[]);
 const bounds=[await boundaryProof(opening)],requested=[],requests=[];
 let world=opening,previous,lastRequest;
 const singleBegin=performance.now();
 for(let i=0;i<CASE.budget;i++) {
  assert(performance.now()-start<CASE.maxMs,'Bounded elapsed-time cap');
  lastRequest=nextBoundedRequest(world,i);requested.push(lastRequest.operations[0].type);requests.push(lastRequest);
  previous=world;
  const result=prepareWorldOperation(world,lastRequest);
  assert(!result.duplicate&&result.receipt.id===lastRequest.id,'Expected actual first commit');
  world=result.world;
  assertBoundary(world,i+1);
  bounds.push(await boundaryProof(world,lastRequest));
 }
 const singleCommitsMs=Math.round(performance.now()-singleBegin);
 const repeated=prepareWorldOperation(world,lastRequest);
 assert(repeated.duplicate&&repeated.receipt.id===lastRequest.id,'Expected exact commit replay');
 assert(JSON.stringify(repeated.world)===JSON.stringify(world)&&previous!==world,'Replay changed formal state');
 const final=await encodedProof(encodeSave(createSave(world,opening)));
 // Existing production-core acceleration, not the historic 21-F proxy or
 // its runner. The producer cannot synthesize a request or revisit a slot.
 let i=0;
 const batchBegin=performance.now();
 const batch=await prepareWorldSequenceWithStories(opening,context=>{
  assert(i<CASE.budget&&performance.now()-start<CASE.maxMs,'Bounded exact sequence cap');
  assert(context.position.date===CASE.day&&context.position.slotId===CASE.slot&&context.revision===i+1,
   'Exact ordered command left its reserved starting slot');
  return {request:requests[i++]};
 },{headless:true,limit:CASE.budget,returnAt:CASE.budget,retryOpening:opening,
  progressionOptions:{enablePCareer:true,enableTGCareer:true,enableP6:true}});
 const indexedSequenceMs=Math.round(performance.now()-batchBegin);
 assert(i===CASE.budget&&batch.receipts.length===CASE.budget,'Unexpected exact sequence length');
 assertBoundary(batch.world,CASE.budget);
 assert(await hash(batch.receipts)===await hash(runtimeOf(world).commits.slice(-CASE.budget)),'Indexed exact sequence receipt divergence');
 assert(await hash(batch.world)===bounds.at(-1).world,'Indexed exact sequence world divergence');
 const batchFinal=await encodedProof(encodeSave(createSave(batch.world,opening)));
 assert(batchFinal.sha256===final.sha256&&batchFinal.bytes===final.bytes,'Indexed exact sequence v3 divergence');
 assert(bounds[0].rng!==bounds.at(-1).rng,'The proof must include formal RNG work');
 assert(performance.now()-start<CASE.maxMs,'Bounded elapsed-time cap');
 return {requested,bounds,final,singleCommitsMs,indexedSequenceMs,indexedSequenceParity:true,elapsedMs:Math.round(performance.now()-start)};
}
