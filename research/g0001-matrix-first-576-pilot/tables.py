from audit import load,R,C
from fractions import Fraction as F
x=load('verification.json'); cat=lambda a:'／'.join(map(str,a))
print('| 結局 | 精神／熱忱／情緒／掌控 | 可見字數（不含標點） |\n| --- | --- | --- |')
for j,r in enumerate(R):print(f"| {r} | {cat(x['matrix'][j])} | {x['length'][r]} |")
print('\n| 選項 | R1–R4 權重 | 理論機率 | 四狀態期望 | 觀察次數 |\n| --- | --- | --- | --- | --- |')
for c in C:
    a=x['choices'][c]
    print(f"| {c} | {cat(x['weights'][c])} | {cat(f'{float(F(z)):.2%}' for z in a['probabilities'])} | {cat(f'{float(F(z)):+.3f}' for z in a['expected'])} | {cat(a['counts'].values())} |")
print(f"\n實抽 {x['drawsPerChoice']:,}／選項，最大差 {max(a['maxErrorPoints'] for a in x['choices'].values()):.3f} 個百分點。")
