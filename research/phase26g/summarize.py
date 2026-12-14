"""Summarize individual latency traces without mixing fixture modes or versions."""
import json,math,statistics,sys
from pathlib import Path
def describe(values):
 values=sorted(values)
 if not values:return {'n':0}
 out=dict(n=len(values),median=round(statistics.median(values),3),max=round(values[-1],3))
 if len(values)>=20:out['p95']=round(values[math.ceil(len(values)*.95)-1],3)
 return out
def collect(src):
 data=json.loads(Path(src).read_text()); w=data.get('worker',[]);a=data['actions']
 def stages(row,tag):return [x['ms'] for x in row.get('stages',[]) if x['stage']==tag]
 req=[x for x in w if x['k']=='request' and x.get('ok')]
 active_writes=[x for x in req if any(y['stage']=='idb-transaction' and y['mode']=='readwrite' for y in x['stages'])]
 ui_actual_writes=[x for x in a if x.get('ok') and (x.get('before') or {}).get('revision') is not None and
                   x.get('after',{}).get('revision') not in [None,x['before']['revision']]]
 view=[x for x in w if x['k']=='view' and x.get('ok')]
 strict=[x for x in view if x.get('reading',{}).get('mode')=='strict']
 def follow_write(row):
  i=w.index(row)
  previous=next((x for x in reversed(w[:i]) if x in active_writes),None)
  if not previous:return False
  token=row.get('provided')
  return previous.get('token')==token and not any(x.get('reading',{}).get('mode')=='strict' and x.get('provided')==token
    for x in w[w.index(previous)+1:i] if x.get('reading'))
 post=[x for x in strict if follow_write(x)]
 warm=[x for x in view if x.get('reading',{}).get('mode') in ['resident','compact']]
 groups={
  'ui-write-actions':describe([x['ms'] for x in ui_actual_writes]),
  'worker-write-requests':describe([x['elapsed'] for x in active_writes]),
  'worker-write-authoritative-read-validation':describe([m for x in active_writes for m in stages(x,'full-v3-validation')]),
  'worker-write-prepare-operation':describe([m for x in active_writes for m in stages(x,'prepare-formal-operation')]),
  'worker-write-proposal-validate-detach':describe([m for x in active_writes for m in stages(x,'validate-detach-proposal')]),
  'worker-native-idb-commit':describe([y['ms'] for x in active_writes for y in x['stages'] if y['stage']=='idb-transaction' and y.get('mode')=='readwrite']),
  'worker-first-view-after-write':describe([x['elapsed'] for x in post]),
  'worker-all-strict-views':describe([x['elapsed'] for x in strict]),
  'worker-strict-view-validation':describe([m for x in strict for m in stages(x,'full-v3-validation')]),
  'worker-strict-view-gzip':describe([m for x in strict for m in stages(x,'gzip-inflate-decode')]),
  'worker-strict-view-parse':describe([m for x in strict for m in stages(x,'v3-json-parse')]),
  'worker-warm-views':describe([x['elapsed'] for x in warm]),
  'ui-warm-switch':describe([x['ms'] for x in a if x['label'].startswith(('switch-without-write:','late-same-token:','late-repeat-without-write:')) and x.get('ok')]),
  'ui-post-write-open':describe([x['ms'] for x in a if x['label'].startswith(('view-after-play:','late-after-write:')) and x.get('ok')]),
  'ui-story-pages':describe([x['ms'] for x in a if x['label'].startswith('story-') and x.get('ok')]),
 }
 samples=data['samples']
 out={'mode':data['mode'],'source':data['source'],'windows':data['windows'],'activeElapsedSeconds':data.get('activeElapsedSeconds'),
      'actualIdleSeconds':data.get('actualIdleSeconds'),'headStart':data.get('headStart'),'headEnd':data.get('headEnd'),
      'counts':{'actions':len(a),'commitWorkerRequests':len(active_writes),
        'writesWithWholeRead':sum(bool(stages(x,'all-pages')) for x in active_writes),
        'postWriteWholeViews':sum(bool(stages(x,'all-pages')) for x in post),
        'warmWholeViews':sum(bool(stages(x,'all-pages')) for x in warm),
        'storyConfirmWrites':sum('tg-career-confirm' in x['ops'] for x in active_writes),
        'storyFinishWrites':sum('tg-career-finish' in x['ops'] for x in active_writes),
        'writeOperationTypes':sorted({kind for x in active_writes for kind in x['ops']})},
      'measurementsMs':groups,
      'notableActions':{x['label']:round(x['ms'],3) for x in a if x.get('ok') and x['label'].startswith(
        ('import:','cold-open:','switch-after-','strict-recovery','late-','sealed-'))},
      'memory':{'peakRssBytes':max((x['rss'] for x in samples),default=0),
        'peakPssBytes':max((x['pss'] for x in samples),default=0),
        'totalSampledBrowserCpuSeconds':samples[-1]['chromeCpuSeconds'] if samples else None},
      'rafOver48ms':describe([v['ms'] for v in data.get('frames',[])]),
      'mainThreadLongTaskMs':describe([v['ms'] for v in data.get('longTasks',[])]),
      'pageErrors':data['pageErrors'],'pageCrashes':data['pageCrashes'],'blocked':data.get('blocked'),
      'sourceUnchanged':data.get('sourceUnchanged'),'alertCount':data['dialogs'].count('alert')}
 return out
if __name__=='__main__':
 print(json.dumps([collect(path) for path in sys.argv[1:]],ensure_ascii=False,indent=2))
