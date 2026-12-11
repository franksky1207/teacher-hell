"""Isolated GSAT comparison. Run from repository root; see GSAT-CALIBRATION.md."""
import collections
import json
from itertools import combinations
import math
import pathlib
import statistics as st
import sys

HERE = pathlib.Path(__file__).resolve().parent
official = json.loads((HERE / 'ceec-111-115.json').read_text())
public = json.loads((HERE / 'gsat-ceec-standards.json').read_text())
subjects = official['subjects']
Q = (.88, .75, .50, .25, .12)
REF, BONUS = 75, 3  # reference in B points; scenario-only S points above national anchors
assert subjects == public['subjects']
assert [y['year'] for y in public['years']] == [y['year'] for y in official['years']] == list(range(111, 116))
for i, L in enumerate(official['normalizedMean']):
    assert abs(st.mean(100*y['width'][i]/y['rawMax'][i] for y in official['years']) - L) < 1e-6


def quant(sorted_x, p):
    x = (len(sorted_x)-1)*p
    j = int(x)
    return sorted_x[j]+(x-j)*(sorted_x[min(j+1,len(sorted_x)-1)]-sorted_x[j])


def fit(rows, ys):
    def for_slope(a):
        xs = sorted(a*(r['B']-REF)+r['noise'] for r in rows)
        q = [quant(xs,p) for p in Q]
        c = st.mean(y-x for x,y in zip(q,ys))
        return (st.mean((c+x-y)**2 for x,y in zip(q,ys)), a, c)
    loss1, _, c1 = for_slope(1)
    loss, a, c = min(for_slope(i/100) for i in range(50,301))
    return dict(offset=round(c1-REF,2),center=round(c,2),slope=a,anchorRMSEOffset=math.sqrt(loss1),anchorRMSELinear=math.sqrt(loss))


def clip(s):
    return max(0,min(100,s))


def grade(s,L):
    return min(15,math.ceil(s/L))


def raw(r,p,mode,bonus_shift=0):
    b,e = r['B'],r['noise']
    return clip((b+p['offset'] if mode=='B' else p['center']+p['slope']*(b-REF)+bonus_shift if mode=='C' else b)+e)


def ranks(x):
    groups = collections.defaultdict(list)
    for i,value in enumerate(x):
        groups[value].append(i)
    out=[0]*len(x)
    n=0
    for value,idx in sorted(groups.items()):
        for i in idx: out[i]=n+(len(idx)+1)/2
        n+=len(idx)
    return out


def rho(x,y):
    a,b=ranks(x),ranks(y)
    return st.correlation(a,b) if max(a)>min(a) and max(b)>min(b) else None


def stats(x):
    x=sorted(x)
    return dict(mean=st.mean(x),sd=st.pstdev(x),quantiles=[quant(x,p) for p in (0,.1,.25,.5,.75,.9,1)])


def bins(g):
    p=[g.count(i) for i in range(16)]
    return dict(bins0To15=p,top13To15=sum(p[13:]),low0To5=sum(p[:6]))


def load_rows(path):
    rows=json.loads(pathlib.Path(path).read_text())
    out={(r['seed'],r['personId'],r['subject']):r for r in rows}
    assert len(out)==len(rows)==960
    assert all(-5<=r['noise']<=5 and 0<=r['B']<=100 for r in rows)
    return out


def build_profiles(base):
    rows=list(base.values())
    out={}
    for i,s in enumerate(subjects):
        rs=[r for r in rows if r['subject']==s]
        targets=[st.mean((y['fiveMarks'][i][j]-.5)*w['width'][i]*100/w['rawMax'][i] for y,w in zip(public['years'],official['years'])) for j in range(5)]
        out[s]=dict(fit(rs,[y+BONUS for y in targets]),nationalMidpointAnchors=targets)
    return out


def student_data(run):
    paths=[p for p in run['paths'] if not p.get('sharedReplay')]
    return {p['seed']:p for p in paths},{(p['seed'],u['id']):u for p in paths for u in p['students']}


