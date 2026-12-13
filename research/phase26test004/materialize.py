"""Compose isolated TEST-004 and preserve TEST-003's original build."""
import argparse,os,shutil
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('baseline',type=Path);p.add_argument('destination',type=Path)
a=p.parse_args();base=a.baseline.resolve();dest=a.destination.resolve();src=Path(__file__).resolve().parent
assert base.is_dir() and not dest.exists() and not dest.is_relative_to(base)
shutil.copytree(base,dest,copy_function=os.link)
def patch(path,edits):
 file=dest/path;s=file.read_text()
 for old,new in edits:
  assert s.count(old)==1,(path,old)
  s=s.replace(old,new,1)
 temp=file.with_suffix('.materialized.tmp');temp.write_text(s);temp.replace(file)
for f,dir in [('tracked-cow.js','src/runtime'),('recorded-delta.js','src/runtime'),('columns.js','src/runtime'),('materialized.js','src/storage')]:
 shutil.copyfile(src/f,dest/dir/f)
patch('src/changes/settlement.js',[
 ('''export function createSettlementSession(saved) {
  let state=restoreSettlement(saved);
  const ids=new Map(state.receipts.map(r=>[r.id,r]));let generation=0;
  return Object.freeze({''',
  '''const nativeSettlementViews=new WeakMap();
export const compilerSettlementSnapshot=session=>nativeSettlementViews.get(session)?.()??session.snapshot();
export function createCompilerSettlementSession(saved){
  if(!Object.isFrozen(saved)||!Object.isFrozen(saved.receipts))throw new TypeError('Numeric source is not immutable');
  return acquireSettlementSession(saved,true);
}
export function createSettlementSession(saved){return acquireSettlementSession(restoreSettlement(saved),false);}
function acquireSettlementSession(state,native){
  let ids=null,generation=0;
  const result=Object.freeze({'''),
 ("      const prepared=prepareConfirmed(state,request,id=>ids.get(id));","      ids??=new Map(state.receipts.map(r=>[r.id,r]));\n      const prepared=prepareConfirmed(state,request,id=>ids.get(id));"),
 ('''      state.receipts.push(prepared.receipt);ids.set(prepared.receipt.id,prepared.receipt);
      return clone(prepared.receipt);
    },
  });
}
export function settleResults''',
  '''      if(native)state={...state,receipts:[...state.receipts,prepared.receipt]};else state.receipts.push(prepared.receipt);
      ids.set(prepared.receipt.id,prepared.receipt);
      return clone(prepared.receipt);
    },
  });
  if(native)nativeSettlementViews.set(result,()=>state);
  return result;
}
export function settleResults''')])
patch('src/runtime/model.js',[("from './cow.js'","from './tracked-cow.js'")])
patch('src/runtime/transactions.js',[
 ("from './cow.js'","from './tracked-cow.js'"),
 ("canonicalData, createSettlementSession, startSettlement","canonicalData, createSettlementSession, createCompilerSettlementSession, compilerSettlementSnapshot, startSettlement"),
 ("initializingDirect=false,isolatedDirectTg=false) {","initializingDirect=false,isolatedDirectTg=false,trustedNumeric=null) {"),
 ("let numerical=ownedNumeric??createSettlementSession(world.numeric);","let numerical=ownedNumeric??(trustedNumeric?createCompilerSettlementSession(trustedNumeric):createSettlementSession(world.numeric));"),
 ("if(ownedNumeric)syncNumeric(world,numerical);else world.numeric=numerical.snapshot();","if(ownedNumeric)syncNumeric(world,numerical);else world.numeric=trustedNumeric?compilerSettlementSnapshot(numerical):numerical.snapshot();"),
 ("return prepareDraft(draft,request,null,tgSource);","return prepareDraft(draft,request,null,tgSource,false,false,append?saved.numeric:null);"),
 ("const formalSuccessors=new WeakMap(),certifiedForTransport=new WeakMap();","import {emitCompilerDelta,beginValidation} from './recorded-delta.js';\nconst formalSuccessors=new WeakMap(),certifiedForTransport=new WeakMap();"),
 ("if(issued!==prior||!certifyExperimentalTransition(world,prior))return false;","if(issued!==prior||!beginValidation(world,prior)||!certifyExperimentalTransition(world,prior))return false;"),
 ("if(append&&!duplicate){sealStoredTransactionDraft(world);formalSuccessors.set(world,saved);}","if(append&&!duplicate){sealStoredTransactionDraft(world);emitCompilerDelta(world,saved);formalSuccessors.set(world,saved);}")])
