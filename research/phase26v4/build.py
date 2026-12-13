"""Build matched isolated 004-R profiling and V4 candidates."""
import argparse,os,shutil
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('base',type=Path);p.add_argument('dest',type=Path)
p.add_argument('--candidate',action='store_true')
p.add_argument('--cold-trial',action='store_true',help='Opt in to measured, non-default strict-read indexing trial')
a=p.parse_args();shutil.copytree(a.base,a.dest,copy_function=os.link)
def edit(name,pairs):
 path=a.dest/name;s=path.read_text()
 for old,new in pairs:
  assert s.count(old)==1,(name,old,s.count(old));s=s.replace(old,new,1)
 tmp=path.with_suffix('.v4');tmp.write_text(s);tmp.replace(path)
def wrap(n,args,expr,key):
 return f"function {n}({args}){{const t=performance.now();try{{return {n}V4({expr});}}finally{{globalThis.phase26gPerf?.('{key}',t);}}}}\nfunction {n}V4("
edit('src/runtime/transactions.js',[
 ('function syncNumeric(world,session){',wrap('syncNumeric','world,session','world,session','v4-sync-numeric')+'world,session){'),
 ('function naturalAt(world,numericSession,position) {',wrap('naturalAt','world,numericSession,position','world,numericSession,position','v4-natural-boundary')+'world,numericSession,position) {'),
 ('function sessionPanel(world,session){',wrap('sessionPanel','world,session','world,session','v4-panel-before')+'world,session){'),
 ('function checkedPanel(world,n){',wrap('checkedPanel','world,n','world,n','v4-panel-after')+'world,n){'),
 ('const readingOnly=initializingDirect',"""globalThis.phase26gPerf?.('v4-execute-end',tExecute,{kind:command.operations[0].type});
    const tFinish=performance.now();
    const readingOnly=initializingDirect"""),
 ('if(ownedNumeric)perform();else withDraftAcademicProjection(world,perform);',
  'const tExecute=performance.now();if(ownedNumeric)perform();else withDraftAcademicProjection(world,perform);'),
 ('if(initializingDirect)world.extensions[PHASE20_RATING_KEY]=capturePhase20RatingOpening(world);',
  "globalThis.phase26gPerf?.('v4-prepare-tail',tFinish);\n    if(initializingDirect)world.extensions[PHASE20_RATING_KEY]=capturePhase20RatingOpening(world);"),
])
edit('src/changes/settlement.js',[
 ('const evolution=advanceDay(state.evolution,input);','''const t=performance.now();
      const evolution=advanceDay(state.evolution,input);
      globalThis.phase26gPerf?.('v4-numeric-day',t,{sameDay:state.evolution.clock.lastNaturalDate===input.date});'''),
 ('checkpoint:()=>clone({version:state.version,attemptId:state.attemptId,evolution:state.evolution,random:state.random,receiptCount:state.receipts.length}),',
  """checkpoint:()=>{const t=performance.now(),out=clone({version:state.version,attemptId:state.attemptId,evolution:state.evolution,random:state.random,receiptCount:state.receipts.length});
      globalThis.phase26gPerf?.('v4-numeric-checkpoint-clone',t);return out;},"""),
])

