"""Compare committed portable and compressed hashes for a small real UI route."""
import json,sys
from pathlib import Path
def read(path,allow_committed_prefix=False):
 d=json.loads(Path(path).read_text())
 assert not (d['pageErrors'] or d['httpErrors'])
 if not allow_committed_prefix:assert d['sourceUnchanged'] and not d['pageCrashes']
 else:assert d.get('sourceUnchanged') or d['pageCrashes']
 return d,[w for w in d['worker'] if w['ops']]
def stage(w,key):
 return [s for s in w['stages'] if s['stage']==key]
b,bw=read(sys.argv[1], '--allow-baseline-prefix' in sys.argv[4:]);c,cw=read(sys.argv[2])
assert b['headStart']==c['headStart'] and b['source']==c['source']
if b['pageCrashes']:bw=[w for w in bw if w.get('ok') and w.get('token') and
                        any(tx.get('mode')=='readwrite' for tx in stage(w,'idb-transaction')) and len(stage(w,'portable-and-physical-digest'))]
result=[]
for x,y in zip(bw,cw):
 assert x['ok'] and y['ok'] and x['ops']==y['ops'] and x['token']==y['token']
 p,q=stage(x,'portable-and-physical-digest'),stage(y,'portable-and-physical-digest')
 assert len(p)==len(q)==1
 for k in ('compressedSha256','portableSha256','rawBytes'):assert p[0][k]==q[0][k]
 result.append({'ops':y['ops'],'token':y['token'],'history':y['history'],'workerId':y['workerId'],
  'baselineWorkerMs':x['elapsed'],'candidateWorkerMs':y['elapsed'],'reads':len(stage(y,'restoreOwnedText')),
  'gzipInflates':len(stage(y,'gzip-inflate-decode')),'jsonParses':len(stage(y,'v3-json-parse')),
  'scope':stage(y,'ledger-proof-scope'),'proof':q[0]})
assert result and len(result)>=5
Path(sys.argv[3]).write_text(json.dumps({'browser':c['browser'],'candidateManifest':c['manifestSha256'],
 'sourceEqual':True,'baselinePageCrashes':b['pageCrashes'],'fullPairs':len(result),'candidateTransactions':len(cw),'baselineTransactions':len(bw),
 'finalHeadEqual':bool(b.get('headEnd')) and b.get('headEnd')==c.get('headEnd'),'operations':result,
 'candidateUi':[{'label':x['label'],'ms':x['ms'],'ok':x['ok']} for x in c['actions']],
 'baselineUi':[{'label':x['label'],'ms':x['ms'],'ok':x['ok']} for x in b['actions']]},indent=2)+'\n')
