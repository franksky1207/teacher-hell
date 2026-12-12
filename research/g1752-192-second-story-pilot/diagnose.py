"""Compare the locked draw against narrative-only frozen ranges. Never redraw."""
from audit import load,R
import json
c=load('catalog.json'); rows=c['rows']; m=load('matrix-lock.json')['matrix']
fits=lambda a,g:all(x in c for x,c in zip(a,g))
o={}
for k,rr in load('blind-ranges.json').items():
    o[k]={'unsupported':[[R[i],j,x] for i,r in enumerate(m) for j,x in enumerate(r) if x not in rr[i][j]],
          'localRows':[sum(fits(r,g) for r in rows) for g in rr],
          'completeMatrices':sum(all(fits(rows[ix],g) for ix,g in zip(p,rr)) for p in c['order'])}
print(json.dumps(o,ensure_ascii=False,indent=2))
