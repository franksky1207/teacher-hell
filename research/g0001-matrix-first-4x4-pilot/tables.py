from fractions import Fraction
from verify import J,R,C
z=J('verification.json')
r=lambda a:'／'.join(map(str,a))
print('| 結局 | 精神／熱忱／情緒／掌控 | 可見正文長度（不含標點） |\n| --- | --- | --- |')
for i,k in enumerate(R):print(f"| {k} | {r(z['matrix'][i])} | {z['lengths'][k]} |")
print('\n| 選項 | 權重 R1～R4 | 理論機率 | 四狀態期望 | 觀測次數 |\n| --- | --- | --- | --- | --- |')
for c in C:
    x=z['choice'][c]
    print(f"| {c} | {r(z['weights'][c])} | {r(f'{float(Fraction(v)):.2%}' for v in x['probabilities'])} | {r(f'{float(Fraction(v)):+.3f}' for v in x['expected'])} | {r(x['counts'].values())} |")
print(f"\n四欄合計均 −2，等權平均均 −0.5；抽樣最大誤差 {max(x['maxErrorPoints'] for x in z['choice'].values()):.3f} 個百分點。")
