"""Render TEST-004 without claiming unmeasured historical or device results."""
import argparse,json,math
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
def load(n):return json.loads((a.evidence/n).read_text())
d=load('comparison.json');g=d['groups'];runs=d['runs'];new=runs[3];s=new['sums'];ck=load('checkpoint.json')
gate=load('native-gate.json');pair=load('paired-gate.json');old=load('portable-from003.json');cold=load('cold-reopen.json');part=load('recoverable-mid-partitions.json');fault=load('interruption.json')
assert len(g)==18 and ck['eventCount']==55 and fault['observedCompletedEvents']==94 and old['result']=='exact'
def f(x):return '—' if x is None else f'{x:,.1f}'
def groupfmt(x):return ' / '.join(f(z) for z in x)
def gain(a,b):return '—' if not a else f'{100*(1-b/a):+.1f}%'
def row(title,x):return '| '+title+' | '+str(x['n'])+' | '+' | '.join(f(x.get(k)) for k in ('p50','p95','p99','max'))+' |\n'
pa,pb=pair['runs'];gateRows=load('row-paired-gate.json');ra,rb=gateRows['runs']
out=f"""# 26-TEST-004｜第四代全面增量交易與前 20 批效能驗收

**正式隔離主測未通過：完成 94／100 個事件，18 個完整批次加 4 個未滿批次事件。** 普通、數學科，正式 UI 從 2026 年暑輔開局，未控制事件或亂數。只交付工作分支 work/phase26i-incremental-validation-20261213，基準 b6f041b5775a267dd88c0e0629459492f466fa49；前 3 批證據不覆蓋、未合併、未部署、未開 TEST-005。

## 證據與實際設計

- **交易變更只生成一次：** COW 草稿完成會附有受影響路徑資訊，不再由儲存和 Worker 各重做一次全世界差異。正式編譯器的同一份私有變更，用來核對正式來源、交易、收據、opening 及核准的附加歷史，再原子寫入。Worker 確認持久後回傳同一份差異；頁面核對 base token。對於編譯器直接替換且無局部提示的子樹仍有範圍受限的值比較（例如部分數值、學業）。這不是所有操作都可 O(1)。
- **實際準備改造：** TEST-003 的草稿進數值引擎時仍從既有可信數值重新完整驗證、複製及建收據索引，再在草稿封裝時複製整個數值快照。004 只在正式編譯器取得已驗證、凍結的原生來源時接續該數值狀態，保留每一筆數值變更的原來驗證；需要查重才初始化數值收據索引。簽發與正式重驗不接受外部自行聲稱可信的來源。
- **四類資料不再寫舊陣列：** events、facts、effects、stages 都存為欄內的穩定 ID 紀錄，槽內位置另存。受控追加、修改、移動或刪除只寫改動列及必要長度；依法保留原順序。Node 對 100／10,000 筆已有列做一次相同大小的追加，兩次只寫 3 個 fragments，差距不足 12 bytes（資料結構測試，不是造假生涯）。
- **最新可信狀態：** 原子持久化只替換受影響長久記錄，head、世代和受影響前像同一交易 CAS。未完成交易沒有新版本。冷啟動直接讀最新物化狀態與史料列，重建鍵和順序，**不重播任何舊交易日誌**；嚴格 V3 驗證仍在。冷載入建立並保留同一個正式 Worker，第一筆操作不重讀整槽。
- **仍未做到：** 冷啟動仍同批取回完整的 *邏輯* history／commits，因為原正式引擎仍可在開局畫面與下一步直接查過往資料。這和 003 的日誌重播不同，但尚未達成「能先顯示並遊玩而不用載入完整歷史」；不能宣告正式採用。需要正式引擎的跨版本目前狀態／索引契約，避免把成本延後到首次點擊。極晚期容量、玩家實際多年進度及實體裝置未驗收。
- **安全：** Node 6/6、Chromium 原生 {sum(x['ok'] for x in gate['checks'])}/{len(gate['checks'])}，涵蓋實際合法交易對照、列重排、跨槽／跨連線、過期、重送、交易中止、損壞拒絕、重開及原始格式。定向試跑曾在熱換測試模組後的重開未返回遊戲；用不變的正式候選重跑後守住同一合法輸出，這次失敗不列入正式100事件性能。
- **相同合法起點的兩版測量：** 兩版各 {pa['commands']} 筆相同命令，完整 V3 位元相同（SHA-256 {pair['runs'][0]['sha256']}），交易準備 P95 **{pa['preparationP95']:.1f} → {pb['preparationP95']:.1f} ms**；Worker P95 **{pa['workerP95']:.1f} → {pb['workerP95']:.1f} ms**。候選冷載完第一個已成功操作沒有原生完整讀取。這是短程控制組，不和正式 100 事件混合。
- **初版寫入診斷另存：** 初版跑到 28 事件後停下，發現編譯器有些替換列內容完全相同，初版仍逐列重寫。修正版先剔除同值資料列，並以正式 rev 506 的相同 {ra['commands']} 筆命令配對，兩份 V3 逐位元相同。寫入 P95 由 {ra['writeBytes']['p95']/1024:.1f} 降至 {rb['writeBytes']['p95']/1024:.1f} KiB；跳過 {rb['unchangedRowsSkipped']} 個同值候選列。完整100事件另從合法新生涯測量，初版數據沒有混入。
- **相容：** TEST-003 實際 V3 {old['bytes']:,} bytes，在獨立槽匯入後重開，輸出逐位元相同；原件沒有覆蓋。
- **主測中斷、最後成功頭不可恢復：** 第 94 個正式事件完成後，最後觀測成功校務寫入是 {fault['lastSuccessfulWrite']['date']}，rev/gen **{fault['lastSuccessfulWrite']['token']['revision']}/{fault['lastSuccessfulWrite']['token']['generation']}**，history {fault['lastSuccessfulWrite']['history']}。下一筆校務作業報 IndexedDB／DOMException 代碼 11，畫面退回主選單。重新啟 Chromium，槽卡沒有讀檔入口；只讀原生檢查找到同一資料庫但**無存檔頭、0 筆資料列**。這不能當成已通過回復；原生異常、瀏覽器清理或環境回收的實際根因尚不能確定。未從舊備份重播或以其冒充最新進度。
- **目前可恢復的備份：** 第 {ck['eventCount']} 個事件、{ck['date']}，rev/gen {ck['revision']}/{ck['generation']}，history {ck['history']:,}、commits {ck['commits']:,}，原版嚴格 V3 讀檔器可回讀。SHA-256 {ck['sha256']}，{ck['bytes']:,} bytes。此中期檢查點不是 94 或 100 事件結果，備份本體不進 Git。

## 四批同口徑統計

001/002/003/004 事件序列並不相同。四批原本前三批各 100 事件，004 全局分布只計到 94；下表只列 18 個實際可比的完整批次。表內按每事件加總所屬交易（共享抽選依份額），平均時間 ms；完整驗證與複製計本組實際唯一執行。點擊至可操作的遊戲畫面樣本與 Worker 時間不混算。實際保存量是送入 IndexedDB 的未壓縮變更內容，不是硬碟佔用，也沒有拿舊批的 V3 原始大小冒充實際寫入。空值是無同口徑資料。

|批|讀取|準備|驗證封裝|持久存檔|Worker|玩家可操作 P95|完整驗證次數|完整世界複製探針|004 KiB/事件|004 對 003 Worker 改善|
|---:|---|---|---|---|---|---|---|---|---:|---:|
"""
for z in g:
 rr=z['series'];y=rr[-1]
 cells=[groupfmt([v['average'][k] for v in rr]) for k in ('readMs','prepareMs','validateMs','saveMs','replyMs')]
 cells.append(groupfmt([v['ui'].get('p95') for v in rr]))
 cells.extend(groupfmt([v['sums'][k] for v in rr]) for k in ('fullCheck','cloneWorld'))
 cells.extend([f(y['average']['persistPayloadBytes']/1024) if y['average']['persistPayloadBytes'] is not None else '—',gain(rr[2]['average']['replyMs'],y['average']['replyMs'])])
 out+=f"| {z['group']} | "+' | '.join(cells)+" |\n"
