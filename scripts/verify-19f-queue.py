# Bounded four-slot orchestration; repository verifiers own all game assertions.
import argparse, fcntl, json, pathlib, subprocess, time, concurrent.futures, itertools
from threading import Lock
parser=argparse.ArgumentParser(description='19-F four-slot scoped verification queue')
parser.add_argument('--evidence',type=pathlib.Path,required=True)
parser.add_argument('--queue',type=pathlib.Path,required=True)
parser.add_argument('--fingerprint')
parser.add_argument('--plan-only',action='store_true')
parser.add_argument('--phase',choices=['all','p','tg'],default='all')
parser.add_argument('--retry-known-first',action='store_true')
options=parser.parse_args()
project=pathlib.Path(__file__).resolve().parents[1]
root=options.evidence.resolve()
queue=options.queue.resolve()
queue.mkdir(parents=True,exist_ok=True)
if not options.plan_only:
 lease=(queue/'runner.lock').open('a')
 fcntl.flock(lease,fcntl.LOCK_EX|fcntl.LOCK_NB)
fp=options.fingerprint or json.loads(subprocess.check_output(
 ['node','scripts/verify-19f.mjs'],cwd=project,text=True).splitlines()[0])['fingerprint']
eventlog=queue/'events.ndjson'
log_lock=Lock()
def rows(paths):
 for p in paths:
  if not p.exists(): continue
  for l in p.read_text().splitlines():
   try: x=json.loads(l)
   except ValueError: continue
   if x.get('fingerprint')==fp: yield x
def event(**fields):
 with log_lock, eventlog.open('a') as out:
  out.write(json.dumps(dict(at=time.time(),**fields),ensure_ascii=False)+'\n')
def status(items):
 d={}
 for item in items:
  k=(item.get('id'),item.get('result','linear'))
  if item.get('status') in ('pass','fail','unexecuted'):
   if d.get(k,{}).get('status')=='pass' and item['status']=='unexecuted': continue
   d[k]=item
 return d
history=[p for p in root.glob('*.ndjson') if 'witness' not in p.name]+list(queue.glob('batch-*.ndjson'))
proven=status(rows(history))
witness={}
for x in rows(sorted(root.glob('*witness.ndjson'))):
 if x.get('id') and x.get('randomBefore'):
  witness.setdefault(x['id'],x)
def chunks(data,n):
 return [data[i:i+n] for i in range(0,len(data),n)]
groups=[]
priority=[]
for k,n,size in [('P1',243,20),('P2',63,12),('P3',87,16),('P4',111,20),('P5',102,16)]:
 ids=[f'{k}-{i:03d}' for i in range(1,n+1) if proven.get((f'{k}-{i:03d}','linear'),{}).get('status')!='pass']
 groups.append([(k,g) for g in chunks(ids,size)])
for kind,size in [('T',16),('G',32)]:
 ordinary=[]; qualified=[]
 for id,w in witness.items():
  if not id.startswith(kind): continue
  if all(proven.get((id,'R'+str(i)),{}).get('status')=='pass' for i in range(1,(9 if kind=='T' else 5))):continue
  if options.retry_known_first and any(proven.get((id,'R'+str(i)),{}).get('status')=='fail' for i in range(1,9 if kind=='T' else 5)):
   priority.append((kind+'補驗',[id]))
   continue
  (qualified if w.get('context') else ordinary).append(id)
 groups.append([(kind,g) for g in chunks(ordinary,size)])
 groups.append([(kind+'資格',g) for g in chunks(qualified,3 if kind=='T' else 12)])
plan=[b for b in priority+[b for row in itertools.zip_longest(*groups) for b in row if b] if
 (options.phase=='all' or b[0].startswith('P')==(options.phase=='p'))]
iteration=str(int(time.time()))
j=(queue/f'plan-{iteration}.json')
j.write_text(json.dumps([dict(name=f'{iteration}-{i+1:03d}',kind=k,ids=g) for i,(k,g) in enumerate(plan)],ensure_ascii=False,indent=2))
def worker(i,b):
 kind,ids=b
 batch=f'{iteration}-{i+1:03d}'
 dest=queue/f'batch-{batch}.ndjson'; source=queue/f'input-{batch}.ndjson'; logs=queue/f'batch-{batch}.log'
 keys={(id,'linear') for id in ids} if kind.startswith('P') else {(id,'R'+str(r)) for id in ids for r in range(1,9 if kind.startswith('T') else 5)}
 inherited=[x for key,x in proven.items() if key in keys and x.get('status')=='pass']
 if inherited: dest.write_text(''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in inherited))
 args=['node','--max-old-space-size=490','scripts/verify-19f.mjs']
 if kind.startswith('P'):
  args+=['--p',','.join(ids)]
 else:
  source.write_text(''.join(json.dumps(witness[id],ensure_ascii=False)+'\n' for id in ids))
  args+=['--tg-from-witness',str(source)]
 args+=['--out',str(dest)]
 event(type='start',batch=batch,kind=kind,stories=len(ids),scope=f'{ids[0]}～{ids[-1]}',planned=len(keys),inherited=len(inherited))
 with logs.open('w') as logfile:
  result=subprocess.run(args,cwd=project,stdout=logfile,stderr=subprocess.STDOUT)
 checked=status(rows([dest]))
 counts={s:sum(checked.get(key,{}).get('status','unexecuted')==s for key in keys) for s in ['pass','fail','unexecuted']}
 event(type='finish',batch=batch,kind=kind,scope=f'{ids[0]}～{ids[-1]}',**counts,newPass=max(0,counts['pass']-len(inherited)),exitCode=result.returncode)
 return counts
if options.plan_only:
 print(j)
 raise SystemExit(0)
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 for counts in pool.map(lambda r:worker(*r),enumerate(plan)):pass
event(type='queue-ended',iteration=iteration,batches=len(plan))
