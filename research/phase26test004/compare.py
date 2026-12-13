"""Join all four actual UI sessions by group, plus command/history bins."""
import argparse,gzip,json,math,statistics
from collections import defaultdict
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('runs',nargs=4,type=Path);p.add_argument('--publish',type=Path);a=p.parse_args()
def distribution(xs):
 x=sorted(v for v in xs if v is not None)
 return {'n':len(x),**({**{f'p{i}':x[math.ceil(len(x)*i/100)-1] for i in [50,95,99]},'max':x[-1],'mean':statistics.mean(x)} if x else {})}
def parse(path):
 d=json.loads(path.read_text());rows={};priorHistory=None
 for w in d['worker']:
  if not (w.get('ok') and w.get('opId')) or w['opId'] in rows:continue
  by=defaultdict(list)
  for x in w['stages']:by[x['stage']].append(x)
  def ms(k):return sum(s['ms'] for s in by[k])
  def n(k):return len(by[k])
  def quan(k,f,where=lambda x:True):return sum(s.get(f,0) for s in by[k] if where(s))
  head=by['journal-persisted'] or by['committed-head'] or by['streamed-serialization']
  native=by['journal-persisted'] or by['current-persisted']
  counted=w['history']
  # Delta Worker replies deliberately contain no complete world. Join the
  # formal proof's directly measured prefix/tail lengths for that revision.
  if counted is None:
   proof=next((z for z in reversed(by['ledger-proof-scope']) if z.get('revision')==w['token']['revision']),None)
   if proof:counted=proof['sharedHistory']+proof['intrinsicHistory']
  rows[w['opId']]={'id':w['opId'],'date':w['date'],'type':'+'.join(w['ops']),'build':w.get('build','26-L'),
   'revision':w['token']['revision'],'generation':w['token']['generation'],'history':counted,'beforeHistory':priorHistory,'commits':w.get('commits'),
   'readMs':sum(ms(k) for k in list(by) if k.startswith('input-')),
   'prepareMs':ms('prepareWorldDraftForStoredCommit')+ms('prepareWorldOperation'),'validateMs':ms('prepareVerifiedCommit'),
   'saveMs':ms('writeOwned'),'replyMs':w['elapsed'],'fullCheck':n('validateWorldState'),'cloneWorld':n('structuredClone(world)'),
   'v3Persist':n('pack-gzip-wall-includes-stringify')+n('journal-serialize-base')+n('current-serialize-base'),'cold':max(n('restoreOwnedText'),n('journal-cold-restore'),n('current-strict-readback')),
   'deltaProof':n('experimental-delta-validation'),'cow':n('cow-materialize'),'deltaWrite':n('journal-serialize-delta')+n('current-serialize-delta'),
   'deltaWire':n('worker-delta-reply'),'fullWire':n('worker-full-reply'),
   'newHistory':quan('experimental-delta-validation','newHistory'),'journalVisitedNodes':quan('journal-serialize-delta','visited'),'compilerDeltaRows':quan('compiler-delta','rows'),
   'compilerDeltaEdits':quan('compiler-delta','edits'),'compilerOpaqueBranches':quan('compiler-delta','opaque'),
   'recordFragmentsWritten':quan('current-persisted','fragments'),'materializedBytes':native[-1].get('logicalBytes') if native else None,
   'academicReplay':quan('academicProjection','replayed'),
   'preReadBytes':quan('journal-native-read','bytes')+quan('current-idb-read','bytes')+quan('all-pages','bytes',lambda s:s.get('mode')=='readonly'),
   'casOldPageBytes':quan('all-pages','bytes',lambda s:s.get('mode')=='readwrite') if not native else None,
   'persistPayloadBytes':native[-1]['bytes'] if native else None,
   'rawV3Bytes':head[-1].get('rawBytes') if head and not native else None,
   'visualMs':(w.get('interaction') or {}).get('paint'),
   'proofNativeHash':head[-1].get('physicalSha256') if head and not native else None}
  priorHistory=counted
 ui=[]
 for r in d['actions']:
  q=r.get('clickToReady') or {}
  if q.get('worker'):
   ui.append({'label':r['label'],'date':r['after']['date'],'ms':q['ms'],'paint':q['paint'],
              'ids':q['worker'],'cmds':[rows[i]['type'] for i in q['worker'] if i in rows]})
 groupPath=path.with_suffix('.groups.jsonl')
 return d,rows,ui,[json.loads(r) for r in groupPath.read_text().splitlines()] if groupPath.exists() else []