out+="\n|批|001 日期與事件|002 日期與事件|003 日期與事件|004 日期與事件|004 版本、history/commits|004 最慢 Worker；UI >1 秒|\n|---:|---|---|---|---|---|---|\n"
for z in g:
 rr=z['series'];y=rr[-1];h=y['head'];q=y['slowest']
 def info(v):return '～'.join(w[5:] for w in v['dates'])+' '+ '、'.join(v['events'])
 out+=f"| {z['group']} | "+" | ".join(info(v) for v in rr)+f" | {h['revision']}/{h['generation']}；{h['history']}/{h['commits']} | {q['type']} {f(q['replyMs'])} ms，存檔 {f(q['saveMs'])} ms；UI {len(y['overSecond'])} 次 |\n"
out+="\n第 19 批尚未滿： "+'、'.join(x['story']+'（'+x['date']+'）' for x in fault['incompleteGroup'])+"。第 20 批未執行。\n"
out+="\n|統計|筆數|P50|P95|P99|最大（ms）|\n|---|---:|---:|---:|---:|---:|\n" 
for i,x in enumerate(runs):
 for label,k in [('讀取','readMs'),('準備','prepareMs'),('驗證封裝','validateMs'),('持久存檔','saveMs'),('Worker','replyMs')]:out+=row(f'00{i+1} '+label,x['metrics'][k])
 for label,k in [('畫面首次可見代理','paint'),('點擊到下一個可操作','ui'),('單筆校務點擊至可操作','uiSchool')]:out+=row(f'00{i+1} '+label,x[k])