if a.candidate:
 edit('src/changes/settlement.js',[
  ('export const compilerSettlementSnapshot=session=>',
   '''// The native session is private to the formal stored compiler. Public
// settlement readers retain their independent checks and detached copies.
export const compilerDirectPanel=session=>nativeSettlementViews.has(session)?session.directPanel():null;
export const compilerSettlementSnapshot=session=>'''),
  ("""      const t=performance.now();
      const evolution=advanceDay(state.evolution,input);""",
   """      const t=performance.now();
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
      const evolution=advanceDay(state.evolution,input);"""),
 ])
 edit('src/runtime/transactions.js',[
  ('createCompilerSettlementSession, compilerSettlementSnapshot','createCompilerSettlementSession, compilerDirectPanel, compilerSettlementSnapshot'),
  ('syncedNumbers=new WeakMap(),syncedEnrollments', 'syncedNumbers=new WeakMap(),trustedDrafts=new WeakSet(),syncedEnrollments'),
  ('return (isolatedHeadless.has(world)?session.directPanel():null)??deriveWorldPanel(session.world());','return compilerDirectPanel(session)??(isolatedHeadless.has(world)?session.directPanel():null)??deriveWorldPanel(session.world());'),
  ('if(isolatedHeadless.has(world)&&n.player.abilities&&n.teacherStates&&!n.pTeacherState)','if((isolatedHeadless.has(world)||trustedDrafts.has(world))&&n.player.abilities&&n.teacherStates&&!n.pTeacherState)'),
  ('const cache=isolatedHeadless.has(world),prior=','const cache=isolatedHeadless.has(world)||trustedDrafts.has(world),prior='),
  ('    if(directStateCareer(world)&&!numerical.teacherStates()',
   '''    // cloneCheckedTransactionSource has already claimed the exact prior
    // world. Only this transaction's detached compiler draft can reuse it.
    if(trustedNumeric){trustedDrafts.add(world);syncedNumbers.set(world,
      {session:numerical,generation:numerical.projectionGeneration(),numeric:world.numeric});}
    if(directStateCareer(world)&&!numerical.teacherStates()'''),
  ('compileFailure(world,{directHeadless:isolatedHeadless.has(world)})','compileFailure(world,{directHeadless:isolatedHeadless.has(world)||trustedDrafts.has(world)})'),
 ])
if a.cold_trial:
 edit('src/runtime/model.js',[
  ("  unique(r.history,h=>h.id,'history IDs');unique(r.effects", "  unique(r.effects"),
  ('  const history=new Map(r.history.map(h=>[h.id,h]));',
   '''  // Collect the same strict links in one traversal. Keeping an index is
  // not, by itself, a proof: every history/commit still runs the audited loops below.
  const history=new Map(),resultHistory=new Map(),beliefRevision=new Map();
  for(const h of r.history){
    ensure(!history.has(h.id),'DUPLICATE','history IDs');history.set(h.id,h);
    if(h.type==='result'&&!resultHistory.has(h.data.resultId))resultHistory.set(h.data.resultId,h);
    if(h.type==='belief'){
      const k=key(h.data.actorId,h.data.claimId,h.data.versionId);
      const list=beliefRevision.get(k)??[];list.push(h);beliefRevision.set(k,list);
    }
  }'''),
  ('results=new Map(),resultHistory=new Map();','results=new Map();'),
  ("  for(const h of r.history)if(h.type==='result'&&!resultHistory.has(h.data.resultId))resultHistory.set(h.data.resultId,h);",
   "  const commits=new Map();"),
  ("    for(const id of commit.historyIds)ensure(history.get(id)?.operationId===commit.id&&history.get(id)?.attemptId===commit.attemptId,'LEDGER','Missing commit history');",
   """    for(const id of commit.historyIds)ensure(history.get(id)?.operationId===commit.id&&history.get(id)?.attemptId===commit.attemptId,'LEDGER','Missing commit history');
    const commitKey=key(commit.attemptId,commit.id);
    ensure(!commits.has(commitKey),'DUPLICATE','operation IDs');commits.set(commitKey,commit);"""),
  ("  unique(r.commits,c=>key(c.attemptId,c.id),'operation IDs');ensure(r.commits.length===r.revision,'LEDGER','Commit count/revision mismatch');\n  const commits=new Map(r.commits.map(c=>[key(c.attemptId,c.id),c]));",
   "  ensure(r.commits.length===r.revision,'LEDGER','Commit count/revision mismatch');"),
  ("for(const h of r.history)if(h.type==='belief'&&h.data.actorId===k.actorId&&h.data.claimId===k.claimId&&h.data.versionId===k.versionId){",
   "for(const h of beliefRevision.get(key(k.actorId,k.claimId,k.versionId))??[])if(h.data.actorId===k.actorId&&h.data.claimId===k.claimId&&h.data.versionId===k.versionId){"),
 ])
