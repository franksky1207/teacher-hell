from pathlib import Path
import json
D=Path(__file__).parent.resolve()
def get(n):return json.loads((D/n).read_text())
a=get('matrix-lock.json'); t=get('mechanical.json'); st=get('story.json'); ch=get('choices.json'); e=get('effects.json'); w=get('causal.json')
print('# G0774〈我自己的球不會自己找人〉｜G192 門檻前置研究稿\n')
print('**研究稿，非正式故事或正式結算資料。** 原始 G0774／S1198，開場及人物界線另見 [正式白名單](core-whitelist.md)。四個 R 各一份正文，不按選項複製。\n')
print('## 四個教師選項\n')
for q in ch:
 print(f'### {q["id"]}｜{q["text"]}\n\n- 已成行動：{q["done"]}\n- 取捨：{q["tradeoff"]}\n')
print('## 四個共用結局\n')
for s,m,k in zip(st,a['matrix'],e):
 assert s['id']==k['id']
 print(f'### {s["id"]}\n\n{s["prose"]}\n\n- 客觀結果：{s["objective"]}\n- 狀態（精神／熱忱／情緒／掌控）：`{m}`\n')
 print('| 本人 | 代碼 | 提案值 | 證據 |\n|---|---|---:|---|')
 for r in ['teacher','student_a']:
  for c,v in k[r].items(): print(f'| {r} | {c} | {v["value"]} | {v["reason"]} |')
 print()
print('## 16 格權重與抽選\n\n| 選項 | R1／R2／R3／R4 權重 | 理論機率 | 各 40,000 次觀察 | 加權四狀態期望 |\n|---|---|---|---|---|')
for q,s in t['choices'].items():print(f'| {q} | {s["weights"]} | {s["probabilities"]} | {s["observed40000"]} | {s["expected"]} |')
print('\n| 路徑 | 相容／已成行動保留 | 權重 | 具體因果 |\n|---|---|---:|---|')
for z in w:print(f'| {z["choice"]}→{z["result"]} | {"是" if z["compatibility"] else "否"}／{"是" if z["actionPreserved"] else "否"} | {z["weight"]} | {z["reason"]} |')
