from fractions import Fraction as F
from audit import load,R,C
x=load('verification.json');cat=lambda z:'／'.join(map(str,z))
print('| R／類型 | 精神／熱忱／情緒／掌控 | 可見字數（不含標點） |\n| --- | --- | --- |')
for j,r in enumerate(R):print(f"| {r}／{x['rowTypes'][j]} | {cat(x['matrix'][j])} | {x['visibleChars'][r]} |")
print('\n| 選項 | 權重 | 理論機率 | 四狀態期望 | 實際次數 |\n| --- | --- | --- | --- | --- |')
for c in C:
    a=x['choices'][c];p=cat(f'{float(F(v)):.2%}' for v in a['prob']);e=cat(f'{float(F(v)):+.3f}' for v in a['expected'])
    print(f"| {c} | {cat(x['weights'][c])} | {p} | {e} | {cat(a['counts'].values())} |")
print(f"\n每列抽樣 {x['drawsPerChoice']:,} 次；最大差 {max(v['maxErrorPoints'] for v in x['choices'].values()):.3f} 個百分點。")
