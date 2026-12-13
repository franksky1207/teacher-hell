"""Derive incident evidence without including browser paths or player saves."""
import argparse,json
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
for name in ['interrupted','readback','verified','resumed','output']:p.add_argument('--'+name,required=True,type=Path)
a=p.parse_args()
x,v,h,y=(json.loads(getattr(a,k).read_text()) for k in ('interrupted','readback','verified','resumed'))
last=next(w for w in reversed(x['worker']) if w.get('opId') and w.get('ok'))
rows=[w for w in y['worker'] if w.get('opId') and w.get('ok') and w['token']['revision']>last['token']['revision']]
assert rows and rows[0]['token']['revision']==last['token']['revision']+1
assert {k:v['headEnd'][k] for k in ('revision','generation')}==last['token']
assert v['reopenedSamePhysicalHead'] and v['headEnd']==y['resumedNativeHead'] and h['revision']==last['token']['revision']
assert v['privateExport']['sha256']==h['sha256']
data=dict(kind='isolated Chromium renderer crash; root cause unproven',browser=x['browser'],confirmedLoss=False,
 error=x['failure'],completedEventsObserved=len(x['events']),crashes=x['pageCrashes'],lastAccepted=last['token'],
 lastAction=last['ops'],history=last['history'],commits=last['commits'],
 profileVolumeFreeAtLastSample=x['samples'][-1]['profileVolumeFree'],
 chromeGroupRssAtLastSample=x['samples'][-1]['rss'],chromeGroupPssAtLastSample=x['samples'][-1]['pss'],
 nativeProfileCopyReadback=v['headEnd'],strictV3Sha256=h['sha256'],strictV3Bytes=h['bytes'],
 originalProfileResumed=y['resumedNativeHead'],nextCommitted=rows[0]['token'],firstOpAfterRestart=rows[0]['ops'],
 gameplayRestarted=False,changedStorageOrRules=False,
 environmentChange='Use Chromium shared-memory backing rather than forcing its fallback onto the temporary profile volume. No profile, IDB, or origin cleared.')
a.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
