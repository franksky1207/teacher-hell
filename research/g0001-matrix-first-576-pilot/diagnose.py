"""Compare each blinded range against the one locked matrix and full fixed catalog."""
from audit import load,R
import json
cat=load('catalog.json')
matrix=load('lock.json')['matrix']
d={}
fits=lambda row,t:all(x in y for x,y in zip(row,t))
for key,ranges in load('blind-ranges.json').items():
    rows=cat['rows']
    unsupported=[[R[i],j,x] for i,row in enumerate(matrix) for j,x in enumerate(row) if not x in ranges[i][j]]
    d[key]=dict(unsupported=unsupported,
       localCounts=[sum(fits(row,g) for row in rows) for g in ranges],
       wholeCount=sum(all(fits(rows[ix],g) for ix,g in zip(seq,ranges)) for seq in cat['orderedIndexes']))
print(json.dumps(d,ensure_ascii=False,indent=2))
