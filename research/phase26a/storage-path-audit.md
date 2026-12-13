# 26-A 既有儲存路徑查核與短流程測量

以下標號對照受測程式；不等同 223 MB 自然封存資料。大型完成槽不可透過進度交易測試寫入，也不可由這組小樣本外推延遲。

## 現行流程：重工與必要防線

| 情境 | 已核對的執行路徑 | 實際重工／已存在的保護 |
|---|---|---|
| 三槽選單 | `web/game.js:392–407` 按 1、2、3 順序等各槽摘要；`web/progress-worker.js:36,83,90–93` 先建 session、拷貝快照才形式化摘要 | 占用的大檔槽走完整讀取；其他兩槽並不自動需讀一份大檔。空槽也要開 Worker / DB。沒有把整個 parsed world 回傳給摘要使用者。 |
| Worker 存活 | `web/game.js:710–723` 每次 request 建新模組 Worker；`web/save-worker-request.js:25–69` 一次 request、收結果即 terminate；`web/progress-worker.js:95–96` close adapter | 模組載入、開 DB、解壓、解析、驗證及拷貝，會因 read request 重複。20 秒提示只告知仍處理，不等於超時或自動重試。端到端減去同一頁熱 native adapter 的差額不可全部歸為 Worker IPC。 |
| IndexedDB 讀取 | `src/storage/indexeddb.js:72–81` 在一個 readonly transaction 讀 head + getAll pages，計算 gzip 頁 digest、解碼，再 `restoreSave(text)`，驗證 metadata token 與 world 相符 | 目前不是分頁選讀，但 full read 同一 transaction 得到實體一致快照。邏輯 v3 與實體 v2/gzip 不同；每槽各有 IDB，保留 generation 防 ABA。 |
| Metadata | `src/storage/indexeddb.js:84–94` 從 state 讀取、驗證 token 摘要；`src/storage/session.js:44,74–77,94,114–121` 已用於競爭、重試、復原 | `inspect` 未驗證內容，不能當作可信 full read，也不應因 summary 使用它就失去既有損毀提示或覆蓋確認保護。 |
| 一般更新 | `session.js:66–89` 檢查顯示 token、`inspect`、解析／驗證世界後交易，`transactions.js:787–789` 前後 restoreWorldState，`format.js:68` createSave，`indexeddb.js:96–115` write 又 restoreSave + stringify + gzip，再同一 write tx 查 token / generation、清寫頁並改 head；`progress-worker.js:83–94` 最後 snapshot + 預設 world 回傳 | 舊 token 仍拒絕；相同伺服器／Worker 確認遺失後，正式重送可作重複確認但不重寫磁碟。初期 CPU/heap 優先聚焦相同資料的原封驗證、拷貝與傳輸，不要挪掉未驗證 draft 或 transaction CAS。 |
| 匯入 | `game.js:1275` 先審查 Worker、人工確認，再匯入 Worker、最後刷新三槽。每支 Worker 先 session full read；`session.js:103–106` 本身又讀當下目標；檔案各處理 Blob.text + restore；寫入又走 `indexeddb.js:98–99` 的 restore + detached copy + stringify | 空槽的兩次目標讀每個只看空 head/page；占用槽的兩次請求共四個 full target reads（不含刷新），正式入料則有審查、確認、寫入共三條 restore 路徑。可考慮在明確審查物件 + token 所有權內減少同一份重工，不得分享跨槽已驗證標記或假設 File 不會被換。 |
| 匯出 | `session.js:101` 呼叫 encodeSave，`format.js:76–78` 重新 checkedSave 後 stringify；`progress-worker.js:80` 回 Blob；`game.js:1274` 建 object URL 後下載 | 不以大 parsed world 回傳匯出；JSON 一方面由 IDB read 剛解析合法快照，另一方面由 encodeSave 再合法性驗證並重生。若後續重用已驗證原文，須證明對應同一版 token，跨更新、錯版、損毀不可出現不一致下載。 |
| 筆記本／歷史／紀念冊／謝幕 | `game.js:725–731` 依 token 與 view/student/term 記憶並共用 promise；`game.js:503–504` 換快照清 cache。Worker cache miss 完整讀 + snapshot，再產生局部 projection（`progress-worker.js:83–89`）。`phase20-journal.js:23–67` 先全局投影／索引；末端使用者篩選和頁次才切清單（:88–92）。完成槽部分投影呼叫 `summerState`（`summer.js:9–33`）重播正規 summer section，同一 section 已於 load 驗過。 | 不是每次重開同一頁必重讀；同 token cache hit 可免 Worker/IDB。謝幕重播資料內容與實際畫面素材、動畫時間分開量測。只有量測證據能判定要不要做日誌投影索引；先移開 full snapshot、重複 load。 |
| 記憶體 | `indexeddb.js:8–10` 壓縮頁 Blob.arrayBuffer 後 digest，解壓每片經 TextDecoder 累積 `parts` 再 `join`（:43–53）；`session.js:24–27,49` snapshot 分別 structuredClone 世界與開局，`format.js:58–68` 保存中的 object 入料再驗又 clone。 | 可出現壓縮頁、完整原文、parsed world、world/opening clones 暫時重疊，是生命週期已確認；精確瀏覽器峰值要看實測，不用 JSON 大小乘複本數當 RSS。Worker 預設回 world（不回 opening），摘要／查閱回的是小投影但先複製兩份。 |

