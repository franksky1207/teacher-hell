"""Recalibrate with the same stored person/subject ability and noise; do not rerun academy."""
import importlib
import collections
import json
from pathlib import Path
import statistics as st
import sys
from time import perf_counter

gs=importlib.import_module('gsat-calibration')
start=perf_counter()
capture, cohorts_file, summary_file, scores_file=sys.argv[1:]
base=gs.load_rows(capture)
profiles=gs.build_profiles(base)
cohorts=json.loads(Path(cohorts_file).read_text())
rows_by_subject={s:[r for r in base.values() if r['subject']==s] for s in gs.subjects}

def counts(ys,L):
    return gs.bins([gs.grade(s,L) for s in ys])

def evaluation(rows,param,L,anchor=True):
    pred=[gs.raw(r,param,'C') for r in rows]
    quiet=[gs.raw(dict(r,noise=0),param,'C') for r in rows]
    score_g=[gs.grade(s,L) for s in pred]
    zero,high =pred.count(0),pred.count(100)
    order=sorted(range(len(rows)),key=lambda i:rows[i]['B'])
    n=len(rows); gs_groups=[order[:n//3],order[n//3:2*n//3],order[2*n//3:]]
    clamped=sum(0<v<100 and abs(v-w)>1e-9 for v,w in zip(pred,quiet))
    y=sorted(pred)
    targets=[t+gs.BONUS for t in param['nationalMidpointAnchors']]
    e=(st.mean((gs.quant(y,q)-t)**2 for q,t in zip(gs.Q,targets)))**.5
    return dict(S=gs.stats(pred),**counts(pred,L),zero=zero,hundred=high,anchorsRMSE=e,
      epsilon=dict(meanAbsScoreChange=st.mean(abs(a-b) for a,b in zip(pred,quiet)),
        gradeChanged=sum(g!=gs.grade(v,L) for g,v in zip(score_g,quiet)),withinBoundsChanged=clamped),
      lowMidHigh=[dict(n=len(g),meanG=st.mean(score_g[j] for j in g),**counts([pred[j] for j in g],L)) for g in gs_groups],
      rankBToS=gs.rho([r['B'] for r in rows],pred))

selected, result = {}, {}
for subject,L in zip(gs.subjects,gs.official['normalizedMean']):
    rows=rows_by_subject[subject]
    ref=profiles[subject]
    assert all(abs(gs.raw(r,ref,'C')-r['S'])<1e-9 for r in rows), 'stored C scores differ from frozen calibration'
    ref_eval=evaluation(rows,ref,L)
    pool=[]
    # Pivot around the subject's mean B. Do not increase the model's expected unbounded score.
    pivot=st.mean(r['B'] for r in rows)
    for fac in [.90,.95,1,1.05,1.10]:
        slope=round(ref['slope']*fac,2)
        center=ref['center']+(ref['slope']-slope)*(pivot-gs.REF)
        par=dict(ref,center=center,slope=slope)
        assert abs(st.mean(par['center']+par['slope']*(r['B']-gs.REF)+r['noise'] for r in rows)-st.mean(ref['center']+ref['slope']*(r['B']-gs.REF)+r['noise'] for r in rows))<1e-9
        ev=evaluation(rows,par,L)
        pool.append((par,ev))
    # Game guard: no additional clipping; five-mark error not > old+0.75 S,
    # keep upper tail within five students of prior C. Reduce existing clips first.
    viable=[(p,e) for p,e in pool if e['zero']+e['hundred']<=ref_eval['zero']+ref_eval['hundred']
       and abs(e['top13To15']-ref_eval['top13To15'])<=5 and e['anchorsRMSE']<=ref_eval['anchorsRMSE']+.75]
    best, score=min(viable,key=lambda pe:(pe[1]['zero']+pe[1]['hundred'],round(pe[1]['anchorsRMSE'],2),abs(pe[0]['slope']-ref['slope'])))
    # No reparameterization just for noise: keep reference unless improvement is material.
    if score['zero']+score['hundred']==ref_eval['zero']+ref_eval['hundred'] and ref_eval['anchorsRMSE']-score['anchorsRMSE']<.4:
        best,score=ref,ref_eval
    selected[subject]=best
    lite=lambda e:{k:e[k] for k in ('zero','hundred','anchorsRMSE','top13To15','low0To5')}
    result[subject]=dict(old={**ref_eval,'params':ref},new={**score,'params':best},
       sensitivity=[{'center':p['center'],'slope':p['slope'],**lite(e)} for p,e in pool])
scores={}
for (seed,pid,sub),r in base.items():
    k=str(seed); score=gs.raw(r,selected[sub],'C')
    scores.setdefault(k,{}).setdefault(pid,{})[sub]=score
for sub,L in zip(gs.subjects,gs.official['normalizedMean']):
    for k,grade_data in cohorts.items():
        rs=[r for r in rows_by_subject[sub] if str(r['seed'])==k]
        mocks=[st.mean(m['score'] for m in grade_data['start']['students'][r['personId']]['mocks'] if m['family']=='gsat') for r in rs]
        for mode,par in [('old',profiles[sub]),('new',selected[sub])]:
            y=[gs.raw(r,par,'C') for r in rs]
            result[sub][mode].setdefault('perSeed',{})[k]=dict(mean=st.mean(y),**counts(y,L),mockCorrelation=st.correlation(mocks,y))
    for mode,par in [('old',profiles[sub]),('new',selected[sub])]:
        rs=rows_by_subject[sub]
        mocks=[st.mean(m['score'] for m in cohorts[str(r['seed'])]['start']['students'][r['personId']]['mocks'] if m['family']=='gsat') for r in rs]
        result[sub][mode]['mockCorrelation']=st.correlation(mocks,[gs.raw(r,par,'C') for r in rs])
Path(scores_file).write_text(json.dumps(scores,ensure_ascii=False))
Path(summary_file).write_text(json.dumps(dict(students=160,seeds=sorted(map(int,scores)),elapsedMs=round((perf_counter()-start)*1000),subjects=result),ensure_ascii=False,separators=(',',':'))+'\n')
for s,x in result.items():
    print(s,*[(round(x[m]['params']['center'],4),x[m]['params']['slope'],x[m]['zero'],x[m]['hundred'],x[m]['top13To15'],x[m]['low0To5'],round(x[m]['mockCorrelation'],3)) for m in ['old','new']])
