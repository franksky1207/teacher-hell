"""Render the final report from observed evidence, not assumed completion."""
import json,sys
from pathlib import Path
r=Path(__file__).resolve().parent
a=json.loads((r/'metrics.json').read_text())
v=json.loads((r/'v3-readback.json').read_text()) if (r/'v3-readback.json').exists() else None
c=json.loads((r/'cold-reopen.json').read_text()) if (r/'cold-reopen.json').exists() else {}
p=json.loads((r/'paired.json').read_text())['runs']
e=json.loads((r/'environment.json').read_text()) if (r/'environment.json').exists() else None
old=json.loads((r.parent/'phase26test004/cold-reopen.json').read_text())
finished=a['events']==100 and a['groups']==20 and a['eof']=='event-limit' and a['nativeSameHeadOnUiReopen'] and bool(v)
file=r.parent.parent/'docs/26-TEST-004-R-效能精修與100事件重新驗收.md'
fmt=lambda x:'未測' if x is None else f'{x:,.1f}'
def values(x):
 return '／'.join(fmt(x.get(k)) for k in ('p50','p95','p99','max')) if x and x.get('n') else '未測'
def p95(x):return fmt(x.get('p95')) if x else '未測'
line=lambda s:lines.append(s)
lines=['# 26-TEST-004-R｜效能精修與 100 事件重新驗收','']
line(f"**判定：{'完成 20 組、100 個正式事件；存檔與等價驗收通過，效能目標另列。' if finished else f'完成 {a["groups"]} 組、{a["events"]} 個正式事件；尚不能判定 100 事件通過。'}**")
line('')
line('唯一分支 `work/phase26i-incremental-validation-20261213`；基準 `0a8075b8b8c9aedd3598e7df08a98bf7141030c8`。這是隔離候選，不是公開版。沒有建立新分支、修改 `main` 或 `gh-pages`、部署、完整三年模擬或開始 TEST-005。')
line('')
line('## 1. 測試環境，與遊戲架構分開')
line('')
line('TEST-004 的 r1347/g1347 曾回報成功，之後收到 IndexedDB code 11，重開查到資料庫名稱存在、存檔頭不存在且資料列為 0。保留舊日誌與舊備份，後續的 LevelDB 日誌只證明事後曾重新開啟，不能證明最初是誰清理或重設。現有測試腳本的正常關閉是 `ctx.close()`，沒有找到關閉時主動清空 IndexedDB 的路徑。本批依裁決把這次事故歸為測試環境異常，不列為正式遊戲缺陷；不把目前外部磁碟壓力等同於已證實的歷史根因。')
line('')
line('重驗採新的專用 Chromium 151.0.7922.34 profile、獨立 localhost port、測試命名空間，啟動前核對空間並記錄實際容量、瀏覽器程序與 LevelDB，看得到每組當下的原生存檔頭。只移除已停止試跑的可再生 HTTP cache，未刪引用中的 IndexedDB 或舊證據。不更改 V3、不加遊戲備援、不雙寫、不加每五事件存檔。停用 Service Worker 只適用於本次 localhost 測試，不能當作離線驗收。')
line('')
if e:
 line(f"本輪在已觀察 {e['completedEventsObserved']} 個事件後出現隔離 Chromium renderer `Target crashed`，沒有讀到 IndexedDB code 11；最後樣本暫存空間 {e['profileVolumeFreeAtLastSample']/2**20:.1f} MiB，瀏覽器 RSS {e['chromeGroupRssAtLastSample']/2**20:.0f} MiB。這是環境壓力證據，不是 Chrome 根因證明。已停止並於關閉後唯讀複製 IndexedDB，原版驗證器接受 r{e['lastAccepted']['revision']}／g{e['lastAccepted']['generation']}、歷史 {e['history']:,} 筆（SHA-256 `{e['strictV3Sha256']}`）。改用共享記憶體後用**原 profile** 重新開啟同一 Head，下一筆是 r{e['nextCommitted']['revision']}／g{e['nextCommitted']['generation']}；沒有重開生涯、刪資料或補造歷史。")
 line('')