## 受測短流程

- 原樣本：第 25 批合法短前綴 1,345,494 bytes，SHA-256 `df59e3d6af0800d84d08108073af2bd6c1314fa2c0656c26194a75d77d576d4c`；唯讀。
- 前置：同一短前綴、2026-07-22 p1，以正式來源完成待決 T/G 的確認與閱讀完畢，不改時鐘、對象或分數；得到可正常主持之 `finish-slot`，原 payload revision 68。
- 三次獨立 Playwright Chromium 151.0.7922.34 contexts、loopback 伺服器、正式 `progress-worker.js`、原生 IndexedDB。每個 context 重複測量同一合法進行中單時段（不能類推為三年後），未載任何真玩家 profile。沒有測 UI 開啟／渲染或瀏覽器程序記憶體。
- 三次提交 revision、generation 各 +1；重送不增加 generation；不同 operation 但舊 token 拒絕 `STALE`；再開一支 Worker 讀得已提交 token 且正式匯出 JSON 經還原通過。
- 完整原始值及每輪資料見 `small-receipt.json`。量測結果不要混入大型完成槽時間。

| 項目 | 中位（min–max）毫秒 |
|---|---:|
| 新環境空槽摘要（冷啟動一次） | 471.4（456.6–559.2） |
| 匯入事前審查 | 650.2（597.9–705.8） |
| 空槽匯入正式提交 | 936.1（809.8–973.9） |
| 既有槽摘要（交易前） | 705.6（583.6–706.9） |
| 合法 `finish-slot` 含儲存與 Worker 完整回傳 | 1090.7（1051.3–1466.4） |
| 歷史 Worker 投影 | 755.9（723.3–853.8） |
| 匯出 Worker 回 Blob | 703.3（697.4–714.7） |
| Blob.text（獨立） | 11.0（10.4–16.8） |
| adapter inspect metadata（第一次開連線） | 4.1（3.0–5.4） |
| adapter full read（同連線） | 90.7（80.8–133.2） |
| 原生 IndexedDB open | 0.6（0.5–0.9） |
| 原生讀 head + pages 同一 transaction | 1.6（1.1–1.9） |
| adapter gzip unpack 含 digest | 9.6（8.5–10.7） |
| adapter gzip pack 含 digest | 33.5（30.4–40.3） |

寫後 1,375,244 bytes gzip 為 254,813 bytes、1 片。預設 Worker 回覆 `world` 再做 JSON 序列化為 888,042 bytes；是 **JSON 等效容量**，未量原生 structured-clone wire size。空讀並非快速頁面的唯一決定因素：冷 Worker 讀空槽已約 0.47 s，故只看純 IndexedDB 或 gzip 對小樣本不完整。

## 合併施工的路徑建議

1. 先簡化 slot summaries，保留獨立可信邏輯來源。可使用同一 CAS 寫入的版本化小摘要＋明確「未查實體內容」的狀態；舊摘要缺件、版本變更、checksum 錯、資料不完整要走可見的回退／復原。把真正讀入遊戲的完整驗證留在 trust boundary；不可把 preview/metadata 說成 v3 已讀取。單次批次摘要或受控併發，避免三份大型有效世界同時在 RAM。
2. Worker 的 session 加 revision/slot 所有權內的小型 read-only projection，避免 summary/view 一律 clone 兩份世界；驗證所有隔離、防變造、第一筆、復原及跨頁更新案例；Worker 必須仍能安全中止或復原。現有同 token 快取可沿用。
3. 若大型結果同樣證實重複 validate/serialize 費時，對 immutable 已驗 v3 建可撤銷單一擁有者，不新增「外部資料已可信」捷徑。審查→明確確認→CAS 不可合併成未審查的寫入。輸出 JSON 格式、完整條目、同 SHA 文件驗收。
4. 先保留 gzip codec、256 KiB、逐槽 DB 和完整性 digest；不要在沒有大型同條件量測前重設 chunk size 或引進 v4。記憶體有實測壓力後才測流式摘要、避免巨大鏡像字串、壓縮飽和的實益。等待提示可按已知階段（讀校驗、驗證、寫入）作非百分比的進度；無確認不說已寫、停止等待不說回滾。
5. 附帶測試：相同遊戲版本和相同原檔，每項主路徑至少 3 次、分冷／熱及 UI 可操作時間；一槽大檔和三槽都有大檔記憶體策略要分開；同源 Worker 掛起、兩分頁 CAS generation/ABA、確定寫入與未知結果、checksum/skips、晚到舊 Worker、readonly、匯出 SHA、回退／恢復／刪除、錯版與損毀等全過後，才接受速度提升。
