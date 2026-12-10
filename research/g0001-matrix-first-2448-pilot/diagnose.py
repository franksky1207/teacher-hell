"""Diagnostics against frozen blind state ranges. Never draws a new matrix."""
from verify import J,R
import json
from collections import Counter
p=J('catalog.json'); rows=p['rows']; ordered=p['orderedIndexes']; lock=J('lock.json')['matrix']
def aligns(r,t):return all(x in y for x,y in zip(r,t))
items=J('review-ranges.json')
out={'heatMinus2CountHistogram':dict(sorted(Counter(sum(rows[i][1]==-2 for i in m) for m in ordered).items()))}
for key,v in items.items():
    out[key]={'localCounts':[sum(aligns(r,t) for r in rows) for t in v],
       'wholeCount':sum(all(aligns(rows[i],t) for i,t in zip(m,v)) for m in ordered),
       'misfitCells':[[R[i],j,x] for i,rs in enumerate(lock) for j,x in enumerate(rs) if x not in v[i][j]]}
print(json.dumps(out,ensure_ascii=False,indent=2))
