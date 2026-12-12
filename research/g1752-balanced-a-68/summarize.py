"""B01 historical + identically held semantics comparison."""
from collections import Counter
from pathlib import Path
import json, sys
from evaluate import load
STATES=['精神','熱忱','情緒','掌控']
LABEL={'approved_candidate':'通過','disputed':'待裁定','no_fit':'無解','second_pass':'通過','source_error':'來源錯誤','pending_review':'待複核'}
U='unionWithoutRelativeConstraints'
def blockers(s):
    g=s['gates']; why=g['blocker']
    if why=='row_sum':
        return '、'.join(f'R{i+1}' for i,n in enumerate(s['rowCounts']) if n==0)+' 無法在允許值內合計 −2'
    b=[f'{state}合計僅能 {min(reach)}～{max(reach)}' for state,reach in zip(STATES,g['columnReachableSumsAllowingDuplicates']) if reach and -2 not in reach]
    if why=='distinct_and_columns_independently':return '四列無法互異，四欄也無法均衡' + ('（'+'；'.join(b)+'）' if b else '')
    if why=='distinct':return '單列都有解，但四列無法互異'
    if why=='columns':return '；'.join(b) if b else '即使允許重複，四欄也無法同時到 −2'
    if why=='distinct_columns_jointly':return '可互異、也可均衡，但兩條不能同時成立'
    if why=='relations':return '需要違反已鎖定的跨結果關係'
    return '有診斷解（不代表通過）'
def summary(rows):
    counts=lambda field:dict(Counter(r[field] for r in rows))
    ids=lambda cond:[r['id'] for r in rows if cond(r)]
    ok=[r for r in rows if r['status']=='approved_candidate']
    top=[r['common']['top'][0] for r in ok]
    retained=[c for r in ok for c in r['common']['top']]
    first_rows=lambda k:{r['id']:[i+1 for i,(a,b) in enumerate(zip(r[k]['rowCounts'],r[k]['strict64RowCounts'])) if a and not b] for r in rows if any(a and not b for a,b in zip(r[k]['rowCounts'],r[k]['strict64RowCounts']))}
    return dict(total=len(rows), histories={'58':counts('oldStatus'),'half':counts('halfStatus'),'64':counts('old64Status'),'68':counts('status')},
      historical64NoFitNowApproved=ids(lambda r:r['old64Status']=='no_fit' and r['status']=='approved_candidate'),
      controlledTotalMatrices={k:[sum(r[k][f] for r in rows) for f in ('strict58Count','strict64Count','count')] for k in ('first','second','common',U)},
      controlledStoryFeasible={k:[sum(r[k][f]>0 for r in rows) for f in ('strict58Count','strict64Count','count')] for k in ('first','second','common',U)},
      newlyOpenedRowsByTrack={k:first_rows(k) for k in ('first','second','common',U)},
      relaxedUnionAllRowsLegalUnder64=ids(lambda r:all(r[U]['strict64RowCounts'])),
      relaxedUnionAllRowsLegalUnder68=ids(lambda r:all(r[U]['rowCounts'])),
      relaxedUnionExtraRowOptions=sum(a-b for r in rows for a,b in zip(r[U]['rowCounts'],r[U]['strict64RowCounts'])),
      relaxedUnionStoryBlockers=dict(Counter(r[U]['gates']['blocker'] or 'diagnostic_possible' for r in rows)),
      relaxedUnionColumnBlockerCases={r['id']:blockers(r[U]) for r in rows if 'columns' in (r[U]['gates']['blocker'] or '')},
      newRowsInApprovedFirstChoices=sum(len(c['newRowIds']) for c in top), approvedFirstChoiceRows=4*len(top),
      newRowsInRetainedApproved=sum(len(c['newRowIds']) for c in retained),retainedApprovedRows=4*len(retained),
      approvedChanges=[dict(id=r['id'],absoluteDistance=c['score']['originalDistance'],changedFields=c['score']['changedFields']) for r,c in zip(ok,top)])
if __name__=='__main__':
    print(json.dumps(summary(list(load(Path(sys.argv[1])).values())),ensure_ascii=False,indent=2))
