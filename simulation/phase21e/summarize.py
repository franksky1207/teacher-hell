"""Summarize the 21-E in-memory replay data. Equal weighting by observation,
not equal weighting of per-school percentiles. Ordinal lists are anonymized."""
import json, sys, statistics as st
from collections import Counter, defaultdict
from pathlib import Path

def mean(x):
    return round(st.fmean(x),4) if x else None

def dist(x):
    x=sorted(x)
    if not x: return {"n":0}
    return dict(n=len(x),mean=mean(x),sd=round(st.pstdev(x),4),
                **{f"p{int(q*100)}":round(x[int((len(x)-1)*q)],4) for q in [0,.05,.10,.25,.50,.75,.90,.95,1]},
                at0=x.count(0),at100=x.count(100))

def pearson(a,b):
    return round(st.correlation(a,b),4) if len(a)>1 and max(a)>min(a) and max(b)>min(b) else None

def movements(values):
    return dict(n=len(values),up5=sum(v>=5 for v in values),up10=sum(v>=10 for v in values),
                down5=sum(v<=-5 for v in values),down10=sum(v<=-10 for v in values),same=values.count(0),
                fluctuation=dist([abs(x) for x in values]))

def lane(paths):
    terms=defaultdict(lambda:defaultdict(list))
    subjects=defaultdict(list)
    gsat=defaultdict(list)
    class_moves=[]; grade_moves=[]; semester_class=[]; semester_grade=[]
    marks=[]; peer_ranges=[]; overlap=[]; correlations=[]; extreme_grades=[]; performance=[]
    paper_breakdown=defaultdict(list); route=Counter(); published=Counter(); flow=Counter(); final_routes=Counter(); programmes=Counter(); registrations=0; sat=0; initial_vs_gsat=[]; groups=defaultdict(list)
    senior_nonconfirmed=0; peer_rank_deltas=[]; last=defaultdict(list)
    for p in paths:
        records=p['records']; before={}; prior_sem={}; strength={}
        for key,t in records.items():
            opening=t['initial']; ending=t['final']
            start=[v for levels in opening.values() for v in levels.values()]
            finish=[v for levels in ending.values() for v in levels.values()]
            for k,x in [('initial',start),('final',finish)]:
                terms[key][k].extend(x)
            gains=[ending[s][j]-v for s,levels in opening.items() for j,v in levels.items()]
            terms[key]['termChange'].extend(gains)
            terms[key]['studentChange'].extend(st.fmean(ending[s][j]-v for j,v in levels.items()) for s,levels in opening.items())
            for exam in t['exams']:
                terms[key]['natural'].extend(d for _,d in exam['natural'])
                terms[key]['initialStrengthHigh'].extend(d for m,d in exam['natural'] if m>=75)
                terms[key]['initialStrengthLow'].extend(d for m,d in exam['natural'] if m<50)
                natural_cursor=iter(exam['natural'])
                for row in exam['marks']:
                    keyid=row['id']; vals=row['marks']; current=(row['classRank'],row['gradeRank'],row['average'])
                    if keyid in before:
                        dc=before[keyid][0]-current[0]; dg=before[keyid][1]-current[1]
                        class_moves.append(dc); grade_moves.append(dg)
                        terms[key]['classMove'].append(dc); terms[key]['gradeMove'].append(dg)
                    before[keyid]=current
                    if exam is t['exams'][-1]:
                        if keyid in prior_sem:
                            semester_class.append(prior_sem[keyid][0]-current[0])
                            semester_grade.append(prior_sem[keyid][1]-current[1])
                        prior_sem[keyid]=current
                    marks.append(row['average']);terms[key]['weighted'].append(row['average'])
                    for sub,v in vals.items():
                        subjects[sub].append(v);terms[key]['subject:'+sub].append(v)
                        master,growth=next(natural_cursor); effective=master+growth
                        if effective<50 or effective>=75:
                            cat=('low' if effective<50 else 'high')+('HardPaper' if exam['paper'][sub]>=2 else 'EasyPaper' if exam['paper'][sub]<=-2 else 'MiddlePaper')
                            paper_breakdown[cat].append(v-effective)
                    residuals=[v for v in vals.values()]
                    terms[key]['withinStudentSubjectSpread'].append(st.pstdev(residuals))
                    strongest=max(vals,key=vals.get);weakest=min(vals,key=vals.get)
                    if keyid in strength:
                        a,b=strength[keyid];terms[key]['sameStrong'].append(int(a==strongest));terms[key]['sameWeak'].append(int(b==weakest))
                    strength[keyid]=(strongest,weakest)
        peer_ranges.extend(p['peerTermRanges']); overlap.extend(p['peerOverlap']); peer_rank_deltas.extend(p.get('peerRankDeltas',[]))
        ranked=sorted(records[next(iter(records))]['initial'],key=lambda s:st.fmean(records[next(iter(records))]['initial'][s].values()))
        for row in p['students']:
            g=row['gsat']; n=row['id']; tier=ranked.index(str(n))//10
            registrations+=bool(row.get('registered')); sat+=bool(row.get('sat',g))
            flow[row.get('flow') or 'not-graduated']+=1
            placement=row.get('finalPlacement')
            if placement:
                final_routes[placement['route']]+=1
                programmes[placement['programmeId']]+=1
            if g: initial_vs_gsat.append((st.fmean(records[next(iter(records))]['initial'][str(n)].values()),g['score']))
            groups[tier].append(prior_sem[n][2])
            route[row.get('confirmed') or row['route']]+=1
            if g:
                published[g['publishedAt']]+=1
                for name,v in g['subjects'].items(): gsat[name].append(v)
                if row['mock']:
                    mock=st.fmean(row['mock']); actual=g['score'];correlations.append((mock,actual))
                    # Exposed descriptive proxy, not claim about individually sampled noise.
                    performance.append(actual-mock)
            elif row['registered']: published['registered-unpublished']+=1
            else: published['not-registered']+=1
            if row.get('schoolRank') is not None:last['seniorFiveTermSchoolRank'].append(row['schoolRank'])
            if row.get('graduate'):last['graduate'].append(1)
    starts={}
    for k,t in terms.items():
        starts[k]={}
        for n,a in t.items():
            if n in ['classMove','gradeMove']: starts[k][n]=movements(a)
            elif n in ['termChange','natural','studentChange','initialStrengthHigh','initialStrengthLow']:
                starts[k][n]={**dist(a), 'up':sum(v>0 for v in a),'down':sum(v<0 for v in a),'unchanged':a.count(0)}
            else: starts[k][n]=dist(a)
    return dict(careers=len(paths),weightedExam=dist(marks),subjects={k:dist(v) for k,v in subjects.items()},terms=starts,
                overallClassExamMove=movements(class_moves),overallGradeExamMove=movements(grade_moves),
                crossSemesterClassExamMove=movements(semester_class),crossSemesterGradeExamMove=movements(semester_grade),
                subjectGradeCounts={k:[vs.count(i) for i in range(16)] for k,vs in gsat.items()},gsatPublication=published,
                mockVsGsat=pearson(*list(map(list,zip(*correlations)))) if correlations else None,
                mockVsGsatPairedN=len(correlations),gsatMinusMeanMock=dist(performance),
                gsatPerformanceRelativeToMeanMock=dict(
                  normalAbsBelow5=sum(abs(x)<5 for x in performance),
                  aboveAtLeast5=sum(x>=5 for x in performance),belowAtLeast5=sum(x<=-5 for x in performance)),
                routes=route,gsatRegistered=registrations,gsatSat=sat,graduationFlows=flow,finalAdmissionRoutes=final_routes,finalProgrammes=programmes,
                admitted=sum(final_routes.values()),initialMasteryVsGsat=pearson(*list(map(list,zip(*initial_vs_gsat)))) if initial_vs_gsat else None,
                subjectGradeTails={k:{'low0to5':sum(v<=5 for v in vs),'high13to15':sum(v>=13 for v in vs)} for k,vs in gsat.items()},
                initialMasteryQuartilesAtLastExam={k:dist(v) for k,v in groups.items()},
                paperMarkMinusMastery= {k:dist(a) for k,a in paper_breakdown.items()},
                peerCohortMeans=dist([v['mean'] for v in peer_ranges]),peerCohortMin=dist([v['min'] for v in peer_ranges]),
                peerCohortMax=dist([v['max'] for v in peer_ranges]),peerBoundaryOverlap=dist(overlap),
                peerConsecutiveRankChange=dist(peer_rank_deltas),starsRankingPopulation=dist([p["students"][0]['schoolPopulation'] for p in paths]),
                candidatePeerCarryBytes=dist([p['peerStateBytes'] for p in paths]),seniorFiveTermSchoolRank=dist(last['seniorFiveTermSchoolRank']),
                seniorGraduateCount=len(last['graduate']))

