"""Aggregate the passive timing receipt at real 1/5/10 minute milestones."""
import json,sys
from pathlib import Path
from summarize import describe

def summarize_windows(d):
 a=d['actions']
 w=d['worker']
 s=d['samples']
 main=next(x for x in a if x['label']=='cold-open:1')
 start=main['startS']+main['ms']/1000
 def near(target):
  return min(s,key=lambda p:abs(p['s']-target))
 def committed(x):
  return x['k']=='request' and x.get('ok') is True and any(
   q['stage']=='idb-transaction' and q['mode']=='readwrite' for q in x['stages'])
 def charge(begin,end):
  match=[r for r in s if begin<=r['s']<=end]
  if not match:return None
  return {'browserCpuSecondsApprox':round(near(end)['chromeCpuSeconds']-near(begin)['chromeCpuSeconds'],3),
   'peakPssMiB':round(max(x['pss'] for x in match)/1048576,1),
   'peakRssMiB':round(max(x['rss'] for x in match)/1048576,1)}
 out=[]
 checkpoints=list(d['windows'])
 # The loop may cross 600 s on its last sleep and exit before sampling
 # another in-loop window. Use the recorded active span and last real action;
 # this is the state at that action, not an extra browser observation.
 if (d.get('activeElapsedSeconds') or 0)>=600 and not any(p['nominalSeconds']==600 for p in checkpoints):
  finished=a[:d['activeWindowActions']][-1]
  checkpoints.append({'nominalSeconds':600,'actualSeconds':d['activeElapsedSeconds'],
   'state':finished['after'],'stateMeasuredAt':'lastActiveAction'})
 for h in checkpoints:
  end=start+h['actualSeconds']
  g=[r for r in a[:d.get('activeWindowActions',len(a))] if r.get('ok') and r['startS']>=start and r['startS']+r['ms']/1000<=end+.02]
  rows=w[main['after']['rows']:h['state']['rows']]
  formal=[x for x in rows if committed(x)]
  def post_write_strict(r,i):
   if r['k']!='view' or (r.get('reading') or {}).get('mode')!='strict':return False
   for prev in reversed(rows[:i]):
    if (prev.get('reading') or {}).get('mode')=='strict' and prev.get('provided')==r.get('provided'):return False
    if committed(prev):return prev.get('token')==r.get('provided')
   return False
  strict=[r for i,r in enumerate(rows) if post_write_strict(r,i)]
  ui_writes=[x['ms'] for x in g if (x.get('before') or {}).get('revision') is not None and x.get('after',{}).get('revision') not in (None,x['before']['revision'])]
  out.append({'targetSeconds':h['nominalSeconds'],'actualSeconds':round(h['actualSeconds'],3),'revision':h['state']['revision'],
   'stateMeasuredAt':h.get('stateMeasuredAt','inLoopMilestone'),'successfulUiActions':len(g),'workerConfirmedWrites':len(formal),'completedStories':sum('tg-career-finish' in r['ops'] for r in formal),
   'postWriteStrictViews':len(strict),'uiWriteMs':describe(ui_writes),'workerCommitMs':describe([r['elapsed'] for r in formal]),
   'workerFirstViewAfterWritesMs':describe([r['elapsed'] for r in strict]),'browser':charge(start,end)})
 return out

print(json.dumps({Path(p).stem:summarize_windows(json.loads(Path(p).read_text())) for p in sys.argv[1:]},ensure_ascii=False,indent=2))
