"""Counterfactual only: vary rule while reusing the historical 64 review of G0017."""
from pathlib import Path
import sys, json
from evaluate import load, search, oracle, sha
from lib import ROWS
root=Path(sys.argv[1])
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
fp,sp,rp=(root/n for n in ('B01-first.jsonl','B01-second.jsonl','B01-results.jsonl'))
a,b,record=[load(p)['G0017'] for p in (fp,sp,rp)]
r={'rows':[{'cells':[dict(c,allow=sorted(set(c['allow'])|set(d['allow']))) for c,d in zip(row['cells'],v['cells'])]} for row,v in zip(a['rows'],b['rows'])],'relations':[]}
diag=search(r,record['original']); oracle(r,record['original'],diag)
result=dict(story='G0017', scope='historical 64 semantic union without relations, not adopted for current review',
            inputHashes={p.name:sha(p) for p in (fp,sp,rp)}, rowOptions=[[ROWS[i] for i in ids] for ids in diag['rowIds']], diagnostics=diag)
s=json.dumps(result,ensure_ascii=False,indent=2)+'\n'
if out:out.write_text(s)
else:print(s,end='')
