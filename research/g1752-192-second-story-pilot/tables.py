from fractions import Fraction as F
from audit import load,R,C
x=load('verification.json');slash=lambda z:'／'.join(map(str,z))
print('| R／型別 | 精神／熱忱／情緒／掌控 | 可見字數（不含標點） |\n| --- | --- | --- |')
for j,r in enumerate(R):print(f"| {r}／{x['rowTypes'][j]} | {slash(x['matrix'][j])} | {x['visibleChars'][r]} |")
print('\n| 選項 | R1–R4 權重 | 理論機率 | 加權四狀態 | 觀察次數 |\n| --- | --- | --- | --- | --- |')
for a in C:
    z=x['choices'][a];p=slash(f'{float(F(v)):.2%}' for v in z['prob']);e=slash(f'{float(F(v)):+.3f}' for v in z['expectation'])
    print(f"| {a} | {slash(x['weights'][a])} | {p} | {e} | {slash(z['counts'].values())} |")
print(f"\n每列抽 {x['drawsPerChoice']:,} 次；最大偏差 {max(p['errorPercentagePoints'] for p in x['choices'].values()):.3f} 個百分點。")
