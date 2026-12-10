"""Standalone research checker; not the official runtime."""
from matrix import P,universe,result,ticket,encode,sha,VALUES
from collections import Counter
from fractions import Fraction
import hashlib,json,sys,re,itertools,subprocess
C='ABCD';R=('R1','R2','R3','R4')
def load(name):return json.loads((P/name).read_bytes())
def choose(row,t):
    assert 0<=t<sum(row)
    for r,n in zip(R,row):
        if t<n:return r
        t-=n
    raise AssertionError('ticket not assigned')
def weights(cells):
    ix={(x['choice'],x['result']):x for x in cells}
    assert len(cells)==len(ix)==16 and set(ix)==set(itertools.product(C,R))
    return {a:[ix[a,r]['weight'] for r in R] for a in C}
def draw(a,seed,w,o):
    assert a in C and 0<=seed<2**256
    t,k=ticket(seed.to_bytes(32,'big'),sum(w[a]),b'G0001-192-R-v1')
    r=choose(w[a],t)
    return dict(choice=a,seed=seed,ticket=t,discarded=k,result=r,payload=o[r])
def check(repo):
    base,*lines=(P/'source.txt').read_text().splitlines()
    def show(path):return subprocess.check_output(['git','-C',repo,'show',base+':'+path])
    original=[]
    for line in lines:
        meta,path=line.split('\t');raw=show(path)
        assert hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()==meta.split()[-1]
        original.append(raw.decode())
    md,ev=original;ev=json.loads(ev)
    assert (ev['storyId'],ev['seedId'],ev['codes'])==('G0001','S0002',['2-3','4-4','6-2','10-2'])
    head,sep,_=md.partition('### 四個最終教師選項')
    assert sep and re.sub(r'```avg\n[\s\S]*?\n```\n\n','',head)==(P/'core.md').read_text()
    cache=show('data/g1752-balanced-a-combinations-v1.json')
    rows,sets,order,types=universe(cache)
    assert json.loads(encode(dict(rows=rows,sets=sets,orderedIndexes=order,AcountToUnordered=types)))==load('catalog.json')
    lock=load('lock.json')
    assert json.loads(encode(result(bytes.fromhex(lock['seedHex']),cache)))=={k:v for k,v in lock.items() if k not in ('utc','environment')}
    opts=load('choices.json');o=load('outcomes.json')
    assert set(opts)==set(C) and set(o)==set(R)
    mat=[o[r]['states'] for r in R]
    assert mat==lock['matrix'] and len(set(map(tuple,mat)))==4
    assert all(tuple(r) in rows and all(type(v) is int for v in r) for r in mat)
    assert [sum(r) for r in mat]==list(map(sum,zip(*mat)))==[-2]*4
    assert not {x['text'] for x in opts.values()}&set(re.findall(r'^\| [ABCD] \| ([^|]+) \| (?:true|false) \|',md,re.M))
    assert not {x['body'] for x in o.values()}&set(re.findall(r'^- \*\*玩家可見結果\*\*：(.+)$',md,re.M))
    assert len({v['action'] for v in opts.values()})==len({v['body'] for v in o.values()})==4
    assert all(all(v[k].strip() for k in ('text','action','pro','con')) for v in opts.values())
    holders={'teacher':{'2-3','4-4','6-2'},'student_a':set(ev['codes'])}
    for v in o.values():
        assert all(v[k].strip() for k in ('title','body','consequence'))
        assert len(v['stateReasons'])==4 and all(k.strip() for k in v['stateReasons'])
        seen=set()
        for e in v['effects']:
            a,c,d=e['actor'],e['code'],e['delta']
            assert a in holders and c in holders[a] and (a,c) not in seen and type(d) is int and 0<abs(d)<=8 and e['reason'].strip()
            seen.add((a,c))
        assert sum(a=='teacher' for a,c in seen)>=1 and sum(a=='student_a' for a,c in seen)>=2
    cells=load('causal.json');w=weights(cells);d={0:'互斥',1:'抑制',2:'中性',4:'促進'}
    for x in cells:
        v=x['weight']
        assert type(v) is int and v in d and x['causalDirection']==d[v] and x['reason'].strip()
        assert type(x['actionPreserved']) is bool
        assert (v==0 and x['compatibility']=='客觀互斥') or (v>0 and x['compatibility']=='相容' and x['actionPreserved'])
    assert all(row.count(0)<=2 and sum(v>0 for v in row)>=2 for row in w.values())
    assert all(col.count(0)<=1 and any(col) for col in zip(*w.values()))
    q={a:tuple(Fraction(v,sum(w[a])) for v in w[a]) for a in C}
    assert len(set(q.values()))==4 and all(sum(v)==1 for v in q.values())
    N=40000;out={};seen={}
    for a in C:
        row=w[a]; counts=Counter(); proofs={}
        t=Counter(choose(row,i) for i in range(sum(row)));assert all(t[r]==v for r,v in zip(R,row))
        for s in range(N):
            z=draw(a,s,w,o);r=z['result'];counts[r]+=1
            f=sha(encode(z['payload']));seen.setdefault(r,set()).add(f)
            proofs.setdefault(r,dict(seed=s,ticket=z['ticket'],payloadSHA256=f))
        assert all(bool(counts[r])==bool(v) for r,v in zip(R,row))
        s=[0,1,31,42,20261210];examples=[draw(a,i,w,o) for i in s]
        assert examples==[draw(a,i,w,o) for i in s]
        maxerr=max(abs(100*(counts[r]/N-float(p))) for r,p in zip(R,q[a]));assert maxerr<1.25
        expected=[sum(v*p for v,p in zip(col,q[a])) for col in zip(*mat)];assert sum(expected)==-2
        out[a]=dict(prob=list(map(str,q[a])),expected=list(map(str,expected)),counts={r:counts[r] for r in R},maxErrorPoints=maxerr,
                 witnesses=proofs,replay={str(i):z['result'] for i,z in zip(s,examples)})
    fixture=[0,2,1,4]
    assert all(choose(fixture,i)!='R1' for i in range(sum(fixture)))
    assert all(draw('A',i,{'A':fixture},o)['result']!='R1' for i in range(1024))
    assert len(seen)==4 and all(len(x)==1 for x in seen.values())
    print(json.dumps(dict(mechanical='PASS',base=base,counts=[len(rows),len(sets),len(order)],matrix=mat,rowTypes=lock['rowTypes'],
      colSums=[-2]*4,equalMean=['-1/2']*4,weights=w,drawsPerChoice=N,zeroFixture=fixture,zeroSeeds=1024,choices=out,
      visibleChars={r:len(re.findall(r'[\u3400-\u9fff0-9A-Za-z]',o[r]['body'])) for r in R}),ensure_ascii=False,indent=2))
if __name__=='__main__':check(sys.argv[1])
