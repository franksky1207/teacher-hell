"""Usage: python draw.py C 42"""
from verify import J, draw, R
import json, sys
c,seed=sys.argv[1:]
weights={ch:[next(x['weight'] for x in J('causal.json') if x['choice']==ch and x['result']==r) for r in R] for ch in 'ABCD'}
print(json.dumps(draw(c,int(seed),weights,J('outcomes.json')),ensure_ascii=False,indent=2))
