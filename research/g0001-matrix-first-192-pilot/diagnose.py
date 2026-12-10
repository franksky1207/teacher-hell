"""Test the two independently frozen story-only range tables; no new draw."""
from audit import load,R
import json
c=load('catalog.json');mat=load('lock.json')['matrix'];rows=c['rows']
def fit(r,g):return all(x in y for x,y in zip(r,g))
res={}
for k,v in load('blind-ranges.json').items():
    res[k]={'unsupported':[[R[i],j,x] for i,r in enumerate(mat) for j,x in enumerate(r) if x not in v[i][j]],
    'localRows':[sum(fit(r,g) for r in rows) for g in v],
    'completeMatrices':sum(all(fit(rows[i],g) for i,g in zip(m,v)) for m in c['orderedIndexes'])}
print(json.dumps(res,ensure_ascii=False,indent=2))
