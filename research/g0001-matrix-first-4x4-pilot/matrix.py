"""Enumerate from formal cache and draw one frozen matrix. Python 3.
python matrix.py freeze FIXED_SOURCE_CACHE
python matrix.py replay FIXED_SOURCE_CACHE
"""
import hashlib, itertools as it, json, secrets, datetime, platform, sys
from pathlib import Path
from collections import defaultdict
P=Path(__file__).resolve().parent
DOMAIN=b'g0001-matrix-first-v1'
TARGET=(-2,)*4

def words(seed, domain):
    for counter in it.count():
        yield int.from_bytes(hashlib.sha256(domain+b':'+seed+b':'+str(counter).encode()).digest(),'big'),counter

def unbiased(seed, size, domain=DOMAIN):
    ceiling=2**256-(2**256 % size)
    for w,i in words(seed,domain):
        if w<ceiling: return w%size,i

def universe(raw):
    src=json.loads(raw)
    rows=[tuple(int(x)-2 for x in word) for word in src['stateRows58']]
    independent=[r for r in it.product(range(-2,3),repeat=4) if sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1]
    assert len(rows)==58 and independent==rows
    # Method A: lexicographic combinations, then all 24 ordered permutations.
    sets=[s for s in it.combinations(range(len(rows)),4)
          if tuple(map(sum,zip(*(rows[i] for i in s))))==TARGET]
    # Method B: recover sets from complementary pair sums, independently of combinations of four.
    pairs=defaultdict(list)
    for a,b in it.combinations(range(len(rows)),2):
        pairs[tuple(x+y for x,y in zip(rows[a],rows[b]))].append((a,b))
    other=set()
    for col,p in pairs.items():
        comp=tuple(t-c for t,c in zip(TARGET,col))
        for a,b in p:
            for c,d in pairs.get(comp,()):
                if len({a,b,c,d})==4: other.add(tuple(sorted((a,b,c,d))))
    alphabet=src['encoding']['alphabet']
    assert sets==sorted(other)==[tuple(alphabet.index(x) for x in s) for s in src['combinationCodes1466']]
    ordered=[p for s in sets for p in it.permutations(s)]
    assert len(sets)==1466 and len(ordered)==len(set(ordered))==35184
    return rows,sets,ordered

def result(seed,raw):
    rows,sets,ordered=universe(raw)
    idx,counter=unbiased(seed,len(ordered))
    return {'total':len(ordered),'sets':len(sets),'rows':len(rows),'index':idx,'setIndex':idx//24,
            'orderIndex':idx%24,'rowIndices':ordered[idx],
            'matrix':[rows[r] for r in ordered[idx]],'counter':counter,
            'seedHex':seed.hex(),'cacheSHA256':hashlib.sha256(raw).hexdigest(),
            'algorithm':'OS CSPRNG 32-byte seed; domain-separated SHA-256 counter with exact 256-bit rejection; no floating point'}

def main():
    mode,path=sys.argv[1:]
    raw=Path(path).read_bytes()
    lock=P/'lock.json'
    if mode=='freeze':
        universe(raw)  # verify complete before asking for random bytes
        with lock.open('x') as f:  # acquire before OS entropy; refuses every second attempt
            x=result(secrets.token_bytes(32),raw)
            x['utc']=datetime.datetime.now(datetime.timezone.utc).isoformat()
            x['environment']=platform.system()+' '+platform.machine()+' Python '+platform.python_version()
            json.dump(x,f,ensure_ascii=False,indent=2); f.write('\n')
    elif mode=='replay':
        x=json.loads(lock.read_bytes())
        y=result(bytes.fromhex(x['seedHex']),raw)
        assert json.loads(json.dumps(y))=={k:v for k,v in x.items() if k not in ('utc','environment')}
    else: raise SystemExit('expected freeze or replay')
    print(json.dumps(x,ensure_ascii=False,indent=2))
if __name__=='__main__': main()
