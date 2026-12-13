from pathlib import Path
p=Path('tools/phase26v4-three-year/run-probe.py')
s=p.read_text()
a=s.index("patched={('/'+p)")
b=s.index('restore_bodies={}',a)
s=s[:a]+'''# Diagnostic wrapping only. The measured end-to-end pair uses the stock harness.
functions={
'src/runtime/transactions.js': ['execute','syncReferences','preconditions','applyAcademicMovement','schoolPanelRecord'],
'src/runtime/academics.js':['compileAcademic','academicState','academicTermStatus','academicSupportDue','academicSupportActiveIds','applyAcademic','updateStoredProjection','replayAcademicProjection'],
'src/runtime/campus.js':['compileCampus','pendingSchoolEvent','schoolActions','validateCampusHistory'],
'src/runtime/schedule.js':['finishCalendarSlot','advanceFormalSlot','formalSlot','calendarMilestones','validateScheduleHistory'],
'src/runtime/homeroom.js':['compileFailure','validateHomeroomHistory'],
'src/runtime/tg-career-casting.js':['tgCastOptions','selectTGCast','exposureFor'],
'src/runtime/tg-career-state.js':['compileTgCareerDraw','pendingTgCareer','validateTgCareerHistory'],
'src/runtime/annual.js':['annualResult','validateAnnualHistory'],
'src/runtime/reviews.js':['pendingSemesterReview','semesterReviewData','validateReviewHistory'],
'src/runtime/institutions.js':['compileInstitution','institutionDue','validateInstitutionHistory'],
'src/runtime/retry-checkpoint.js':['validateCheckedRetryPair','captureRetryCheckpoint'],
'src/runtime/model.js':['validateWorldStateInternal','sealStoredTransactionDraft','checkedLedgerPrefix'],
'src/contracts/foundation.js':['validateFoundationEnvelope','validateProspectiveEnvelope'],
'src/changes/settlement.js':['validateSettlement','validateSettlementSnapshot','compilerSettlementSnapshot'],
}
def detailed(p,s):
 for name in functions.get(p,[]):
  marker=re.search(r'(?m)^([ \\t]*)(export )?function '+re.escape(name)+r'\\(',s)
  if marker is None:continue
  step=("'r2:"+name+"'") if name!='execute' else "'r2:execute:'+args[2]?.type"
  closure= marker[1]+(marker[2] or '')+f"function {name}(...args){{const t=performance.now();try{{return {name}ProbeR2(...args);}}finally{{const ms=performance.now()-t;if(ms>=.25)globalThis.phase26gPerf?.({step},t);}}}}\\n"
  s=s[:marker.start()]+closure+marker[1]+'function '+name+'ProbeR2('+s[marker.end():]
 return s
patched={('/'+p):detailed(p,patches('/'+p,(a.dist/p).read_text()) if p in paths else (a.dist/p).read_text()).encode()
 for p in set(paths)|set(functions) if (a.dist/p).is_file()}
''' +s[b:]
p.write_text(s)
