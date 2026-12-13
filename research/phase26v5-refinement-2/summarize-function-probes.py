"""Emit only aggregate per-operation stage timings, never save/identity data."""
from pathlib import Path
from collections import Counter
import json,sys
items={}
for key in ('base-late','probe-late','next-late','base-early','next-early','next-probe'):
 p=Path(key)/'transactions.jsonl'
 if not p.is_file():continue
 results=[]
 for line in p.read_text().splitlines():
  data=json.loads(line);g=(data.get('token')or{}).get('generation')
  if g not in (10197,10204,10205,10225,10226,3612,3619):continue
  s=data.get('stages') or []
  if not s or not data.get('ok') or not (data['ops'] or any(t['stage']=='current-strict-readback' for t in s)):continue
  agg=Counter();count=Counter()
  for z in s:
   agg[z['stage']]+=z['ms'];count[z['stage']]+=1
  results.append({'revision':g,'ops':data['ops'],'worker':data['elapsed'],'stages':{
   k:{'ms':round(v,3),'calls':count[k]} for k,v in agg.items()}})
 items[key]=results
Path(sys.argv[1]).write_text(json.dumps(items,indent=2,ensure_ascii=False)+'\n')
