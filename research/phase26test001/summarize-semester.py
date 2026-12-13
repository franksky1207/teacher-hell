"""Publishable summaries only: no world objects, profile, story text or backups."""
import argparse,json,math,statistics
from collections import Counter,defaultdict
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('receipt',type=Path)
p.add_argument('output',type=Path)
a=p.parse_args()
d=json.loads(a.receipt.read_text())
flat=[]
considered=set()
def stages(w,key):return [x for x in w.get('stages',[]) if x['stage']==key]
def cost(w,key):return sum(x['ms'] for x in stages(w,key))
def pages(w,mode):return sum(x.get('bytes',0) for x in stages(w,'all-pages') if x.get('mode')==mode)
for w in d['worker']:
 if not w.get('opId') or not w.get('ok') or w['opId'] in considered:continue
 considered.add(w['opId'])
 v=w['token'];proof=[x for x in stages(w,'ledger-proof-scope') if x['revision']==v['revision']]
 inter=w.get('interaction')
 flat.append(dict(operationId=w['opId'],operations=w['ops'],date=w['date'],build=w.get('build','26-L'),
  revision=v['revision'],generation=v['generation'],history=w['history'],
  readyReadMs=sum(x['ms'] for x in w['stages'] if x['stage'].startswith('input-')),
  coldRestoreCount=len(stages(w,'restoreOwnedText')),bytesReadBeforeDraft=pages(w,'readonly'),
  bytesVerifiedAtCAS=pages(w,'readwrite'),bytesInflated=sum(x.get('bytes',0) for x in stages(w,'gzip-inflate-decode')),
  parseMs=cost(w,'v3-json-parse'),draftMs=cost(w,'prepareWorldDraftForStoredCommit')+cost(w,'prepareWorldOperation'),
  proposalMs=cost(w,'prepareVerifiedCommit'),wholeWorldValidatorCalls=len(stages(w,'validateWorldState')),
  wholeWorldCloneCalls=len(stages(w,'structuredClone(world)')),wholeWorldCloneMs=cost(w,'structuredClone(world)'),
  intrinsicNewHistoryRows=proof[-1]['intrinsicHistory'] if proof else None,
  sharedHistoryRows=proof[-1]['sharedHistory'] if proof else None,
  historyReferencesRechecked=proof[-1]['historyReferencesRechecked'] if proof else None,
  storageMs=cost(w,'writeOwned'),packIncludingSerializeMs=cost(w,'pack-gzip-wall-includes-stringify'),
  untilWorkerReplyMs=w['elapsed'],hasRetainedSuccessor=w['retained'],
  readRetainedAuthority=bool(stages(w,'input-inspectTransactionSuccessor') or (not stages(w,'restoreOwnedText') and w['retained'])),
  attributableDomPaintMs=inter.get('paint') if inter and w.get('build') and 0<=w['t']-inter['t']<400 else None))
def distribution(xs):
 xs=sorted(x for x in xs if x is not None)
 if not xs:return {'n':0}
 def pct(q):return xs[math.ceil(q*len(xs))-1]
 return {'n':len(xs),'mean':statistics.mean(xs),'p50':pct(.5),'p95':pct(.95),'p99':pct(.99),'max':xs[-1]}
def stats(rows):
 return {k:distribution([r[k] for r in rows]) for k in
  ['readyReadMs','draftMs','proposalMs','storageMs','untilWorkerReplyMs','bytesReadBeforeDraft','bytesVerifiedAtCAS','historyReferencesRechecked','attributableDomPaintMs']}
b=defaultdict(list)
for r in flat:b[f"{r['build']}/{r['date'][:7]}"].append(r)
events=d.get('events',[])
print(json.dumps({'partial':not d.get('formalBoundary'),'latestTrace':flat[-1] if flat else None,'events':len(events),
 'storyCategories':Counter(e['story'][0] for e in events),'perBuildAndGameMonth':{k:stats(v) for k,v in b.items()},
 'successfulOperations':len(flat),'allDistributions':stats(flat),'groupsObserved':len(events)//5,
 'nativeHeadAtLastCheckpoint':d.get('headEnd'),'privateExportMetadata':d.get('privateExport'),
 'blocked':d.get('blocked'),'failure':d.get('failure'),'stopReason':d.get('stopReason')},ensure_ascii=False,indent=2))
with a.output.open('w') as out:
 for r in flat:out.write(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n')