fields=['readMs','prepareMs','validateMs','saveMs','replyMs','preReadBytes','casOldPageBytes','persistPayloadBytes']
counts=['fullCheck','cloneWorld','v3Persist','cold','deltaProof','cow','deltaWrite','deltaWire','fullWire','academicReplay','newHistory']
def group(g,rows,ui):
 events=g['rows'];all_ids={i for e in events for i,weight in e['transactions']};rr=[rows[i] for i in all_ids]
 def avg(k):
  if any(r[k] is None for r in rr):return None
  return sum(rows[i][k]*weight for e in events for i,weight in e['transactions'])/len(events)
 u=[x for x in ui if x['ids'] and x['ids'][-1] in all_ids]
 y=max(rr,key=lambda r:r['revision']);z=max(rr,key=lambda r:r['replyMs'])
 return {'events':[x['story'] for x in events],'dates':[events[0]['date'],events[-1]['date']],'average':{k:avg(k) for k in fields},
         'sums':{k:sum(r[k] for r in rr) for k in counts},'opCount':len(rr),'builds':sorted(set(r['build'] for r in rr)),
         'head':{k:y[k] for k in ['revision','generation','history','commits','rawV3Bytes']},'slowest':{k:z[k] for k in ['revision','type','replyMs','prepareMs','validateMs','saveMs']},
         'paint':distribution([x['paint'] for x in u]) if ui else distribution([r['visualMs'] for r in rr]),
         'ui':distribution([x['ms'] for x in u]),'overSecond':[x for x in u if x['ms']>1000]}
runs=[parse(x) for x in a.runs];groups=[]
for q in zip(*(r[3] for r in runs),strict=False):
 groups.append({'group':q[0]['group'],'series':[group(g,r[1],r[2]) for g,r in zip(q,runs)]})
def comparable(r,idx):
 out=defaultdict(list)
 for x in r[1].values():
  if (idx!=0 or x['build']=='26test001-cas-only') and x['beforeHistory'] is not None and not x['cold']:
   out[(x['type'],x['beforeHistory']//500*500)].append(x)
 return out
series=[comparable(r,i) for i,r in enumerate(runs)]
windows=[]
for op,base in sorted(set(series[0])&set(series[1])&set(series[2])&set(series[3])):
 bucket=[q[(op,base)] for q in series]
 if min(map(len,bucket))<5:continue
 windows.append({'type':op,'priorStart':base,'series':[{k:distribution([x[k] for x in v]) for k in fields} for v in bucket]})
def overview(r):
 d,rows,ui,_=r;v=list(rows.values());return {'operations':len(v),'nativePayloadWrittenTotal':sum(z['persistPayloadBytes'] for z in v) if v and all(z['persistPayloadBytes'] is not None for z in v) else None,'memoryMiB':{k:distribution([q[k]/2**20 for q in d.get('samples',[]) if q.get(k,0)]) for k in ('rss','pss')},'sums':{k:sum(z[k] for z in v) for k in counts},
 'builds':{k:{'n':sum(z['build']==k for z in v),'reply':distribution([z['replyMs'] for z in v if z['build']==k]),
             'prepare':distribution([z['prepareMs'] for z in v if z['build']==k]),'persist':distribution([z['saveMs'] for z in v if z['build']==k])} for k in sorted({z['build'] for z in v})},
 'strictInside':sum(z['fullCheck']>0 for z in v),'strictWarm':sum(z['fullCheck']>0 and not z['cold'] for z in v),
 'metrics':{k:distribution([z[k] for z in v]) for k in fields},
 'ui':distribution([q['ms'] for q in ui]),'paint':distribution([q['paint'] for q in ui]) if ui else distribution([z['visualMs'] for z in v]),
 'uiSchool':distribution([q['ms'] for q in ui if q['cmds']==['school-action']]),'outliers':[q for q in ui if q['ms']>1000],
 'stopReason':d.get('stopReason'),'head':d.get('headEnd'),'sameOpening':d.get('reopenedSamePhysicalHead'),
 'failures':sum(bool(x.get('opId') and x.get('ok') is False) for x in d['worker']),'crashes':d.get('pageCrashes'),
 'pageErrors':len(d.get('pageErrors',[])),'httpErrors':len(d.get('httpErrors',[])),'blocked':d.get('blocked'),'failure':d.get('failure')}
data={'groups':groups,'runs':[overview(r) for r in runs],'windows':windows}
if a.publish:
 a.publish.mkdir(parents=True,exist_ok=True)
 (a.publish/'comparison.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
 (a.publish/'groups.jsonl').write_text(''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in groups))
 for name,values in [('transactions',runs[3][1].values()),('ui-interactions',runs[3][2])]:
  (a.publish/(name+'.jsonl.gz')).write_bytes(gzip.compress(''.join(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n' for x in values).encode(),mtime=0))
print(json.dumps(data,ensure_ascii=False))
