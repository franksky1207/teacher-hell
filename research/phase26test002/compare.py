"""Join actual event records to successful operations; no synthetic paired trials."""
import argparse, json, math, statistics, gzip
from pathlib import Path
from collections import Counter, defaultdict
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('before',type=Path);p.add_argument('after',type=Path);p.add_argument('--publish',type=Path)
a=p.parse_args()
def load(path):return json.loads(path.read_text())
def dist(xs):
 x=sorted(v for v in xs if v is not None)
 return {'n':len(x),**({**{f'p{i}':x[math.ceil(len(x)*i/100)-1] for i in [50,95,99]},'max':x[-1],'mean':statistics.mean(x)} if x else {})}
def parse(d):
 rows={}
 for w in d['worker']:
  if not (w.get('ok') and w.get('opId')) or w['opId'] in rows:continue
  h=w['stages']
  def take(k):return [s for s in h if s['stage']==k]
  def ms(*keys):return sum(x['ms'] for k in keys for x in take(k))
  def pages(mode):return sum(x['bytes'] for x in take('all-pages') if x['mode']==mode)
  m=take('committed-head')
  delta=take('experimental-delta-validation')
  full=take('validateWorldState')
  raw_size=(m[-1]['rawBytes'] if m else next((z.get('rawBytes') for z in reversed(take('streamed-serialization'))),None))
  # First full validateWorldState can contain a second opening validation.
  # Its measured wall spans both; use prepareVerifiedCommit for the timed
  # storage-proposal phase rather than summing nested verification spans.
  validation=ms('prepareVerifiedCommit')
  op=w['ops'];proof=take('ledger-proof-scope') if full else []
  rows[w['opId']]={'id':w['opId'],'build':w.get('build','26-L'),'op':op,'date':w['date'],'revision':w['token']['revision'],'generation':w['token']['generation'],
   'history':w['history'],'commits':w.get('commits'),'priorHistory':w['provided']['revision'] if w.get('provided') else None,
   'readMs':sum(x['ms'] for x in h if x['stage'].startswith('input-')),
   'draftMs':ms('prepareWorldDraftForStoredCommit','prepareWorldOperation'),
   'proposalMs':validation,'deltaMs':ms('experimental-delta-validation'),'saveMs':ms('writeOwned'),'replyMs':w['elapsed'],
   'deltaCalls':len(delta),'fullCalls':len(full),'oldRechecked':sum(x['historyReferencesRechecked']-x['intrinsicHistory'] for x in proof if x.get('sharedHistory') and x['revision']==w['token']['revision']),
   'referenceRowsRechecked':sum(x.get('historyReferencesRechecked',0) for x in proof),
   'academicProjectionRows':sum(x.get('replayed',0) for x in take('academicProjection')),
   'newRows':sum(x['newHistory'] for x in delta),'inflatedBytes':sum(x['bytes'] for x in take('gzip-inflate-decode')),
   'coldReads':len(take('restoreOwnedText')),'preBytes':pages('readonly'),'casBytes':pages('readwrite'),
   'persistedBytes':raw_size,'physicalSha256':m[-1]['physicalSha256'] if m else None,
   'packMs':ms('pack-gzip-wall-includes-stringify'),'retained':w.get('retained',False)}
 # Replace priorHistory with observed prior history, not revision.
 prior=None
 for r in rows.values():
  r['priorHistory']=prior;prior=r['history']
  if r['fullCalls'] and r['priorHistory'] is not None:
   r['oldRechecked']=min(r['priorHistory'],r['referenceRowsRechecked'])
  elif r['fullCalls']:r['oldRechecked']=None
  else:r['oldRechecked']=0
 return rows
fields=['readMs','draftMs','proposalMs','deltaMs','saveMs','replyMs','preBytes','casBytes']
def group(g,records):
 events=g['rows'];unique={i:records[i] for e in events for i,w in e['transactions']}
 avg={k:sum(records[i][k]*weight for e in events for i,weight in e['transactions'])/len(events) for k in fields}
 totals={k:sum(r[k] for r in unique.values() if r[k] is not None) for k in ['deltaCalls','fullCalls','oldRechecked','referenceRowsRechecked','newRows','coldReads']}
 counts={k:sum(r[k] is None for r in unique.values()) for k in ['oldRechecked','persistedBytes']}
 worst=max(unique.values(),key=lambda r:r['replyMs'])
 last=max(unique.values(),key=lambda r:r['revision'])
 return {'events':[e['story'] for e in events],'dates':[events[0]['date'],events[-1]['date']],'average':avg,
 'totals':totals,'unknown':counts,'operations':len(unique),'head':{k:last[k] for k in ['revision','generation','history','commits','persistedBytes']},
 'slowest':{k:worst[k] for k in ['op','replyMs','revision']},'overOneSecondReplies':sum(r['replyMs']>1000 for r in unique.values())}
