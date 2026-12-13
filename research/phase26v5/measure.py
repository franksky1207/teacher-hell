"""Summarize actual UI pairs. Never writes any player save."""
import argparse, collections, gzip, hashlib, json, math, statistics
from pathlib import Path
q=argparse.ArgumentParser(description=__doc__);q.add_argument('folder',type=Path);q.add_argument('out',type=Path)
q.add_argument('--base',default='base');q.add_argument('--candidate',default='candidate')
q.add_argument('--start',type=int,default=10197);q.add_argument('--count',type=int,default=28)
q.add_argument('--restart-count',type=int,choices=(0,1),default=1);a=q.parse_args()
start,end=a.start,a.start+a.count
def load(folder,log):
 return [json.loads(x) for x in (folder/(log+'.jsonl')).read_text().splitlines()]
gen=lambda r:r['token']['generation']
def stats(v):
 s=sorted(x for x in v if x is not None)
 if not s:return {'n':0}
 return {'n':len(s),'meanMs':statistics.mean(s),**{f'p{p}Ms':s[math.ceil(len(s)*p/100)-1] for p in (50,95,99)},'maxMs':s[-1]}
def phase(r,n):
 v=[x['ms'] for x in r['stages'] if x['stage']==n]
 return sum(v) if v else None
def counter(r,n,key):
 return sum(x.get(key,0) for x in r['stages'] if x['stage']==n)
def short(r):
 p=r['at']['position'];return {'g':gen(r),'op':r['ops'],'date':p['date'],'slot':p['slotId'],'workerMs':r['elapsed'],
 'prepareMs':phase(r,'prepareWorldDraftForStoredCommit'),'draftMs':phase(r,'prepareDraft'),'coreMs':phase(r,'v4-execute-end'),
 'persistMs':phase(r,'writeOwned'),'academicProjectionMs':phase(r,'academicProjection'),
 'academicReplayMs':phase(r,'academic-replay') if phase(r,'academic-replay') is not None else sum(x.get('replayMs',0) for x in r['stages'] if x['stage']=='academicProjection'),
 'academicReplayCount':counter(r,'academicProjection','replayed'), 'academicReuseCommits':sum(x.get('retained') is True for x in r['stages'] if x['stage']=='academic-resident-publish'),
 'academicSuffixReads':counter(r,'academic-resident-suffix','historyRows'),'academicSuffixRows':counter(r,'academic-resident-suffix','rows'),
 'academicSuffixMs':phase(r,'academic-resident-suffix'),'history':r['at']['history'],'commits':r['at']['commits']}
def safe(folder):
 rows=[r for r in load(folder,'transactions') if r['ops'] and r.get('token') and start<gen(r)<=end+a.restart_count]
 assert rows and all(r['ok'] for r in rows)
 return rows
b,c=[safe(a.folder/n) for n in (a.base,a.candidate)]
assert [gen(x) for x in b]==[gen(x) for x in c]==list(range(start+1,end+1+a.restart_count))
assert [x['request'] for x in b]==[x['request'] for x in c]
for x,y in zip(b,c):
 assert (x['historyAdded'],x['token'],x['at'])==(y['historyAdded'],y['token'],y['at'])
out={'scope':'Bounded isolated formal UI requests; r10197 original is read-only; no new career or three-year run.',
     'matchedRequests':a.count,'restartOperationsPerArm':a.restart_count,'runs':{}}
for name,rows in [(a.base,b),(a.candidate,c)]:
 folder=a.folder/name
 tx=[short(r) for r in rows[:a.count]]; metrics=[k for k in tx[0] if k.endswith('Ms')]
 clicks=[r['readyMs'] for r in load(folder,'clicks') if start<=gen(r)<=end]
 loads=[x for x in load(folder,'segments') if 'loaded' in x]
 out['runs'][name]={'initialToken':[start,start],'afterPairToken':[end,end],'afterRestartToken':[end+1,end+1] if a.restart_count else None,
  'opCounts':dict(collections.Counter(op for r in tx for op in r['op'])),
  'academicActions':dict(collections.Counter(h.get('action') for r in rows[:a.count] for h in r['historyAdded'] if h['type']=='academic')),
  'v3Bytes':int((folder/'initial.bytes').read_text()),
  'v3Sha256':(folder/'initial.sha256').read_text().split()[0],
  'restartV3Sha256':(folder/'restart.sha256').read_text().split()[0] if a.restart_count else None,
  'navigationLoadMs':[r['fromChromiumNavigationMs'] for r in loads],
  'loadReceiptStages':[[{'stage':s['stage'],'ms':s['ms']} for s in r['stages'] if s['stage'].startswith('input') or s['stage'].startswith('validate')] for r in load(folder,'transactions') if not r['ops'] and r.get('token') and gen(r) in (start,end)],
  'firstTransaction':tx[0],'restartFirstTransaction':short(rows[a.count]) if a.restart_count else None,
  'all':{k:stats([r[k] for r in tx]) for k in metrics},
  'warm':{k:stats([r[k] for r in tx[1:]]) for k in metrics},'observedClickToNext':stats(clicks),
  'rows':tx}
v=list(out['runs'].values())
assert v[0]['v3Sha256']==v[1]['v3Sha256'] and v[0]['restartV3Sha256']==v[1]['restartV3Sha256']
a.out.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
