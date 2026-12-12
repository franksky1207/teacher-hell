"""Hard-screen all controlled variants against the same frozen semantic inputs."""
from pathlib import Path
from itertools import product, combinations
from collections import defaultdict, Counter
from math import prod
from cardinality import V,ALL,ROWS,TARGET,add,complement
import json,re,argparse,hashlib
HERE=Path(__file__).resolve().parent
IDS=[f'G{i:04}' for i in range(1,25)]
LABELS=('A68','A64control','BnoZeroCap','B')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):
    rows=[json.loads(l) for l in p.read_text().splitlines() if l.strip()]
    assert len({r['id'] for r in rows})==len(rows)
    return {r['id']:r for r in rows}
def sgn(x):return (x>0)-(x<0)
def validate(r):
    assert len(r['rows'])==4 and all(len(row['cells'])==4 for row in r['rows'])
    for row in r['rows']:
        for cell in row['cells']:
            a=cell['allow']; i=cell['ideal']
            assert a and len(set(a))==len(a) and all(type(v) is int and v in V for v in a) and type(i) is int and i in a and cell['why'].strip()
    for a,b,k,d in r['relations']:
        assert all(type(x) is int for x in (a,b,k,d)) and all(0<=x<4 for x in (a,b,k)) and a!=b and 0<=d<=4
def masks(a,b=None,union=False):
    aa=[[set(c['allow']) for c in row['cells']] for row in a['rows']]
    if not b:return aa
    bb=[[set(c['allow']) for c in row['cells']] for row in b['rows']]
    return [[(x|y if union else x&y) for x,y in zip(ra,rb)] for ra,rb in zip(aa,bb)]
def filter_groups(raw,kind):
    return [[r for r in g if (sum(r)==-2 or kind.startswith('B'))
             and (r.count(0)<=2 or kind in ('A68','BnoZeroCap'))] for g in raw]
def ranker(tracks,original):
    targets=[[[c['ideal'] for c in row['cells']] for row in tr['rows']] for tr in tracks]
    relative=[(a,b,k,sgn(t[a][k]-t[b][k])) for t in targets for a,b in combinations(range(4),2)
              for k in range(4) if t[a][k]!=t[b][k]]
    def rank(m):
        p=[(v,t[j][k]) for t in targets for j,r in enumerate(m) for k,v in enumerate(r)]
        q=[(v,original[j][k]) for j,r in enumerate(m) for k,v in enumerate(r)]
        return (sum(sgn(x)!=sgn(y) for x,y in p),
                sum(1-sgn((m[a][k]-m[b][k])*s) for a,b,k,s in relative),
                sum(abs(x-y) for x,y in p),sum(abs(x-y) for x,y in q),sum(x!=y for x,y in q),m)
    return rank

def matches(m,rel):return all(m[a][k]-m[b][k]>=d for a,b,k,d in rel)
def fast(groups,rel,rank,keep):
    right=defaultdict(list)
    for c,d in product(*groups[2:]):
        if c!=d:right[add(c,d)].append((c,d))
    n=0; top=[]
    for a,b in product(*groups[:2]):
        if a==b:continue
        for c,d in right.get(complement(add(a,b)),()):
            m=(a,b,c,d)
            if len(set(m))!=4 or not matches(m,rel):continue
            n+=1
            if keep:
                score=rank(m)
                if len(top)<3 or score<top[-1]:
                    top=sorted(top+[score])[:3]
    return n,top

def audit(groups,rel):
    """Independent bounded Cartesian enumeration and attribution of gates."""
    count=both=distinct=cols=0
    unrestricted=[set() for _ in range(4)]
    distinct_sums=[set() for _ in range(4)]
    size=prod(map(len,groups))
    if not size:return dict(cartesian=0,distinctIgnoringColumns=0,columnsAllowDuplicates=0,distinctAndColumnsIgnoringRelations=0,
        count=0,columnReachable=[[] for _ in range(4)],distinctColumnReachable=[[] for _ in range(4)],blocker='missing_row')
    if size>2_000_000:raise ValueError(f'Unexpectedly broad per-story review: {size}')
    for m in product(*groups):
        dif=len(set(m))==4
        sums=tuple(map(sum,zip(*m)))
        for k,v in enumerate(sums):
            unrestricted[k].add(v)
            if dif:distinct_sums[k].add(v)
        balanced=sums==TARGET
        distinct+=dif
        cols+=balanced
        both+=dif and balanced
        count+=dif and balanced and matches(m,rel)
    blocker=('distinct_and_columns_independently' if not distinct and not cols else 'distinct' if not distinct
        else 'columns' if not cols else 'joint_distinct_and_columns' if not both else 'relative' if not count else None)
    return dict(cartesian=size,distinctIgnoringColumns=distinct,columnsAllowDuplicates=cols,
                distinctAndColumnsIgnoringRelations=both,count=count,columnReachable=list(map(sorted,unrestricted)),
                distinctColumnReachable=list(map(sorted,distinct_sums)),blocker=blocker)

