"""Validate owned research artifacts against checkout and an independent exact integer subset."""
from pathlib import Path
from itertools import combinations
from tempfile import TemporaryDirectory
from evaluate import load,run
from lib import ROWS,OLD_IDS,complement,add,matrix,screen,make_library
import json

P=Path(__file__).resolve().parent
def verify(oldcache, oldb01, halfb01, corpus):
    library=make_library()
    assert json.loads(json.dumps(library))==json.loads((P/'library.json').read_bytes())
    prior=json.loads(oldcache.read_bytes())
    oldrows=tuple(tuple(int(x)-2 for x in r) for r in prior['stateRows58'])
    subset=tuple(ROWS[i] for i in sorted(OLD_IDS))
    assert subset==oldrows
    lookup={r:i for i,r in enumerate(subset)}
    enumerated=set()
    for a,b,c in combinations(range(len(subset)),3):
        d=lookup.get(complement(add(add(subset[a],subset[b]),subset[c])),-1)
        if d>c:enumerated.add((a,b,c,d))
    alphabet=prior['encoding']['alphabet']
    saved={tuple(alphabet.index(ch) for ch in code) for code in prior['combinationCodes1466']}
    assert enumerated==saved and len(saved)==1466
    extra=[r for i,r in enumerate(ROWS) if i not in OLD_IDS]
    assert len(extra)==6 and all(sorted(r)==[-1,-1,0,0] for r in extra)
    assert {r for r in ROWS if min(r)<0<max(r)}==set(subset)
    assert {r for r in ROWS if r.count(0)<=1}==set(subset)
    assert sum(tuple(map(sum,zip(*m)))==(-2,)*4 for m in combinations(ROWS,4))==2682
    case=matrix((0,9,44,63))
    orig=[[-2,1,-1,0],[-2,1,0,-1],[-1,0,-2,1],[-1,-1,-1,1]]
    rows=[{'cells':[{'ideal':x,'allow':[x],'why':'synthetic test'} for x in r]} for r in case]
    one=screen(rows,[],orig)
    assert one['count']==1 and one['strict58Count']==0 and one['top'][0]['ids']==(0,9,44,63)
    assert screen(rows,[[0,1,0,1]],orig)['count']==0 # hard relation: both cell values are -2
    for illegal in [(0,0,44,63),(0,9,44,64),(0,9,44,62)]:
        try:matrix(illegal)
        except ValueError:pass
        else:raise ValueError(f'Unexpectedly legal: {illegal}')
    with TemporaryDirectory() as d:
        output=Path(d)/'replay.jsonl'
        run(corpus,load(oldb01),load(halfb01),output,P/'B01-review.jsonl')
        assert output.read_bytes()==(P/'B01-results.jsonl').read_bytes()
    print('Exact integer library parity, positive/negative fixture, all 24 replays verified.')
if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('repo',type=Path,nargs='?',default=Path('.'))
    p.add_argument('--fixture-basis',type=Path,help='optional staged authority files for isolated verification')
    a=p.parse_args()
    verify(a.fixture_basis/'integer-cache.json' if a.fixture_basis else a.repo/'data/g1752-balanced-a-combinations-v1.json',
           a.fixture_basis/'B01.jsonl' if a.fixture_basis else a.repo/'research/g1752-balanced-a/B01.jsonl',
           a.fixture_basis/'half-results.jsonl' if a.fixture_basis else a.repo/'research/g1752-balanced-a-half/B01-results.jsonl',
           a.repo/'corpus' if a.fixture_basis else a.repo/'content/events-v1/G/G0001-G0024')
