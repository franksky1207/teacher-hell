from verify import J,weights_of,draw
import json,sys
c,s=sys.argv[1:]
print(json.dumps(draw(c,int(s),weights_of(J('causal.json')),J('outcomes.json')),ensure_ascii=False,indent=2))
