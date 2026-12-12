import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {teacherPolicyTransition} from '../../src/player/p-state.js';
import {prepareWorldOperation} from '../../src/runtime/transactions.js';
import {restoreWorldState,runtimeOf} from '../../src/runtime/model.js';
import {rescueCardInventory,rescueCardFinalSlot} from '../../src/runtime/rescue-card-state.js';
import {nextProgression} from '../../src/runtime/progression.js';
import {pendingPanelSettlement} from '../../src/runtime/panel-settlement.js';
import {saveToken,sameToken} from '../../src/storage/format.js';
import {formalSlot} from '../../src/runtime/schedule.js';
import {createId} from '../../src/contracts/foundation.js';
import {canonicalData} from '../../src/changes/settlement.js';
import {teacherStatePolicyId} from '../../src/runtime/teacher-state-policy.js';
import {tgDrawRecord} from '../../src/runtime/tg-career-state.js';
import {academicAt} from './senior-academic.js';
import {id,request} from './runtime.js';

const n=w=>w.numeric.evolution.world;
const options={enablePCareer:true,enableTGCareer:true,enableP6:true};
const args={abilityDraft:createDirectAbilityDraft(75,'normal'),seed:75,difficulty:'normal',subject:'數學',
 careerKey:'21-a-isolated-0',taipeiDate:'2026-12-10'};
// The 21-A–C suites intentionally exercise the retained manual-use rule generation.
const baseline=()=>createIntegratedDirectOpening({...args,legacyBalance:true});
const op=(w,o,kind='routine',name=o[0].type)=>({...request(w,name+'-'+runtimeOf(w).revision,o),calendarContext:{kind}});
const apply=(w,o,kind,name)=>prepareWorldOperation(w,op(w,o,kind,name)).world;
const use=(w,state='精神')=>op(w,[{type:'rescue-card-use',state}]);
const readUse=w=>apply(w,[{type:'rescue-card-ack',resultId:rescueCardInventory(w).pendingUse.resultId}]);
const ack=w=>{const p=pendingPanelSettlement(w);return p?apply(w,[{type:'panel-settlement-read',receiptId:p.receiptId}]):w;};

// Isolated setup: a deterministic adoption projection supplies low input
// values. It is a test-owned, validated v3 fixture, not an official R result.
function lowFixture(w,values){
 const out=apply(w,[{type:'sample',stream:'events',id:'21a-fixture-setup',weights:[1]}]);
 const rt=runtimeOf(out),owner=rt.commits.at(-1),attemptId=out.identity.attemptId,date=out.position.date;
 const receiptId=teacherStatePolicyId(attemptId,owner.id,'adopt',date);
 const transition=teacherPolicyTransition('adopt',values);
 const numerical={attemptId,id:receiptId,date,sequence:1,operation:{type:'teacher-state-policy',kind:'adopt'}};
 out.numeric.receipts.push({id:receiptId,date,sequence:1,request:canonicalData(numerical),changes:[],recovery:null,teacherStatePolicy:transition});
 n(out).teacherStates=transition.after;
 const order=rt.history.length+1,h={id:createId('history',[attemptId,owner.id,String(order)]),order,operationId:owner.id,attemptId,
  type:'teacher-state-policy',eventId:null,stageId:null,factIds:[],at:{date,slotId:out.position.slotId},cursor:rt.plan.cursor,data:{kind:'adopt',receiptId}};
 rt.history.push(h);owner.historyIds.push(h.id);owner.numericReceiptIds.push(receiptId);
 return restoreWorldState(out);
}
const lowValues=(v,rest=100)=>({精神:v,熱忱:rest,情緒:rest,掌控:rest});
function chooseZeroTg(w,first='2026-07-20'){
 for(let d=Number(first.slice(-2));d<=31;d++){
  const at=academicAt(w,first.slice(0,-2)+String(d).padStart(2,'0'));
  const day=formalSlot(at).day;
  if(day.kind!=='summer-camp')continue;
  if(tgDrawRecord(at).selected.length===0)return apply(at,[{type:'tg-career-draw'}],'formal-event');
 }
 throw new Error('Fixed sample lacks a zero-draw summer class day');
}
function opened(careerKey=args.careerKey,legacyBalance=true){
 const opening=createIntegratedDirectOpening({...args,careerKey,legacyBalance});
 let w=apply(opening,[{type:'p-adopt'}],'formal-event');
 w=apply(w,[{type:'academic',action:'open'}]);
 return {opening,w};
}
function daily(value=4,rest=100,legacyBalance=true){
 const {opening,w}=opened(args.careerKey,legacyBalance);const drawn=chooseZeroTg(w);
 const thin=lowFixture(drawn,lowValues(value,rest));
 // Date/slot isolation follows the project's existing academic test helper.
 // The real hold/window is established by school-action → finish-slot below.
 const end=academicAt(thin,thin.position.date,formalSlot(thin).day.slots.at(-1).id);
 assert.equal(rescueCardFinalSlot(end),true);
 const next=nextProgression(end,options);
 assert.equal(next.request.operations[0].type,'school-action');
 const closed=ack(prepareWorldOperation(end,next.request).world);
 return {opening,closed,end};
}
function ready(amount=96,rest=100){
 const data=daily(100-amount,rest);
 assert.deepEqual(data.closed.position,data.end.position);
 return data;
}
function memory(initial){
 let payload=structuredClone(initial),generation=1,writes=0,fail=false;
 let token=saveToken({payload,generation});
 return {fail(){fail=true;},writes(){return writes;},async read(){return structuredClone({payload,token});},async inspect(){return {token:structuredClone(token)};},
  async write(slot,next,expected){if(!sameToken(expected,token))throw Object.assign(Error('CAS'),{code:'STALE'});
   if(fail){fail=false;throw Error('simulated quota failure');}payload=structuredClone(next);token=saveToken({payload,generation:++generation});writes++;return this.read();}};
}

export {n,options,args,baseline,op,apply,use,readUse,ack,lowFixture,lowValues,opened,daily,ready,memory};
