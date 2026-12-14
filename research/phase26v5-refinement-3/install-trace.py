"""Add temporary timing wrappers to a disposable copy of the bounded local driver."""
import sys
from pathlib import Path
p=Path(sys.argv[1]);s=p.read_text()
a=s.index("patched={('/'+p)");b=s.index('restore_bodies={}',a)
s=s[:a]+'''# Supplemental function-level timing; do not use this arm for overall P95.
import stages
stages.probe=stages.probe.replace('({stage,ms:', '({stage,startEpochMs:performance.timeOrigin+begin,ms:')
functions={
 'src/runtime/model.js':['validateWorldStateInternal','sealStoredTransactionDraft','checkedLedgerPrefix'],
 'src/runtime/academics.js':['compileAcademic','academicState','academicTermStatus','academicSupportDue','academicSupportActiveIds','academicSupport','applyAcademic','annualReviews','updateStoredProjection'],
 'src/runtime/transactions.js':['execute','syncReferences','captureSchoolPanel'],
 'src/runtime/campus.js':['compileCampus','validateCampusHistory'],
 'src/runtime/tg-career-state.js':['validateTgCareerHistory','validateTgLifecycle','tgDrawRecord'],
 'src/runtime/tg-eligibility.js':['buildTgCareerEligibility','validateTgCareerReservation','buildContext'],
 'src/runtime/tg-career-casting.js':['tgFormalExposureCounts','tgCastingContext'],
 'src/runtime/story.js':['validateStoryHistory'],
 'src/runtime/procedures.js':['validateInstitutionHistory','compileInstitution','institutionState'],
 'src/runtime/autonomy.js':['validateNpcHistory'],
 'src/runtime/retry-checkpoint.js':['validateCheckedRetryPair','captureRetryCheckpoint'],
 'src/contracts/foundation.js':['validateFoundationEnvelope'],
 'src/changes/settlement.js':['validateSettlement'],
 'src/runtime/columns.js':['assemble','split'],
 'web/game.js':['showGame','set','schedulePCareerAction','progressionControls','careerPanelForDisplay','showPendingReview']
}
def detailed(p,s):
 for name in functions.get(p,[]):
  m=re.search(r'(?m)^([ \\t]*)(export )?function '+re.escape(name)+r'\\(',s)
  if not m:continue
  label=("'r3:"+name+"'") if name!='execute' else "'r3:execute:'+args[2]?.type"
  if p=='web/game.js':
   emit=f"globalThis.yy?.marks?.push({{stage:{label},start:t,end:performance.now()}});"
  else:
   emit=f"if(performance.now()-t>=.25)globalThis.phase26gPerf?.({label},t);"
  closure=m[1]+(m[2] or '')+f"function {name}(...args){{const t=performance.now();try{{return {name}ProbeR3(...args);}}finally{{{emit}}}}}\\n"
  s=s[:m.start()]+closure+m[1]+f'function {name}ProbeR3('+s[m.end():]
 if p=='web/game.js':
  merge='result.record.payload.world=finishDraft(applyRecorded(beginDraft(prior.payload.world),result.worldDelta));'
  s=s.replace(merge,'const mergeStart=performance.now();'+merge+'globalThis.yy?.marks?.push({stage:"r3:mergeWorldDelta",start:mergeStart,end:performance.now()});')
  guard="const retry=nextProgression(world,progressionOptions);"
  s=s.replace(guard,'const autoStart=performance.now();'+guard+'globalThis.yy?.marks?.push({stage:"r3:autoProgressionRecheck",start:autoStart,end:performance.now()});')
 if p=='src/storage/materialized.js':
  s=s.replace('const t=performance.now(),db=await open(slot);','const t=performance.now(),db=await open(slot);mark("r3:storage-open",t);',1)
 return s
patched={('/'+p):detailed(p,patches('/'+p,(a.dist/p).read_text()) if p in paths else (a.dist/p).read_text()).encode()
 for p in set(paths)|set(functions)|{'src/storage/materialized.js'} if (a.dist/p).is_file()}
'''+s[b:]
s=s.replace('return {last:y.last,pending:y.pending,rows:y.done.splice(0),now:performance.now()};','return {last:y.last,pending:y.pending,rows:y.done.splice(0),marks:y.marks.splice(0),now:performance.now()};')
s=s.replace("     for row in info['rows']:","     for mark in info['marks']:append('ui-marks.jsonl',mark)\n     for row in info['rows']:")
p.write_text(s)
q=p.parent/'tap.js'
s=q.read_text().replace('pending:0,last:null','pending:0,last:null,marks:[]').replace('const row={t:performance.now()', 'const row={pageOrigin:performance.timeOrigin,t:performance.now()')
q.write_text(s)
