"""Exact global cardinality for version B, no expanded matrix JSON."""
from collections import Counter, defaultdict
from itertools import product,combinations
from pathlib import Path
import json, sys
V=range(-2,3)
ALL=tuple(product(V,repeat=4))
ROWS=tuple(r for r in ALL if r.count(0)<=2)
TARGET=(-2,)*4
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def complement(a):return tuple(-2-x for x in a)

def pair_method(rows):
    pairs=defaultdict(list)
    for a,b in combinations(range(len(rows)),2):
        pairs[add(rows[a],rows[b])].append((a,b))
    n=sum(b<c for t,p in pairs.items() for a,b in p for c,d in pairs.get(complement(t),()))
    histogram=Counter(add(a,b) for a,b in product(rows,repeat=2))
    ordered_all=sum(m*histogram[complement(t)] for t,m in histogram.items())
    return ordered_all,24*n

def column_dp(blocks):
    """Count where every row in each equality block is identical."""
    masks=Counter(tuple(int(x==0) for x in col) for col in product(V,repeat=len(blocks))
                  if sum(w*x for w,x in zip(blocks,col))==-2)
    layer=Counter({(0,)*len(blocks):1})
    for _ in range(4):
        following=Counter()
        for a,n in layer.items():
            for b,m in masks.items():
                c=add(a,b)
                if max(c)<=2:following[c]+=n*m
        layer=following
    return sum(layer.values())
def independent():
    # Partition-lattice inclusion-exclusion: mu(block)=(-1)^(size-1)*(size-1)!.
    shapes={(1,1,1,1):1,(2,1,1):-6,(2,2):3,(3,1):8,(4,):-6}
    by_shape={k:column_dp(k) for k in shapes}
    return by_shape[(1,1,1,1)],sum(by_shape[k]*mult for k,mult in shapes.items()),[
        {'blockSizes':k,'signedMultiplicity':m,'count':by_shape[k]} for k,m in shapes.items()]

def build():
    n,d=pair_method(ROWS)
    c,e,terms=independent()
    assert (n,d)==(c,e) and d%24==0
    a68=tuple(r for r in ALL if sum(r)==-2)
    a64=tuple(r for r in a68 if r.count(0)<=2)
    n68=pair_method(a68)[1];n64=pair_method(a64)[1]
    assert set(ROWS).intersection(a68)==set(a64)
    return dict(version='balanced-b-v1',stateOrder=['精神','熱忱','情緒','掌控'],target=TARGET,
      orderedWithRepeats=n,orderedDistinct=d,unorderedDistinct=d//24,columnDPTerms=terms,
      legalSingleRows=len(ROWS),rowSumDistribution=dict(sorted(Counter(map(sum,ROWS)).items())),
      relationToA68={'a68Ordered':n68,'intersectionOrdered':n64,'onlyA68':n68-n64,'onlyB':d-n64,
      'excludedA68Rows':[r for r in a68 if r.count(0)>2]},
      index='zero-based lexicographic row ID among B rows',rows=ROWS)
if __name__=='__main__':
    s=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n'
    if '--verify' in sys.argv:assert s==Path(__file__).with_name('library.json').read_text()
    else:print(s,end='')
