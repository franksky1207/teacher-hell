"""B01 68-row research only. Machine data use ordinary integers."""
from itertools import combinations, product
from collections import defaultdict, Counter
from math import comb
from pathlib import Path
import json, sys

U = range(-2, 3)
TARGET = (-2,) * 4
def add(a, b):
    return tuple(x+y for x,y in zip(a,b))
def complement(a):
    return tuple(-2-x for x in a)
def legal(row):
    return len(row)==4 and all(type(v) is int and v in U for v in row) and sum(row)==-2
ROWS = tuple(r for r in product(U, repeat=4) if legal(r))
OLD_IDS = frozenset(i for i,r in enumerate(ROWS) if min(r)<0<max(r) and r.count(0)<=1)
BASE64_IDS = frozenset(i for i,r in enumerate(ROWS) if r.count(0)<=2)
NOVEL_IDS = frozenset(range(len(ROWS))) - BASE64_IDS
def matrix(ids):
    if len(ids)!=4 or len(set(ids))!=4 or any(type(i) is not int or not 0<=i<len(ROWS) for i in ids):
        raise ValueError('Invalid four ordered row IDs')
    rows=[ROWS[i] for i in ids]
    if tuple(map(sum, zip(*rows)))!=TARGET:
        raise ValueError('Unbalanced matrix')
    return rows
def census(rows):
    pairs=defaultdict(list)
    for a,b in combinations(range(len(rows)),2):
        pairs[add(rows[a],rows[b])].append((a,b))
    # Sorted quartet has exactly one consecutive split.
    n=sum(b<c for s,p in pairs.items() for a,b in p for c,d in pairs.get(complement(s),()))
    # Independent index: three sorted IDs determine the final row uniquely.
    ids={r:i for i,r in enumerate(rows)}
    k=0
    for a,b in combinations(range(len(rows)-2),2):
        s=complement(add(rows[a],rows[b]))
        for c in range(b+1,len(rows)-1):
            r=rows[c]
            k+=ids.get((s[0]-r[0],s[1]-r[1],s[2]-r[2],s[3]-r[3]),-1)>c
    if k!=n:
        raise ValueError((k,n))
    return dict(rows=len(rows), allDistinctUnordered=comb(len(rows),4), balancedUnordered=n, balancedOrdered=24*n, tripleCrosscheck=k, pairSumKeys=len(pairs))
def make_library():
    return dict(version='balanced-a-68-v1',scale=1,stateOrder=['精神','熱忱','情緒','掌控'],index='zero-based lexicographic rows; four ordered IDs locate one matrix',target=TARGET,version68=census(ROWS),version64Subset=census(tuple(ROWS[i] for i in sorted(BASE64_IDS))),version58Subset=census(tuple(ROWS[i] for i in sorted(OLD_IDS))),newRowIds=sorted(NOVEL_IDS), addedMatrices=24*(census(ROWS)['balancedUnordered']-census(tuple(ROWS[i] for i in sorted(BASE64_IDS)))['balancedUnordered']),rows=ROWS)
