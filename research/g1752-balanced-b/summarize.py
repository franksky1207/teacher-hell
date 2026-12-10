"""Historical comparison and 2×2 controlled analysis."""
from collections import Counter
from pathlib import Path
from screen import load,LABELS
import sys,json
STATES=['精神','熱忱','情緒','掌控']
TRACKS=('first','second','common','union')
LABEL={'approved_candidate':'通過','disputed':'待裁定','no_fit':'無解','second_pass':'通過','pending_review':'待複核','source_error':'來源錯誤'}
def infeasible_columns(g):
    return {k:s for k,s in zip(STATES,g['columnReachable']) if s and -2 not in s}
def why(g):
    b=g['blocker']
    if b in ('columns','distinct_and_columns_independently'):
        detail='、'.join(f'{k} {min(v):+d}～{max(v):+d}' for k,v in infeasible_columns(g).items())
        if b=='distinct_and_columns_independently':return '四列也無法互異；'+detail
        return detail or '四欄不能同時到 −2'
    return {'missing_row':'至少一個 R 找不到合法列','distinct':'四列無法互異','joint_distinct_and_columns':'互異和欄均衡無法同時成立','relative':'必要相對約束阻擋',None:'有解'}[b]
def sum_by_track(records,k):
    def n(which,gain,base):
        return sum(p==0 and q>0 for r in records for p,q in zip(r[k][base]['rowCounts'],r[k][gain]['rowCounts']))
    return dict(completeMatrices={v:sum(r[k][v]['gates']['count'] for r in records) for v in LABELS},
      completeStories={v:sum(r[k][v]['gates']['count']>0 for r in records) for v in LABELS},
      allRowsLegal={v:sum(all(r[k][v]['rowCounts']) for r in records) for v in LABELS},
      rescueByDroppingSumWithZeroCap=n(k,'B','A64control'),
      rescueByDroppingSumNoZeroCap=n(k,'BnoZeroCap','A68'),
      rowsLostDueToZeroCapWithoutFixedSum=n(k,'BnoZeroCap','B'),
      rowGainsBVersusA68=n(k,'B','A68'),
      blockingStages={v:dict(Counter(r[k][v]['gates']['blocker'] or 'fit' for r in records)) for v in LABELS},
      independentlyBlockedColumns={v:dict(Counter(c for r in records for c in infeasible_columns(r[k][v]['gates']))) for v in LABELS})
def summary(records):
    ok=[r for r in records if r['status']=='approved_candidate']
    top=[r['common']['B']['top'][0] for r in ok]
    return dict(total=len(records),historical={v:dict(Counter(r['historical'][v] for r in records)) for v in ('A58','half','A64','A68')},
       planB=dict(Counter(r['status'] for r in records)), controls={k:sum_by_track(records,k) for k in TRACKS},
       historicalA68NoFitNowApproved=[r['id'] for r in ok if r['historical']['A68']=='no_fit'],
       approvedBestRowSumDistribution=dict(Counter(v for c in top for v in c['rowSums'])),
       approvedDeltas=[dict(id=r['id'],absoluteDistance=c['score']['originalDistance'],changedFields=c['score']['changedFields']) for r,c in zip(ok,top)])
if __name__=='__main__':
    print(json.dumps(summary(list(load(Path(sys.argv[1])).values())),ensure_ascii=False,indent=2))
