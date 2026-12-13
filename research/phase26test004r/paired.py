"""Exactly paired checks: request sequence and portable v3 are non-negotiable."""
import json,math,sys
from pathlib import Path
d=Path(sys.argv[1])
def summary(values):
 values=sorted(values)
 return dict(n=len(values),p50=values[math.ceil(.5*len(values))-1],p95=values[math.ceil(.95*len(values))-1],p99=values[math.ceil(.99*len(values))-1],maximum=values[-1]) if values else None
rows=[];commands=[];out=[]
for mode in ('base','candidate'):
 h=json.loads((d/mode/'pair.json').read_text())
 assert h['reopenedSamePhysicalHead'] and h['stopReason']=='bounded comparison' and not h.get('failure')
 ops=[w for w in h['worker'] if w.get('opId') and w['ok']]
 assert len(ops)==24
 commands.append([w['opId'] for w in ops])
 def stages(names):return [sum(v) for w in ops if (v:=[s['ms'] for s in w['stages'] if s['stage'] in names])]
 out.append(dict(variant=mode,operations=len(ops),byOperation=[dict(kind=w['ops'],workerMs=w['elapsed']) for w in ops],
  final=h['privateExport'],cold=h['coldUI'],prepare=summary(stages(['prepareWorldDraftForStoredCommit','prepareWorldOperation'])),
  academicReplay=summary(stages(['academicProjection'])),persist=summary(stages(['writeOwned'])),worker=summary([w['elapsed'] for w in ops]),
  numericDraft=summary(stages(['numeric-draft'])),numericValidate=summary(stages(['numeric-finalize-validate'])),
  click=summary([x['clickToReady']['ms'] for x in h['actions'] if x.get('clickToReady')]),
  peakRss=max(x['rss'] for x in h['samples'])))
assert commands[0]==commands[1], 'different official requests'
assert out[0]['final']==out[1]['final'], 'V3 differs'
(d/'paired.json').write_text(json.dumps(dict(sameOfficialRequests=True,exactPortableV3=True,runs=out),ensure_ascii=False,indent=2)+'\n')
