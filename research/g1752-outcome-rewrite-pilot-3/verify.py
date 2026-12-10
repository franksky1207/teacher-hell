#!/usr/bin/env python3
"""Research-only exact 58-library verification; does not write or approve formal content."""
import argparse,json,hashlib,re
from pathlib import Path
from itertools import product,permutations
IDS=('G0001','G0006','G0022')
P=Path(__file__).resolve().parent
HEAD='be190c3122fd55838e0f72bdd5dafd54d2960d89'
SCOPES={'G0001':('student_a',{'2-3','4-4','6-2','10-2'},{'2-3','4-4','6-2'}),
        'G0006':('student_a',{'1-1','2-4','9-4','10-3'},{'1-1','2-4','9-4'}),
        'G0022':('guardian_a',{'4-1','5-3','7-1','10-4'},{'4-1','7-1'})}
def sha(data):return hashlib.sha256(data).hexdigest()
def read(p):return json.loads(p.read_text())
def emit(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def library(path):
    cache=read(path)
    rr=[tuple(int(v)-2 for v in x) for x in cache['stateRows58']]
    unpack=[tuple(cache['encoding']['alphabet'].index(v) for v in x) for x in cache['combinationCodes1466']]
    assert len(rr)==len(set(rr))==58 and len(unpack)==len(set(unpack))==1466
    independent={r for r in product(range(-2,3),repeat=4) if sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1}
    assert set(rr)==independent
    mats={tuple(rr[i] for i in m) for s in unpack for m in permutations(s)}
    assert len(mats)==35184 and all(len(set(m))==4 and list(map(sum,zip(*m)))==[-2]*4 for m in mats)
    return rr,mats
def effects_ok(e,scope):
    who,codes,teacher=scope
    slots={'teacher':teacher,who:codes}
    got={side:set() for side in slots}
    for side,code,value,reason in e:
        assert side in slots and code in slots[side] and code not in got[side]
        assert type(value) is int and 0<abs(value)<=8 and reason.strip()
        got[side].add(code)
    for side,keys in slots.items():
        assert len(got[side])>=max(1,len(keys)-2)
    return {side:len(v) for side,v in got.items()}
def screen(rr,mats,bands,relations,forbidden=()):
    candidates=[[r for r in rr if all(x in al for x,al in zip(r,row))] for row in bands]
    for j,a,x,b,y in forbidden:
        candidates[j]=[r for r in candidates[j] if (r[a],r[b])!=(x,y)]
    bounds=[[sum(min(r[k] for r in g) for g in candidates),sum(max(r[k] for r in g) for g in candidates)]
            for k in range(4)] if all(candidates) else None
    admissible=sorted(m for m in mats if all(r in g for r,g in zip(m,candidates)) and all(m[i][k]-m[j][k]>=d for i,j,k,d in relations))
    return dict(rowCounts=list(map(len,candidates)),rowExamples=[g[:3] for g in candidates],balanceCount=len(admissible),lexicographicExamples=admissible[:3],columnBounds=bounds)
def go(corpus,cache,reviewroot):
    rr,mats=library(cache)
    records,locks=[],{}
    for id in IDS:
        p=corpus/f'{id}.md'; ep=corpus/'驗收紀錄'/'evidence'/f'{id}.json'
        raw=p.read_bytes(); e=ep.read_bytes(); namespace=raw.index('## 5｜'.encode())
        prefix=raw[:namespace].decode(); sealed=read(reviewroot/f'{id}-first.json')
        independent=read(reviewroot/f'{id}-second.json'); draft=(reviewroot/f'{id}-draft.md').read_text()
        ev=json.loads(e); assert ev['storyId']==id and ev['status']=='stage3-passed'
        old=[[int(n) for n in x.split('，')] for x in re.findall(r'玩家四狀態\*\*（精神、熱忱、情緒、掌控）：([-+\d，]+)',raw.decode())]
        assert len(old)==4 and len(set(map(tuple,old)))==4 and all(tuple(r) in rr for r in old)
        assert sealed['id']==independent['id']==id
        for notes in (sealed,independent):
            assert len(notes['allowed'])==4 and all(len(r)==4 for r in notes['allowed'])
            assert all(a and all(type(n) is int and -2<=n<=2 for n in a) for r in notes['allowed'] for a in r)
        picked=sealed['selected']
        assert len(picked)==4 and len(sealed['effects'])==4
        bottom=[effects_ok(r,SCOPES[id]) for r in sealed['effects']]
        a,b=sealed['allowed'],independent['allowed']
        def mix(op):return [[sorted(op(set(x),set(y))) for x,y in zip(i,j)] for i,j in zip(a,b)]
        selected_ok=[tuple(r) in rr for r in picked]
        select_accept=[all(x in set(l)&set(m) for x,l,m in zip(r,i,j)) for r,i,j in zip(picked,a,b)]
        for j,a1,x,b1,y in independent.get('disallowPairs',[]):
            if (picked[j][a1],picked[j][b1])==(x,y):select_accept[j]=False
        shared=screen(rr,mats,mix(set.intersection),sealed.get('relations',[])+independent.get('relations',[]),independent.get('disallowPairs',[]))
        broader=screen(rr,mats,mix(set.union),[])
        text=(reviewroot/f'{id}-pilot.md').read_bytes()
        assert text.startswith(raw[:namespace])
        assert tuple(re.findall(r'^## R([1-4])｜',draft,re.M))==('1','2','3','4')
        choices=re.findall(r'^\| ([ABCD]) \| .*$',prefix,re.M)
        assert choices==list('ABCD')
        locks[id]=dict(source=str(p.name),sourceSha256=sha(raw),originalEvidenceSha256=sha(e),frozenSections1to4Sha256=sha(raw[:namespace]), originalMatrix=old, fixedActions=sealed['locks'],originalSection5Sha256=sha(raw[namespace:]))
        records.append(dict(id=id,old=old,oldColumns=list(map(sum,zip(*old))),initialMathProbe=picked,
           initialMathProbeRowLegal=selected_ok,initialMathProbeDistinct=len(set(map(tuple,picked)))==4,
           initialMathProbeAcceptedByBoth=select_accept,initialMathProbeColumns=list(map(sum,zip(*picked))),
           mark='PARTIAL' if not shared['balanceCount'] else 'UNVERIFIED',
           first=screen(rr,mats,a,sealed.get('relations',[])),second=screen(rr,mats,b,independent.get('relations',[]),independent.get('disallowPairs',[])),
           shared=shared,unionWithoutRelations=broader,legalBottomCodesMechanical=bottom,
           draftsSha256=sha(draft.encode()),pilotSha256=sha(text)))
    return locks,records
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--corpus',type=Path,required=True);p.add_argument('--cache',type=Path,required=True);p.add_argument('--write',action='store_true')
    a=p.parse_args(); locks,results=go(a.corpus,a.cache,P)
    if a.write:emit(P/'locks.json',locks);emit(P/'results.json',results)
    else:
        assert read(P/'locks.json')==locks
        assert read(P/'results.json')==json.loads(json.dumps(results))
    for r in results:
        print(r['id'],r['mark'],'probe columns',r['initialMathProbeColumns'],'common rows',r['shared']['rowCounts'],'common/union',r['shared']['balanceCount'],r['unionWithoutRelations']['balanceCount'])
