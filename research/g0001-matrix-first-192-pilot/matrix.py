"""192-only research universe; python matrix.py freeze/replay/catalog formal-cache.json."""
import itertools as it,json,hashlib,datetime,platform,secrets,sys
from collections import Counter
from pathlib import Path
P=Path(__file__).resolve().parent
VALUES=(-1,0,1)
encode=lambda x:json.dumps(x,separators=(',',':')).encode()
sha=lambda b:hashlib.sha256(b).hexdigest()
def universe(raw):
    old=[tuple(int(v)-2 for v in x) for x in json.loads(raw)['stateRows58']]
    formal=[r for r in it.product(range(-2,3),repeat=4) if sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1]
    assert old==formal and len(old)==58
    rows=[r for r in it.product(VALUES,repeat=4) if sum(r)==-2]
    assert Counter(tuple(sorted(r)) for r in rows)=={(-1,-1,-1,1):4,(-1,-1,0,0):6}
    assert sum(r in old for r in rows)==4
    sets=[q for q in it.combinations(range(len(rows)),4) if tuple(map(sum,zip(*(rows[i] for i in q))))==(-2,)*4]
    types=Counter(sum(1 in rows[j] for j in q) for q in sets)
    assert len(sets)==8 and types=={0:3,1:4,4:1}
    ordered=[p for q in sets for p in it.permutations(q)]
    # Independent cell-by-cell recursion; no row library used in construction.
    all_m=set();flat=[];r=[0]*4;c=[0]*4
    def search(k):
        if k==16:
            rows=tuple(tuple(flat[i:i+4]) for i in range(0,16,4))
            if len(set(rows))==4:all_m.add(rows)
            return
        i,j=divmod(k,4)
        for x in VALUES:
            a,b=r[i]+x,c[j]+x
            if abs(-2-a)>3-j or abs(-2-b)>3-i:continue
            r[i]=a;c[j]=b;flat.append(x)
            search(k+1)
            flat.pop();r[i]-=x;c[j]-=x
    search(0)
    assert len(ordered)==len(set(ordered))==len(all_m)==192
    assert {tuple(rows[j] for j in o) for o in ordered}==all_m
    return rows,sets,ordered,dict(sorted(types.items()))
def ticket(seed,n,domain):
    top=2**256-2**256%n
    for k in it.count():
        h=int.from_bytes(hashlib.sha256(domain+b'\0'+seed+k.to_bytes(8,'big')).digest(),'big')
        if h<top:return h%n,k
def result(seed,raw):
    rows,sets,o,types=universe(raw)
    ix,ctr=ticket(seed,len(o),b'G0001-MATRIX-192-v1')
    m=[rows[j] for j in o[ix]]
    return dict(formalRows=58,researchRows=10,unordered=8,ordered=192,AcountToUnordered=types,
      order='lexicographic rows and combinations; lexicographic permutations within each combination',
      universeSHA256=sha(encode([rows,o])),formalCacheSHA256=sha(raw),index=ix,setIndex=ix//24,orderIndex=ix%24,
      seedHex=seed.hex(),discarded=ctr,matrix=m,rowTypes=['A' if 1 in r else 'B' for r in m],
      algorithm='32-byte OS CSPRNG seed; SHA-256 counter stream with rejection to largest multiple of N')
def main():
    mode,path=sys.argv[1:];raw=Path(path).read_bytes()
    rows,sets,o,types=universe(raw)
    if mode=='catalog':
        print(encode(dict(rows=rows,sets=sets,orderedIndexes=o,AcountToUnordered=types)).decode());return
    lock=P/'lock.json'
    if mode=='freeze':
        with lock.open('x') as f:
            x=result(secrets.token_bytes(32),raw)
            x.update(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
              environment=f'{platform.system()} {platform.machine()} Python {platform.python_version()}')
            json.dump(x,f,ensure_ascii=False,indent=2);f.write('\n')
    elif mode=='replay':
        x=json.loads(lock.read_bytes());assert json.loads(encode(result(bytes.fromhex(x['seedHex']),raw)))=={k:v for k,v in x.items() if k not in ('utc','environment')}
    else:raise SystemExit('expected freeze, replay or catalog')
    print(json.dumps(x,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
