"""Draw one fixed research result. Usage: python draw.py A 42"""
import sys
from verify import J, L, hit
choice, raw = sys.argv[1:]
seed = int(raw)
if choice not in L or seed < 0:
    raise SystemExit('expected choice A–D and nonnegative integer seed')
row = [x['weight'] for _,x in sorted((x['result'],x) for x in J('causal.json') if x['choice']==choice)]
ticket = hit(row,seed)
import json
print(json.dumps({'choice':choice,**ticket,'payload':J('outcomes.json')[ticket['outcome']]},ensure_ascii=False,indent=2))
