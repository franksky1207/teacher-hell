"""Isolated only: layer the 003 storage/worker experiment onto verified 002."""
import argparse,json,os,shutil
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
 temp=file.with_suffix('.delta.tmp');temp.write_text(s);temp.replace(file)
for fname,sub in [('cow.js','src/runtime'),('delta.js','src/runtime'),('commit-index.js','src/runtime'),('native-journal.js','src/storage')]:
 shutil.copyfile(src/fname,dest/sub/fname)
patch('src/storage/indexeddb.js',[
 ('export function createIndexedDBStorage({','function createWholeIndexedDBStorage({'),
 ('const validatedWorlds=new WeakSet();',"""const validatedWorlds=new WeakSet();
import {createJournalStorage} from './native-journal.js';
export function createIndexedDBStorage(opts){
 // Explicit isolated build; do not replace any vendor/player database.
 return opts.namespace==='test'?createJournalStorage({...opts,registerWorld:w=>validatedWorlds.add(w)}):
   createWholeIndexedDBStorage(opts);
}""")])
patch('src/runtime/model.js',[
 ('const immutableInputs=new WeakSet(),checkedInputs=new WeakSet(),ledgerOrigins=new WeakMap();',
  """import {beginDraft,finishDraft} from './cow.js';
const immutableInputs=new WeakSet(),checkedInputs=new WeakSet(),ledgerOrigins=new WeakMap();
const experimentalCowBase=new WeakMap();
export function commitCompilerCow(world){
 const base=experimentalCowBase.get(world);
 if(!base)return world;
 experimentalCowBase.delete(world);
 const started=performance.now(),clean=finishDraft(world),r=runtimeOf(base);
 ledgerOrigins.set(clean,{history:r.history,commits:r.commits,identity:base.identity,versions:base.versions,revision:r.revision});
 globalThis.phase26gPerf?.('cow-materialize',started,{revision:runtimeOf(clean).revision});
 return clean;
}"""),
 ('  if(node===null||typeof node!==\'object\')return;',"""  if(node===null||typeof node!=='object'||Object.isFrozen(node))return;"""),
 ("  const r=runtimeOf(world);\n  const draft=structuredClone({...world,extensions:{...world.extensions,[WORLD_KEY]:{...r,history:[],commits:[]}}});\n  const next=runtimeOf(draft);\n  next.history=r.history.slice();next.commits=r.commits.slice();\n  ledgerOrigins.set(draft,{history:r.history,commits:r.commits,identity:world.identity,versions:world.versions,revision:r.revision});\n  return draft;",
  """  const output=beginDraft(world);experimentalCowBase.set(output,world);return output;""")])
patch('src/runtime/transactions.js',[
 ('syncWorldKnowledgeReferences, sealStoredTransactionDraft,','syncWorldKnowledgeReferences, commitCompilerCow, sealStoredTransactionDraft,'),
 ('const formalSuccessors=new WeakMap();',"""import {runCompilerWithDraftClones} from './cow.js';
import {findIndexedCommit,bindDraftIndex} from './commit-index.js';
const formalSuccessors=new WeakMap(),certifiedForTransport=new WeakMap();
export function wasCertifiedSuccessor(world,prior){
 const witness=certifiedForTransport.get(world);certifiedForTransport.delete(world);
 return witness?.deref()===prior;
}"""),
 ('  return issued===prior&&certifyExperimentalTransition(world,prior);',
  """  if(issued!==prior||!certifyExperimentalTransition(world,prior))return false;
  certifiedForTransport.set(world,new WeakRef(prior));return true;"""),
 ('  const {world,receipt,duplicate}=prepareDraft(cloneCheckedTransactionSource(saved,{shareLedger:append}),request,null,tgSource);',
  """  const run=()=>{const draft=cloneCheckedTransactionSource(saved,{shareLedger:append});
   if(append)bindDraftIndex(draft,saved);return prepareDraft(draft,request,null,tgSource);};
  const result=append?runCompilerWithDraftClones(run):run();
  const {receipt,duplicate}=result;
  const world=append&&!duplicate?commitCompilerCow(result.world):result.world;""")])
patch('src/runtime/transactions.js',[
 ('prior=r.commits.find(c=>c.id===request.id&&c.attemptId===request.attemptId);','prior=findIndexedCommit(world,request.id,request.attemptId);'),
 ('const owner=priorTask&&r.commits.find(c=>c.id===priorTask.operationId&&c.attemptId===priorTask.attemptId);','const owner=priorTask&&findIndexedCommit(world,priorTask.operationId,priorTask.attemptId);')])
patch('src/storage/session.js',[
 ('forTransport&&retained&&Object.isFrozen(p)?p.world','forTransport&&Object.isFrozen(p)?p.world'),
 ("import {prepareVerifiedCommit", "import {findIndexedCommit} from '../runtime/commit-index.js';\nimport {prepareVerifiedCommit"),
 ('const already=runtimeOf(current.payload.world).commits.some(c=>c.id===request.id&&c.attemptId===request.attemptId);',
  'const already=!!findIndexedCommit(current.payload.world,request.id,request.attemptId);')])
patch('web/progress-worker.js',[
 ('const playerRecord=(record,summer)=>',"""import {deltaBetween} from '../src/runtime/delta.js';
import {wasCertifiedSuccessor} from '../src/runtime/transactions.js';
const playerRecord=(record,summer)=>"""),
 ('  const before=data.request?new Set(session.savedGivenNames()):null;',
  """  const previous=data.request?session.playerSnapshot({forTransport:true}):null;
  const before=data.request?new Set(session.savedGivenNames()):null;"""),
 ('  self.postMessage({ok:true,record,nameMemoryWarning,transactionRetained:keepTransaction,',
  """  const proposed=record.payload?.world,origin=previous?.payload?.world;
  const tick=performance.now();
  let worldDelta;
  if(origin&&proposed&&sameToken(data.expectedToken,previous.token)&&wasCertifiedSuccessor(proposed,origin)){
   worldDelta=deltaBetween(origin,proposed,{ledger:true}).edits;
   record.payload.world=null;
  }
  globalThis.phase26gPerf?.(worldDelta?'worker-delta-reply':'worker-full-reply',tick,{edits:worldDelta?.length??null});
  self.postMessage({ok:true,record,...(worldDelta?{worldDelta,baseToken:previous.token}:{}),nameMemoryWarning,transactionRetained:keepTransaction,""")])
patch('web/game.js',[
 ("import {READ_PROJECTION_IDLE_MS", """import {applyDelta} from '../src/runtime/delta.js';
import {beginDraft,finishDraft} from '../src/runtime/cow.js';
import {READ_PROJECTION_IDLE_MS"""),
 ("   const result=await workerRead({...data,transactionLease:true},{worker:lease.worker,retain:true,signal});",
  """   const result=await workerRead({...data,transactionLease:true},{worker:lease.worker,retain:true,signal});
   if(result.worldDelta){
    const prior=current?.snapshot();
    if(!prior?.payload?.world||!sameToken(prior.token,result.baseToken)||slot!==data.slot)
     throw Object.assign(Error('顯示中的存檔與增量結果不同，請重新讀取。'),{code:'STALE'});
    result.record.payload.world=finishDraft(applyDelta(beginDraft(prior.payload.world),result.worldDelta));
   }""")])
