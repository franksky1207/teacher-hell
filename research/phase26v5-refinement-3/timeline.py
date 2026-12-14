"""Timing receipts only. Reads disposable browser logs, emits no save, identifiers or game history."""
import argparse,json
from pathlib import Path
def read(dir,name):
 p=dir/(name+'.jsonl')
 return [json.loads(s) for s in p.read_text().splitlines()] if p.is_file() else []
def generation(t):return (t.get('token') or {}).get('generation')
def clean(stages):
 keys={'stage','ms','records','bytes','revision','journalReplayed','rows','edits','delta','mode','fragments','fullFence','history','object','kind'}
 return [{k:v for k,v in x.items() if k in keys} for x in stages]
def extract(dir):
 tx=read(dir,'transactions');c=read(dir,'clicks')
 cold=[];rows={}
 for t in tx:
  gen=generation(t);stages=t.get('stages',[])
  if not t['ops'] and any(x['stage']=='current-strict-readback' for x in stages):
   first=next((q for q in tx if q['ops'] and q.get('click') and generation(q)==gen+1),None)
   cold.append({'generation':gen,'slotClickToPostMs':t['t']-t['click']['t'],'postToReplyMs':t['elapsed'],
    'slotClickToFirstControlMs':None if first is None else first['click']['t']-t['click']['t'],
    'note':'First control includes fixed automation poll latency', 'stages':clean(stages)})
  if t['ops'] and gen in {3619,10198,10204,10205,10226}:
   rows[gen]={'type':t['ops'][0],'postToReplyMs':t['elapsed'],'stages':clean(stages)}
 a=next((t for t in tx if generation(t)==10204 and t['ops']),None)
 b=next((t for t in tx if generation(t)==10205 and t['ops']),None)
 paired=None
 if a and b:
  assert a['click']['id']==b['click']['id']
  link=next(x for x in c if ((x.get('previous') or {}).get('before') or {}).get('generation')==10203 and generation(x)==10205)
  start=a['click']['t'];ready=link['previous']['t']+link['readyMs']
  edges={'click':0,'schoolPost':a['t']-start,'schoolReply':a['t']+a['elapsed']-start,'drawPost':b['t']-start,'drawReply':b['t']+b['elapsed']-start,'nextControl':ready-start}
  assert list(edges.values())==sorted(edges.values()),edges
  marks=read(dir,'ui-marks')
  worker=[]
  for item in (a,b):
   if 'pageOrigin' in item:
    for m in item['stages']:
     if 'startEpochMs' in m and m['ms']>=1:worker.append({'generation':generation(item),'stage':m['stage'],'startMs':m['startEpochMs']-item['pageOrigin']-start,'durationMs':m['ms']})
  worker.sort(key=lambda m:m['startMs'])
  paired={'timeMsSinceClick':edges,'nextControl':link['nextAction'],'workerMarks':worker,'uiMarks':[{'stage':m['stage'],'startMs':m['start']-start,'endMs':m['end']-start} for m in marks if m['start']>=start and m['end']<=ready]}
 return {'cold':cold,'specialAndFirstOperations':rows,'chain':paired}
q=argparse.ArgumentParser(description=__doc__)
q.add_argument('output',type=Path);q.add_argument('dirs',type=Path,nargs='+');a=q.parse_args()
a.output.write_text(json.dumps({d.name:extract(d) for d in a.dirs},indent=2,ensure_ascii=False)+'\n')
