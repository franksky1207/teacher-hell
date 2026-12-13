"""Render the limited-scope V4 report from observed Chromium receipts."""
import json
from pathlib import Path
r=Path(__file__).resolve().parent
d=json.loads((r/'receipt.json').read_text()); a,b=(d['short'][k] for k in ('base','retained'))
f=lambda n:f'{n:,.1f}'
p=lambda x:'／'.join(f(x[k]) for k in ('p50','p95'))
l=['# 26-V4｜增量驗證器效能更新','',
'基準：964b355ee7307b286520fd4aba2e3129d672ce00（TEST-004-R）。唯一工作分支 work/phase26i-incremental-validation-20261213。候選由 research/phase26v4/build.py 從 004-R 產物重建。不切換正式版、重跑 100 事件、改 V3 版號、改有效歷史或加備援。','',
'## 交易準備：準備步驟變少，正式輸出一致','',
'同一份 TEST-004-R 第 100 事件正式 V3（r1474），匯入兩個隔離槽、同一版 Chromium 151、同 24 個正式 UI 請求（其中 9 筆校務；另有時段、T/G 抽選、開始及確認）。匯入建立測試槽 generation 1，原件不改。另以包含冷開索引試作的版本跑同 24 請求；三版輸出一致。下表使用最後保留、未啟用冷開索引的交易版本。','',
'| 毫秒 P50／P95 | 004-R 同操作對照 | V4 |','|---|---:|---:|',
f"| 交易準備 | {p(a['timings']['prepareWorldDraftForStoredCommit'])} | {p(b['timings']['prepareWorldDraftForStoredCommit'])} |",
f"| Worker | {p(a['worker'])} | {p(b['worker'])} |",
f"| 點擊至可操作 | {p(a['click'])} | {p(b['click'])} |",'',
f"準備 P95 {f(b['timings']['prepareWorldDraftForStoredCommit']['p95'])} ms、Worker P95 {f(b['worker']['p95'])} ms，仍未達 100／150 ms。配對只涵蓋短程，不外推成所有學業、制度或三年操作。",'',
'玩家端中位數改善，但保留版在這組的點擊 P95 較慢：V4 有一筆 T/G 開始點擊 322.5 ms，同一筆 Worker 只 40.0 ms。這一段不能當作交易準備成本；現有量測沒有再分解剩餘差距。配對中跨日至下一抽選的最慢操作由 949.7 降至 526.3 ms。','',
'9 筆校務的子階段 P50（巢狀區間不能相加）：','',
'| 子階段 ms | 004-R | V4 |','|---|---:|---:|']
for label,k in [('草稿','prepareDraft'),('正式操作本體','v4-execute-end'),('草稿收尾','v4-prepare-tail'),('操作前面板','v4-panel-before'),('操作後面板','v4-panel-after'),('數值快照複製','v4-numeric-checkpoint-clone'),('日演化／同日判斷','v4-numeric-day')]:
 l.append(f"| {label} | {f(a['schoolTimings'][k]['p50'])} | {f(b['schoolTimings'][k]['p50'])} |")
l+=['',
'- src/changes/settlement.js：只在既有可信編譯器的凍結數值世界，且日期、學年、開局 ID、服務年、年資與欄位皆吻合時重用已驗證的同日結果；跨日、不符及普通來源仍走原本 advanceDay。數值、亂數、快照契約不變。',
'- src/runtime/transactions.js：只在已由正式驗證交接的同一草稿、同一數值 session、generation 及引用重用數值快照。不需要為可信直授值的面板重驗世界；特殊面板及有失敗來源的情況仍照舊。不略過學業運算、不改事件順序、不增加差異生成。',
'- src/runtime/model.js（僅冷開試作、不在預設候選）：在現有嚴格驗證合併 history ID、信念與結果索引，commit 去重與查詢同一遍。不增加驗證器、也沒有停用任何既有檢核。','',
'## 冷開：仍不能少讀原生歷史','',
'同份原生 IndexedDB 複本，每版每類 3 個獨立 Chromium 進程，第二次倒置版本順序；時間由點選槽位至可操作。另以唯讀重新開啟匯出，核對 V3 原始 bytes。','',
'| 檢查點 | 原生讀取量（兩版） | 可操作 P50／P95 ms：004-R → V4 | Worker 恢復 P50／P95 ms：004-R → V4 | 第一筆操作 Worker P50／P95 ms：004-R → V4 |',
'|---|---:|---:|---:|---:|']
for k,title in [('early','早期'),('mid','中期'),('final','第 100 事件')]:
 z=d['cold'][k]; a0,b0=(z[i]['distributions'] for i in ('base','next'))
 l.append(f"| {title} r{z['base']['samples'][0]['restored']['revision']} | {a0['bytes']['p50']:,} B | {p(a0['readyMs'])} → {p(b0['readyMs'])} | {p(a0['workerRestoreMs'])} → {p(b0['workerRestoreMs'])} | {p(a0['firstOperationWorkerMs'])} → {p(b0['firstOperationWorkerMs'])} |")
l+=['',
'兩版都沒有把完整讀取延到第一筆操作；兩版各組 V3 SHA-256 完全一致。完整程序啟動、首筆 UI、資料量、解碼和驗證分項見 receipt.json。三次樣本的 P95 是最大觀察值，不能視為長期分布。冷開試作在真實 UI 未見穩定優勢，早期及中期反而較慢；因此以 --cold-trial 選項保留供重現，不加入預設候選。','',
'**不能安全少讀的原因：** materialized.js 驗證整個目前原生紀錄集合，format.js 的 checkedSave 核對開局前綴、現行生涯與附屬段落，model.js 逐筆核對 history／commits 的相互歸屬、日期、事實和數值。學業、事件、制度與介面仍有同步的 history 依賴。現有摘要和 IDB 雜湊不是獨立跨程序的合法性憑據。若改成延後或省略現有必要工作，會破壞本批要求。未加入新的可信格式、未改原生列或 CAS、不把舊歷史挪走；下一步須先證明目前世界依賴與歷史按需契約。','',
'## 等價與範圍','',
f"24 筆請求、原生 Head、r{b['head']['revision']}／g{b['head']['generation']}、{b['fullV3']['history']:,} 筆歷史、{b['fullV3']['commits']:,} 筆 commits、{b['fullV3']['numericReceipts']:,} 筆數值收據完全一致。匯出 {b['fullV3']['bytes']:,} bytes，SHA-256 {b['fullV3']['sha256']}。世界、歷史、交易、亂數及數值指紋均相同。",'',
'原有 Node 6／6、Chromium 原生 9／9；另用正式存檔定向測新同日分支 3／3（同日、非法條件、正式下一日）。冷測 18 次，另有六次唯讀重開匯出。未重跑 100 事件或三年。','',
'**判定：** 保留通過等價對照的交易精修候選；冷啟動少讀歷史尚未完成，不整包放行。未合併 main、未修改 gh-pages、未部署或發布。未將任何完整 V3 或 Chromium profile 放入 Git。']
(r.parent.parent/'docs/26-V4-增量驗證器效能更新.md').write_text('\n'.join(l)+'\n')
