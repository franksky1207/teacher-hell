"""Find all supported local or balanced matrices for two blinded ranges; no new draw."""
from matrix import universe
from verify import P,J
import sys,json
ranges=J('blind-ranges.json')
rows,_,ordered=universe(open(sys.argv[1],'rb').read())
matrix=J('lock.json')['matrix']
def good(row,rng):
    return all(b in a for a,b in zip(rng,row))
out={}
for key,rr in ranges.items():
    out[key]={'localLegalCounts':[sum(good(row,g) for row in rows) for g in rr],
              'balancedLegalCount':sum(all(good(rows[i],g) for i,g in zip(seq,rr)) for seq in ordered),
              'lockedUnsupportedCells':[[k+1,j+1,val] for k,(a,g) in enumerate(zip(matrix,rr)) for j,val in enumerate(a) if val not in g[j]]}
print(json.dumps(out,ensure_ascii=False,indent=2))