def summarize(folder,base,profiles):
    modes=['live','A','B','C']
    runs={m:json.loads((folder/f'21e-gsat-{m}.json').read_text()) for m in modes}
    exact={m:load_rows(folder/f'21e-gsat-{m}-rows.json') for m in modes}
    keysets=[set(x) for x in exact.values()]
    assert all(k==keysets[0] for k in keysets)
    seeds=sorted({k[0] for k in base})
    assert len(seeds)==4 and all(sum(k[0]==seed for k in base)==240 for seed in seeds)
    models={}
    for m in modes:
        paths,people=student_data(runs[m])
        assert len(people)==160 and all(p['peerOverlap']==[360]*5 for p in paths.values())
        _,live=student_data(runs['live'])
        assert all(people[k]['mock']==live[k]['mock'] for k in people)
        assert all(people[k]['registered'] and people[k]['sat'] for k in people)
        assert all(people[k]['graduate']==live[k]['graduate'] for k in people)
        capture=exact[m]
        for k,r in capture.items():
            ref=base[k]
            assert (r['B'],r['noise'])==(ref['B'],ref['noise'])
            predicted=raw(ref,profiles[k[2]],m)
            assert abs(predicted-r['S'])<1e-10
        students=[people[k] for k in sorted(people)]
        for seed in seeds:
            ids=sorted({k[1] for k in capture if k[0]==seed})
            expected=sorted(tuple((math.floor(capture[seed,person,s]['S']+.5) if m=='live' else capture[seed,person,s]['S']) for s in subjects) for person in ids)
            actual=sorted(tuple(p['gsat']['subjectPerformance'][s] for s in subjects) for (sd,_),p in people.items() if sd==seed)
            assert expected==actual
        subject_results={}
        for i,s in enumerate(subjects):
            L=official['normalizedMean'][i]
            k=[k for k in sorted(base) if k[2]==s]
            b=[base[j]['B'] for j in k]
            a=[(math.floor(capture[j]['S']+.5) if m=='live' else capture[j]['S']) for j in k]
            g=[math.floor(15*v/100+.5) if m=='live' else grade(v,L) for v in a]
            for seed in seeds:
                assert sorted(v for j,v in zip(k,g) if j[0]==seed)==sorted(p['gsat']['subjects'][s] for (sd,_),p in people.items() if sd==seed)
            order=sorted(range(len(b)),key=b.__getitem__)
            group_stats=[dict(n=len(gp),meanB=st.mean(b[j] for j in gp),meanS=st.mean(a[j] for j in gp),meanG=st.mean(g[j] for j in gp),**bins([g[j] for j in gp])) for gp in (order[:53],order[53:107],order[107:])]
            per_seed={}
            for seed in seeds:
                gp=[j for j,kk in enumerate(k) if kk[0]==seed]
                heldout=fit([r for r in base.values() if r['subject']==s and r['seed']!=seed],[y+BONUS for y in profiles[s]['nationalMidpointAnchors']])
                per_seed[seed]={'meanS':st.mean(a[j] for j in gp),**bins([g[j] for j in gp])}
                if m in ['B','C']:
                    per_seed[seed]['leaveOneSeedOut']={'parameters':heldout,**bins([grade(raw(base[k[j]],heldout,m),L) for j in gp])}
            mock=[st.mean(p['mock']) for p in students]
            observed=[p['gsat']['subjectPerformance'][s] for p in students]
            subject_results[s]=dict(B=stats(b),S=stats(a),**bins(g),zero=a.count(0),hundred=a.count(100),groupsLowMidHigh=group_stats,rankBToS=rho(b,a),rankBToG=rho(b,g),pearsonOverallMocksToSubjectS=st.correlation(mock,observed),perSeed=per_seed)
            if m=='C':
                subject_results[s]['centerSensitivity']={str(BONUS+shift):{**bins([grade(raw(base[j],profiles[s],m,shift),L) for j in k]),'meanS':st.mean(raw(base[j],profiles[s],m,shift) for j in k)} for shift in [-3,0,3]}
        scores=[p['gsat']['score'] for p in students]
        grade_pair_counts={}
        for seed in seeds:
            profiles_for_seed=[p['gsat']['subjects'] for (sd,_),p in people.items() if sd==seed]
            grade_pair_counts[seed]=sum(all(abs(a[s]-b[s])<=2 for s in subjects) for a,b in combinations(profiles_for_seed,2))
        models[m]=dict(elapsedMs=runs[m]['elapsedMs'],subjects=subject_results,
          gradePairDiagnostic=dict(pairCountPerSeed=780,maximumDifferenceEachSubject=2,matchingPerSeed=grade_pair_counts),
          admission=dict(placements=dict(collections.Counter((p['finalPlacement'] or {}).get('route','none') for p in students)),
          flows=dict(collections.Counter(p['flow'] or 'unclassified' for p in students)),
          institutionResults=dict(collections.Counter((p['finalPlacement'] or {}).get('programmeId','none') for p in students)),
          initialClassGraduates=sum(p['graduate'] for p in students),aggregateExamScore=stats(scores),
          thresholdCounts={t:sum(v>=t for v in scores) for t in range(50,86,5)},
          pearsonOverallMocksToOverallS=st.correlation([st.mean(p['mock']) for p in students],scores),
          pearsonFinalMockToOverallS=st.correlation([p['mock'][-1] for p in students],scores),
          spearmanFiveTermSchoolRankToOverallS=rho([-p['schoolRank'] for p in students],scores)))
    return dict(seeds=seeds,students=160,referenceB=REF,schoolScenarioOffset=BONUS,parameters=profiles,models=models)


if __name__=='__main__':
    action,folder,out=sys.argv[1:]
    folder=pathlib.Path(folder)
    base=load_rows(folder/'21e-gsat-live-rows.json')
    profiles=build_profiles(base)
    result=profiles if action=='fit' else summarize(folder,base,profiles)
    pathlib.Path(out).write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
