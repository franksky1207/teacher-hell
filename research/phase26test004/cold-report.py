"""Compile reopened-process samples without counting an unobserved phase as 0."""
import argparse,json,math,statistics
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('private',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
def dist(values):
 v=sorted(x for x in values if x is not None)
 return dict(n=len(v),**({**{f'p{r}':v[math.ceil(len(v)*r/100)-1] for r in [50,95,99]},'mean':statistics.mean(v),'max':v[-1]} if v else {}))
keys=('fetch','fragments','strictValidation','verifyHashes','decode','fragmentIndex','commitIndex','workerRestore','mainVisible','controlAvailable','controlFromProcessStart','firstWorker','firstAction','firstInputReads')
out={}
for tag in ('early','mid','final','migrated'):
 samples=[]
 for i in range(1,4):
  source=a.private/f'cold-{tag}-{i}.json'
  if not source.exists():continue
  x=json.loads(source.read_text())
  # on Android there may be missing stage probes: explicitly retain null.
  opening=next((w for w in x['worker'] if w.get('ok') and any(z['stage']=='current-worker-prime-fence' for z in w.get('stages',[]))),None)
  held=next((w for w in x['worker'] if w.get('opId') and w.get('ok')),None)
  stages={z['stage']:z for z in (opening or {}).get('stages',[]) if z['stage']!='current-idb-read' or z.get('mode')=='all-current-records'}
  action=next((z for z in x['actions'] if held and held['opId'] in (z.get('clickToReady') or {}).get('worker',[])),None)
  factor=x.get('coldUI',{})
  sample=dict(iteration=i,head=x.get('headEnd'),fault=x.get('failure'),blocked=x.get('blocked'),stop=x.get('stopReason'),pageErrors=len(x.get('pageErrors',[])),
   restored=opening.get('token') if opening else None,
   fetch=stages.get('current-idb-read',{}).get('ms'),nativeBytes=stages.get('current-idb-read',{}).get('bytes'),
   fragments=stages.get('current-idb-read',{}).get('records'),
   verifyHashes=stages.get('current-integrity',{}).get('ms'),
   decode=stages.get('current-decode',{}).get('ms'),replayedJournal=stages.get('current-decode',{}).get('journalReplayed'),
   fragmentIndex=stages.get('current-fragment-index',{}).get('ms'),
   commitIndex=stages.get('current-commit-index',{}).get('ms'),
   strictValidation=stages.get('current-strict-readback',{}).get('ms'),
   workerRestore=opening.get('elapsed') if opening else None,
   mainVisible=factor.get('mainVisibleMs'),controlAvailable=factor.get('controlAvailableMs'),controlFromProcessStart=factor.get('controlFromProcessStartMs'),
   firstWorker=held.get('elapsed') if held else None,firstAction=(action.get('clickToReady') or {}).get('ms') if action else None,
   firstInputReads=sum(s['stage']=='input-read' for s in held['stages']) if held else None,
   firstOperation=held['ops'] if held else None,firstWrite=next((s['ms'] for s in held['stages'] if s['stage']=='current-persisted'),None) if held else None)
  samples.append(sample)
 out[tag]={'samples':samples,'distribution':{k:dist([s[k] for s in samples]) for k in keys}}
a.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
