"""B01 three-version statistics. No generalization to the full story library."""
from collections import Counter
from pathlib import Path
import json, sys
from evaluate import load
STATES=['精神','熱忱','情緒','掌控']
LABEL={'approved_candidate':'通過','disputed':'待裁定','no_fit':'無解','second_pass':'通過','source_error':'來源錯誤','pending_review':'待複核'}
U='unionWithoutRelativeConstraints'
def blockers(s):
    if 0 in s['rowCounts']:
        return '、'.join(f'R{i+1}' for i,n in enumerate(s['rowCounts']) if n==0)+' 單列無解'
    b=[f'{state}合計 {bounds[0]}～{bounds[1]}' for state,bounds in zip(STATES,s['rowColumnBounds']) if bounds and not bounds[0]<=-2<=bounds[1]]
    return '；'.join(b) if b else ('欄間聯動或四列互異' if not s['count'] else '有診斷解（不是雙審認可）')
def summary(rows):
    picks=[r for r in rows if r['status']=='approved_candidate']
    all_best=[r['common']['top'][0] for r in picks]
    all_candidates=[c for r in picks for c in r['common']['top']]
    ids=lambda cond:[r['id'] for r in rows if cond(r)]
    return dict(total=len(rows),
        archived58=dict(Counter(r['oldStatus'] for r in rows)),archivedHalf=dict(Counter(r['halfStatus'] for r in rows)),
        version64=dict(Counter(r['status'] for r in rows)),
        previous58NoFitNowApproved=ids(lambda r:r['status']=='approved_candidate' and r['oldStatus']=='no_fit'),
        previousHalfNoFitNowApproved=ids(lambda r:r['status']=='approved_candidate' and r['halfStatus']=='no_fit'),
        previous58NoFitStillNoFit=ids(lambda r:r['status']=='no_fit' and r['oldStatus']=='no_fit'),
        newRowsRequiredForApprovalUnderSameSemantics=ids(lambda r:r['status']=='approved_candidate' and not r['common']['strict58Count']),
        allBestNewRowCount=sum(len(c['newRowIds']) for c in all_best),allBestRowCount=4*len(all_best),
        allRetainedNewRowCount=sum(len(c['newRowIds']) for c in all_candidates), allRetainedRowCount=4*len(all_candidates),
        perNovelRowUsesBest=dict(Counter(k for c in all_best for k in c['newRowIds'])),
        bestCandidatesDistance=[dict(id=r['id'],absoluteL1=c['score']['originalDistance'],changedFields=c['score']['changedFields']) for r,c in zip(picks,all_best)],
        additionalSingleRowsOpenByNewRulesUnderRelaxedUnion={r['id']:[i+1 for i,(a,b) in enumerate(zip(r[U]['rowCounts'],r[U]['strict58RowCounts'])) if a and not b] for r in rows if any(a and not b for a,b in zip(r[U]['rowCounts'],r[U]['strict58RowCounts']))},
        additionalSingleRowOptionsUnderRelaxedUnion={r['id']:[a-b for a,b in zip(r[U]['rowCounts'],r[U]['strict58RowCounts'])] for r in rows if r[U]['rowCounts']!=r[U]['strict58RowCounts']},
        evenRelaxedAtLeastOneImpossibleRow=ids(lambda r:0 in r[U]['rowCounts']),
        evenRelaxedAllRowsButNoMatrix=ids(lambda r:all(r[U]['rowCounts']) and not r[U]['count']),
        relaxedUnionMatrixButNoAgreement=ids(lambda r:r[U]['count'] and r['status']!='approved_candidate'),
        relaxedUnionAllColumnProofs={r['id']:blockers(r[U]) for r in rows if all(r[U]['rowCounts']) and not r[U]['count']})
if __name__=='__main__':
    print(json.dumps(summary(list(load(Path(sys.argv[1])).values())),ensure_ascii=False,indent=2))
