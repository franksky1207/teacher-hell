from audit import load,P,C,R
print('> 192 組研究例外，不是正式故事或 AVG。\n')
print((P/'core.md').read_text().rstrip())
print('\n### 研究選項\n\n| 選項 | 可見文字 | 已完成的行動 | 優點 | 代價 |\n| --- | --- | --- | --- | --- |')
for a in C:
    x=load('choices.json')[a]
    print('| '+' | '.join([a,*[x[k] for k in ('text','action','pro','con')]])+' |')
print('\n## 5｜四個共用結局')
for r in R:
    x=load('outcomes.json')[r]
    print(f"\n### {r}｜{x['title']}\n\n{x['body']}\n\n**客觀後果：** {x['consequence']}\n")
    for i,k in enumerate(('精神','熱忱','情緒','掌控')):print(f"- {k} {x['states'][i]:+d}：{x['stateReasons'][i]}")
    print('\n**本人四碼（研究提案）**')
    for v in x['effects']:print(f"- {v['actor']} {v['code']} {v['delta']:+d}：{v['reason']}")
