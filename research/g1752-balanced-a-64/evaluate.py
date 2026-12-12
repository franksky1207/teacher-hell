"""Reproduce B01 from the formal files and the two sealed semantic reads."""
from pathlib import Path
import argparse, hashlib, json, re
from collections import Counter
from itertools import product
from lib import screen, matrix, TARGET, ROWS, OLD_IDS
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
    allows=[[set(c['allow']) for c in r['cells']] for r in review['rows']]
    if other:
        allows=[[s & set(c['allow']) for s,c in zip(col,r['cells'])] for col,r in zip(allows,other['rows'])]
    g=[[v for v in ROWS if all(i in s for i,s in zip(v,line))] for line in allows]
    if len(g[0])*len(g[1])*len(g[2])*len(g[3])>2_000_000:
        raise ValueError('Oracle case too broad')
    rel=review['relations']+(other['relations'] if other else [])
    n=i=0
    for m in product(*g):
        if len(set(m))==4 and tuple(map(sum,zip(*m)))==TARGET and all(m[a][k]-m[b][k]>=d for a,b,k,d in rel):
            n+=1;i+=all(ROWS.index(row) in OLD_IDS for row in m)
    assert (n,i)==(actual['count'],actual['strict58Count'])
    for x in actual['top']: assert [tuple(v) for v in x['matrix']]==matrix(x['ids'])
def run(corpus, old, half, out, adjudication=None, only=None):
    a,b=[load(HERE/f'B01-{k}.jsonl') for k in ('first','second')]
    ids=IDS if not only else [id for id in IDS if only[0]<=int(id[1:])<=only[1]]
    assert all(id in a and id in b and id in old and id in half for id in ids)
    if not only: assert list(a)==list(b)==list(old)==list(half)==IDS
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
            assert old[id][k]==half[id][k]==sha(p)
        assert orig==old[id]['original']
        first, second = a[id], b[id]
        x,y,z=search(first,orig),search(second,orig),search(first,orig,second)
        for r,t,w in [(first,None,x),(second,None,y),(first,second,z)]: oracle(r,orig,w,t)
        united={'rows':[{'cells':[dict(c,allow=sorted(set(c['allow'])|set(d['allow']))) for c,d in zip(r['cells'],v['cells'])]} for r,v in zip(first['rows'],second['rows'])], 'relations':[]}
        outer=search(united,orig)
        oracle(united,orig,outer)
        status='approved_candidate' if z['count'] else 'disputed' if x['count'] or y['count'] else 'no_fit'
        r=dict(id=id,title=story.splitlines()[0].lstrip('# '), sourceSha256=sha(s),evidenceSha256=sha(e),
               scale=1,original=orig,oldStatus=old[id]['status'],halfStatus=half[id]['status'],mathematicallyLegal=64368,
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
            else: r['g0001NoHarshControlNoClearMentalGain']=search(narrow,orig,just_count=True)
        results.append(r)
    write(out,results)
    print('provisional',Counter(x['provisionalStatus'] for x in results),'final',Counter(x['status'] for x in results))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--corpus', type=Path, required=True)
    p.add_argument('--old', type=Path, required=True)
    p.add_argument('--half', type=Path, required=True)
    p.add_argument('--only', type=int, nargs=2)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--adjudication', type=Path)
    a=p.parse_args()
    run(a.corpus,load(a.old),load(a.half),a.out,a.adjudication,a.only)
