import os, sys, hashlib as H, json, itertools as I
from collections import Counter
from datetime import datetime,timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parent
def col(m):return [sum(r) for r in zip(*m)]
def load(p):
 data=Path(p).read_bytes()
 d=json.loads(data); rows=list(map(tuple,d['stateRows10']))
 assert set(rows)=={r for r in I.product((-1,0,1),repeat=4) if sum(r)==-2} and len(rows)==10
 assert all(tuple(sorted(r)) in [(-1,-1,-1,1),(-1,-1,0,0)] for r in rows)
 u={q for q in I.combinations(range(10),4) if col([rows[i] for i in q])==[-2]*4}
 assert len(u)==8 and set(map(tuple,d['unorderedSets8']))==u and len(d['unorderedSets8'])==8
 alt={ids+(j,) for ids in I.permutations(range(10),3) if (r:=tuple(-2-x for x in col([rows[i] for i in ids]))) in rows and (j:=rows.index(r)) not in ids}
 ms=list(map(tuple,d['orderedMatrices192']))
 assert len(ms)==192 and set(ms)==alt=={p for c in u for p in I.permutations(c)}
 counts=Counter(sum(1 in rows[i] for i in x) for x in ms)
 assert counts=={4:24,1:96,0:72}
 return (H.sha256(data).hexdigest(),H.sha256(json.dumps(ms,separators=(',',':')).encode()).hexdigest(),rows,ms,counts)
def pick(seed,n,domain=b'G0774-nonzero-v1'):
 lim=(1<<256)//n*n
 for k in I.count():
  r=int.from_bytes(H.sha256(domain+b'\0'+seed+k.to_bytes(8,'big')).digest(),'big')
  if r<lim:return r%n,k
def main():
 sha,digest,rows,ms,counts=load(sys.argv[2])
 def gen(seed):
  i,k=pick(seed,len(ms))
  return dict(seed=seed.hex(), index=i, acceptedCounter=k, databaseSHA256=sha, catalogOrderingSHA256=digest, count=len(ms), rowIndexes=list(ms[i]), matrix=[list(rows[j]) for j in ms[i]], types=['A' if 1 in rows[j] else 'B' for j in ms[i]], counts=dict(sorted((str(k),v) for k,v in counts.items())), algorithm='SHA-256(domain UTF8 G0774-nonzero-v1 || NUL || seed32 || counter64 big-endian); reject >= floor(2^256/192)*192; zero-based modulo', story='G0774')
 p=ROOT/'matrix-lock.json'
 if sys.argv[1]=='draw':
  with p.open('x') as f:
   data=gen(os.urandom(32));data.update(sealedUTC=datetime.now(timezone.utc).isoformat(),sourceHEAD=sys.argv[3], databaseGitBlob=sys.argv[4]);json.dump(data,f,ensure_ascii=False,indent=2);f.write('\n');f.flush();os.fsync(f.fileno())
 else:
  data=json.loads(p.read_text());d=gen(bytes.fromhex(data['seed']));assert all(data[k]==v for k,v in d.items())
 print(json.dumps(data,ensure_ascii=False))
if __name__=='__main__':main()
