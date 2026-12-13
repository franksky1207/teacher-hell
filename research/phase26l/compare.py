"""Compare formal Chromium operations and per-commit SHA values, not screenshots."""
import json
import sys
from pathlib import Path

OPS=('school-action','tg-career-draw','tg-career-start')
COUNTERS=((16945,2,53448),(16946,3,53449),(16947,4,53451))

def summarize(path):
 d=json.loads(Path(path).read_text())
 if not d.get('sourceUnchanged') or d['pageCrashes'] or d['pageErrors'] or d['httpErrors']:
  raise ValueError(('incomplete browser measurement',path))
 workers=[w for w in d['worker'] if w['ops']]
 assert tuple(w['ops'][0] for w in workers)==OPS
 action={a['label']:a for a in d['actions']}
 school=action['progress'];story=action['tg-open']
 assert school['ok'] and story['ok'] and story['after']['story']=='1／3'
 end=lambda x:x['startS']+x['ms']/1000
 bounds=[(school['startS'],end(school)),(end(school),story['startS']),(story['startS'],end(story))]
 ui=[school['ms'],(story['startS']-end(school))*1000,story['ms']]
 out=[]
 for i,(w,(rev,gen,n),(lo,hi)) in enumerate(zip(workers,COUNTERS,bounds)):
  assert w['ok'] and w['token']=={'revision':rev,'generation':gen} and w['history']==n
  s=w['stages']; selected=lambda name:[row for row in s if row['stage']==name]
  v=selected('validateWorldState')
  evidence=selected('portable-and-physical-digest')
  assert len(evidence)==1 and evidence[0]['rawBytes']>=209665175
  assert len([t for t in selected('idb-transaction') if t['mode']=='readwrite'])==1
  mem=[m for m in d['samples'] if lo<=m['s']<=hi]
  out.append(dict(operation=OPS[i],worker=w['workerId'],retained=w['retained'],workerMs=w['elapsed'],uiMs=ui[i],
    revision=rev,generation=gen,history=n,strictReadCount=len(selected('restoreOwnedText')),
    gzipInflates=len(selected('gzip-inflate-decode')),jsonParses=len(selected('v3-json-parse')),
    fullValidations=v,physicalPageReads=selected('all-pages'),
    peakRssMiB=max(m['rss'] for m in mem)/2**20,peakPssMiB=max(m['pss'] for m in mem)/2**20,
    proof=evidence[0],trace=s))
 return {'commit':d['commit'],'browser':d['browser'],'source':d['source'],'manifestSha256':d['manifestSha256'],
         'initial':d['headStart'],'final':d['headEnd'],'coldUiMs':action['cold-open:1']['ms'],'operations':out}

if __name__=='__main__':
 baseline,candidate=map(summarize,sys.argv[1:3])
 assert baseline['source']==candidate['source'] and baseline['initial']==candidate['initial']
 for b,c in zip(baseline['operations'],candidate['operations']):
  for field in ['portableSha256','compressedSha256','rawBytes']:
   assert b['proof'][field]==c['proof'][field],(b['operation'],field)
 assert baseline['final']==candidate['final']
 Path(sys.argv[3]).write_text(json.dumps(dict(baseline=baseline,candidate=candidate,equalEachCommit=True),indent=2,ensure_ascii=False)+'\n')
