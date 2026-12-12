"""Hard-rule fixture suite and exact replay against the official checkout."""
from argparse import ArgumentParser, Namespace
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from cardinality import build, ROWS, ALL
from screen import search, run
P=Path(__file__).resolve().parent
def fixture(m):
    return {'rows':[{'cells':[{'allow':[x],'ideal':x,'why':'test fixture'} for x in r]} for r in m],'relations':[]}
def rules():
    counts=build()
    assert json.loads(json.dumps(counts))==json.loads((P/'library.json').read_text())
    assert (counts['legalSingleRows'],counts['orderedWithRepeats'],counts['orderedDistinct'],counts['unorderedDistinct'])==(608,18447518,18341160,764215)
    assert counts['relationToA68']['intersectionOrdered']==64368
    original=[[-2,1,-1,0],[-2,1,0,-1],[-1,0,-2,1],[-1,-1,-1,1]]
    mat=((1,1,0,1),(-2,-2,-2,-2),(-2,-2,-2,-1),(1,1,2,0))
    f=fixture(mat)
    a=search(f,original)
    assert a['B']['gates']['count']==1 and a['B']['top'][0]['rowSums']==[3,-8,-7,4]
    assert a['A68']['gates']['count']==0
    f['relations']=[[1,0,0,4]]
    assert search(f,original)['B']['gates']['blocker']=='relative'
    only_z=fixture([[-2,0,0,0],[0,-2,0,0],[0,0,-2,0],[0,0,0,-2]])
    a=search(only_z,original)
    assert a['B']['gates']['count']==0 and a['BnoZeroCap']['gates']['count']==1 and a['A68']['gates']['count']==1
    repeat=fixture([[-1,-1,0,0],[-1,-1,0,0],[0,0,-1,-1],[0,0,-1,-1]])
    a=search(repeat,original)['B']['gates']
    assert a['count']==0 and a['columnsAllowDuplicates']==1 and a['blocker']=='distinct'
    failcols=fixture([(1,1,0,1),(-2,-2,-2,-2),(-2,-2,-2,-1),(2,1,2,0)])
    assert search(failcols,original)['B']['gates']['blocker']=='columns'
    bad=fixture([(3,1,0,1),(-2,-2,-2,-2),(-2,-2,-2,-1),(1,1,2,0)])
    from screen import validate
    try:validate(bad)
    except AssertionError:pass
    else:raise ValueError('out-of-range integer not rejected')
if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('repo',type=Path,nargs='?',default=Path('.'))
    p.add_argument('--isolated-basis',action='store_true')
    args=p.parse_args()
    r=args.repo
    if args.isolated_basis:
        a=Namespace(corpus=r/'corpus',old=r/'basis/B01.jsonl',half=r/'basis/half-results.jsonl',
                    a64=r/'basis/old64-B01-results.jsonl',a68=r/'basis/old68-B01-results.jsonl')
    else:
        q=r/'research'
        a=Namespace(corpus=r/'content/events-v1/G/G0001-G0024',old=q/'g1752-balanced-a/B01.jsonl',
                    half=q/'g1752-balanced-a-half/B01-results.jsonl',a64=q/'g1752-balanced-a-64/B01-results.jsonl',
                    a68=q/'g1752-balanced-a-68/B01-results.jsonl')
    rules()
    with TemporaryDirectory() as td:
        a.only=None;a.review=P/'B01-review.jsonl';a.out=Path(td)/'replay.jsonl'
        run(a)
        assert a.out.read_bytes()==(P/'B01-results.jsonl').read_bytes()
    print('Global recount, hard-rule fixtures and full byte-identical B01 replay passed.')
