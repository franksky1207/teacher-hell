"""Isolated G0001 verifier. Usage: python verify.py GIT_REPOSITORY"""
from pathlib import Path
from fractions import Fraction
from collections import Counter
import itertools, hashlib, subprocess, re, sys, json
from matrix import result, unbiased
P=Path(__file__).resolve().parent
C='ABCD'; R=('R1','R2','R3','R4')
J=lambda name: json.loads((P/name).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
def source(repo):
    base,*entries=(P/'source.txt').read_text().splitlines()
    def show(path):
        return subprocess.check_output(['git','-C',repo,'show',f'{base}:{path}'])
    def hashed(path,expected):
        b=show(path)
        assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==expected
        return b
    md,e=[hashed(path,meta.split()[-1]) for meta,path in (s.split('\t') for s in entries)]
    cache=show('data/g1752-balanced-a-combinations-v1.json')
    return base, md.decode(), json.loads(e),cache

def pick(row,ticket):
    if not 0<=ticket<sum(row):raise ValueError('outside row')
    for idx,w in enumerate(row):
        if ticket<w:return R[idx]
        ticket-=w
    raise AssertionError('unreachable')

def draw(choice,seed,w,os):
    row=w[choice]
    ticket,rejections=unbiased(seed.to_bytes(32,'big'),sum(row),b'g0001-outcome-first-v1')
    r=pick(row,ticket)
    return {'choice':choice,'seed':seed,'ticket':ticket,'rejections':rejections,'result':r,'payload':os[r]}

def main(repo):
    base,old,e,cache=source(repo)
    core=re.sub(r'```avg\n[\s\S]*?\n```\n\n','',old.split('### 四個最終教師選項')[0])
    assert core==(P/'core.md').read_text()
    assert (e['storyId'],e['seedId'],e['codes'])==('G0001','S0002',['2-3','4-4','6-2','10-2'])
    lock=J('lock.json')
    oracle=result(bytes.fromhex(lock['seedHex']),cache)
    assert json.loads(json.dumps(oracle))=={k:v for k,v in lock.items() if k not in ('utc','environment')}
    os=J('outcomes.json'); choices=J('choices.json')
    assert set(os)==set(R) and set(choices)==set(C)
    assert len({x['body'] for x in os.values()})==len({x['action'] for x in choices.values()})==4
    assert not {x['text'] for x in choices.values()} & set(re.findall(r'^\| [ABCD] \| ([^|]+) \| (?:true|false) \|',old,re.M))
    assert not {x['body'] for x in os.values()} & set(re.findall(r'^- \*\*玩家可見結果\*\*：(.+)$',old,re.M))
    for x in choices.values():assert all(x[k].strip() for k in ('text','action','pro','con'))
    mat=[os[r]['states'] for r in R]
    assert mat==lock['matrix']
    assert all(sum(x)==-2 for x in mat) and list(map(sum,zip(*mat)))==[-2]*4
    assert len(set(map(tuple,mat)))==4
    allowed={'teacher':{'2-3','4-4','6-2'},'student_a':set(e['codes'])}
    for r,x in os.items():
        assert all(x[k].strip() for k in ('title','body','consequence'))
        assert len(x['stateReasons'])==4 and all(y.strip() for y in x['stateReasons'])
        seen=set()
        for eff in x['effects']:
            a,k,d=eff['actor'],eff['code'],eff['delta']
            assert k in allowed[a] and type(d) is int and -8<=d<=8 and d!=0 and eff['reason'].strip()
            assert (a,k) not in seen
            seen.add((a,k))
        assert sum(a=='teacher' for a,k in seen)>=1
        assert sum(a=='student_a' for a,k in seen)>=2
    cells=J('causal.json')
    d={(x['choice'],x['result']):x for x in cells}
    assert len(cells)==16 and set(d)==set(itertools.product(C,R))
    directions={4:'促進',2:'中性',1:'抑制',0:'互斥'}
    for x in cells:
        w=x['weight']
        assert type(w) is int and w in directions and x['causalDirection']==directions[w] and x['reason'].strip()
        assert type(x['actionPreserved']) is bool
        assert (w and x['compatibility']=='相容' and x['actionPreserved']) or (not w and x['compatibility']=='客觀互斥')
    w={c:[d[c,r]['weight'] for r in R] for c in C}
    assert all(row.count(0)<=2 and sum(y>0 for y in row)>=2 for row in w.values())
    assert all(col.count(0)<=1 and any(col) for col in zip(*w.values()))
    p={k:tuple(Fraction(z,sum(v)) for z in v) for k,v in w.items()}
    assert len(set(p.values()))==4 and all(sum(x)==1 for x in p.values())
    trace={}; same={}
    n=40000
    for c,row in w.items():
        assert Counter(pick(row,t) for t in range(sum(row)))==Counter(dict(zip(R,row)))
        hist=Counter(); witnesses={}
        for s in range(n):
            x=draw(c,s,w,os); r=x['result']
            hist[r]+=1
            tag=sha(json.dumps(x['payload'],sort_keys=True,ensure_ascii=False).encode())
            same.setdefault(r,set()).add(tag)
            if r not in witnesses:witnesses[r]={'seed':s,'ticket':x['ticket'],'payloadSHA256':tag}
        replay=[draw(c,s,w,os) for s in (0,1,47,20261210)]
        assert replay==[draw(c,t['seed'],w,os) for t in replay]
        assert bool(hist) and all(bool(hist[r])==bool(row[i]) for i,r in enumerate(R))
        dev=max(abs(100*(hist[r]/n-float(p[c][i]))) for i,r in enumerate(R))
        assert dev<1.25
        ex=[sum(a*b for a,b in zip(col,p[c])) for col in zip(*mat)]
        assert sum(ex)==-2
        trace[c]={'probabilities':list(map(str,p[c])),'expected':list(map(str,ex)),
                  'counts':{r:hist[r] for r in R},'maxErrorPoints':dev,'witnesses':witnesses,
                  'replay':[t['result'] for t in replay]}
    assert len(same)==4 and all(len(x)==1 for x in same.values())
    fixture=[2,0,4,1]
    assert all(pick(fixture,t)!='R2' for t in range(sum(fixture)))
    assert all(draw('A',s,{'A':fixture},os)['result']!='R2' for s in range(1024))
    print(json.dumps({'mechanical':'PASS','base':base,'matrix':mat,'columnSums':[-2]*4,'equalMeans':['-1/2']*4,
      'weights':w,'drawsPerChoice':n,'zeroFixture':[2,0,4,1],'zeroFixtureSeeds':1024,'choice':trace,
      'lengths':{r:len(re.findall(r'[\u3400-\u9fffA-Za-z0-9]',os[r]['body'])) for r in R}},ensure_ascii=False,indent=2))
if __name__=='__main__':main(sys.argv[1])