patch('src/storage/format.js',[("export const restoreSave=input=>checkedSave(input,typeof input!=='string');",
 """export const restoreSave=input=>checkedSave(input,typeof input!=='string');
 // A new object built from the complete, hash-verified materialized records
 // still goes through all existing V3 rule validation. Avoid duplicating it
 // solely to route it through the old JSON-string reader.
 export function restoreMaterializedV3(fresh,{transactionSource=false,onVerifiedSummer}={}){
   if(transactionSource){sealStoredTransactionDraft(fresh.world);if(fresh.opening)sealStoredTransactionDraft(fresh.opening,{world:false});}
   const saved=checkedSave(fresh,false,false,onVerifiedSummer);
   if(transactionSource&&saved.opening){Object.freeze(saved);checkedTransactionReads.add(saved);}
   return saved;
 }""")])
patch('src/storage/indexeddb.js',[
 ("import {createJournalStorage} from './native-journal.js';","import {createMaterializedStorage} from './materialized.js';"),
 ("?createJournalStorage({...opts,registerWorld:w=>validatedWorlds.add(w)})","?createMaterializedStorage({...opts,registerWorld:w=>validatedWorlds.add(w)})")])
patch('web/progress-worker.js',[
 ("import {deltaBetween} from '../src/runtime/delta.js';\nimport {wasCertifiedSuccessor} from '../src/runtime/transactions.js';","import {committedWorldDelta} from '../src/runtime/recorded-delta.js';"),
 ("""  if(origin&&proposed&&sameToken(data.expectedToken,previous.token)&&wasCertifiedSuccessor(proposed,origin)){
   worldDelta=deltaBetween(origin,proposed,{ledger:true}).edits;
   record.payload.world=null;
  }""",
 """  if(origin&&proposed&&sameToken(data.expectedToken,previous.token)){
   worldDelta=committedWorldDelta(proposed,origin);
   if(worldDelta)record.payload.world=null;
  }""")])
patch('web/game.js',[
 ("import {applyDelta} from '../src/runtime/delta.js';","import {applyRecorded} from '../src/runtime/recorded-delta.js';"),
 ("from '../src/runtime/cow.js'","from '../src/runtime/tracked-cow.js'"),
 ("finishDraft(applyDelta(beginDraft(prior.payload.world),result.worldDelta))","finishDraft(applyRecorded(beginDraft(prior.payload.world),result.worldDelta))")])
# Loading a career primes the same Worker lease that performs its first
# transaction; otherwise the first click would repeat the cold read.
patch('web/progress-worker.js',[
 ("const retainTransaction=data.transactionLease===true&&Object.hasOwn(data,'request');",
  "const retainTransaction=data.transactionLease===true&&(Object.hasOwn(data,'request')||data.primeTransaction===true);"),
 ("transactionSource:Object.hasOwn(data,'request'),resident:retainTransaction","transactionSource:Object.hasOwn(data,'request')||data.primeTransaction===true,resident:retainTransaction"),
 ("  if(retainTransaction&&session.canResume()){",
  """  if(data.primeTransaction){
   const t=performance.now(),slotAuthority=await storage.inspect(data.slot,{readView:true});
   if(!record.payload||!sameToken(record.token,slotAuthority.token))throw stale();
   record.authority=slotAuthority.authority;
   globalThis.phase26gPerf?.('current-worker-prime-fence',t);
  }
  if(retainTransaction&&(data.primeTransaction||session.canResume())){""")])
patch('web/game.js',[
 ("const {record}=await workerRead({slot:i,cacheRead:true});if(!record.payload)",
  """const lease=transactionWorker={slot:i,worker:makeSaveWorker(),timer:null,pending:false,invalidate:false};
 const {record,transactionRetained}=await workerRead({slot:i,primeTransaction:true,transactionLease:true},{worker:lease.worker,retain:true});
 if(transactionWorker!==lease||!transactionRetained)throw Error('存檔載入工作階段沒有保留');
 lease.timer=setTimeout(()=>{if(transactionWorker===lease)dropTransactionWorker();},TRANSACTION_WORKER_IDLE_MS);
 if(!record.payload)""")])

patch('src/runtime/commit-index.js',[
 ('export function findIndexedCommit(world,id,attempt){','export const primeCommitIndex=world=>{if(Object.isFrozen(world))index(world);};\nexport function findIndexedCommit(world,id,attempt){')])
