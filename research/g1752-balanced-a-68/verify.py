"""Validate owned research artifacts against checkout and an independent exact integer subset."""
from pathlib import Path
from itertools import combinations
from tempfile import TemporaryDirectory
from evaluate import load,run
from lib import ROWS,OLD_IDS,BASE64_IDS,NOVEL_IDS,complement,add,matrix,screen,make_library
import json

P=Path(__file__).resolve().parent
def verify(oldcache, cache64, oldb01, halfb01, b01_64, corpus):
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
    base64=tuple(ROWS[i] for i in sorted(BASE64_IDS))
    earlier64=json.loads(cache64.read_bytes())
    assert [list(r) for r in base64]==earlier64['rows']
    assert library['version64Subset']==earlier64['version64']
    extra=[ROWS[i] for i in sorted(NOVEL_IDS)]
    assert len(extra)==4 and all(sorted(r)==[-2,0,0,0] for r in extra)
    # Independent direct audit of every unordered four-row combination.
    full=with_new=0
    sets64=set()
    for m in combinations(range(len(ROWS)),4):
        if tuple(map(sum,zip(*(ROWS[i] for i in m))))==(-2,)*4:
            full+=1
            if any(i in NOVEL_IDS for i in m):with_new+=1
            else:sets64.add(m)
    assert (full,with_new,len(sets64))==(3653,971,2682)
    assert 24*with_new==library['addedMatrices']
    # Compare the exact 64 matrix set against triple-completion using the old library.
    idx={r:i for i,r in enumerate(ROWS) if i in BASE64_IDS}
    other=set()
    for a,b,c in combinations(sorted(BASE64_IDS),3):
        d=idx.get(complement(add(add(ROWS[a],ROWS[b]),ROWS[c])),-1)
        if d>c:other.add((a,b,c,d))
    assert sets64==other
    fixture=next(m for m in combinations(range(len(ROWS)),4)
                 if any(i in NOVEL_IDS for i in m) and tuple(map(sum,zip(*(ROWS[i] for i in m))))==(-2,)*4)
    case=matrix(fixture)
    orig=[[-2,1,-1,0],[-2,1,0,-1],[-1,0,-2,1],[-1,-1,-1,1]]
    rows=[{'cells':[{'ideal':x,'allow':[x],'why':'synthetic test'} for x in r]} for r in case]
    one=screen(rows,[],orig)
    assert one['count']==1 and one['strict58Count']==one['strict64Count']==0 and one['top'][0]['ids']==fixture
    assert screen(rows,[[0,1,0,4],[1,0,0,4]],orig)['count']==0
    for illegal in [(0,0,44,63),(0,9,44,68),(0,9,44,62)]:
        try:matrix(illegal)
        except ValueError:pass
        else:raise ValueError(f'Unexpectedly legal: {illegal}')
    with TemporaryDirectory() as d:
        output=Path(d)/'replay.jsonl'
        run(corpus,load(oldb01),load(halfb01),load(b01_64),output,P/'B01-review.jsonl')
        assert output.read_bytes()==(P/'B01-results.jsonl').read_bytes()
    print('Exact integer library parity, positive/negative fixture, all 24 replays verified.')
if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('repo',type=Path,nargs='?',default=Path('.'))
    p.add_argument('--fixture-basis',type=Path,help='optional staged authority files for isolated verification')
    a=p.parse_args()
    verify(a.fixture_basis/'integer-cache.json' if a.fixture_basis else a.repo/'data/g1752-balanced-a-combinations-v1.json',
           a.fixture_basis/'old64-library.json' if a.fixture_basis else a.repo/'research/g1752-balanced-a-64/library.json',
           a.fixture_basis/'B01.jsonl' if a.fixture_basis else a.repo/'research/g1752-balanced-a/B01.jsonl',
           a.fixture_basis/'half-results.jsonl' if a.fixture_basis else a.repo/'research/g1752-balanced-a-half/B01-results.jsonl',
           a.fixture_basis/'old64-B01-results.jsonl' if a.fixture_basis else a.repo/'research/g1752-balanced-a-64/B01-results.jsonl',
           a.repo/'corpus' if a.fixture_basis else a.repo/'content/events-v1/G/G0001-G0024')