def search(a,original,b=None,union=False):
    allows=masks(a,b,union)
    raw=[list(product(*[sorted(s) for s in row])) for row in allows]
    rel=[] if union else a['relations']+(b['relations'] if b else [])
    tracks=[a]+([b] if b else [])
    rank=ranker(tracks,original)
    rr={}
    for kind in LABELS:
        gs=filter_groups(raw,kind)
        n,top=fast(gs,rel,rank,kind=='B' and not union)
        g=audit(gs,rel)
        assert g['count']==n
        rr[kind]=dict(rowCounts=list(map(len,gs)),gates=g,
             top=[dict(matrix=m,rowSums=[sum(r) for r in m],
                       difference=[[x-y for x,y in zip(r,o)] for r,o in zip(m,original)],
                       score=dict(zip(('sign','relative','idealDistance','originalDistance','changedFields'),score))) for *score,m in top])
    rr['localB']=[]
    for j,g in enumerate(filter_groups(raw,'B')):
        def order(r):
            return (sum(sgn(v)!=sgn(t['ideal']) for v,t in zip(r,a['rows'][j]['cells'])),
                    sum(abs(v-t['ideal']) for v,t in zip(r,a['rows'][j]['cells'])),r)
        rr['localB'].append(dict(possibleSums=sorted(set(map(sum,g))),localBest=min(g,key=order) if g else None,
               localNonnegativeBest=min([r for r in g if sum(r)>=0],key=order,default=None),
               rowsOutsideFixedMinusTwo=sum(sum(r)!=-2 for r in g)))
    return rr

def run(args):
    hist={k:load(p) for k,p in [('A58',args.old),('half',args.half),('A64',args.a64),('A68',args.a68)]}
    a,b=[load(HERE/f'B01-{label}.jsonl') for label in ('first','second')]
    ids=IDS if not args.only else [x for x in IDS if args.only[0]<=int(x[1:])<=args.only[1]]
    if not args.only: assert list(a)==list(b)==IDS and all(list(v)==IDS for v in hist.values())
    review=load(args.review) if args.review else {}
    if args.review:assert list(review)==ids
    output=[]
    for id in ids:
        p=args.corpus/f'{id}.md'; ep=args.corpus/'驗收紀錄'/'evidence'/f'{id}.json'
        story=p.read_text(); ev=json.loads(ep.read_text())
        original=[[int(x) for x in q.split('，')] for q in re.findall(r'玩家四狀態\*\*（精神、熱忱、情緒、掌控）：([−+\d，-]+)',story)]
        assert len(original)==4 and len(set(map(tuple,original)))==4 and all(sum(r)==-2 and tuple(r) in ROWS for r in original)
        assert ev['storyId']==id and ev['status']=='stage3-passed'
        fp,fe=sha(p),sha(ep)
        for h in hist.values():
            assert (h[id]['sourceSha256'],h[id]['evidenceSha256'])==(fp,fe)
        validate(a[id]);validate(b[id])
        x,y,z,u=search(a[id],original),search(b[id],original),search(a[id],original,b[id]),search(a[id],original,b[id],True)
        status='approved_candidate' if z['B']['gates']['count'] else 'disputed' if x['B']['gates']['count'] or y['B']['gates']['count'] else 'no_fit'
        r=dict(id=id,title=story.splitlines()[0].lstrip('# '),sourceSha256=fp,evidenceSha256=fe,original=original,
               historical={k:h[id]['status'] for k,h in hist.items()},
               first=x,second=y,common=z,union=u,provisionalStatus=status,status='pending_review',postReview=review.get(id))
        if id in review:
            q=review[id];assert q['status']==status and q['reason'].strip()
            r['status']=status
        if id=='G0001':
            from copy import deepcopy
            m=masks(a[id],b[id],True)
            for j,k,allow in [(0,3,{0,1,2}),(1,3,{0,1,2}),(3,0,{-2,-1,0})]:m[j][k]&=allow
            raw=[list(product(*[sorted(s) for s in row])) for row in m]
            r['G0001NoNegativeR1R2ControlNoPositiveR4Mental']=audit(filter_groups(raw,'B'),[])
        output.append(r)
    args.out.write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in output))
    print('provisional',Counter(r['provisionalStatus'] for r in output),'final',Counter(r['status'] for r in output))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for item in ('corpus','old','half','a64','a68','out'):p.add_argument('--'+item,type=Path,required=True)
    p.add_argument('--review',type=Path)
    p.add_argument('--only',type=int,nargs=2)
    run(p.parse_args())
