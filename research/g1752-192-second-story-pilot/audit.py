from matrix import P,universe,record,PACK,SHA,tickets,load
from stories import scan,blob
from collections import Counter
from fractions import Fraction
from pathlib import Path
import itertools,json,re,sys
C='ABCD';R=('R1','R2','R3','R4')
def weights(cells):
    ix={(x['choice'],x['result']):x for x in cells}
    assert len(cells)==len(ix)==16 and set(ix)==set(itertools.product(C,R))
    return {a:[ix[a,r]['weight'] for r in R] for a in C}
def pick(row,t):
    assert 0<=t<sum(row)
    for r,k in zip(R,row):
        if t<k:return r
        t-=k
    raise AssertionError('outside')
def draw(a,seed,w,o):
    assert a in C and 0<=seed<2**256
    t,q=tickets(seed.to_bytes(32,'big'),sum(w[a]),b'G1752-192-second-outcome-v1')
    r=pick(w[a],t)
    return dict(choice=a,seed=seed,ticket=t,rejected=q,result=r,payload=o[r])
def check(repo):
    repo=Path(repo);sl=load('story-lock.json'); base=sl['base']
    cand,ra=scan(repo,base)
    assert ra==load('roster-audit.json') and list(cand)==(P/'story-roster.txt').read_text().splitlines()
    ix,k=tickets(bytes.fromhex(sl['seed']),len(cand),b'G1752-192-second-story-v1')
    assert (sl['index'],sl['rejected'],sl['id'],sl['n'])==(ix,k,list(cand)[ix],len(cand))
    assert all(sl[n]==v for n,v in cand[sl['id']].items()) and sl['rosterSHA256']==ra['rosterSHA256']
    md0=(repo/sl['path']).read_bytes();e0=(repo/sl['evidence']).read_bytes()
    assert blob(md0)==sl['storyBlob'] and blob(e0)==sl['evidenceBlob']
    md=md0.decode();ev=json.loads(e0)
    assert ev['storyId']==sl['id']
    start,sep,old=md.partition('### 四個最終教師選項')
    assert sep and re.sub(r'```avg\n[\s\S]*?\n```\n\n','',start)==(P/'core.md').read_text()
    raw=(repo/'data/g1752-balanced-a-combinations-v1.json').read_bytes()
    u=universe(raw);ml=load('matrix-lock.json')
    assert u and json.loads(PACK(u))==load('catalog.json')
    assert ml['storyLockSHA256']==SHA((P/'story-lock.json').read_bytes())
    assert json.loads(PACK(record(raw,bytes.fromhex(ml['seed']))))=={k:v for k,v in ml.items() if k not in ('utc','host','storyLockSHA256')}
    o=load('outcomes.json');c=load('choices.json')
    assert set(o)==set(R) and set(c)==set(C)
    mat=[o[r]['states'] for r in R]
    assert mat==ml['matrix'] and len(set(map(tuple,mat)))==4
    assert all(tuple(v) in u['rows'] and all(type(k) is int for k in v) for v in mat)
    assert [sum(r) for r in mat]==list(map(sum,zip(*mat)))==[-2]*4
    assert all(x['text'] not in re.findall(r'^\| [ABCD] \| ([^|]+) \| (?:true|false) \|',old,re.M) for x in c.values())
    assert all(x['body'] not in re.findall(r'^- \*\*玩家可見結果\*\*：(.+)$',old,re.M) for x in o.values())
    assert len({x['body'] for x in o.values()})==len({x['action'] for x in c.values()})==4
    assert all(all(x[k].strip() for k in ('text','action','pro','con')) for x in c.values())
    # Locked single-story holder roster, confirmed from core.md and the official code scope.
    assert ev['codes']==['4-3','7-3','9-1','11-3'] and 'student_a' in start
    allow={'teacher':{'4-3','7-3'},'student_a':set(ev['codes'])}
    for x in o.values():
        assert all(x[k].strip() for k in ('title','body','consequence'))
        assert len(x['stateReasons'])==4 and all(j.strip() for j in x['stateReasons'])
        seen=set()
        for e in x['effects']:
            a,k,d=e['actor'],e['code'],e['delta']
            assert a in allow and k in allow[a] and type(d) is int and 0<abs(d)<=8 and (a,k) not in seen and e['reason'].strip()
            seen.add((a,k))
        assert sum(a=='teacher' for a,k in seen)>=1 and sum(a=='student_a' for a,k in seen)>=2
    cs=load('causal.json'); w=weights(cs); dirs={0:'互斥',1:'抑制',2:'中性',4:'促進'}
    for x in cs:
        z=x['weight']
        assert type(z) is int and z in dirs and dirs[z]==x['causalDirection'] and x['reason'].strip()
        assert type(x['actionPreserved']) is bool
        assert (z==0 and x['compatibility']=='客觀互斥') or (z>0 and x['compatibility']=='相容' and x['actionPreserved'])
    assert all(v.count(0)<=2 and sum(z>0 for z in v)>=2 for v in w.values())
    assert all(col.count(0)<=1 and any(col) for col in zip(*w.values()))
    prob={a:tuple(Fraction(x,sum(v)) for x in v) for a,v in w.items()}
    assert len(set(prob.values()))==4 and all(sum(r)==1 for r in prob.values())
    N=40000; caught={};payload_hash={}
    for a,row in w.items():
        H=Counter(pick(row,i) for i in range(sum(row)))
        assert [H[r] for r in R]==row
        count=Counter();witness={}
        for s in range(N):
            z=draw(a,s,w,o);r=z['result'];count[r]+=1
            h=SHA(PACK(z['payload']));payload_hash.setdefault(r,set()).add(h)
            witness.setdefault(r,dict(seed=s,ticket=z['ticket'],payloadSHA256=h))
        assert all(bool(count[r])==bool(v) for r,v in zip(R,row))
        seeds=[0,1,31,42,20261210]
        repeat=[draw(a,s,w,o) for s in seeds];assert repeat==[draw(a,s,w,o) for s in seeds]
        maxerr=max(abs(100*(count[r]/N-float(q))) for r,q in zip(R,prob[a]))
        assert maxerr<1.25
        ex=[sum(v*p for v,p in zip(col,prob[a])) for col in zip(*mat)]; assert sum(ex)==-2
        caught[a]=dict(prob=list(map(str,prob[a])),expectation=list(map(str,ex)),counts={r:count[r] for r in R},
          errorPercentagePoints=maxerr,examples=witness,replay={str(s):z['result'] for s,z in zip(seeds,repeat)})
    assert set(payload_hash)==set(R) and all(len(v)==1 for v in payload_hash.values())
    f=[4,2,0,1]
    assert all(pick(f,t)!='R3' for t in range(sum(f)))
    assert all(draw('A',s,{'A':f},o)['result']!='R3' for s in range(1024))
    print(json.dumps(dict(mechanical='PASS',rosterCount=len(cand),story=sl['id'],base=base,matrix=mat,rowTypes=ml['rowTypes'],
       colSums=[-2]*4,equalMeans=['-1/2']*4,weights=w,drawsPerChoice=N,zeroFixture=f,zeroFixtureTrials=1024,choices=caught,
       visibleChars={r:len(re.findall(r'[\u3400-\u9fff0-9A-Za-z]',v['body'])) for r,v in o.items()}),ensure_ascii=False,indent=2))
if __name__=='__main__':check(sys.argv[1])
