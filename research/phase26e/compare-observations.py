#!/usr/bin/env python3
"""Classify actual paired observations; never compare failures or unpaired scopes as speeds."""
from pathlib import Path
import statistics,json,sys
if len(sys.argv)!=5:
 raise SystemExit('usage: compare-observations.py CANDIDATE_RECEIPT INITIAL_26D_RECEIPT FINAL_26D_RECEIPT 26A_RECEIPT')
new,broad,final,early=(json.loads(Path(f).read_text()) for f in sys.argv[1:])
refs={r['name']:r for j in (early,broad,final) for r in j['cases']}
def okay(r):return r['status']=='ok'
groups={}
for r in new['cases']:
 if not okay(r):continue
 key=r['name']
 for prefix in ('cold-two-large-slots-menu','cold-load-prior-cross-slot-2','player-first-notebook'):
  if key.startswith(prefix):key=prefix
 groups.setdefault(key,[]).append(r)
for key,rows in groups.items():
 timings=[row['ms'] for row in rows]
 median=statistics.median(timings)
 explicit={'player-first-history':'player-tab-events',
           'player-first-class-summary':'player-tab-classSummary',
           'player-class-summary-after-worker-idle-expiry':'player-tab-classSummary'}
 # Class Summary's 26-D run started AFTER expiry; 26-E often reuses verified world:
 # same player-facing page, different known residency. Show absolute values separately,
 # don't claim a normalized latency gain from these two start conditions.
 ref=refs.get(explicit.get(key,key))
 comparable=bool(ref and okay(ref) and key!='player-first-class-summary')
 print(json.dumps({
  'case':key,'samples':len(timings),'medianMs':round(median,1),
  'rangeMs': [min(timings),max(timings)],
  'referenceMs':ref['ms'] if ref and okay(ref) else None,
  'referenceState':ref['status'] if ref else None,
  'reductionPercent':round(100*(1-median/ref['ms']),2) if comparable else None,
  'caution':'26-D summary measured after idle expiry' if key=='player-first-class-summary' else None,
 }))
