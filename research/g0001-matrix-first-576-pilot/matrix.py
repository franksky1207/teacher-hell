"""Isolated 576 trial, Python 3.12. Commands: freeze/replay/catalog CACHE."""
import itertools as it,json,secrets,hashlib,sys,datetime,platform
from pathlib import Path
P=Path(__file__).resolve().parent
VALUES=(-2,-1,0,1)
sha=lambda b:hashlib.sha256(b).hexdigest()
encode=lambda v:json.dumps(v,separators=(',',':')).encode()
def matrices(raw):
    official=[tuple(int(x)-2 for x in s) for s in json.loads(raw)['stateRows58']]
    independently=[r for r in it.product(range(-2,3),repeat=4) if sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1]
    assert len(official)==58 and official==independently
    r=[x for x in official if sum(abs(v)==2 for v in x)==1]
    assert r==sorted(it.permutations(VALUES)) and len(r)==24
    base=[q for q in it.combinations(range(24),4) if tuple(map(sum,zip(*(r[i] for i in q))))==(-2,)*4]
    assert len(base)*24==2448
    filtered=[q for q in base if all(sum(r[i][j]==-2 for i in q)<=1 for j in range(4))]
    ordered=[p for q in filtered for p in it.permutations(q)]
    # Independent column-mask backtracking: generate cells without using the row catalog.
    full=set()
    def visit(flat,rm,cm):
        if len(flat)==16:
            full.add(tuple(tuple(flat[k:k+4]) for k in range(0,16,4))); return
        i,j=divmod(len(flat),4)
        for b,v in enumerate(VALUES):
            mask=1<<b
            if (rm[i]|cm[j])&mask:continue
            rm[i]^=mask;cm[j]^=mask;flat.append(v)
            visit(flat,rm,cm)
            flat.pop();rm[i]^=mask;cm[j]^=mask
    visit([], [0]*4,[0]*4)
    assert len(ordered)==len(set(ordered))==len(full)==576
    assert {tuple(r[i] for i in m) for m in ordered}==full
    return r,base,filtered,ordered
def pick_int(seed,n,domain):
    ceiling=2**256-(2**256%n)
    for counter in it.count():
        w=int.from_bytes(hashlib.sha256(domain+b'\0'+seed+counter.to_bytes(8,'big')).digest(),'big')
        if w<ceiling:return w%n,counter
def result(seed,raw):
    rows,base,f,order=matrices(raw)
    i,k=pick_int(seed,len(order),b'G0001-576-LATIN-v1')
    return dict(rows=len(rows),priorSets=len(base),priorOrdered=len(base)*24,sets=len(f),ordered=len(order),
      universeSHA256=sha(encode([rows,order])),cacheSHA256=sha(raw),
      ordering='lexicographic rows; lexicographic combinations; lexicographic permutations within each set',
      index=i,setIndex=i//24,orderIndex=i%24,rowIndices=order[i],matrix=[rows[j] for j in order[i]],
      seedHex=seed.hex(),rejected=k,algorithm='OS CSPRNG 32-byte seed; domain-separated SHA-256 counter; 256-bit rejection')
def main():
    mode,path=sys.argv[1:];raw=Path(path).read_bytes()
    r,b,f,o=matrices(raw)
    if mode=='catalog':
        print(encode(dict(rows=r,priorSets=b,sets=f,orderedIndexes=o)).decode());return
    lock=P/'lock.json'
    if mode=='freeze':
        with lock.open('x') as p:
            x=result(secrets.token_bytes(32),raw)
            x.update(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),environment=f'{platform.system()} {platform.machine()} Python {platform.python_version()}')
            json.dump(x,p,ensure_ascii=False,indent=2);p.write('\n')
    elif mode=='replay':
        x=json.loads(lock.read_bytes());assert json.loads(encode(result(bytes.fromhex(x['seedHex']),raw)))=={k:v for k,v in x.items() if k not in ('utc','environment')}
    else:raise SystemExit('expected freeze, replay, or catalog')
    print(json.dumps(x,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
