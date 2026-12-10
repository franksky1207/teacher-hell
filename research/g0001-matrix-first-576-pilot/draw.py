from audit import load,draw,get_weights
import json,sys
print(json.dumps(draw(sys.argv[1],int(sys.argv[2]),get_weights(load('causal.json')),load('outcomes.json')),ensure_ascii=False,indent=2))
