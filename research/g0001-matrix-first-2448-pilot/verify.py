"""Research-only verifier and exact entry-point draw; Python 3.12."""
import itertools, sys, json, re, subprocess, hashlib
from fractions import Fraction
from collections import Counter
from pathlib import Path
from matrix import ticket,record,encoded,universe
P=Path(__file__).resolve().parent
C="ABCD"; R=("R1","R2","R3","R4")
J=lambda f:json.loads((P/f).read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def pick(row,t):
    if not 0<=t<sum(row):raise ValueError('ticket outside row')
    for i,w in enumerate(row):
        if t<w:return R[i]
        t-=w
    raise AssertionError('no bin')
def draw(c,seed,weights,outcomes):
    w=weights[c]; t,n=ticket(seed.to_bytes(32,'big'),sum(w),b'G0001-2448-OUTCOME-v1')
    r=pick(w,t)
    return dict(choice=c,seed=seed,ticket=t,discarded=n,result=r,payload=outcomes[r])
def weights_of(cells):
    index={(x['choice'],x['result']):x for x in cells}
    assert len(cells)==16 and set(index)==set(itertools.product(C,R))
    return {c:[index[c,r]['weight'] for r in R] for c in C}
def read_source(repo):
    base,*entries=(P/'source.txt').read_text().splitlines()
    def show(path):
        return subprocess.check_output(['git','-C',repo,'show',base+':'+path])
    original=[]
    for ln in entries:
        meta,path=ln.split('\t'); b=show(path)
        assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==meta.split()[-1]
        original.append(b.decode())
    return base,*original,show('data/g1752-balanced-a-combinations-v1.json')
def inspect(repo):
    base,md,e,cache=read_source(repo)
    e=json.loads(e)
    assert (e['storyId'],e['seedId'],e['codes'])==('G0001','S0002',['2-3','4-4','6-2','10-2'])
    prefix,sep,_=md.partition('### 四個最終教師選項')
    assert sep and re.sub(r'```avg\n[\s\S]*?\n```\n\n','',prefix)==(P/'core.md').read_text()
    lock=J('lock.json')
    rows,sets,ordered=universe(cache)
    assert J('catalog.json')==json.loads(encoded(dict(rows=rows,sets=sets,orderedIndexes=ordered)))
    assert json.loads(encoded(record(bytes.fromhex(lock['seedHex']),cache)))=={k:v for k,v in lock.items() if k not in {'utc','environment'}}
    o=J('outcomes.json');c=J('choices.json')
    assert set(o)==set(R) and set(c)==set(C)
    assert [o[r]['states'] for r in R]==lock['matrix']
    assert all(sorted(o[r]['states'])==[-2,-1,0,1] for r in R)
    assert len({tuple(o[r]['states']) for r in R})==4
    assert tuple(map(sum,zip(*lock['matrix'])))==(-2,)*4
    assert not {x['text'] for x in c.values()}&set(re.findall(r'^\| [ABCD] \| ([^|]+) \| (?:true|false) \|',md,re.M))
    assert not {x['body'] for x in o.values()}&set(re.findall(r'^- \*\*玩家可見結果\*\*：(.+)$',md,re.M))
    assert all(all(x[k].strip() for k in ('text','action','pro','con')) for x in c.values())
    assert len({x['action'] for x in c.values()})==len({x['body'] for x in o.values()})==4
    allowed={'teacher':set(e['codes'])-{'10-2'},'student_a':set(e['codes'])}
    for v in o.values():
        assert all(v[k].strip() for k in ('body','title','consequence'))
        assert len(v['stateReasons'])==4 and all(x.strip() for x in v['stateReasons'])
        seen=set()
        for ef in v['effects']:
            a,k,d=ef['actor'],ef['code'],ef['delta']
            assert k in allowed[a] and (a,k) not in seen and type(d) is int and -8<=d<=8 and d!=0 and ef['reason'].strip()
            seen.add((a,k))
        assert sum(a=='teacher' for a,k in seen)>=1 and sum(a=='student_a' for a,k in seen)>=2
    cells=J('causal.json');w=weights_of(cells); direction={4:'促進',2:'中性',1:'抑制',0:'互斥'}
    for x in cells:
        t=x['weight']; assert type(t) is int and t in direction and x['causalDirection']==direction[t] and x['reason'].strip()
        assert type(x['actionPreserved']) is bool
        assert (bool(t) and x['actionPreserved'] and x['compatibility']=='相容') or (t==0 and x['compatibility']=='客觀互斥')
    assert all(sum(x>0 for x in row)>=2 for row in w.values())
    assert all(col.count(0)<=1 and any(col) for col in zip(*w.values()))
    prob={c:tuple(Fraction(x,sum(row)) for x in row) for c,row in w.items()}
    assert len(set(prob.values()))==4 and all(sum(row)==1 for row in prob.values())
    report={};payload={}
    N=40000
    for c,row in w.items():
        hist=Counter(pick(row,t) for t in range(sum(row)))
        assert all(hist[r]==x for r,x in zip(R,row))
        h=Counter();witness={}
        for i in range(N):
            d=draw(c,i,w,o);r=d['result']; h[r]+=1
            tag=sha(encoded(d['payload']));payload.setdefault(r,set()).add(tag)
            witness.setdefault(r,dict(seed=i,ticket=d['ticket'],payloadSHA256=tag))
        assert all(bool(h[r])==bool(row[j]) for j,r in enumerate(R))
        seeds=[0,1,19,43,20261210]
        replay=[draw(c,i,w,o) for i in seeds]
        assert replay==[draw(c,i,w,o) for i in seeds]
        error=max(abs(100*(h[r]/N-float(prob[c][j]))) for j,r in enumerate(R))
        assert error<1.25
        expected=[sum(v*p for v,p in zip(col,prob[c])) for col in zip(*lock['matrix'])]
        assert sum(expected)==-2
        report[c]=dict(probabilities=list(map(str,prob[c])),expectation=list(map(str,expected)),
                        counts={r:h[r] for r in R},maxErrorPoints=error,witnesses=witness,
                        replay={str(i):x['result'] for i,x in zip(seeds,replay)})
    assert len(payload)==4 and all(len(s)==1 for s in payload.values())
    fixture=[2,0,4,1]
    assert all(draw('A',i,{'A':fixture},o)['result']!='R2' for i in range(1024))
    print(json.dumps(dict(mechanical='PASS',base=base,counts=[len(rows),len(sets),len(ordered)],
        matrix=lock['matrix'],columnSums=[-2]*4,equalMeans=['-1/2']*4,weights=w,drawsPerChoice=N,
        zeroFixture=fixture,zeroFixtureSeeds=1024,choice=report,
        visibleLengths={r:len(re.findall(r'[\u3400-\u9fffA-Za-z0-9]',o[r]['body'])) for r in R}),ensure_ascii=False,indent=2))
if __name__=='__main__':inspect(sys.argv[1])
