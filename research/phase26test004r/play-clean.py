"""Run isolated formal UI with diagnostics only, without extra save points."""
from pathlib import Path
here=Path(__file__).resolve()
pre=here.parent.parent/'phase26test004'/'play.py'
source=pre.read_text()
# An optional bounded comparison can reuse an imported fixture. The main
# acceptance still creates a new career without overriding the formal RNG.
mods=r"""
swap("parser.add_argument('--export-checkpoint',action='store_true')",
'''parser.add_argument('--verified-resume-revision',type=int,default=None)
parser.add_argument('--shared-memory',action='store_true')
parser.add_argument('--export-checkpoint',action='store_true')''')
swap("args=['--no-sandbox','--disable-dev-shm-usage'],service_workers='block')",
'''args=['--no-sandbox','--disk-cache-size=16777216','--enable-logging=stderr']+([] if a.shared_memory else ['--disable-dev-shm-usage']),ignore_default_args=['--disable-dev-shm-usage'] if a.shared_memory else None,service_workers='block')''')
swap("output.parent.mkdir(parents=True,exist_ok=True)",
'''output.parent.mkdir(parents=True,exist_ok=True)
if not a.resume and (output.exists() or output.with_suffix('.groups.jsonl').exists()):
 parser.error('Do not reuse or replace previous receipts')
if __import__('shutil').disk_usage(profile.parent).free<(96 if a.resume and a.limit_commits==1 else 200)*1024**2:
 parser.error('Insufficient free space for an isolated Chromium profile')''')
swap("  durable_rows(pg)\n  print('FORMAL-START '","  durable_rows(pg)\n  if a.verified_resume_revision is not None:\n   if not a.resume or receipt['headEnd']['revision']!=a.verified_resume_revision:\n    raise RuntimeError('The actual native revision differs from the verified recovery')\n   receipt['resumedNativeHead']=receipt['headEnd']\n  print('FORMAL-START '")
swap("  totals['chromeCpuSeconds']=",
'''  totals['profileVolumeFree']=__import__('shutil').disk_usage(profile.parent).free
  totals['chromeCpuSeconds']=''')
swap("  with output.with_suffix('.groups.jsonl').open('a') as fx:",
'''  heads=native_heads(pg)
  if not heads:raise RuntimeError('Native head unavailable at event boundary')
  tail=next(w for w in reversed(receipt['worker']) if w.get('ok') and w.get('token') and w.get('history') is not None)
  if (heads['revision'],heads['generation'])!=(tail['token']['revision'],tail['token']['generation']):
   raise RuntimeError('Browser reply and native save head have different revisions')
  edits=[by[op] for op in uniqueOps]
  byclick=[x for x in receipt['actions'] if x.get('clickToReady') and uniqueOps.intersection(x['clickToReady']['worker'])]
  physical=pg.evaluate("async()=>({estimate:await navigator.storage.estimate(),persisted:await navigator.storage.persisted()})")
  g.update(nativeHead=heads,history=tail['history'],commits=tail['commits'],storage=physical,
    slowest=max(({'ops':w['ops'],'ms':w['elapsed'],'stages':sorted(w['stages'],key=lambda z:z['ms'],reverse=True)[:5]} for w in edits),key=lambda w:w['ms']),
    click={'n':len(byclick),'meanMs':sum(x['clickToReady']['ms'] for x in byclick)/len(byclick) if byclick else None},
    validateAvgMs=sum(sum(x['ms'] for x in by[op]['stages'] if x['stage']=='experimental-delta-validation' or x['stage']=='checkedSave')*share
                      for v in chunk for op,share in v['transactions'])/5,
    incrementalBytes=sum(x.get('bytes',0) for w in edits for x in w['stages'] if x['stage']=='current-persisted'),
    maxWorkerMs=max(w['elapsed'] for w in edits))
  with output.with_suffix('.groups.jsonl').open('a') as fx:''')
swap("   state=browser_state(pg)",'''   for item in receipt.get('worker',[])[-30:]:
    if item.get('ops') and item.get('ok') is False:
     receipt['stopReason']='native-or-operation-failure'
     receipt['firstFailedOperation']={k:item.get(k) for k in ['ops','errorCode','stages','elapsed','provided']}
     raise RuntimeError('Stop at first rejected measured operation')
   state=browser_state(pg)''')
"""
marker='assert code.count("globals()[\'__file__\']=str(base)")==1'
assert source.count(marker)==1
source=source.replace(marker,'extra+='+repr('\n'+mods)+'\n'+marker)
globals()['__file__']=str(pre)
exec(compile(source,str(pre),'exec'),globals())
