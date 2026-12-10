"""Summarize strict B01 pilot without treating B01 as a random sample of G1752."""
from collections import Counter
from pathlib import Path
import json, sys
from evaluate import load
STATES=['精神','熱忱','情緒','掌控']
LABELS={'approved_candidate':'雙審通過','disputed':'待裁定','no_fit':'語意範圍內無解','source_error':'來源錯誤','pending_review':'待複核'}
def num(x): return f'{x/2:g}'
def vec(xs): return '（'+'、'.join(num(x) for x in xs)+'）'
def blocker(item):
    bounds=item['rowColumnBounds']
    if 0 in item['rowCounts']:
        return '、'.join(f'R{i+1}' for i,n in enumerate(item['rowCounts']) if n==0)+' 單列無解'
    spans=[f'{s}合計 {num(b[0])}～{num(b[1])}' for s,b in zip(STATES,bounds) if b and not b[0]<=-4<=b[1]]
    return '；'.join(spans) if spans else '欄間聯動（含四列互異與必要相對關係）'
def summary(rows):
    counts=Counter(x['status'] for x in rows)
    ok=[x for x in rows if x['status']=='approved_candidate']
    selected=[x['common']['top'][0] for x in ok]
    mats=[x['matrix'] for x in selected]
    oldmats=[x['original'] for x in ok]
    half=sum(x%2!=0 for m in mats for r in m for x in r)
    u='unionWithoutRelativeConstraints'
    diag=Counter('sum' if not d['atRequiredSum'] else 'signs' if not d['atSumAndSigns'] else 'zeroCap' if not d['atAllRowRules'] else 'legal'
        for x in rows for d in x[u]['rowDiagnostics'])
    return dict(relaxedUnionRowFailureStages=dict(diag),
        relaxedUnionStoriesWithAtLeastOneImpossibleRow=[x['id'] for x in rows if 0 in x[u]['rowCounts']],
        relaxedUnionStoriesWithAllRowsButNoBalancedMatrix=[x['id'] for x in rows if 0 not in x[u]['rowCounts'] and not x[u]['count']],
        newRowFeasibleOnlyWithHalfPointsUnderSameUnion=sum(a>0 and b==0 for x in rows for a,b in zip(x[u]['rowCounts'],x[u]['integerRowCounts'])),
        originalB01EqualWeightAverage=[sum(r[k] for x in rows for r in x['original'])/(8*len(rows)) for k in range(4)],
        total=len(rows),counts=dict(counts),oldCounts=dict(Counter(x['oldStatus'] for x in rows)),
        oldNoFitNowApproved=[x['id'] for x in ok if x['oldStatus']=='no_fit'],
        oldNoFitStillNoFit=[x['id'] for x in rows if x['status']=='no_fit' and x['oldStatus']=='no_fit'],
        firstOnly=[x['id'] for x in rows if x['first']['count'] and not x['second']['count']],
        secondOnly=[x['id'] for x in rows if x['second']['count'] and not x['first']['count']],
        improvedSolelyByScaleUnderNewJudgments=[x['id'] for x in ok if not x['common']['integerSubsetCount']],
        halfCellsInApprovedFirstChoices=half, approvedCells=16*len(mats), halfCellsInAllRetainedApprovedCandidates=sum(v%2!=0 for x in ok for c in x['common']['top'] for r in c['matrix'] for v in r), retainedApprovedCandidateCells=16*sum(len(x['common']['top']) for x in ok),
        approvedFirstChoiceChanges=[dict(id=x['id'],halfCells=sum(n%2!=0 for r in t['matrix'] for n in r),fields=t['score']['changedFields'],sumAbsolute=t['score']['originalDistance']/2) for x,t in zip(ok,selected)],
        oldAllNegativeMentalInAllB01=sum(all(r[0]<0 for r in x['original']) for x in rows),
        oldAllNegativeMentalInApprovedSubset=sum(all(r[0]<0 for r in m) for m in oldmats),
        proposedAllNegativeMentalInApprovedSubset=sum(all(r[0]<0 for r in m) for m in mats),
        oldMentalInApprovedSubset=[num(r[0]) for m in oldmats for r in m],
        proposedMentalInApprovedSubset=[num(r[0]) for m in mats for r in m],
        strictDualUnsolvableEvenUnderRelaxedUnion=[x['id'] for x in rows if x['status']=='no_fit' and not x['unionWithoutRelativeConstraints']['count']])
if __name__=='__main__':
    rows=list(load(Path(sys.argv[1])).values())
    print(json.dumps(summary(rows),ensure_ascii=False,indent=2))
