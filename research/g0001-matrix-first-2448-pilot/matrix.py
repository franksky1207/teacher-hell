"""Isolated experiment: python matrix.py freeze|replay path/to/formal-cache.json"""
from collections import defaultdict
import hashlib, itertools as it, json, secrets, datetime, platform, sys
from pathlib import Path
P=Path(__file__).resolve().parent
TARGET=(-2,)*4
sha=lambda b:hashlib.sha256(b).hexdigest()
def encoded(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
def ticket(seed,n,domain):
    cap=2**256-(2**256%n)
    for counter in it.count():
        x=int.from_bytes(hashlib.sha256(domain+b':'+seed+counter.to_bytes(8,'big')).digest(),'big')
        if x<cap:return x%n,counter
def universe(raw):
    cache=json.loads(raw)
    official=[tuple(int(i)-2 for i in x) for x in cache['stateRows58']]
    orig=[r for r in it.product(range(-2,3),repeat=4) if sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1]
    assert orig==official and len(orig)==58
    r=[x for x in orig if sum(abs(v)==2 for v in x)==1]
    assert r==sorted(set(it.permutations((-2,-1,0,1)))) and len(r)==24
    s=[q for q in it.combinations(range(24),4) if tuple(map(sum,zip(*(r[i] for i in q))))==TARGET]
    pairs=defaultdict(list)
    for a,b in it.combinations(range(24),2):
        pairs[tuple(x+y for x,y in zip(r[a],r[b]))].append((a,b))
    independent={tuple(sorted((*p,*q))) for column,ps in pairs.items() for p in ps
                 for q in pairs.get(tuple(t-y for t,y in zip(TARGET,column)),[]) if len(set((*p,*q)))==4}
    assert len(s)==102 and s==sorted(independent)
    ordered=[p for q in s for p in it.permutations(q)]
    assert len(set(ordered))==len(ordered)==2448
    return r,s,ordered
def record(seed,raw):
    r,s,m=universe(raw)
    idx,rejected=ticket(seed,len(m),b'G0001-2448-MATRIX-v1')
    return {'rows':len(r),'sets':len(s),'ordered':len(m),'rowLibrarySHA256':sha(encoded(r)),
      'universeSHA256':sha(encoded([r,m])),'sourceCacheSHA256':sha(raw),
      'order':'rows lexicographic; combinations of row indexes lexicographic; 24 permutations lexicographic',
      'index':idx,'setIndex':idx//24,'orderIndex':idx%24,'rowIndices':m[idx],
      'matrix':[r[i] for i in m[idx]],'seedHex':seed.hex(),'counter':rejected,
      'algorithm':'32 OS CSPRNG bytes; SHA-256 seeded counter with rejection to exact multiple of N'}
def main():
    mode,path=sys.argv[1:]
    raw=Path(path).read_bytes()
    r,s,m=universe(raw)
    lock=P/'lock.json'
    if mode=='freeze':
        with lock.open('x') as f:
            obj=record(secrets.token_bytes(32),raw)
            obj.update(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                       environment=f'{platform.system()} {platform.machine()} Python {platform.python_version()}')
            json.dump(obj,f,ensure_ascii=False,indent=2); f.write('\n')
    elif mode=='replay':
        obj=json.loads(lock.read_bytes())
        assert json.loads(encoded(record(bytes.fromhex(obj['seedHex']),raw)))=={k:v for k,v in obj.items() if k not in ('utc','environment')}
    elif mode=='catalog':
        print(json.dumps({'rows':r,'sets':s,'orderedIndexes':m},separators=(',',':')))
        return
    else:raise SystemExit('expected freeze, replay or catalog')
    print(json.dumps(obj,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
