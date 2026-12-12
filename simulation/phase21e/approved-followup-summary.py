"""Matched four-seed lightweight comparisons; GSAT rescoring never mutates the engine."""
import json, math, statistics as st, sys
from pathlib import Path
from summarize import lane, pearson

root = Path(__file__).parent
source = json.loads((root/'ceec-111-115.json').read_text())
subjects = source['subjects']
years = source['years']
assert [y['year'] for y in years] == list(range(111,116))
assert all(len(y['width']) == len(y['rawMax']) == len(subjects) for y in years)
normal = {s: st.fmean(y['width'][i]*100/y['rawMax'][i] for y in years) for i,s in enumerate(subjects)}
assert all(math.isclose(normal[s], v, abs_tol=1e-9) for s,v in zip(subjects,source['normalizedMean']))
bins = lambda xs:[xs.count(i) for i in range(16)]
def candidate(s,mark):
    assert 0<=mark<=100
    return min(15,math.ceil(mark/normal[s]))
assert all(candidate(s,0)==0 and candidate(s,100)==15 for s in subjects)
def run(path):
    data=json.loads(Path(path).read_text())
    ps=[p for p in data['paths'] if p['difficulty']=='easy' and p['seedIndex']<=4]
    assert [p['seedIndex'] for p in ps]==[1,2,3,4]
    pairs={s:[[],[]] for s in subjects}
    by_quartile={str(i):{s:[[],[]] for s in subjects} for i in range(1,5)}
    mock=[]; points=[]
    for p in ps:
        first=next(iter(p['records'].values()))['initial']
        order=sorted(first,key=lambda s:(st.fmean(first[s].values()),int(s)))
        for row in p['students']:
            g=row['gsat']; assert g['published']
            quartile=str(1+order.index(str(row['id']))//10)
            if row['mock']: mock.append(st.fmean(row['mock']));points.append(g['score'])
            for s in subjects:
                mark=g['subjectPerformance'][s]
                for axis in [pairs[s],by_quartile[quartile][s]]:
                    axis[0].append(g['subjects'][s]);axis[1].append(candidate(s,mark))
    def tab(clock):
        return dict(official=bins(clock[0]),trial=bins(clock[1]),officialLow=sum(x<=5 for x in clock[0]),trialLow=sum(x<=5 for x in clock[1]),officialHigh=sum(x>=13 for x in clock[0]),trialHigh=sum(x>=13 for x in clock[1]))
    stats=lane(ps)
    return dict(scenario=data['scenario'],seeds=[p['seed'] for p in ps],pathWallMs=[p['elapsedMs'] for p in ps],
                weightedExam=stats['weightedExam'],terms=stats['terms'],subjects=stats['subjects'],classMoves=stats['overallClassExamMove'],
                gradeMoves=stats['overallGradeExamMove'],paperEffect=stats['paperMarkMinusMastery'],graduated=stats['seniorGraduateCount'],
                notGraduated=160-stats['seniorGraduateCount'],gsat= {s:tab(pairs[s]) for s in subjects},mockScoreCorrelation=pearson(mock,points),
                gsatQuartiles={q:{s:tab(by_quartile[q][s]) for s in subjects} for q in by_quartile})
if __name__=='__main__':
    output,*files=sys.argv[1:]
    assert len(files)==4
    variants={k:run(v) for k,v in zip('ABCD',files)}
    assert all(v['seeds']==variants['A']['seeds'] for v in variants.values())
    Path(output).write_text(json.dumps(dict(paperAndInitialComparison='All variants hold historical anonymous roster policy constant for isolation; trial of GSAT bins only',nClassSeeds=4,nStudents=160,binIndices=list(range(16)),normalizedGradeWidths=normal,variants=variants),ensure_ascii=False,indent=2)+'\n')
