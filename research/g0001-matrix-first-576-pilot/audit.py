from matrix import P,matrices,result,encode,pick_int,sha,VALUES
from collections import Counter
from fractions import Fraction
import itertools,subprocess,re,json,hashlib,sys
C='ABCD';R=('R1','R2','R3','R4')
def load(n):return json.loads((P/n).read_bytes())
def ticket_to(row,n):
    for j,w in enumerate(row):
        if n<w:return R[j]
        n-=w
    raise ValueError('bad ticket')
def get_weights(cells):
    ix={(x['choice'],x['result']):x for x in cells}
    assert len(cells)==16 and set(ix)==set(itertools.product(C,R))
    return {a:[ix[a,b]['weight'] for b in R] for a in C}
def draw(a,seed,w,rs):
    assert a in C and 0<=seed<2**256
    ticket,counter=pick_int(seed.to_bytes(32,'big'),sum(w[a]),b'G0001-576-OUTCOME-v1')
    rid=ticket_to(w[a],ticket)
    return dict(choice=a,seed=seed,ticket=ticket,counter=counter,result=rid,payload=rs[rid])

def source(repo):
    base,*f=(P/'source.txt').read_text().splitlines()
    def show(p):return subprocess.check_output(['git','-C',repo,'show',base+':'+p])
    outs=[]
    for ln in f:
        meta,p=ln.split('\t');b=show(p)
        assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==meta.split()[-1]
        outs.append(b.decode())
    return base,*outs,show('data/g1752-balanced-a-combinations-v1.json')

def verify(repo):
    base,md,es,cache=source(repo);ev=json.loads(es)
    assert (ev['storyId'],ev['seedId'],ev['codes'])==('G0001','S0002',['2-3','4-4','6-2','10-2'])
    prefix,sep,_=md.partition('### 四個最終教師選項')
    assert sep and re.sub(r'```avg\n[\s\S]*?\n```\n\n','',prefix)==(P/'core.md').read_text()
    rows,prior,sets,ordered=matrices(cache)
    assert load('catalog.json')==json.loads(encode(dict(rows=rows,priorSets=prior,sets=sets,orderedIndexes=ordered)))
    lock=load('lock.json')
    assert json.loads(encode(result(bytes.fromhex(lock['seedHex']),cache)))=={k:v for k,v in lock.items() if k not in ('utc','environment')}
    rs=load('outcomes.json');opts=load('choices.json')
    assert set(rs)==set(R) and set(opts)==set(C)
    mat=[rs[x]['states'] for x in R]
    assert mat==lock['matrix'] and len(set(map(tuple,mat)))==4
    for r in [*mat,*zip(*mat)]:assert tuple(sorted(r))==VALUES and sum(r)==-2 and r.count(-2)==1
    assert not {x['text'] for x in opts.values()}&set(re.findall(r'^\| [ABCD] \| ([^|]+) \| (?:true|false) \|',md,re.M))
    assert not {x['body'] for x in rs.values()}&set(re.findall(r'^- \*\*玩家可見結果\*\*：(.+)$',md,re.M))
    assert len({x['body'] for x in rs.values()})==len({x['action'] for x in opts.values()})==4
    assert all(all(o[k].strip() for k in ('text','action','pro','con')) for o in opts.values())
    allowed={'teacher':set(ev['codes'])-{'10-2'},'student_a':set(ev['codes'])}
    for o in rs.values():
        assert all(o[k].strip() for k in ('title','body','consequence'))
        assert len(o['stateReasons'])==4 and all(x.strip() for x in o['stateReasons'])
        seen=set()
        for e in o['effects']:
            a,c,v=e['actor'],e['code'],e['delta']
            assert a in allowed and c in allowed[a] and (a,c) not in seen
            assert type(v) is int and -8<=v<=8 and v!=0 and e['reason'].strip();seen.add((a,c))
        assert sum(a=='teacher' for a,c in seen)>=1 and sum(a=='student_a' for a,c in seen)>=2
    cells=load('causal.json');w=get_weights(cells);dirs={0:'互斥',1:'抑制',2:'中性',4:'促進'}
    for x in cells:
        k=x['weight']
        assert type(k) is int and k in dirs and x['causalDirection']==dirs[k] and x['reason'].strip()
        assert type(x['actionPreserved']) is bool and ((k==0 and x['compatibility']=='客觀互斥') or (k>0 and x['compatibility']=='相容' and x['actionPreserved']))
    assert all(row.count(0)<=2 and sum(z>0 for z in row)>=2 for row in w.values())
    assert all(col.count(0)<=1 and any(col) for col in zip(*w.values()))
    probs={a:tuple(Fraction(x,sum(row)) for x in row) for a,row in w.items()}
    assert len(set(probs.values()))==4 and all(sum(row)==1 for row in probs.values())
    N=40000;samples={};payload_hashes={}
    for a,row in w.items():
        exact=Counter(ticket_to(row,n) for n in range(sum(row)))
        assert all(exact[r]==v for r,v in zip(R,row))
        counts=Counter(); witnesses={}
        for s in range(N):
            z=draw(a,s,w,rs);rid=z['result'];counts[rid]+=1
            h=sha(encode(z['payload']));payload_hashes.setdefault(rid,set()).add(h)
            witnesses.setdefault(rid,dict(seed=s,ticket=z['ticket'],payloadSHA256=h))
        assert all(bool(counts[r])==bool(v) for r,v in zip(R,row))
        seeds=[0,1,11,42,20261210]
        rep=[draw(a,s,w,rs) for s in seeds]
        assert rep==[draw(a,s,w,rs) for s in seeds]
        err=max(abs(100*(counts[r]/N-float(q))) for r,q in zip(R,probs[a]))
        assert err<1.25
        E=[sum(v*p for v,p in zip(col,probs[a])) for col in zip(*mat)];assert sum(E)==-2
        samples[a]=dict(probabilities=list(map(str,probs[a])),expected=list(map(str,E)),counts={r:counts[r] for r in R},
          maxErrorPoints=err,witnesses=witnesses,replay={str(s):x['result'] for s,x in zip(seeds,rep)})
    assert len(payload_hashes)==4 and all(len(s)==1 for s in payload_hashes.values())
    fixture=[0,2,4,1]
    assert all(ticket_to(fixture,j)!='R1' for j in range(sum(fixture)))
    assert all(draw('A',s,{'A':fixture},rs)['result']!='R1' for s in range(1024))
    print(json.dumps(dict(mechanical='PASS',base=base,counts=[len(rows),len(prior)*24,len(ordered)],matrix=mat,
        sums=[-2]*4,equalMean=['-1/2']*4,weights=w,drawsPerChoice=N,zeroFixture=fixture,zeroFixtureSeeds=1024,
        choices=samples,length={r:len(re.findall(r'[\u3400-\u9fffA-Za-z0-9]',rs[r]['body'])) for r in R}),ensure_ascii=False,indent=2))
if __name__=='__main__':verify(sys.argv[1])
