"""Keep aggregate measurements only, including every stage of the late Worker request."""
import json,sys
from pathlib import Path

def summarize(file):
 d=json.loads(Path(file).read_text())
 worker=[w for w in d['worker'] if w['ops']]
 school=next(w for w in worker if w['ops']==['school-action'])
 assert school['ok'] and school['provided']=={'revision':16944,'generation':1}
 assert school['token']=={'revision':16945,'generation':2} and school['history']==53448
 action=next(x for x in d['actions'] if x['label']=='progress')
 lo=action['startS'];hi=lo+action['ms']/1000
 samples=[x for x in d['samples'] if lo<=x['s']<=hi]
 group=lambda w,key:[s for s in w.get('stages',[]) if s['stage']==key]
 def min_worker(w):
  return {k:v for k,v in w.items() if k in ['t','ops','provided','token','elapsed','ok','history']}
 return {'source':d['source'],'sourceUnchanged':d.get('sourceUnchanged'),'commit':d['commit'],
  'manifestSha256':d['manifestSha256'],'browser':d['browser'],'platform':d['platform'],
  'schoolAction':school,'worldValidations':group(school,'validateWorldState'),
  'rootWorldClones':group(school,'structuredClone(world)'),
  'academicProjections':group(school,'academicProjection'),
  'readAndCommitPhysical':group(school,'idb-transaction'),
  'followupWorkers':[min_worker(w) for w in worker if w is not school],
  'UI':[{k:x[k] for k in ('label','startS','ms','ok') if k in x} for x in d['actions']],
  'lateStop':d.get('lateStop'),'blocked':d.get('blocked'),
  'peakSchoolActionRssMiB':max(x['rss'] for x in samples)/1048576,
  'peakSchoolActionPssMiB':max(x['pss'] for x in samples)/1048576,
  'memorySamplingPoints':len(samples),'pageErrors':d['pageErrors'],'pageCrashes':d['pageCrashes'],
  'httpErrors':d['httpErrors'],'headStart': d.get('headStart'),'headEnd':d.get('headEnd')}
for file,out in zip(sys.argv[1::2],sys.argv[2::2],strict=True):
 Path(out).write_text(json.dumps(summarize(file),indent=2,ensure_ascii=False)+'\n')
