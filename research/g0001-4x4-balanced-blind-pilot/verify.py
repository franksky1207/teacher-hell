"""Isolated pilot only; python verify.py REPOSITORY prints repeatable evidence."""
import hashlib as H
import itertools as I
import json
from pathlib import Path
import random
import re
import subprocess
import sys
from fractions import Fraction

P=Path(__file__).resolve().parent
J=lambda f:json.loads((P/f).read_bytes())
def sha(blob):return H.sha256(blob).hexdigest()
def git_blob(blob):return H.sha1(f'blob {len(blob)}\0'.encode()+blob).hexdigest()
L='ABCD'
R=('R1','R2','R3','R4')
S=J('source.json')
def source(path):
    return subprocess.check_output(['git','-C',sys.argv[1],'show',S['base']+':'+path])
def core(text):
    prefix,sep,_=text.partition('### 四個最終教師選項')
    assert sep and '### 開場' in prefix and '## 5｜' not in prefix
    return re.sub(r'```avg\n[\s\S]*?\n```\n\n','',prefix)
def bucket(row,ticket):
    assert type(ticket) is int and 0<=ticket<sum(row)
    for i,w in enumerate(row):
        if ticket<w:return i
        ticket-=w
    raise AssertionError('out of range')
def hit(row,seed):
    total=sum(row)
    ticket=random.Random(seed).randrange(total)
    return {'seed':seed,'ticket':ticket,'outcome':R[bucket(row,ticket)]}
def approval_effects(outcomes):
    allowed={'teacher':{'2-3','4-4','6-2'},'student_a':{'2-3','4-4','6-2','10-2'}}
    for record in outcomes.values():
        seen=set()
        for eff in record['effects']:
            a,k,d=eff['actor'],eff['code'],eff['delta']
            assert k in allowed[a] and type(d) is int and -8<=d<=8 and d!=0
            assert (a,k) not in seen and eff['reason'].strip()
            seen.add((a,k))
        assert sum(a=='teacher' for a,k in seen)>=1
        assert sum(a=='student_a' for a,k in seen)>=2

