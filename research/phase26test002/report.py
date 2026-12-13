"""Render the TEST-002 comparison with the completed native checkpoint."""
import argparse,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('report',type=Path);a=p.parse_args()
def load(n):return json.loads((a.evidence/n).read_text())
d,c,n,u=[load(x) for x in ['comparison.json','checkpoint.json','native-gate.json','ui-gate.json']]
groups=d['groups'];s=d['perRun'];counts=d['counts']
done=(d['stopReason']=='event-limit' and len(groups)==20 and d['reopenedSamePhysicalHead'] and not d['failure'] and not d['blocking'] and not d['browserCrashes'] and c.get('events')==100)
assert not done or c['revision']==d['head']['revision']
def f(x):return '未量測' if x is None else f'{x:,.1f}'
def sz(x):return '未量測' if x is None else f'{x/1e6:.2f}'
def dp(x,y):return '未量測' if not x else f'{(1-y/x)*100:+.1f}%'
def stat(z):return ' | '.join(f(z.get(k)) for k in ('p50','p95','p99','max'))
out=f"""# 26-TEST-002｜暫用輕量驗證器與前 20 組效能比較

**狀態：{'完成 100 事件並已暫停' if done else '未完成，只記錄可核對結果'}。** 普通難度、數學科、2026-07-20 正式 UI 開局。到 {c.get('date')} 完成 {c.get('events')} 個事件、{len(groups)} 組。沒有跳日期、指定事件、停止自動存檔或改亂數，未進高一下、未進 TEST-003。指定分支 work/phase26i-incremental-validation-20261213；TEST-001 基準 06d8d197f7171e530497dc5d6c2c7a876a559ad0 及其收據不動。Chromium {n.get('chromium')}，全程 localhost 隔離。

## 輕量路徑與正確性

- 只有實驗工具組裝的隔離遊戲載入新驗證器，沒有修改正式程式樹、V3 格式、正式遊戲規則、存檔節奏或公開網站。正式引擎照常生成事件、執行數值、學籍、學業及日常制度。
- 可信資格來自已驗證並持久提交的同一世界。正式引擎將草稿凍結，交付私有單次憑據；驗證器核對原生槽來源、opening 關係、身分、revision、不可變前綴邊界及本次附加歷史與收據。在 IndexedDB CAS 完成後才保留下一筆可信世界；CAS 保留完整舊實體頁逐位元核對。
- 不再對符合條件的新提案完整驗證舊世界。改 opening、結算終局、沒有合法來源或不在允許範圍的命令保留嚴格路徑；外部匯入仍嚴格。凍結與持久化還會走過舊資料結構；不把沒有整段合法性重驗誤稱為完全不讀舊資料。整份 V3 編碼、gzip、持久化沒有改動。正式玩法自有的歷史查詢與學業回放不是驗證器，在這個實驗仍保留；探針也有自身的掃描成本。
- 原生 Chromium 安全測試 {sum(x['ok'] for x in n['checks'])}/{len(n['checks'])}，涵蓋開局、三筆合法命令與嚴格路徑的完整 V3／收據相等、連續交易、重送、不符重送、過期、寫入中止與重開、跨連線覆蓋。不是宣稱兩份不同生涯逐位元一致。
- 正式 UI 預驗：{u['operations']} 筆成功提交，{u['lightweight']} 次輕量驗證，正式交易內 {u['fullInsideOperations']} 次完整驗證。匯出並重開同一實體頭後續跑，同一生涯、同一前 100 事件樣本。
- 最終 rev/gen {c.get('revision')}/{c.get('generation')}、history {c.get('history')} 筆、commits {c.get('commits')} 筆，{c.get('bytes')} bytes。SHA-256：{c.get('sha256')}。正式 UI 匯出、重開同槽，另啟全新 Chromium 程序再開同槽，實體頭未變且沒有新增交易；正式未修改的 V3 reader 可回讀；本體不進 Git。Chromium 崩潰 {c.get('browserCrashes')}、頁面例外 {c.get('pageErrors')}、HTTP 錯誤 {c.get('httpErrors')}，失敗 Worker 回覆 {c.get('failedRequests')}。

## 20 組逐組比較

正式 UI 建立新生涯時使用瀏覽器安全亂數和 UUID，沒有可用的玩家 seed 輸入，故未攔截 RNG 或造相同事件。各欄 TEST-001 → TEST-002；這是兩個實際事件組合，不是同存檔 A/B。TEST-001 前幾組另外跨越舊頁讀取修補；下面同類同歷史量的暖交易表只用 TEST-001 已修正 CAS 讀取的樣本。時間均為每事件毫秒，多筆正式交易加總，共用抽選的時間和量按事件分攤，完整驗證次數按組內實際唯一操作計。舊 history 筆數是已觀察到的驗證器舊前綴參照量（每筆以舊世界長度為上限），不是正式計算掃描的總量。壓縮頁量為實讀 KiB（交易前／CAS，不含未量測的 metadata 位元組），V3 大小是未壓縮 MB。

|組|讀取|交易草稿|提案驗證與封裝|持久存檔|Worker 回覆|完整驗證次數|舊史掃描|交易前／CAS KiB|V3 MB|Worker 改善|
|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
"""
for g in groups:
 x,y=g['before'],g['after']
 vals=[f"{f(x['average'][k])} → {f(y['average'][k])}" for k in ('readMs','draftMs','proposalMs','saveMs','replyMs')]
 vals.extend(f"{x['totals'][k]:,} → {y['totals'][k]:,}" for k in ('fullCalls','oldRechecked'))
 vals.extend([' → '.join(f"{z['average']['preBytes']/1024:,.0f}／{z['average']['casBytes']/1024:,.0f}" for z in (x,y)),f"{sz(x['head']['persistedBytes'])} → {sz(y['head']['persistedBytes'])}",dp(x['average']['replyMs'],y['average']['replyMs'])])
 out+='| '+str(g['group'])+' | '+' | '.join(vals)+' |\n'
