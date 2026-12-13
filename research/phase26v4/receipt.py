"""Score exact UI pairs and cold readback from recorded data, never from intent."""
import argparse,collections,hashlib,json,math
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('workspace',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
home=a.workspace
def load(p):return json.loads(p.read_text())
def stat(values):
 v=sorted(x for x in values if x is not None)
 return dict(n=len(v),**({k:v[i] for k,i in [('p50',math.ceil(len(v)*.5)-1),('p95',math.ceil(len(v)*.95)-1),('max',-1)]} if v else {}))
def encoded(v):return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
def sha(s):return hashlib.sha256(s).hexdigest()
def ops(x):return [w for w in x['worker'] if w.get('opId') and w.get('ok')]
def model(x,names):
 return {k:stat([sum(y['ms'] for y in w['stages'] if y['stage']==k) for w in x]) for k in names}
stages=['prepareWorldDraftForStoredCommit','prepareDraft','v4-execute-end','v4-prepare-tail','v4-panel-before','v4-panel-after','v4-sync-numeric','v4-numeric-day','v4-numeric-checkpoint-clone','academicProjection','cow-materialize','compiler-delta','writeOwned']
variants={}
saved=[]
matching=[]
for name,file in [('base','baseline-dir'),('next','candidate-dir'),('retained','retained-dir')]:
  root=Path((home/file).read_text().strip())
  v=load(root/'pair.json')
  assert v['reopenedSamePhysicalHead'] and not v.get('failure')
  w=ops(v);assert len(w)==24
  matching.append([x['opId'] for x in w])
  raw=(root/'pair.private.v3.json').read_bytes();saved.append(raw)
  ww=json.loads(raw)['world'];r=ww['extensions']['teacher-hell/world']
  trace=[dict(type=x['ops'],revision=x['token']['revision'],generation=x['token']['generation'],workerMs=x['elapsed'],
              stages=[z for z in x['stages'] if z['stage'] in stages]) for x in w]
  indexed={x['opId']:x for x in w}
  clicks=[dict(action=z['label'],date=z['after']['date'],ms=z['clickToReady']['ms'],
      formal=[dict(ops=indexed[i]['ops'],workerMs=indexed[i]['elapsed']) for i in z['clickToReady']['worker'] if i in indexed])
      for z in v['actions'] if (z.get('clickToReady') or {}).get('worker')]
  variants[name]=dict(
   start=v['resumedNativeHead'] if 'resumedNativeHead' in v else {'revision':w[0]['provided']['revision'],'generation':w[0]['provided']['generation']},
   head=v['headEnd'],transactions=len(w),counts=dict(collections.Counter('+'.join(x['ops']) for x in w)),
   fullV3={'bytes':len(raw),'sha256':sha(raw),'history':len(r['history']),'commits':len(r['commits']),'numericReceipts':len(ww['numeric']['receipts'])},
   fingerprints={name:sha(encoded(part)) for name,part in [('world',ww),('history',r['history']),('commits',r['commits']),('RNG',ww['random']),('numeric',ww['numeric'])]},
   timings=model(w,stages),schoolTimings=model([q for q in w if q['ops']==['school-action']],stages),
   worker=stat([q['elapsed'] for q in w]),click=stat([q['clickToReady']['ms'] for q in v['actions'] if (q.get('clickToReady') or {}).get('worker')]),
   trace=trace,clickTrace=clicks)
assert matching[0]==matching[1]==matching[2] and saved[0]==saved[1]==saved[2] and variants['base']['head']==variants['next']['head']==variants['retained']['head'], 'V3 or requests differ'
cold={}
for tag in ('early','mid','final'):
 x={}
 d=home/'cold'
 for side in ('base','next'):
  rows=[]
  for ix in range(1,4):
   z=load(d/f'{side}-{tag}-{ix}.json')
   assert z['stopReason']=='bounded comparison' and not z.get('failure') and len(ops(z))==1
   opening=next(w for w in z['worker'] if any(s['stage']=='current-worker-prime-fence' for s in w['stages']))
   stages0={s['stage']:s for s in opening['stages'] if s['stage']!='current-idb-read' or s.get('mode')=='all-current-records'}
   first=ops(z)[0]
   click=next((u['clickToReady']['ms'] for u in z['actions'] if first['opId'] in (u.get('clickToReady') or {}).get('worker',[])),None)
   rows.append(dict(restored=opening['token'],nextRevision=first['token'],operation=first['ops'],
    bytes=stages0['current-idb-read']['bytes'],records=stages0['current-idb-read']['records'],
    decodeMs=stages0['current-decode']['ms'],storageMs=stages0['current-idb-read']['ms'],
    validationMs=stages0['current-strict-readback']['ms'],readyMs=z['coldUI']['controlAvailableMs'],
    fullProcessMs=z['coldUI']['controlFromProcessStartMs'],replayedJournal=stages0['current-decode']['journalReplayed'],
    workerRestoreMs=opening['elapsed'],firstOperationWorkerMs=first['elapsed'],firstOperationUIMs=click,
    firstFullReads=sum(s['stage']=='input-read' for s in first['stages'])))
  saved_hash=(d/f'{side}-{tag}.sha').read_text().strip()
  readback=load(d/f'{side}-{tag}-export.json')
  assert readback['privateExport']['sha256']==saved_hash and not ops(readback) and readback['reopenedSamePhysicalHead']
  x[side]=dict(samples=rows,strictV3Sha256=saved_hash,distributions={k:stat([q[k] for q in rows]) for k in rows[0] if k not in {'restored','nextRevision','operation'}})
 assert x['base']['strictV3Sha256']==x['next']['strictV3Sha256']
 for i in range(3):
  w,z=(x[h]['samples'][i] for h in ('base','next'))
  assert all(w[k]==z[k] for k in ('restored','nextRevision','operation','bytes','records'))
  assert w['firstFullReads']==z['firstFullReads']==w['replayedJournal']==z['replayedJournal']==0
 cold[tag]=x
a.output.write_text(json.dumps(dict(exactV3=True,identicalRequests=True,short=variants,cold=cold),ensure_ascii=False,indent=2)+'\n')
