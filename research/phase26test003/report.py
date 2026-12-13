"""Render the bounded benchmark report from the three actual runs."""
import argparse,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
def load(n):return json.loads((a.evidence/n).read_text())
d=load('comparison.json');g=d['groups'];runs=d['runs'];last=runs[-1];s=last['sums'];ck=load('checkpoint.json')
v=load('verified-builds.json');ng=load('native-gate.json');old=load('v3-compatibility.json');re=load('reopen.json')
assert len(g)==20 and ck['eventCount']==100 and last['stopReason']=='event-limit' and re['sameHead'] and old['result']=='exact'
def f(x):return '—' if x is None else f'{x:,.1f}'
def tri(v):return ' / '.join(f(z) for z in v)
def percent(x,y):return '—' if not x else f'{(1-y/x)*100:+.1f}%'
out=f"""# 26-TEST-003｜全面增量交易架構與前 20 組效能比較

**完成 100 事件，已在第 20 組停止。** 只在隔離 Chromium；基準 989a3216ec57184e148d75d139d098078e8cb8c4。前兩批原始證據未改動。沒有進入高一下、TEST-004、合併或部署。

## 實際架構

- **準備**：仍由正式編譯器執行 T/G/P、人物、數值、校務及學業。可信基準凍結，寫入草稿只為實際改動建立物件。舊歷史資料列保持不可變，但陣列淺複製和學業投影等正式計算仍有成本，未宣稱所有成本與歷史無關。
- **驗證**：編譯器私有單次憑據核對來源、身分、opening、版本和新增收據。純暖成功交易不重新驗證全世界。最後候選的 commit 索引只在持久提交成功後推進；冷讀建立索引、匯入、舊式回溯和特殊邊界另處理。
- **持久化**：隔離 IDB 以基礎快照＋原子追加、雜湊相連的變更日誌保存。CAS 在同一個原生 readwrite 交易比對槽位、版本／世代及尾端，再寫入 delta 和 head。保留每筆相依交易原有的持久存檔點；不把昂貴寫入放背景後提早回覆。冷讀才重建並嚴格驗證完整 V3 和雜湊鏈。
- **Worker/UI**：回傳差異及 base token，玩家畫面按可信版本套用差異，無須傳輸整份世界。原場景及 AVG 的 DOM 呈現仍走既有元件，不宣稱全面改寫渲染器。
- **計量**：寫入 bytes 是實際送進 IDB 的 delta JSON body（UTF-8），不含 metadata、實體資料庫寫入放大及壓縮，不當作實體磁碟容量。Worker 是整體區間，不加總其內部階段。前兩批沒有同口徑的寫入 bytes 時標示未量測。過往的完整世界形狀複製探針可包含省掉舊 ledger 的草稿，不假定每次都複製逐筆歷史。正常遊戲依賴的歷史查詢沒有為了速度而取消。

## 可靠性與版本

- Node **5/5**；Chromium 原生安全 **{sum(x['ok'] for x in ng['checks'])}/{len(ng['checks'])}**：新生涯、三筆真實命令及完整 V3 與原嚴格路徑等價、連續提交、同一操作重送及不符重送、過期拒絕、IDB 中止、其他連線覆蓋、冷重建與損毀拒絕。
- 正式 UI 短程 {v['uiGate']['transactions']} 筆成功交易先證明抽選、開始、確認與結算、持久化、人物／教師結果和重開正常；差異寫入 {v['uiGate']['deltaWrites']}、差異回傳 {v['uiGate']['deltaReplies']}。無全世界提案重驗、無每筆完整 V3 持久化。
- 學業引擎測到不可變舊歷史 Proxy 凍結衝突，先修復為沿用真正的舊資料列，定向通過後才開跑。v1 發現 Worker 憑據可能保留整串舊世界，在 rev {v['v1']['revision']} 停下回讀，v2 改用單次弱參照。v2 檢查到查重仍線性掃舊 commits，於 rev {v['v2']['revision']} 停下回讀，v3 以提交後索引解決。兩次都是同一原生槽、同一生涯，沒有重開、跳日期或補造歷史。逐筆及小組明列版本，分布另按候選切開。差異回覆不帶整個世界，因此舊史筆數以對應 revision 的驗證探針所量測的前綴加末段重建，並核對最後匯出的正式筆數。
- TEST-002 的實際既有 V3（{old['bytes']:,} bytes）經新原生儲存匯入隔離槽 2，重開再匯出**逐位元相同**；來源 SHA-256 {old['sha256']}。
- 最終暫停在 {ck['date']}，rev/gen {ck['revision']}/{ck['generation']}，{ck['history']:,} history、{ck['commits']:,} commits。原版回讀與新 Chromium 程序重開均通過，未新增交易。正式 V3 {ck['bytes']:,} bytes，SHA-256 {ck['sha256']}。存檔本體不進 Git。
- 003 正式操作 {last['operations']:,} 筆，變更寫入 {s['deltaWrite']:,} 筆、差異回傳 {s['deltaWire']:,} 筆、完整交易回傳 {s['fullWire']} 次、整份 V3 持久序列化 {s['v3Persist']} 次、暖交易完整驗證 {last['strictWarm']} 筆；另有 {s['academicReplay']} 筆學業資料回放。瀏覽器例外／崩潰／失敗 Worker 各 {last['pageErrors']}/{last['crashes']}/{last['failures']}。

## 每五事件三方比較

三批均為正常難度、數學科、2026 暑輔開局；實際事件組合不同，並非相同種子的逐事件 A/B。所有三聯值順序 001 / 002 / 003，時間 ms，共享抽選按事件分攤；完整驗證、複製和序列化計實際次數。001 不具同口徑點擊至可操作紀錄。原始 JSON 收據保留變更寫入量、額外讀取、完整寫入、日期、各組最慢交易各階段等。

|組|讀取|準備|驗證封裝|持久化|Worker|畫面首響 P95|可操作 P95|完整驗證|世界複製|全 V3 持久化|003 寫入 KiB／事件|003 對 002 Worker 改善|
|---:|---|---|---|---|---|---|---|---|---|---|---:|---:|
"""
for item in g:
 rr=item['series']; y=rr[-1]
 fields=[tri([x['average'][k] for x in rr]) for k in ('readMs','prepareMs','validateMs','saveMs','replyMs')]
 fields+=[tri([x[k].get('p95') for x in rr]) for k in ('paint','ui')]
 fields+=[tri([x['sums'][k] for x in rr]) for k in ('fullCheck','cloneWorld','v3Persist')]
 fields.extend([f(y['average']['persistPayloadBytes']/1024) if y['average']['persistPayloadBytes'] is not None else '—',percent(rr[1]['average']['replyMs'],y['average']['replyMs'])])
 out+='| '+str(item['group'])+' | '+' | '.join(fields)+' |\n'