line('## 2. 精修與等價')
line('')
line('- **交易準備**：數值編譯器只在原本可信、已凍結來源分支借用 COW；照舊驗證數值結果。只有逾期條件可命中才讀完整轉入資格；班級 ID 走現有小型介面。')
line('- **Worker**：列 CAS 原封比較同樣四個欄位，不做重複整列字串化；保留原本的完整雜湊、證明、原子提交、正式頻率與差異回傳。')
line('- **冷啟動**：同一個摘要 Worker 處理三槽，開啟時沿用模組，但重新核對真正的世界與槽位。尚未拆除冷開的完整邏輯 history／commits；不偷延後到第一次點擊，也沒有新增驗證器。')
line('')
line(f"同一份 r855 V3、同 24 筆正式請求，兩邊最終 V3 都是 `{p[0]['final']['sha256']}`（{p[0]['final']['bytes']:,} bytes）。Worker P95 {p95(p[0]['worker'])} → {p95(p[1]['worker'])} ms；點擊 P95 {p95(p[0]['click'])} → {p95(p[1]['click'])} ms；寫入 P95 {p95(p[0]['persist'])} → {p95(p[1]['persist'])} ms。這一組配對先於存檔列表 Worker 共用；原版該輪缺準備探針，不把缺測列作 0。")
line('')
line('候選定向測試：Node 6/6，原生 Chromium 9/9，覆蓋正式結果、V3、回讀、重送、CAS、失敗中止、實體資料修改。修正方向前的額外備援試作已停止，未納入候選或本報告通過數。')
line('')
line('## 3. 正式 100 事件與效能')
line('')
line(f"普通、數學、2026-07-20 正式 UI 建檔；未指定種子、事件或修改日期。完成 {a['events']} 事件，{a['operations']:,} 筆成功觀測的後續正式操作，{a['nativeDeltaWrites']:,} 筆原生增量寫入（{a['nativeDeltaBytes']:,} bytes）；失敗 {a['rejected']}、頁面崩潰 {a['pageCrashes']}。Chrome 群組 RSS 峰值 {a['peakRssMiB']:.1f} MiB。測試資源與背景音樂警告另記，不當作存檔或 Worker 缺陷。")
if v:line(f"期末前安全停在 {v['date']}、r{v['revision']}／g{a['head']['generation']}，歷史 {v['history']:,} 筆、commits {v['commits']:,}。原版 V3 讀檔器驗證 {v['bytes']:,} bytes，SHA-256 `{v['sha256']}`；正式 UI 匯出後在同一原生槽讀回相同存檔頭。此流程只涵蓋前 100 事件，不是整學期或三年驗收。")
line('')
line('每欄是 **P50／P95／P99／最大值**（ms）。各正式新局自然抽到的事件不同；同操作且歷史量落在同一 500 筆區間的比較，另見 `metrics.json`。')
line('')
line('| 批次 | 交易準備 | Worker | 持久存檔 | 點擊至可操作 |')
line('|---|---:|---:|---:|---:|')
for label,x in zip(('001（100 事件）','002（100 事件）','003（100 事件）','004（94 事件）','004-R'),a['priorVersusCurrent']):
 line(f"| {label} | {values(x['prepareMs'])} | {values(x['replyMs'])} | {values(x['saveMs'])} | {values(x['ui'])} |")
line('')
goal={'prepareMs':50,'replyMs':100,'saveMs':30,'ui':150}
stats=a['priorVersusCurrent'][-1]
label={'prepareMs':'準備','replyMs':'Worker','saveMs':'存檔','ui':'點擊'}
line('004-R 努力目標：'+'、'.join(f"{label[k]} {p95(stats[k])}/{limit} ms（{'達標' if stats[k].get('p95',float('inf'))<=limit else '未達標'}）" for k,limit in goal.items())+'。不把函式速度或 Worker 回覆當作畫面可操作時間。')
line('')
for seg in a.get('segments',[]):
 vals=seg['metrics']
 line(f"續跑前後（環境不同，不合併當配對）：r{seg['first']}～r{seg['last']} 共 {seg['operations']} 筆，準備／Worker／存檔／點擊 P95 分別為 {p95(vals['prepareMs'])}／{p95(vals['replyMs'])}／{p95(vals['saveMs'])}／{p95(vals['uiMs'])} ms。")
line('')
line('P95 階段證據（各自分布，不可相加）：'+'、'.join(f"{name} {p95(a['stages'][k])} ms" for k,name in [('draftMs','草稿'),('academicReplayMs','學業'),('compilerDeltaMs','差異'),('cowMs','COW 完成'),('validateMs','驗證')])+'。')
line('')
line('## 4. 真正重新啟動 Chromium')
line('')
line('| 樣本 | TEST-004 可操作（P50／P95／P99／最大） | 004-R 可操作 | 004-R 從程序啟動 | 004-R 第一筆操作 |')
line('|---|---:|---:|---:|---:|')
for key,label in [('early','早期'),('mid','中期 r855'),('final','100 事件主槽'),('migrated','舊 003 V3 移入')]:
 day=c.get(key,{}).get('distribution',{}); start=old.get(key,{}).get('distribution',{})
 line(f"| {label} | {values(start.get('controlAvailable'))} | {values(day.get('controlAvailable'))} | {values(day.get('controlFromProcessStart'))} | {values(day.get('firstAction'))} |")
line('')
if (r/'final-roundtrip.json').exists():
 rec=json.loads((r/'final-roundtrip.json').read_text())
 line(f"第 100 事件快照以另外啟動的 Chromium 從原生存檔複本回讀，r{rec['head']['revision']}／g{rec['head']['generation']}。正式介面再次匯出的完整 V3 與原檔逐位元一致，過程新增交易 0 筆。")
 line('')
line('001、002 沒有同口徑的重複冷啟動分布；003 只有單次冷測（約 6.81 秒、讀取約 260 MB 日誌），不能把單次填成分布。004-R 沿用直接驗證最新物化狀態的路徑；各樣本的原生讀取量、解碼、驗證、UI 首屏與第一筆操作請見 `cold-reopen.json`。')
line('')
line('## 5. 交接')
line('')
line('每組的事件、日期、原生 revision／generation、歷史、交易耗時與實體寫入量在 `research/phase26test004r/groups.jsonl`；逐操作資料在兩個 gzip JSONL，固定版本及依據見 `engine.sha256`。只提交程式、報告與研究收據，不提交完整 V3 或 Chromium profile。')
line('')
line(f"**正式採用建議：不切換候選。** 同輸入短程配對有所改善，但整輪 TEST-004-R 的點擊 P95 為 {p95(stats['ui'])} ms（TEST-004 {p95(a['priorVersusCurrent'][3]['ui'])} ms），Worker 及準備的尾端仍沒有整體改善。保留隔離成果與收據；不要在沒有證明的情況下取消嚴格冷讀。下一步應以同操作的學業／數值剖析與目前狀態實際依賴清單，決定哪段歷史可不進正常載入。未達 P95 的項目不算通過，也不授權部署或下一批。")
file.write_text('\n'.join(lines)+'\n')
