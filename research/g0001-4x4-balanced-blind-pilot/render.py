"""Render research-only story. No writes; redirect stdout to G0001-pilot.md."""
from verify import J, P, L, R
print('> 隔離研究稿，不是正式 G 故事。不含 AVG，也不載入遊戲。\n')
print((P/'core.md').read_text().rstrip())
print('\n### 四個最終教師選項（研究）\n')
print('| 選項 | 玩家可見短句 | 教師已完成行動 | 取捨 |\n| --- | --- | --- | --- |')
opts=J('selection.json')['result']['choices']
for l in L:
    o=opts[l]
    print('| '+' | '.join([l,o['text'],o['action'],o['tradeoff']])+' |')
print('\n## 5｜四個共用結果（抽出其一）')
out=J('outcomes.json')
for r in R:
    x=out[r]
    print(f"\n### {r}｜{x['title']}\n\n{x['body']}\n\n**客觀後果：** {x['consequence']}\n")
    print('**四狀態：** '+'／'.join(str(v) for v in x['states'])+'。')
    for label,reason in zip(['精神','熱忱','情緒','掌控'],x['stateReasons']):
        print(f'- {label}：{reason}')
    print('\n**本人底層結算：**')
    for v in x['effects']:
        print(f"- {v['actor']} {v['code']} {v['delta']:+d}：{v['reason']}")
print('\n### 因果權重（R1、R2、R3、R4）\n')
cells=J('causal.json')
for l in L:
    ws=[str(next(x['weight'] for x in cells if x['choice']==l and x['result']==r)) for r in R]
    print(f"- {l}：{'／'.join(ws)}")