out+="\n|組|001 日期與事件|002 日期與事件|003 日期與事件| rev/gen；history/commits（001／002／003）|003 版本與最慢 Worker、UI >1 秒|\n|---:|---|---|---|---|---|\n"
for item in g:
 rr=item['series'];y=rr[-1]
 def info(x):return '～'.join(w[5:] for w in x['dates'])+' '+ '、'.join(x['events'])
 def head(x):
  t=x['head'];k=t['commits'] if t['commits'] is not None else '—'
  return f"{t['revision']}/{t['generation']}；{t['history']}/{k}"
 slow=y['slowest']
 out+=f"| {item['group']} | "+" | ".join(info(x) for x in rr)+f" | {' ／ '.join(head(x) for x in rr)} | {', '.join(x[-2:] for x in y['builds'])}；{slow['type']} {f(slow['replyMs'])} ms；{len(y['overSecond'])} 次 |\n"
out+="\n## 分布、版本及歷史規模\n\n|指標|筆數|P50|P95|P99|最大（ms）|\n|---|---:|---:|---:|---:|---:|\n"
def line(title,x):return '| '+title+' | '+str(x['n'])+' | '+' | '.join(f(x.get(k)) for k in ('p50','p95','p99','max'))+' |\n'
for i,x in enumerate(runs):
 for label,k in [('讀取','readMs'),('準備','prepareMs'),('驗證','validateMs'),('持久存檔','saveMs'),('Worker','replyMs')]:out+=line(f'00{i+1} {label}',x['metrics'][k])
 for label,k in [('首次畫面代理','paint'),('實際點擊至可操作取樣','ui'),('單筆校務點擊至可操作','uiSchool')]:out+=line(f'00{i+1} {label}',x[k])
