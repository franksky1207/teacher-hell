"""Statistics over completed, deduplicated formal transactions and timed UI."""
import argparse,collections,gzip,json,math,statistics
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('run',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
def rows(name):
 f=a.run/name
 return [json.loads(l) for l in f.read_text().splitlines()] if f.exists() else []
def stats(xs):
 v=sorted(x for x in xs if x is not None)
 if not v:return {'n':0}
 return {'n':len(v),'meanMs':statistics.mean(v),'totalMs':sum(v),'maxMs':v[-1],
  **{f'p{p}Ms':v[math.ceil(len(v)*p/100)-1] for p in (50,90,95,99)},
  'exceed':{str(sec):sum(x>sec*1000 for x in v) for sec in (.5,1,2,5,10)}}
def times(row,*names):
 matched=[s['ms'] for s in row['stages'] if s['stage'] in names]
 return sum(matched) if matched else None
accepted={}
allrows=rows('transactions.jsonl')
for x in allrows:
 if not (x.get('ops') and x.get('ok') and x.get('token')):continue
 t=x['token']; loc=x.get('at') or {}; pos=loc.get('position') or {}
 op='+'.join(x['ops']); key=(t['careerId'],t['attemptId'],t['revision'],op if op.startswith('summer:') else '')
 if x['operationId'] and key in accepted and accepted[key]['operationId']!=x['operationId']:
  raise ValueError('Two successful operation IDs claim same career/attempt/revision')
 accepted[key]=dict(x,phase='summer' if op.startswith('summer:') else pos.get('statisticsPeriodId','opening'),
  date=pos.get('date'),history=loc.get('history'),op=op,worker=x.get('elapsed'),
  prepare=times(x,'prepareWorldDraftForStoredCommit','prepareWorldOperation'),
  draft=times(x,'prepareDraft'),formal=times(x,'v4-execute-end'),
  academic=times(x,'academicProjection'),numeric=times(x,'v4-numeric-day','numeric-finalize-validate'),
  delta=times(x,'compiler-delta'),persist=times(x,'writeOwned'),validation=times(x,'experimental-delta-validation'),
  read=times(x,'input-inspect','input-read','input-inspectTransactionSuccessor'),
  writeBytes=sum(s.get('bytes',0) for s in x['stages'] if s['stage']=='current-persisted'),
  fullValidations=sum(s['stage']=='validateWorldState' for s in x['stages']),
  fullClones=sum(s['stage']=='structuredClone(world)' for s in x['stages']))
groups=collections.defaultdict(list)
for x in accepted.values():groups[x['phase']].append(x)
metric='worker prepare draft formal academic numeric delta persist validation read'.split()
out={}
for phase,g in groups.items():
 refs={(h.get('eventId') or h.get('occurrence') or h.get('id')) for x in g for h in x['historyAdded'] if h.get('type','').endswith(('career-finish','career-complete'))}
 ds=[x['date'] for x in g if x['date']]
 out[phase]=dict(transactions=len(g),events=len(refs),dates=[min(ds),max(ds)] if ds else None,
  historyRange=[g[0]['history'],g[-1]['history']],stats={k:stats([x[k] for x in g]) for k in metric},
  slowest=sorted(g,key=lambda x:x['worker'] or 0,reverse=True)[:20],
  operations={op:{k:stats([x[k] for x in g if x['op']==op]) for k in metric} for op in sorted({x['op'] for x in g})},
  writeBytes=sum(x['writeBytes'] for x in g))
a.out.write_text(json.dumps(dict(completed=len(accepted),phase=out,failed=sum(x.get('ok') is False for x in allrows),
 measuredClicks=stats([x.get('readyMs') for x in rows('clicks.jsonl')]),incidents=rows('incidents.jsonl'),
 coldAndRecovery=rows('segments.jsonl')),ensure_ascii=False,indent=2)+'\n')