def groups(path):return [json.loads(x) for x in path.with_suffix('.groups.jsonl').read_text().splitlines()]
b=load(a.before);c=load(a.after);bf=parse(b);cf=parse(c)
pairs=[{'group':x['group'],'before':group(x,bf),'after':group(y,cf)} for x,y in zip(groups(a.before),groups(a.after),strict=False)]
def throughput(records):
 by=defaultdict(list)
 for r in records.values():
  if r['priorHistory'] is not None and not r['coldReads'] and len(r['op'])==1:
   by[(r['op'][0],r['priorHistory']//500*500)].append(r)
 return by
bt,ct=throughput({k:v for k,v in bf.items() if v['build']=='26test001-cas-only'}),throughput(cf)
tables=[]
for k in sorted(bt.keys()&ct.keys()):
 if min(len(bt[k]),len(ct[k]))<5:continue
 tables.append({'op':k[0],'priorHistoryStart':k[1],
 'before':{f:dist([r[f] for r in bt[k]]) for f in ['readMs','draftMs','proposalMs','saveMs','replyMs']},
 'after':{f:dist([r[f] for r in ct[k]]) for f in ['readMs','draftMs','proposalMs','saveMs','replyMs']}})
interactions=[{**r['clickToReady'],'label':r['label'],'date':r['after']['date'],
 'commands':[cf[o]['op'] for o in r['clickToReady']['worker'] if o in cf]} for r in c['actions'] if r.get('clickToReady') and r['clickToReady'].get('worker')]
# UI times are observed at the first sampled quiescent/enabled control, not
# just Worker response. The baseline didn't measure that same DOM boundary.
report={'groups':pairs,'matchedOperationWindows':tables,'counts':{'beforeOperations':len(bf),'afterOperations':len(cf),
 'lightweight':sum(r['deltaCalls'] for r in cf.values()),'fullValidatorCalls':sum(r['fullCalls'] for r in cf.values()),
 'strictTransactions':sum(r['fullCalls']>0 for r in cf.values()),
 'afterColdReads':sum(r['coldReads'] for r in cf.values()),
 'afterAcademicReplayRows':sum(r['academicProjectionRows'] for r in cf.values())},
 'perRun':{'before':{k:dist([r[k] for r in bf.values()]) for k in fields},'after':{k:dist([r[k] for r in cf.values()]) for k in fields},
 'observedClickToReadyAfter':dist([r['ms'] for r in interactions]),'observedFirstVisualAfter':dist([r['paint'] for r in interactions]),
 'singleSchoolClickToReadyAfter':dist([r['ms'] for r in interactions if r['commands']==[['school-action']]]),
 'coldReadBefore':dist([r['readMs'] for r in bf.values() if r['coldReads']]),'coldReadAfter':dist([r['readMs'] for r in cf.values() if r['coldReads']])},
 'uiOutliers':[{k:q[k] for k in ('ms','label','date','commands')} for q in interactions if q['ms']>1000],
 'head':c.get('headEnd'),'reopenedSamePhysicalHead':c.get('reopenedSamePhysicalHead'),'stopReason':c.get('stopReason'),'browserCrashes':c.get('pageCrashes'),'blocking':c.get('blocked'),'failure':c.get('failure')}
if a.publish:
 a.publish.mkdir(parents=True,exist_ok=True)
 (a.publish/'comparison.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 (a.publish/'groups.jsonl').write_text(''.join(json.dumps(y,ensure_ascii=False)+'\n' for y in pairs))
 payload=''.join(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n' for v in cf.values()).encode()
 (a.publish/'transactions.jsonl.gz').write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
 interaction_data=''.join(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n' for v in interactions).encode()
 (a.publish/'interactions.jsonl.gz').write_bytes(gzip.compress(interaction_data,compresslevel=9,mtime=0))
print(json.dumps(report,ensure_ascii=False))
