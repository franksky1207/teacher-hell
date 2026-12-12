"""Reproduce B01 from the formal files and the two sealed semantic reads."""
from pathlib import Path
import argparse, hashlib, json, re
from collections import Counter
from itertools import product
from lib import screen, matrix, TARGET, ROWS, OLD_IDS, BASE64_IDS, NOVEL_IDS
HERE=Path(__file__).resolve().parent
IDS=[f'G{i:04}' for i in range(1,25)]
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):
    rows=[json.loads(l) for l in p.read_text().splitlines() if l.strip()]
    assert len({x['id'] for x in rows})==len(rows)
    return {x['id']:x for x in rows}
def write(path, rows): path.write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows))
def search(review,original,other=None,just_count=False):
    return screen(review['rows'],review['relations']+(other['relations'] if other else []),
                  original,other['rows'] if other else None,just_count)
def oracle(review, original, actual, other=None):
    """Independent Cartesian audit; count each gate in isolation as well as together."""
    allows=[[set(c['allow']) for c in r['cells']] for r in review['rows']]
    if other:
        allows=[[s & set(c['allow']) for s,c in zip(col,r['cells'])] for col,r in zip(allows,other['rows'])]
    g=[[i for i,v in enumerate(ROWS) if all(n in a for n,a in zip(v,line))] for line in allows]
    assert [list(v) for v in actual['rowIds']]==g
    from math import prod
    possible=prod(map(len,g))
    if possible>2_000_000: raise ValueError('Oracle case too broad')
    rel=review['relations']+(other['relations'] if other else [])
    n=i=j=distinct=columns=both=novel_rows=0
    column_sums=[set() for k in range(4)]
    distinct_column_sums=[set() for k in range(4)]
    for m in product(*g):
        different=len(set(m))==4
        distinct+=different
        rows=[ROWS[k] for k in m]
        sums=tuple(map(sum,zip(*rows)))
        balanced=sums==TARGET
        columns+=balanced
        for k,v in enumerate(sums):
            column_sums[k].add(v)
            if different: distinct_column_sums[k].add(v)
        if different and balanced:
            both+=1
            if all(rows[a][k]-rows[b][k]>=d for a,b,k,d in rel):
                n+=1;i+=all(k in OLD_IDS for k in m);j+=all(k in BASE64_IDS for k in m)
                novel_rows+=sum(k in NOVEL_IDS for k in m)
    assert (n,i,j,novel_rows)==(actual['count'],actual['strict58Count'],actual['strict64Count'],actual['novelRowUseAcrossPassingMatrices'])
    for x in actual['top']: assert [tuple(v) for v in x['matrix']]==matrix(x['ids'])
    gates=dict(rowCartesian=possible,distinctIgnoringColumnsAndRelations=distinct,
         balancedAllowingDuplicateRows=columns,distinctAndBalancedIgnoringRelations=both,
         columnReachableSumsAllowingDuplicates=list(map(sorted,column_sums)),
         columnReachableSumsDistinct=list(map(sorted,distinct_column_sums)))
    if not possible:gates['blocker']='row_sum'
    elif not distinct and not columns:gates['blocker']='distinct_and_columns_independently'
    elif not distinct:gates['blocker']='distinct'
    elif not columns:gates['blocker']='columns'
    elif not both:gates['blocker']='distinct_columns_jointly'
    elif not n:gates['blocker']='relations'
    else:gates['blocker']=None
    actual['gates']=gates
def run(corpus, old, half, old64, out, adjudication=None, only=None):
    a,b=[load(HERE/f'B01-{k}.jsonl') for k in ('first','second')]
    ids=IDS if not only else [id for id in IDS if only[0]<=int(id[1:])<=only[1]]
    assert all(id in a and id in b and id in old and id in half and id in old64 for id in ids)
    if not only: assert list(a)==list(b)==list(old)==list(half)==list(old64)==IDS
    post=load(adjudication) if adjudication else {}
    if adjudication: assert list(post)==ids
    results=[]
    for id in ids:
        s,e=corpus/f'{id}.md',corpus/'驗收紀錄'/'evidence'/f'{id}.json'
        story=s.read_text()
        orig=[[int(x) for x in m.split('，')] for m in re.findall(r'玩家四狀態\*\*（精神、熱忱、情緒、掌控）：([−+\d，-]+)',story)]
        ev=json.loads(e.read_text())
        assert ev['storyId']==id and ev['status']=='stage3-passed' and len(orig)==4
        for k,p in [('sourceSha256',s),('evidenceSha256',e)]:
            assert old[id][k]==half[id][k]==old64[id][k]==sha(p)
        assert orig==old[id]['original']
        first, second = a[id], b[id]
        x,y,z=search(first,orig),search(second,orig),search(first,orig,second)
        for r,t,w in [(first,None,x),(second,None,y),(first,second,z)]: oracle(r,orig,w,t)
        united={'rows':[{'cells':[dict(c,allow=sorted(set(c['allow'])|set(d['allow']))) for c,d in zip(r['cells'],v['cells'])]} for r,v in zip(first['rows'],second['rows'])], 'relations':[]}
        outer=search(united,orig)
        oracle(united,orig,outer)
        status='approved_candidate' if z['count'] else 'disputed' if x['count'] or y['count'] else 'no_fit'
        r=dict(id=id,title=story.splitlines()[0].lstrip('# '), sourceSha256=sha(s),evidenceSha256=sha(e),
               scale=1,original=orig,oldStatus=old[id]['status'],halfStatus=half[id]['status'],old64Status=old64[id]['status'],mathematicallyLegal=87672,
               first=x,second=y,common=z,unionWithoutRelativeConstraints=outer,
               provisionalStatus=status,status=status if id in post else 'pending_review',
               postReview=post.get(id))
        if id in post: assert post[id]['status']==status and post[id]['reason'].strip()
        if id=='G0001':
            constrained=united
            import copy
            narrow=copy.deepcopy(constrained)
            for row,col,allowed in [(0,3,range(0,3)),(1,3,range(0,3)),(3,0,range(-2,1))]:
                c=narrow['rows'][row]['cells'][col]; avail=[v for v in c['allow'] if v in allowed]
                if not avail: break
                c['allow']=avail
                c['ideal']=min(avail,key=lambda v:abs(v-c['ideal']))
            else:
                nx=search(narrow,orig); oracle(narrow,orig,nx); r['g0001NoNegativeControlNoPositiveMental']=nx
        if id=='G0017':
            key=ROWS.index((-2,0,0,0))
            r['g0017R4SingleMentalMinusTwo']={name:key in base['rowIds'][3] for name,base in [('first',x),('second',y),('common',z),('union',outer)]}
            r['g0017R4SingleMentalMinusTwo']['values']=ROWS[key]
        results.append(r)
    write(out,results)
    print('provisional',Counter(x['provisionalStatus'] for x in results),'final',Counter(x['status'] for x in results))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--corpus', type=Path, required=True)
    p.add_argument('--old', type=Path, required=True)
    p.add_argument('--half', type=Path, required=True)
    p.add_argument('--old64', type=Path, required=True)
    p.add_argument('--only', type=int, nargs=2)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--adjudication', type=Path)
    a=p.parse_args()
    run(a.corpus,load(a.old),load(a.half),load(a.old64),a.out,a.adjudication,a.only)
