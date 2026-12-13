"""Apply TEST-002 only to an isolated, non-public localhost build of TEST-001."""
import argparse, os, shutil
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("baseline",type=Path)
p.add_argument("destination",type=Path)
a=p.parse_args()
base=a.baseline.resolve(); dest=a.destination.resolve()
assert base.is_dir() and not dest.exists() and not dest.is_relative_to(base)
shutil.copytree(base,dest,copy_function=os.link)
def patch(relative, edits):
 file=dest/relative;s=file.read_text()
 for old,new in edits:
  assert s.count(old)==1,(relative,old)
  s=s.replace(old,new,1)
 tmp=file.with_suffix('.test002.tmp');tmp.write_text(s);tmp.replace(file)
patch('src/runtime/model.js',[
 ('export function validateWorldState(world,onVerified=null) {', '''// TEST-002: accept exactly this frozen successor of the native claimed world.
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
export function validateWorldState(world,onVerified=null) {''')])
patch('src/runtime/transactions.js',[
 ('syncWorldKnowledgeReferences, withDraftReferenceIndexes,','syncWorldKnowledgeReferences, sealStoredTransactionDraft, certifyExperimentalTransition, withDraftReferenceIndexes,'),
 ("  'phase20-avg-page','phase20-avg-finish','panel-settlement-read']);",
  "  'phase20-avg-page','phase20-avg-finish','panel-settlement-read','finish-slot','plan-vacation']);"),
 ('''  const append=shareLedger&&request.operations?.length===1&&ledgerAppendOperations.has(request.operations[0]?.type);
  const {world,receipt,duplicate}=prepareDraft(cloneCheckedTransactionSource(saved,{shareLedger:append}),request,null,tgSource);
  return {world,receipt,duplicate};''',
 '''  const ops=request.operations;
  const append=shareLedger&&Array.isArray(ops)&&(
    ops.length===1&&ledgerAppendOperations.has(ops[0]?.type)||
    ops.length===2&&ops[0]?.type==='finish-slot'&&ops[1]?.type==='advance-time');
  const {world,receipt,duplicate}=prepareDraft(cloneCheckedTransactionSource(saved,{shareLedger:append}),request,null,tgSource);
  // The capability never comes from the request or the Worker message. Freeze
  // while the compiler still owns every mutable part of the proposal.
  if(append&&!duplicate)formalSuccessors.set(world,saved);
  return {world,receipt,duplicate};'''.replace(
   'if(append&&!duplicate)formalSuccessors.set(world,saved);',
   'if(append&&!duplicate){sealStoredTransactionDraft(world);formalSuccessors.set(world,saved);}')),
 ('const ledgerAppendOperations=new Set(','''const formalSuccessors=new WeakMap();
export function consumeExperimentalSuccessor(world,prior) {
  const issued=formalSuccessors.get(world);formalSuccessors.delete(world);
  return issued===prior&&certifyExperimentalTransition(world,prior);
}
const ledgerAppendOperations=new Set(''')])
patch('src/storage/format.js',[
 ("import {validateSummerSection}", "import {consumeExperimentalSuccessor} from '../runtime/transactions.js';\nimport {validateSummerSection}"),
 ('  if(!resident)return checkedSave', '''  // A real, single-use native claim names the exact old world, not a
  // caller-supplied token. A changed opening or terminal save stays strict.
  if(resident&&reusable&&!careerResult(world)&&consumeExperimentalSuccessor(world,prior)){
    const saved=Object.freeze({kind:SAVE_KIND,version:SAVE_VERSION,world,opening});
    checkedTransactionReads.add(saved);
    return saved;
  }
  if(!resident)return checkedSave''')])