def main():
    source_md=source(S['storyPath'])
    evidence=source(S['evidencePath'])
    assert git_blob(source_md)==S['storyBlob'] and git_blob(evidence)==S['evidenceBlob']
    e=json.loads(evidence)
    assert [e['storyId'],e['seedId'],*e['codes']]==['G0001','S0002','2-3','4-4','6-2','10-2']
    assert (P/'core.md').read_text()==core(source_md.decode())
    selection=J('selection.json')['result']['choices']
    assert tuple(selection)==tuple(L)
    pool=J('pool.json')
    assert [item['id'] for item in pool[:6]]==list(range(1,7))
    assert pool[6]['id']=='emotional'
    assert sum(item['emotional'] for item in selection.values())==1
    all_choices=pool[:6]+[pool[6]]
    assert len({item['action'] for item in all_choices})==7
    for item in all_choices:
        assert all(item[k].strip() for k in ['text','action','pro','con','strategy'])
    old_choices=re.findall(r'^\| [ABCD] \| ([^|]+) \| (?:true|false) \|',source_md.decode(),re.M)
    assert len(old_choices)==4
    assert not {c['text'] for c in selection.values()}.intersection(old_choices)
    old_results=re.findall(r'^- \*\*玩家可見結果\*\*：(.+)$',source_md.decode(),re.M)
    assert len(old_results)==4
    outcomes=J('outcomes.json')
    assert set(outcomes)==set(R) and len({x['body'] for x in outcomes.values()})==4
    assert not {x['body'] for x in outcomes.values()}.intersection(old_results)
    approval_effects(outcomes)
    cache=json.loads(source(S['cachePath']))
    rows=[tuple(int(x)-2 for x in word) for word in cache['stateRows58']]
    assert len(rows)==len(set(rows))==58
    alphabet=cache['encoding']['alphabet']
    configs=[tuple(alphabet.index(x) for x in word) for word in cache['combinationCodes1466']]
    nums=J('numeric.json')
    assert len(nums['candidates'])>=2
    def resolve(v):
        s,i=v['setIndex'],v['orderIndex']
        assert type(s) is type(i) is int and 0<=s<1466 and 0<=i<24
        return [list(rows[idx]) for idx in list(I.permutations(configs[s]))[i]]
    for v in nums['candidates']+[nums['selected']]:
        assert resolve(v)==v['matrix'] and v['rationale']
    matrix=[tuple(outcomes[r]['states']) for r in R]
    assert len(set(matrix))==4
    for r,row in zip(R,matrix):
        o=outcomes[r]
        assert len(row)==4 and all(type(x) is int and -2<=x<=2 for x in row)
        assert row in rows and sum(row)==-2 and min(row)<0<max(row) and row.count(0)<=1
        assert all(o[k].strip() for k in ['title','body','consequence'])
        assert len(o['stateReasons'])==4 and all(x.strip() for x in o['stateReasons'])
    assert matrix==list(map(tuple,nums['selected']['matrix']))
    cols=list(map(sum,zip(*matrix)))
    assert cols==[-2]*4
    cells=J('causal.json')
    assert len(cells)==16
    C={(x['choice'],x['result']):x for x in cells}
    assert set(C)==set(I.product(L,R))
    dirs={4:'促進',2:'中性',1:'抑制',0:'互斥'}
    W={}
    for l in L:
        W[l]=[]
        for r in R:
            x=C[l,r]; w=x['weight']
            assert type(w) is int and w in dirs and x['causalDirection']==dirs[w]
            assert x['reason'].strip() and type(x['actionPreserved']) is bool
            assert (w==0 and x['compatibility']=='客觀互斥') or (w>0 and x['compatibility']=='相容' and x['actionPreserved'])
            W[l].append(w)
        assert W[l].count(0)<=2 and sum(w>0 for w in W[l])>=2
    assert all(e.count(0)<=1 and any(e) for e in zip(*W.values()))
    text=lambda f:str(f)
    theory=lambda w:[Fraction(x,sum(w)) for x in w]
    assert len({tuple(theory(w)) for w in W.values()})>1
    # Structural zero test, separate from the pilot's observed matrix.
    fixture=[0,4,1,2]
    assert [bucket(fixture,j) for j in range(7)].count(0)==0
    assert all(hit(fixture,s)['outcome']!='R1' for s in range(1024))
    report={}
    for l,w in W.items():
        counts={r:0 for r in R}; witnesses={}
        pr=theory(w)
        assert sum(pr)==1
        for i in range(4):
            assert [bucket(w,j) for j in range(sum(w))].count(i)==w[i]
        n=40000
        for seed in range(n):
            t=hit(w,seed); r=t['outcome']
            counts[r]+=1
            witnesses.setdefault(r,{'seed':seed,'ticket':t['ticket'],
                'payloadSHA256':sha(json.dumps(outcomes[r],sort_keys=True,ensure_ascii=False).encode())})
        assert all(bool(w[i])==bool(counts[r]) for i,r in enumerate(R))
        replay=[hit(w,s) for s in [0,1,19,43,20261210]]
        assert replay==[hit(w,x['seed']) for x in replay]
        deviations=[100*(counts[r]/n-float(pr[i])) for i,r in enumerate(R)]
        assert max(map(abs,deviations))<1.25
        ex=[sum(p*x for p,x in zip(pr,column)) for column in zip(*matrix)]
        assert sum(ex)==-2
        report[l]={'probability':list(map(text,pr)),'expectation':list(map(text,ex)),
            'counts':counts,'deviationPercentagePoints':deviations,'witnesses':witnesses,'replay':replay}
    payloads={}
    for l,v in report.items():
        for r,z in v['witnesses'].items():
            payloads.setdefault(r,set()).add(z['payloadSHA256'])
    assert set(payloads)==set(R) and all(len(s)==1 for s in payloads.values())
    book={'mechanical':'PASS','sha':{'storyBlob':S['storyBlob'],'evidenceBlob':S['evidenceBlob'],
        'numeric':sha((P/'numeric.json').read_bytes()),'outcomes':sha((P/'outcomes.json').read_bytes())},
        'stateMatrix':matrix,'columnTotals':cols,'equalMean':list(map(str,[Fraction(c,4) for c in cols])),
        'weights':W,'nonzeroCells':sum(w>0 for row in W.values() for w in row),
        'drawsPerChoice':n,'zeroTicketFixture':fixture,'choice':report,
        'visibleLengths':{r:len(re.findall(r'[\u3400-\u9fffA-Za-z0-9]',outcomes[r]['body'])) for r in R}}
    print(json.dumps(book,ensure_ascii=False,indent=2))

if __name__=='__main__':
    main()