def sgn(x): return (x>0)-(x<0)
def screen(rows, relations, original, other=None, count_only=False):
    if len(rows)!=4 or len(original)!=4 or not all(tuple(r) in ROWS and ROWS.index(tuple(r)) in OLD_IDS for r in original) or len(set(map(tuple,original)))!=4:
        raise ValueError('Invalid original/number of outcomes')
    ideals=[[c['ideal'] for c in r['cells']] for r in rows]
    allows=[[set(c['allow']) for c in r['cells']] for r in rows]
    for r in rows + (other or []):
        if len(r['cells'])!=4 or any(not c['why'].strip() or not c['allow'] or len(set(c['allow']))!=len(c['allow']) or c['ideal'] not in c['allow'] or any(type(x) is not int or x not in U for x in c['allow']) for c in r['cells']):
            raise ValueError('Invalid semantic assessment')
    if other:
        allows=[[a & set(c['allow']) for a,c in zip(rr,o['cells'])] for rr,o in zip(allows,other)]
    for a,b,k,d in relations:
        if any(type(x) is not int for x in (a,b,k,d)) or not all(0<=x<4 for x in (a,b,k)) or a==b or not 0<=d<=4:
            raise ValueError('Invalid relative requirement')
    groups=[tuple(i for i,r in enumerate(ROWS) if all(v in a for v,a in zip(r,rr))) for rr in allows]
    slotBounds=[[sum(min(a) for a in col),sum(max(a) for a in col)] if all(col) else None for col in zip(*allows)]
    rowBounds=[[sum(min(ROWS[i][k] for i in g) for g in groups),sum(max(ROWS[i][k] for i in g) for g in groups)] if all(groups) else None for k in range(4)]
    def holds(m, rel): return all(ROWS[m[a]][k]-ROWS[m[b]][k]>=d for a,b,k,d in rel)
    left=[r for r in relations if max(r[:2])<2]
    right=[r for r in relations if min(r[:2])>=2]
    cross=[r for r in relations if min(r[:2])<2<=max(r[:2])]
    q=defaultdict(list)
    for c,d in product(*groups[2:]):
        if c!=d and holds((None,None,c,d),right): q[add(ROWS[c],ROWS[d])].append((c,d))
    keys=[]
    count=ints=base64=novelUses=0
    # Preserve the original strict screen's tie ordering, not the later forced rubric.
    targets=[ideals]+([[[c['ideal'] for c in r['cells']] for r in other]] if other else [])
    relative=[(a,b,k,sgn(t[a][k]-t[b][k])) for t in targets for a,b in combinations(range(4),2) for k in range(4) if t[a][k]!=t[b][k]]
    def distances(m):
        pairs=[(ROWS[i][k],t[j][k]) for t in targets for j,i in enumerate(m) for k in range(4)]
        cmp=[(ROWS[i][k],original[j][k]) for j,i in enumerate(m) for k in range(4)]
        return (sum(sgn(a)!=sgn(b) for a,b in pairs),
                sum(1-sgn((ROWS[m[a]][k]-ROWS[m[b]][k])*s) for a,b,k,s in relative),
                sum(abs(a-b) for a,b in pairs),sum(abs(a-b) for a,b in cmp),sum(a!=b for a,b in cmp),m)
    for a,b in product(*groups[:2]):
        if a==b or not holds((a,b,None,None),left):continue
        for c,d in q.get(complement(add(ROWS[a],ROWS[b])),()):
            m=(a,b,c,d)
            if a in (c,d) or b in (c,d) or not holds(m,cross):continue
            count+=1
            ints+=all(i in OLD_IDS for i in m)
            base64+=all(i in BASE64_IDS for i in m)
            novelUses+=sum(i in NOVEL_IDS for i in m)
            if not count_only:
                key=distances(m)
                if len(keys)<3 or key<keys[-1]:
                    keys=sorted(keys+[key])[:3]
    top=[dict(ids=m,matrix=matrix(m),difference=[[x-y for x,y in zip(r,b)] for r,b in zip(matrix(m),original)],
              newRowIds=[i for i in m if i in NOVEL_IDS],score=dict(zip(('sign','relative','idealDistance','originalDistance','changedFields'),score))) for *score,m in keys]
    rowDiagnostics=[]
    for a in allows:
        raw=tuple(product(*[sorted(s) for s in a]))
        sums=Counter(sum(v) for v in raw)
        at_sum=[v for v in raw if sum(v)==-2]
        signed=[v for v in at_sum if min(v)<0<max(v)]
        rowDiagnostics.append(dict(minSum=min(sums) if sums else None,maxSum=max(sums) if sums else None,
             atRequiredSum=len(at_sum),atSumAndSigns=len(signed),atOldRules=sum(v.count(0)<=1 for v in signed),at64Rules=sum(v.count(0)<=2 for v in at_sum),at68Rules=len(at_sum)))
    return dict(count=count,strict58Count=ints,strict64Count=base64,newRowsRequiredCount=count-base64,novelRowUseAcrossPassingMatrices=novelUses,rowCounts=list(map(len,groups)),
        strict58RowCounts=[sum(i in OLD_IDS for i in g) for g in groups],strict64RowCounts=[sum(i in BASE64_IDS for i in g) for g in groups],
        rowIds=groups,rowDiagnostics=rowDiagnostics,
        slotColumnBounds=slotBounds,rowColumnBounds=rowBounds,top=top)

if __name__=='__main__':
    if len(sys.argv)==2 and sys.argv[1]=='--verify':
        p=Path(__file__).with_name('library.json')
        obj=make_library()
        enc=json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n'
        assert p.read_text()==enc
        print(obj['version68'], obj['version64Subset'], obj['version58Subset'], 'delta', obj['addedMatrices'])
    elif len(sys.argv)==6 and sys.argv[1]=='--matrix':
        print(json.dumps(matrix(tuple(map(int,sys.argv[2:])))))
    else:
        obj=make_library()
        assert (obj['version58Subset']['rows'],obj['version58Subset']['balancedUnordered'],obj['version58Subset']['balancedOrdered'])==(58,1466,35184)
        print(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