out+="\n|同類暖操作、歷史區間|四批筆數|四批 Worker P95 ms|四批準備 P50 ms|四批存檔 P50 ms|\n|---|---|---|---|---|\n"
for z in d['windows']:
 if z['type'] not in ['school-action','tg-career-draw','tg-career-confirm','p-page']:continue
 v=z['series'];b=z['priorStart'];out+=f"| {z['type']} {b:,}–{b+499:,} | "+' / '.join(str(x['replyMs']['n']) for x in v)+" | "+" | ".join(groupfmt([x[k][n] for x in v]) for k,n in [('replyMs','p95'),('prepareMs','p50'),('saveMs','p50')])+" |\n"
oldBytes=runs[2]['nativePayloadWrittenTotal'];newBytes=new['nativePayloadWrittenTotal']
out+=f"""
004 正式量測 {new['operations']:,} 筆：增量寫入 {s['deltaWrite']:,} 筆、差異回傳 {s['deltaWire']:,} 筆、全 V3 持久序列化 {s['v3Persist']} 筆、完整世界複製探針 {s['cloneWorld']} 次、暖交易完整驗證 {new['strictWarm']} 筆。完整驗證只在首次信任／冷路徑。003／004 實測的累積寫入 body 分別為 {oldBytes:,}／{newBytes:,} bytes（寫入次數及事件分布不同）；前兩批沒有同口徑資料。正式學業回放仍計 {s['academicReplay']} 筆，未宣稱學業與事件所需的歷史查詢消失。重開後第一筆資料是否重載由冷專項實測；每筆相依正式提交未合併。初始 UI 槽建立與手動匯出不算暖操作。

**004 UI 超過一秒：**
"""
for x in new['outliers']:
 out+=f"- {x['date']} {x['label']}：{f(x['ms'])} ms，{len(x['cmds'])} 筆確認提交（{'、'.join(x['cmds'])}）。\n"
