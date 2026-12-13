"""Compare executed formal Worker requests; save timings only, never V3 data."""
import collections,json,math,sys
from pathlib import Path
base,new,out=map(Path,sys.argv[1:4]); start,end=map(int,sys.argv[4:6])
def read(d,n):
 return [json.loads(x) for x in (d/(n+'.jsonl')).read_text().splitlines()]
def series(d):
 return [x for x in read(d,'transactions') if x.get('ops') and x.get('ok') and start<x['token']['generation']<=end]
assert len(series(base))==len(series(new))==end-start
for x,y in zip(series(base),series(new)):
 assert (x['request'],x['historyAdded'],x['token'],x['at'])==(y['request'],y['historyAdded'],y['token'],y['at'])
def stats(a):
 a=sorted(a);n=len(a)
 return {} if not n else {'n':n,'p50':a[math.ceil(n*.5)-1],'p95':a[math.ceil(n*.95)-1],'p99':a[math.ceil(n*.99)-1],'max':a[-1]}
def arm(d):
 r=series(d)
 names=['prepareWorldDraftForStoredCommit','prepareDraft','writeOwned','academicProjection','refine-panel','refine-tg-exposure',
 'current-serialize-delta','current-serialize-base','current-serialize-limited-write','current-full-write-fence']
 def tx(x):
  phases={k:sum(s['ms'] for s in x['stages'] if s['stage']==k) for k in names if any(s['stage']==k for s in x['stages'])}
  persisted=next((s for s in x['stages'] if s['stage']=='current-persisted'),{})
  return dict(g=x['token']['generation'],op=x['ops'][0],date=x['at']['position']['date'],slot=x['at']['position']['slotId'],
   worker=x['elapsed'],history=x['at']['history'],commits=x['at']['commits'],**phases,
   written={k:persisted[k] for k in ('fragments','bytes','delta','fullFence') if k in persisted},
   refinementProbe=[s for s in x['stages'] if s['stage'].startswith('refine-')])
 controls=[{'after':x['token']['generation'],'before':(x.get('previous',{}).get('before') or {}).get('generation'),
   'action':(x.get('previous',{}).get('action') or '').split(':',1)[0],
   'nextAction':(x.get('nextAction') or '').split(':',1)[0],'ms':x['readyMs']}
  for x in read(d,'clicks') if x.get('token') and start<=x['token']['generation']<end and 'readyMs' in x]
 clicks=[x['ms'] for x in controls]
 rows=[tx(x) for x in r]
 cold=[{'g':x['token']['generation'],'worker':x['elapsed'],'phases':[s for s in x['stages'] if s['stage'].startswith('current-') or s['stage'] in ('checkedSave','validateAcademicHistory','input-read','refine-tg-exposure')]}
  for x in read(d,'transactions') if not x['ops'] and x.get('token') and any(s['stage']=='input-read' for s in x['stages'])]
 return {'rows':rows,'stats':{k:stats([x[k] for x in rows if k in x]) for k in ['worker']+names},
  'byType':{op:{k:stats([x[k] for x in rows if x['op']==op and k in x]) for k in ['worker','prepareWorldDraftForStoredCommit','writeOwned']} for op in sorted(set(x['op'] for x in rows))},
  'uiClickToReady':stats(clicks),'uiClicks':controls,'cold':cold,
  'loads':[x['fromChromiumNavigationMs'] for x in read(d,'segments') if 'fromChromiumNavigationMs' in x]}
result={'pairedRequests':end-start,'exactRequestTokenAndHistorySuffix':True,'baseline':arm(base),'refinement':arm(new)}
out.write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
for key in ('baseline','refinement'):
 a=result[key]
 print(key,a['stats']['worker'],a['stats']['prepareWorldDraftForStoredCommit'],a['stats']['writeOwned'],a['uiClickToReady'],a['loads'])