out+="\n| 組 | TEST-001 日期與事件 | TEST-002 日期與事件 | TEST-002 rev/gen；history/commits | TEST-002 最慢回覆 |\n|---:|---|---|---|---|\n"
for g in groups:
 x,y=g['before'],g['after'];h=y['head'];q=y['slowest']
 def info(z):return '～'.join(k[5:] for k in z['dates'])+' '+ '、'.join(z['events'])
 out+=f"| {g['group']} | {info(x)} | {info(y)} | {h['revision']}/{h['generation']}；{h['history']}/{h['commits']} | {'+'.join(q['op'])}，{f(q['replyMs'])} ms；>1 s 回覆 {y['overOneSecondReplies']} 筆 |\n"
out+="\n## 分布及同類暖交易比較\n\n| 指標 | 樣本 | P50 | P95 | P99 | 最大（ms） |\n|---|---:|---:|---:|---:|---:|\n"
for label,key in [('必要讀取','readMs'),('交易草稿','draftMs'),('驗證封裝','proposalMs'),('持久存檔','saveMs'),('Worker 回覆','replyMs')]:
 for k,j in [('001','before'),('002','after')]:
  z=s[j][key]; out+=f"| {k} {label} | {z['n']} | {stat(z)} |\n"
for label,key in [('001 含冷還原之必要讀取','coldReadBefore'),('002 含冷還原之必要讀取','coldReadAfter'),('002 首次視覺回饋代理','observedFirstVisualAfter'),('002 點擊至下一個可操作控制項（採樣）','observedClickToReadyAfter'),('002 單筆校務點擊至可操作','singleSchoolClickToReadyAfter')]:
 z=s[key];out+=f"| {label} | {z['n']} | {stat(z)} |\n"
out+=f"""
瀏覽器可操作時間取自交易完成後首個觀測到的可見且可用相依按鈕，不等於 Worker 回覆，未配對與純畫面點擊不納入；TEST-001 沒有同口徑的相依按鈕時間。首次畫面回饋是 DOM／動畫幀代理值，不是螢幕實體量測。交易準備與持久寫入是各階段區間，不等於從點擊算起的逐階段絕對時刻。本次未量測點擊到 IDB 提交時間的獨立跨執行緒時鐘點。1 秒目標以玩家端採樣判斷，不拿 Worker P95 當作玩家端數字。

成功量測 TEST-001 {counts['beforeOperations']:,} 筆、TEST-002 {counts['afterOperations']:,} 筆。後者 {counts['lightweight']:,} 筆輕量、{counts['strictTransactions']} 筆含完整驗證，合計 {counts['fullValidatorCalls']} 次完整呼叫；冷還原 {counts['afterColdReads']} 次。正式遊戲計算仍回放 {counts['afterAcademicReplayRows']:,} 筆學業史。TEST-001 未獨立記錄各組末的 commits，不以 revision 冒充。

| 操作 | 舊史量 | 樣本 001／002 | Worker P95 ms | 草稿 P50 ms | 提案 P50 ms | 存檔 P50 ms |
|---|---:|---:|---:|---:|---:|---:|
"""
for q in d['matchedOperationWindows']:
 if q['op'] not in ['school-action','tg-career-draw','tg-career-confirm','p-page']:continue
 x,y=q['before'],q['after'];k=q['priorHistoryStart']
 out+=f"| {q['op']} | {k:,}～{k+499:,} | {x['replyMs']['n']}／{y['replyMs']['n']} | "+" | ".join(f"{f(x[key][pt])} → {f(y[key][pt])}" for key,pt in [('replyMs','p95'),('draftMs','p50'),('proposalMs','p50'),('saveMs','p50')])+" |\n"
out+="\n### 超過 1 秒的實際 UI 採樣\n\n"
for y in d["uiOutliers"]:
 out+=f"- {y['date']} {y['label']}：{f(y['ms'])} ms；同一點擊對應 {len(y['commands'])} 筆命令（{'、'.join('+'.join(x) for x in y['commands'])}）。\n"
if not d["uiOutliers"]:out+="未觀察到超過 1 秒的已配對 UI 採樣。\n"
out+="""
## 採用建議

優先保留「成功提交即成為下一筆可信起點」的設計。這次只有前 100 事件，不把結果外推至高三、大型 v3、跨學期、終局或異常恢復的所有類型。整份壓縮寫入與 CAS 頁核對仍需做；若成為下個主瓶頸，另外做相容性及故障復原設計，而非這批改 V3。不建議直接把實驗候選對外發布。

原始證據：[隔離引擎與基準 manifest SHA-256](../research/phase26test002/engine.sha256)、[比較 JSON](../research/phase26test002/comparison.json)、[20 組記錄](../research/phase26test002/groups.jsonl)、[逐筆交易](../research/phase26test002/transactions.jsonl.gz)、[UI 實測採樣](../research/phase26test002/interactions.jsonl.gz)、[原生安全測試](../research/phase26test002/native-gate.json)、[短程 UI](../research/phase26test002/ui-gate.json)、[關閉再啟動](../research/phase26test002/reopen.json)、[V3 暫停點](../research/phase26test002/checkpoint.json)。
"""
a.report.write_text(out)