for k,x in last['builds'].items():out+=line(k+' Worker',x['reply'])
out+="\n|操作與舊史筆數區間|三批筆數|Worker P95 ms|準備 P50 ms|持久存檔 P50 ms|\n|---|---:|---|---|---|\n"
for w in d['windows']:
 if w['type'] not in ('school-action','tg-career-draw','tg-career-confirm','p-page'):continue
 b=w['priorStart'];q=w['series'];out+=f"| {w['type']} {b:,}–{b+499:,} | "+' / '.join(str(x['replyMs']['n']) for x in q)+" | "+" | ".join(tri([x[k][m] for x in q]) for k,m in [('replyMs','p95'),('prepareMs','p50'),('saveMs','p50')])+" |\n"
out+="\n瀏覽器程序群記憶體（最後一次連續執行，不混入不同版本的取樣）：\n\n"
for i,x in enumerate(runs):
 pss=x['memoryMiB']['pss'];rss=x['memoryMiB']['rss']
 out+=f"- 00{i+1}：RSS P50／峰值 {f(rss.get('p50'))}／{f(rss.get('max'))} MiB；PSS P50／峰值 {f(pss.get('p50'))}／{f(pss.get('max'))} MiB。\n"
out+="\n這是測試程序、瀏覽器資源快取及探針一起的占用，不等於單一世界物件，不據此宣稱全無洩漏。\n"
out+="\n**003 實測超過 1 秒的 UI：**\n"
for x in last['outliers']:out+=f"- {x['date']} {x['label']}，{f(x['ms'])} ms，共 {len(x['cmds'])} 筆合法操作（{'、'.join(x['cmds'])}）。\n"
if not last['outliers']:out+="- 無已配對的 UI 觀測超過 1 秒。\n"
out+="""
## 採用建議與限制

工作分支上可保留隔離候選，不建議只憑這 100 件測試正式遷移玩家資料。基礎快照＋變更日誌讓正常存檔不再與整份 V3 等義；代價是日誌逐步長大，重新驗證集中在冷啟動／匯入，尚未有可直接放行的高三、跨學期、完整多槽配額或長期記憶體證據。也不能把相近歷史量的非同生涯觀察當成同一份存檔的嚴格效能因果對照。沒有自動開啟下一批。

[三方明細](../research/phase26test003/comparison.json)・[20 組](../research/phase26test003/groups.jsonl)・[逐筆交易](../research/phase26test003/transactions.jsonl.gz)・[UI 採樣](../research/phase26test003/ui-interactions.jsonl.gz)・[原生安全](../research/phase26test003/native-gate.json)・[版本／短程](../research/phase26test003/verified-builds.json)・[舊 V3 相容](../research/phase26test003/v3-compatibility.json)・[正式暫停點](../research/phase26test003/checkpoint.json)・[新程序重開](../research/phase26test003/reopen.json)。
"""
native_path=a.evidence/'journal-attribution.json'
if native_path.exists():
 q=load('journal-attribution.json');picks=q['largestFields'][:4];top=sum(i['bytes'] for i in picks)
 firstRead=sum(x['ms'] for x in re['coldRestore'] if x['stage']=='journal-native-read')
 out+=f'''
## 冷讀與資料放大：正式採用前的阻擋

關閉後新 Chromium 程序重開同一份第 100 事件存檔，**沒有任何寫入**。原生日誌實讀 **{q['bodyBytes']:,} bytes**，約為完整可攜 V3（{ck['bytes']:,} bytes）的 **{q['bodyBytes']/ck['bytes']:.1f} 倍**；這是未壓縮的日誌內容，不是磁碟實佔。此次整體冷讀到正式世界可用為 **{re['coldInputReadMs']/1000:.2f} 秒**（其中 IDB 取回 {firstRead/1000:.2f} 秒）。正常操作較快並不代表已解決冷載入。

以同一份日誌只讀拆算，以下四條「整個陣列重設」路徑共 {top:,} bytes，占差異 body 約 **{100*top/q['deltaBytes']:.1f}%**：

| 已量測路徑 | 次數 | 累積 bytes |
|---|---:|---:|
'''
 for row in picks:out+=f"| {row['path']} | {row['count']} | {row['bytes']:,} |\n"
 out+='''
因此不是歷史或 commits 逐筆追加本身占主要容量，而是現在的差異編碼遇到事件、facts、effects、stages 陣列長度改變時，仍重送舊陣列。候選**不應正式整合**：先以實體 ID／順序索引只寫新增或變更列，再設可回復的有界基礎點壓實，驗證冷讀與配額。這批只提交定位證據，不自行實作下一階段。

[只讀歸因收據](../research/phase26test003/journal-attribution.json)及[重現工具](../research/phase26test003/inspect-journal.py)不包含玩家資料。
'''
a.out.write_text(out)
