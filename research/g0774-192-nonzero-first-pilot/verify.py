import sys,json,hashlib,itertools as it
from pathlib import Path
from fractions import Fraction
from draw import pick,load,col
D=Path(__file__).resolve().parent
def get(name): return json.loads((D/name).read_text())
def sha(data):return hashlib.sha256(data).hexdigest()
def verify(db):
 a=get('matrix-lock.json')
 h,d,r,m,c=load(db)
 assert (h,d)==(a['databaseSHA256'],a['catalogOrderingSHA256'])
 i,k=pick(bytes.fromhex(a['seed']),len(m));assert (i,k)==(a['index'],a['acceptedCounter'])
 assert [list(r[j]) for j in m[i]]==a['matrix']
 x=get('story.json'); y=get('choices.json'); w=get('causal.json'); e=get('effects.json')
 R=['R1','R2','R3','R4']; C=list('ABCD')
 assert [r['id'] for r in x]==R and [c['id'] for c in y]==C
 assert all(r['prose'].strip() and r['objective'].strip() for r in x)
 assert len({r['prose'] for r in x})==4
 assert len(w)==16 and {(z['choice'],z['result']) for z in w}==set(it.product(C,R))
 row={k:[next(z['weight'] for z in w if z['choice']==k and z['result']==j) for j in R] for k in C}
 assert all(z['reason'].strip() and z['weight'] in [0,1,2,4] and (not z['weight'] or (z['actionPreserved'] and z['compatibility'])) for z in w)
 assert all(v.count(0)<=2 for v in row.values()) and all(c.count(0)<=1 for c in zip(*row.values()))
 prob=[tuple(Fraction(i,sum(w)) for i in w) for w in row.values()]
 assert all(sum(p)==1 and sum(v>0 for v in p)>=2 for p in prob) and len(set(prob))==4
 def index(w,t):
  assert 0<=t<sum(w)
  for i,n in enumerate(w):
   if t<n: return i
   t-=n
 for v in list(row.values())+[[0,1,2,4]]:
  counts=[0]*4
  for t in range(sum(v)):counts[index(v,t)]+=1
  assert counts==v
 settled={r['id']:r for r in e}; assert set(settled)==set(R)
 eligibility={'teacher':{'4-3','7-3'},'student_a':{'4-3','7-3','9-1','11-3'}}
 nonzero={}
 for rid,rec in settled.items():
  nonzero[rid]={}
  for role,allowed in eligibility.items():
   recs=rec[role]
   assert set(recs)==allowed
   assert all(type(v['value']) is int and -8<=v['value']<=8 and (v['value']==0 or v['reason'].strip()) for v in recs.values())
   nonzero[rid][role]=sum(v['value']!=0 for v in recs.values())
 out={}
 seed=hashlib.sha256(b'G0774-nonzero-first-statistics-v1').digest()
 for ch,p in zip(C,prob):
  v=row[ch]
  def draws(n):
   return [index(v,pick(seed,sum(v),b'G0774-weight-test-'+ch.encode()+j.to_bytes(8,'big'))[0]) for j in range(n)]
  z=draws(40000); assert z[:64]==draws(64) and len(set(z))==sum(u>0 for u in v)
  obs=[z.count(i) for i in range(4)]
  assert max(abs(n/len(z)-t) for n,t in zip(obs,p))<0.012
  out[ch]={'weights':v,'probabilities':[str(f) for f in p],'observed40000':obs,'expected':[str(sum(q*vec[j] for q,vec in zip(p,a['matrix']))) for j in range(4)],'replaySHA256':sha(bytes(z[:64]))}
 print(json.dumps(dict(story='G0774',index=i,matrix=a['matrix'],rowSum=[sum(r) for r in a['matrix']],columnSum=col(a['matrix']),nonzero=nonzero,numericThresholdsMet=all(r['teacher']>=1 and r['student_a']>=2 for r in nonzero.values()),equallyWeightedMean=[-0.5]*4,choices=out,sharedOutcomeSHA256={r['id']:sha(json.dumps([r,a['matrix'][u]],ensure_ascii=False,separators=(',',':')).encode()) for u,r in enumerate(x)}),ensure_ascii=False,indent=2))
if __name__=='__main__':verify(sys.argv[1])
