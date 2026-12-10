from fractions import Fraction
from verify import J,R,C
x=J('verification.json')
r=lambda a:'／'.join(map(str,a))
print('| 結局 | 精神／熱忱／情緒／掌控 | 可見字數（不含標點） |\n| --- | --- | --- |')
for i,k in enumerate(R):print(f"| {k} | {r(x['matrix'][i])} | {x['visibleLengths'][k]} |")
print('\n| 選項 | 權重 | 理論機率 | 四狀態期望 | 實際次數 |\n| --- | --- | --- | --- | --- |')
for c in C:
    o=x['choice'][c]
    p=r(f'{float(Fraction(y)):.2%}' for y in o['probabilities'])
    expect=r(f'{float(Fraction(y)):+.3f}' for y in o['expectation'])
    print(f"| {c} | {r(x['weights'][c])} | {p} | {expect} | {r(o['counts'].values())} |")
print(f"\n四欄均為 −2，等權均為 −0.5。每列 {x['drawsPerChoice']:,} 次；最大差 {max(v['maxErrorPoints'] for v in x['choice'].values()):.3f} 個百分點。")