if not new['outliers']:out+="- 已配對的樣本中未觀察到。\n"
out+="\n## 冷啟動：實際關閉後的新 Chromium 程序\n\n"
out+="每個樣本都有獨立程序與隔離原始位置副本，第一筆合法操作只作用在該副本；每類 3 次，nearest rank 的 P95 即這 3 次中最大值，不能當長期分布。UI 時間從存檔槽按下去算；程序＋UI 指標另列。解碼包含以物化列重建正式資料形狀，驗證另計。\n\n"
for name,b in cold.items():
 out+=f"### {name}\n\n"
 arr=b['samples'];
 if not arr:
  out+='未執行：最終主測槽無可回讀存檔。\n';continue
 out+=f"讀取 {', '.join(str(t['nativeBytes']) for t in arr)} bytes；舊交易日誌重播 {', '.join(str(t['replayedJournal']) for t in arr)}；重開後首筆交易的整槽讀取 {', '.join(str(t['firstInputReads']) for t in arr)}。\n\n"
 out+='|階段|筆數|P50|P95|P99|最大（ms）|\n|---|---:|---:|---:|---:|---:|\n'
 for label,k in [('原生取回','fetch'),('驗證分片完整性','verifyHashes'),('解碼／重建','decode'),('分片索引','fragmentIndex'),('交易索引','commitIndex'),('正式內容驗證','strictValidation'),('Worker 恢復','workerRestore'),('主遊戲可見','mainVisible'),('下一控制可用','controlAvailable'),('程序啟動至控制可用','controlFromProcessStart'),('第一筆 Worker 完成','firstWorker'),('第一筆點擊至可操作','firstAction')]:
  out+=row(label,b['distribution'][k])
 out+='\n'
out+=f"""
最後可恢復的中期原生備份盤點：rev/gen {part['rev']}/{part['generation']}，{part['records']:,} 個當前 fragments，內容 {part['totalCurrentBytes']:,} bytes，這是第 55 個事件的備份，不能拿來宣稱第 100 個事件的冷讀成績。對照可用的早期、中期與遷移樣本均直接重建物化當前列，不重播 003 格式的日誌。分區及列數見 recoverable-mid-partitions.json；其中 history／commits 仍須隨完整當前世界載入，未藏到首筆點擊或抹去。

## 裁決

**不放行正式採用，也不能把 94 個事件算成結案通過。** 先追查存檔頭和全部分片消失的原因；測試持久化授權／瀏覽器異常中斷，並設獨立可驗證的備援機制，證明最新成功持久提交可被恢復。再決定是否另行授權新一輪正式主測。供後續工程保留「同一份編譯器變更 → 按 ID 持久 → Worker 差異」及無日誌重播的設計證據。四批不同事件組合的描述性提升不等於高三三年性能承諾；冷啟動、準備和玩家可操作是否達努力目標須看上面實測。未解決的依賴是目前引擎仍要完整可讀的邏輯史料、部分數值替換與遊戲回放。下一階段應在相同可信世界下切出正式歷史索引／可懶載用例並量測，不應再改驗證門檻；本批不開始該工作。

[四批明細](../research/phase26test004/comparison.json)・[18 組正式收據](../research/phase26test004/groups.jsonl)・[逐筆](../research/phase26test004/transactions.jsonl.gz)・[UI 採樣](../research/phase26test004/ui-interactions.jsonl.gz)・[配對短測](../research/phase26test004/paired-gate.json)・[列級修補配對](../research/phase26test004/row-paired-gate.json)・[安全測試](../research/phase26test004/native-gate.json)・[冷啟動](../research/phase26test004/cold-reopen.json)・[中期分區](../research/phase26test004/recoverable-mid-partitions.json)・[原始 V3 相容](../research/phase26test004/portable-from003.json)・[最後可恢復備份](../research/phase26test004/checkpoint.json)・[中斷與回讀證據](../research/phase26test004/interruption.json)。
"""
a.out.write_text(out)
