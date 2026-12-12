"""Research-only exact 192 catalog and random draw."""
import itertools as I,json,hashlib,datetime,platform,secrets,sys
from collections import Counter
from pathlib import Path
P=Path(__file__).resolve().parent
SHA=lambda x:hashlib.sha256(x).hexdigest()
PACK=lambda x:json.dumps(x,separators=(',',':'),ensure_ascii=False).encode()
def tickets(seed,n,dom):
    assert n>0
    limit=2**256-2**256%n
    for k in I.count():
        v=int.from_bytes(hashlib.sha256(dom+b'\0'+seed+k.to_bytes(8,'big')).digest(),'big')
        if v<limit:return v%n,k
def utc():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def universe(raw):
    G=[tuple(int(v)-2 for v in row) for row in json.loads(raw)['stateRows58']]
    independent=[r for r in I.product(range(-2,3),repeat=4) if sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1]
    assert len(G)==58 and G==independent
    rows=[r for r in I.product((-1,0,1),repeat=4) if sum(r)==-2]
    assert Counter(tuple(sorted(r)) for r in rows)=={(-1,-1,-1,1):4,(-1,-1,0,0):6}
    assert sum(r in G for r in rows)==4
    sets=[q for q in I.combinations(range(10),4) if tuple(map(sum,zip(*(rows[i] for i in q))))==(-2,)*4]
    types=dict(sorted(Counter(sum(1 in rows[i] for i in q) for q in sets).items()))
    assert len(sets)==8 and types=={0:3,1:4,4:1}
    o=[m for q in sets for m in I.permutations(q)]
    # Independent cell-level search bounds; neither the list of 10 rows nor 8 sets is used.
    d=set();flat=[];rs=[0]*4;cs=[0]*4
    def gen(p):
        if p==16:
            m=tuple(tuple(flat[i:i+4]) for i in range(0,16,4))
            if len(set(m))==4:d.add(m)
            return
        i,j=divmod(p,4)
        for x in (-1,0,1):
            a,b=rs[i]+x,cs[j]+x
            if abs(-2-a)>3-j or abs(-2-b)>3-i:continue
            rs[i]=a;cs[j]=b;flat.append(x);gen(p+1);flat.pop();rs[i]-=x;cs[j]-=x
    gen(0)
    assert len(o)==len(set(o))==len(d)==192 and {tuple(rows[i] for i in m) for m in o}==d
    return dict(rows=rows,sets=sets,order=o,AcountToSets=types)
def record(raw,seed):
    u=universe(raw);o=u['order'];i,rejected=tickets(seed,len(o),b'G1752-192-second-matrix-v1')
    m=[u['rows'][k] for k in o[i]]
    return dict(n=len(o),index=i,setIndex=i//24,orderIndex=i%24,rowTypes=['A' if 1 in r else 'B' for r in m],
      matrix=m,universeSHA256=SHA(PACK(u)),formalCacheSHA256=SHA(raw),seed=seed.hex(),rejected=rejected,
      encodingNote='canonical compact JSON; lexical row/combination/permutation order',
      algorithm='32 OS CSPRNG bytes; domain-separated SHA256 counter with rejection to a multiple of N')
def load(n):return json.loads((P/n).read_bytes())
def main():
    command,path=sys.argv[1:];raw=Path(path).read_bytes()
    u=universe(raw)
    if command=='catalog':
        print(PACK(u).decode());return
    lock=P/'matrix-lock.json'
    if command=='freeze':
        assert (P/'story-lock.json').is_file(), 'must freeze story first'
        story=load('story-lock.json')
        assert story.get('id') and story.get('base')
        with lock.open('x') as f:
            x=record(raw,secrets.token_bytes(32));x.update(utc=utc(),host=platform.system()+' '+platform.machine(),storyLockSHA256=SHA((P/'story-lock.json').read_bytes()))
            json.dump(x,f,ensure_ascii=False,indent=2);f.write('\n')
    elif command=='replay':
        x=load(lock.name)
        assert x['storyLockSHA256']==SHA((P/'story-lock.json').read_bytes())
        assert json.loads(PACK(record(raw,bytes.fromhex(x['seed']))))=={k:v for k,v in x.items() if k not in ('utc','host','storyLockSHA256')}
    else:raise SystemExit(command)
    print(json.dumps(x,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
