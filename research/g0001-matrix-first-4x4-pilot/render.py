from verify import J,P,R,C
print('> 隔離試驗，非正式 G1752 或 AVG。\n')
print((P/'core.md').read_text().rstrip())
print('\n### 研究版教師選項\n\n| 選項 | 玩家可見 | 已完成行動 | 優點 | 代價 |\n| --- | --- | --- | --- | --- |')
for c in C:
    o=J('choices.json')[c]
    print('| '+' | '.join([c,*[o[k] for k in ('text','action','pro','con')]])+' |')
print('\n## 5｜四個共用結局')
for r in R:
    x=J('outcomes.json')[r]
    print(f"\n### {r}｜{x['title']}\n\n{x['body']}\n\n**客觀後果：** {x['consequence']}\n")
    for i,k in enumerate(('精神','熱忱','情緒','掌控')): print(f"- {k} {x['states'][i]:+d}：{x['stateReasons'][i]}")
    print('\n**底層四碼**')
    for e in x['effects']:print(f"- {e['actor']} {e['code']} {e['delta']:+d}：{e['reason']}")
