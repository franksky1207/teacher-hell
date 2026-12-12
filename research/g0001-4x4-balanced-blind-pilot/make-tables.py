"""Print report tables from the frozen mechanical result."""
from fractions import Fraction
from verify import J, L, R
s=J('verification.json')
row=lambda a:'／'.join(map(str,a))
print('| 結局 | 精神／熱忱／情緒／掌控 | 玩家可見字數（不計標點） |\n| --- | --- | --- |')
for i,r in enumerate(R): print(f"| {r} | {row(s['stateMatrix'][i])} | {s['visibleLengths'][r]} |")
print('\n| 選項 | 權重（R1～R4） | 理論機率 | 四狀態期望 | 實際次數 |\n| --- | --- | --- | --- | --- |')
for l in L:
    x=s['choice'][l]
    pct=row(f'{float(Fraction(v))*100:.2f}%' for v in x['probability'])
    ex=row(f'{float(Fraction(v)):+.3f}' for v in x['expectation'])
    print(f"| {l} | {row(s['weights'][l])} | {pct} | {ex} | {row(x['counts'].values())} |")