def summarize(raw):
    lanes={}
    for d in ['easy','normal','hard']:
        p=[p for p in raw['paths'] if p['difficulty']==d]
        assert [r['seedIndex'] for r in p]==list(range(1,len(p)+1))
        lanes[d]=lane(p)
    shared=all(lanes[d]==lanes['easy'] for d in ['normal','hard'])
    return dict(scenario=raw['scenario'],node=raw['node'],seeds=sorted({p['seedIndex']:p['seed'] for p in raw['paths']}.items()),
                elapsedMs=raw['elapsedMs'],peakRssBytes=raw['rss'],
                executedPaths=sum(not p.get('sharedReplay') for p in raw['paths']),
                verifiedIdenticalInputsForSharedLanes=sum(bool(p.get('sharedReplay')) for p in raw['paths']),
                pathWallMs=dist([p['elapsedMs'] for p in raw['paths'] if not p.get('sharedReplay')]),
                lanes={'shared_across_easy_normal_hard':lanes['easy']} if shared else lanes,
                calendar={'terms':[{k:t[k] for k in ['opening','assessmentDates','close']} for t in raw['paths'][0]['records'].values()],
                          'admissionNodes':[[a,b] for a,b,_ in raw['paths'][0]['nodes']]})
if __name__=='__main__':
    output,*inputs=sys.argv[1:]
    limit=None
    if inputs and inputs[0].startswith('--limit='):limit=int(inputs.pop(0).split('=')[1])
    def read(f):
        data=json.loads(Path(f).read_text())
        if limit is not None:data['paths']=[p for p in data['paths'] if p['seedIndex']<=limit]
        return data
    out=[summarize(read(f)) for f in inputs]
    Path(output).write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
