"""Five-run comparison, grouped traces and command/size-matched distributions."""
import argparse,collections,gzip,json,math,statistics
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('main',type=Path);p.add_argument('dest',type=Path);p.add_argument('--interrupted',type=Path)
a=p.parse_args();d=json.loads(a.main.read_text())
dist=lambda s:stats([v for v in s if v is not None])
def stats(v):
 v=sorted(v)
 if not v:return dict(n=0)
 return dict(n=len(v),mean=statistics.mean(v),**{f'p{i}':v[math.ceil(len(v)*i/100)-1] for i in (50,95,99)},max=v[-1])
def tap(w,*stages):
 hits=[s['ms'] for s in w['stages'] if s['stage'] in stages]
 return sum(hits) if hits else None
def metrics(rs,keys):return {p:dist(r.get(p) for r in rs) for p in keys}
ready=[a["clickToReady"] for a in d["actions"] if (a.get("clickToReady") or {}).get("worker")]
links={op:a for a in ready for op in a['worker']}
rows=[];prior=None
for w in d['worker']:
 if not w.get('opId') or not w.get('ok'):continue
 persist=next((s for s in w['stages'] if s['stage']=='current-persisted'),{})
 base={'id':w['opId'],'type':'+'.join(w['ops']),'date':w['date'],'beforeHistory':prior,'history':w.get('history'),
       'commits':w.get('commits'),**w['token'],'replyMs':w['elapsed'],'saveMs':tap(w,'writeOwned'),
       'prepareMs':tap(w,'prepareWorldDraftForStoredCommit','prepareWorldOperation'),'draftMs':tap(w,'prepareDraft'),
       'validateMs':tap(w,'experimental-delta-validation','checkedSave'),'numericDraftMs':tap(w,'numeric-draft'),
       'numericValidateMs':tap(w,'numeric-finalize-validate'),'cowMs':tap(w,'cow-materialize'),
       'academicReplayMs':tap(w,'academicProjection'),'compilerDeltaMs':tap(w,'compiler-delta'),
       'cold':sum(x['stage']=='current-strict-readback' for x in w['stages']),
       'delta':persist.get('delta'),'bytes':persist.get('bytes'),
       'uiMs':links.get(w['opId'],{}).get('ms'),'readMs':tap(w,'input-inspect','input-read','input-inspectTransactionSuccessor')}
 rows.append(base);prior=w['history']
def zipped(path,rows):
 path.write_bytes(gzip.compress(''.join(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n' for x in rows).encode(),mtime=0))
old=a.dest.parent
quoted=json.loads((old/'phase26test004/comparison.json').read_text())
raw_keys=['prepareMs','saveMs','replyMs']
references=[
 old/'phase26test001/transactions-through-group-20.jsonl.gz',old/'phase26test002/transactions.jsonl.gz',
 old/'phase26test003/transactions.jsonl.gz',old/'phase26test004/transactions.jsonl.gz']
series=[]
for number,f in enumerate(references):
 rs=[json.loads(x) for x in gzip.open(f,'rt')]
 if number==0:
  normalized=[];prev=None
  for x in rs:
   if x['build']=='26test001-cas-only':
    normalized.append(dict(type='+'.join(x['operations']),beforeHistory=prev,cold=x['coldRestoreCount'],prepareMs=x['draftMs'],saveMs=x['storageMs'],replyMs=x['untilWorkerReplyMs']))
   prev=x['history']
  rs=normalized
 elif number==1:
  rs=[dict(x,type='+'.join(x['op']),beforeHistory=x['priorHistory'],cold=x['coldReads'],prepareMs=x['draftMs']) for x in rs]
 series.append(rs)
series.append(rows)
buckets=[]
for version in series:
 b=collections.defaultdict(list)
 for x in version:
  if x.get('beforeHistory') is not None and x.get('type') and not x.get('cold'):b[(x['type'],x['beforeHistory']//500*500)].append(x)
 buckets.append(b)
same_windows=[]
for cmd,lower in sorted(set.intersection(*(set(b) for b in buckets))):
 group=[b[(cmd,lower)] for b in buckets]
 if min(map(len,group))>=5:same_windows.append(dict(command=cmd,historyStart=lower,historyEnd=lower+499,runs=[metrics(z,raw_keys) for z in group]))
groups=[]
gfile=a.main.with_suffix('.groups.jsonl')
if gfile.exists():
 for line in gfile.read_text().splitlines():
  g=json.loads(line);before=next((z['series'] for z in quoted['groups'] if z['group']==g['group']),[])
  groups.append(dict(**g,priorGroupByVersion=[dict(average=q['average'],ui=q['ui']) for q in before]))
last=d.get('reopenedHead') or d.get('headEnd')
segments=[]
if a.interrupted:
 interrupted=json.loads(a.interrupted.read_text())
 r=d['resumedNativeHead']['revision']
 revs=[x['revision'] for x in rows]
 assert max(w['token']['revision'] for w in interrupted['worker'] if w.get('ok') and w.get('opId'))==r
 assert len(set(revs))==len(revs) and all(b==a+1 for a,b in zip(revs,revs[1:]))
 for kind,b in [('original-until-renderer-crash',[x for x in rows if x['revision']<=r]),('same-native-career-after-browser-environment-restart',[x for x in rows if x['revision']>r])]:
  ids={x['id'] for x in b}
  segments.append(dict(phase=kind,operations=len(b),first=b[0]['revision'],last=b[-1]['revision'],metrics={**metrics(b,raw_keys),'uiMs':dist(x['ms'] for x in ready if ids.intersection(x['worker']))}))
result=dict(events=len(d.get('events',[])),groups=len(groups),operations=len(rows),head=last,actualExport=d.get('privateExport'),
 priorVersusCurrent=[{**{k:v for k,v in x['metrics'].items() if k in raw_keys},'ui':x['ui']} for x in quoted['runs']]+[{**metrics(rows,raw_keys),'ui':dist(x['ms'] for x in ready)}],
 sameCommandHistoryWindows=same_windows,segments=segments,stages=metrics(rows,['readMs','draftMs','validateMs','numericDraftMs','numericValidateMs','cowMs','academicReplayMs','compilerDeltaMs']),
 byOperation={kind:metrics([x for x in rows if x['type']==kind],raw_keys+['uiMs','academicReplayMs','compilerDeltaMs']) for kind in sorted({x['type'] for x in rows})},
 peakRssMiB=max(x['rss'] for x in d['samples'])/2**20,
 profileMinFreeBytes=min((x['profileVolumeFree'] for x in d['samples'] if 'profileVolumeFree' in x),default=None),
 nativeDeltaWrites=sum(bool(x['delta']) for x in rows),nativeDeltaBytes=sum(x['bytes'] or 0 for x in rows),
 fault=d.get('failure'),eof=d.get('stopReason'),nativeSameHeadOnUiReopen=d.get('reopenedSamePhysicalHead'),
 rejected=sum(w.get('opId') is not None and w.get('ok') is False for w in d['worker']),pageCrashes=d['pageCrashes'],pageErrors=d['pageErrors'])
(a.dest/'metrics.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
(a.dest/'groups.jsonl').write_text(''.join(json.dumps(g,ensure_ascii=False,separators=(',',':'))+'\n' for g in groups))
zipped(a.dest/'transactions.jsonl.gz',rows);zipped(a.dest/'ui-interactions.jsonl.gz',ready)
print(json.dumps(dict(events=result['events'],operations=result['operations'],groups=result['groups'],eof=result['eof'],head=last),ensure_ascii=False))
