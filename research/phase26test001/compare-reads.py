"""Match native-confirmed heads and measure duplicate authority page reads."""
import json,sys
from pathlib import Path

def read(path):
 d=json.loads(Path(path).read_text())
 assert not d['pageCrashes'] and not d['pageErrors'] and not d.get('failure'),path
 end=d['headEnd']
 headers={(end['revision'],end['generation']):end}
 for w in d['worker']:
  for item in w.get('stages',[]):
   if item['stage']=='committed-head':headers[item['revision'],item['generation']]=item
 rows={}
 for w in d['worker']:
  if not (w.get('ok') and w.get('ops')):continue
  scopes=w.get('stages',[])
  # Native completion listeners may run after the reply microtask. Join
  # successful replies to native headers by durable revision/generation.
  h=headers.get((w['token']['revision'],w['token']['generation']))
  if not h:continue
  rows[h['revision']]={
   'key':w['opId'],'date':w.get('date'),'operation':w['ops'],'head':{k:h[k] for k in ['revision','generation','physicalSha256','rawBytes']},
   'readMs':sum(x['ms'] for x in scopes if x['stage'].startswith('input-')),
   'readonlyPageBytes':sum(x.get('bytes',0) for x in scopes if x['stage']=='all-pages' and x.get('mode')=='readonly'),
   'casPageBytes':sum(x.get('bytes',0) for x in scopes if x['stage']=='all-pages' and x.get('mode')=='readwrite'),
   'strictWorldRead':sum(x['stage']=='restoreOwnedText' for x in scopes),
   'fullWorldValidationCalls':sum(x['stage']=='validateWorldState' for x in scopes),
   'workerMs':w['elapsed'],'ledger':[x for x in scopes if x['stage']=='ledger-proof-scope'],
   'retained':w.get('retained',False)}
 return d,rows
def view(d):
 return {k:d.get(k) for k in ['commit','browser','stopReason','headEnd']}

if __name__=='__main__':
 b,old=read(sys.argv[1]);c,new=read(sys.argv[2])
 ids=sorted(old.keys()&new.keys());assert len(ids)>=8,ids
 joined=[]
 for i in ids:
  x,y=old[i],new[i]
  assert x['key']==y['key'] and x['head']==y['head'],i
  assert x['fullWorldValidationCalls']==y['fullWorldValidationCalls'],i
  joined.append({'baseline':x,'candidate':y})
 warm=[p for p in joined if not p['baseline']['strictWorldRead'] and not p['candidate']['strictWorldRead']]
 assert warm and all(p['candidate']['readonlyPageBytes']==0 and p['candidate']['casPageBytes']>0 for p in warm)
 assert all(p['baseline']['readonlyPageBytes']>0 for p in warm)
 means={arm:{k:sum(p[arm][k] for p in warm)/len(warm) for k in
  ['readMs','readonlyPageBytes','casPageBytes','workerMs']} for arm in ['baseline','candidate']}
 Path(sys.argv[3]).write_text(json.dumps({'baseline':view(b),'candidate':view(c),'matchingCommits':len(joined),
  'warmPairs':len(warm),'warmAverages':means,'pairs':joined},indent=2,ensure_ascii=False)+'\n')
