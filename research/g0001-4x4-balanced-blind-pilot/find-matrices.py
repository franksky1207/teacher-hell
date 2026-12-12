"""Check the frozen original cache independently, then optionally filter ordered candidates.
usage: python find-matrices.py cache.json [allowed.json] [limit]
allowed.json: 4x4 arrays of allowed integers or null (= no restriction)."""
import itertools as it
import json
import sys

cache = json.load(open(sys.argv[1]))
valid_row = lambda r: sum(r)==-2 and min(r)<0<max(r) and r.count(0)<=1
rows=list(filter(valid_row,it.product(range(-2,3),repeat=4)))
assert len(rows)==58
assert rows==[tuple(int(x)-2 for x in s) for s in cache['stateRows58']]
alphabet=cache['encoding']['alphabet']
sets=[tuple(alphabet.index(x) for x in word) for word in cache['combinationCodes1466']]
valid_sets=[s for s in it.combinations(range(len(rows)),4)
            if all(sum(rows[i][col] for i in s)==-2 for col in range(4))]
assert valid_sets==sets and len(sets)==1466
allowed=json.load(open(sys.argv[2])) if len(sys.argv)>2 else [[None]*4 for _ in range(4)]
assert len(allowed)==4 and all(len(r)==4 for r in allowed)
cap=int(sys.argv[3]) if len(sys.argv)>3 else 10
out=[]; count=0; total=0
for si,s in enumerate(sets):
    for oi,idx in enumerate(it.permutations(s)):
        total+=1; matrix=[rows[i] for i in idx]
        if all(a is None or x in a for r,w in zip(matrix,allowed) for x,a in zip(r,w)):
            count+=1
            if len(out)<cap:out.append({'setIndex':si,'orderIndex':oi,'matrix':matrix})
assert total==35184
print(json.dumps({'rows':len(rows),'unordered':len(sets),'ordered':total,'matching':count,'examples':out},indent=2))
