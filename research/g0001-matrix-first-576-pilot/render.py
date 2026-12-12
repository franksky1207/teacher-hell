from audit import load,P,C,R
print('> 隔離研究稿，非正式 G1752 故事或 AVG。\n')
print((P/'core.md').read_text().rstrip())
print('\n### 研究選項\n\n| 選項 | 可見文字 | 已完成的行動 | 優點 | 代價 |\n| --- | --- | --- | --- | --- |')
for a in C:
    x=load('choices.json')[a]
    print('| '+' | '.join([a,*[x[k] for k in ('text','action','pro','con')]])+' |')
print('\n## 5｜四個共用結局')
for r in R:
    x=load('outcomes.json')[r]
    print(f"\n### {r}｜{x['title']}\n\n{x['body']}\n\n**客觀後果：** {x['consequence']}\n")
    for j,k in enumerate(('精神','熱忱','情緒','掌控')):print(f"- {k} {x['states'][j]:+d}：{x['stateReasons'][j]}")
    print('\n**本人底層四碼（研究提案）**')
    for y in x['effects']:print(f"- {y['actor']} {y['code']} {y['delta']:+d}：{y['reason']}")
