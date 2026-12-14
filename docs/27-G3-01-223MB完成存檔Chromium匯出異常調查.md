# 27-G3-01｜223 MB 完成存檔 Chromium 匯出異常調查

**G3 仍有阻擋。** 223 MB 完成存檔在現行 V5 的原生分片槽匯出時，可重現 Chromium renderer 崩潰。同一 V5 程式從舊 gzip 槽可完整匯出。證據把問題縮到新布局的讀取／匯出路徑，但還不能判定是 OOM，也不能斷言所有環境都會失敗。

調查日期：2026-12-14。測試程式基準為 `ea4124103201b7bc4329d932ef36965d64f56796`；歸檔提交不改動測試基準或任何正式遊戲程式。公開站來源 `gh-pages` 在歸檔前仍為 `a717b518a719916b0be8cad138861a30002d12b2`。

## 1. 歷史成功與前置失敗

樣本是既有的正式三年完成存檔，revision **18701**，完整 V3 JSON **223,196,151 bytes**；原件前後 SHA-256 皆為：

```text
2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41
```

| 階段 | 版本與證據 | 結果 |
| --- | --- | --- |
| 26-B～D 最終驗收 | `746672d1666d32c3ddc68cc846402afd4da20cd5`；[瀏覽器收據](../research/phase26d/browser-final-receipt.json)、[建置對照](../research/phase26d/browser-final-build-provenance.json) | 正式 UI 匯入 **74.787 秒**、完整下載 **69.753 秒**；檔案大小與 SHA-256 相同。這是 26-D 最終建置，不是 B、C、D 三份獨立測量。 |
| 26-E | `2742d5a223084c2d8256702788360de426769faf`；[首輪收據](../research/phase26e/browser-initial-receipt.json)、[重播後收據](../research/phase26e/browser-final-tail-receipt.json)、[建置對照](../research/phase26e/browser-build-provenance.json) | 匯入 **31.223 秒**。正式 UI 匯出至下載檔驗完 **33.469 秒**，Worker **28.622 秒**；另一次重播後匯出 **37.275 秒**。兩份下載檔的完整 JSON 大小與 SHA-256 都相同。 |
| 26-F 補充 | `c1b0e303904079a41d1a534013c3074f2a4a38c2`；[往返收據](../research/phase26f/roundtrip-browser.json) | 首次匯出 **35.069 秒**，另一槽匯出 **33.938 秒**；兩份檔案雜湊相同。只引用該收據的匯出結果。 |
| V5 整合前置 | `029c27563bab5781646aba1cb555b62da822fd6e`，整合時正式程式檔不變；[整合驗收收據](../research/phase26-27-integration/validation-receipt.json)、[原始錯誤節錄](../research/phase27-g3/27-G3-01/preflight-target-crashed.log) | 完成槽匯入、關閉重開及唯讀防護通過。直接呼叫 Worker 與單頁診斷都曾崩潰；本次可歸檔的是單頁 `Target crashed` 原始例外。Node 正式讀驗與可攜編碼輸出長度及 SHA 相同，**不是**瀏覽器下載證據。 |

26-D／E 的 **43 頁、11,257,639 bytes** 是 IndexedDB gzip 的實體資料量；下載的是完整未壓縮 JSON，SHA-256 對的是下載檔，不能混用。歷史收據記載 Linux x86-64、Headless Chromium **151.0.7922.34**、localhost 隔離瀏覽器；無法從歷史收據鎖定當時的 Node／Playwright 套件版或程序資源上限。

## 2. 定向結果與測量

本輪以同一唯讀原件、新建隔離 Chromium profile、同版 Chromium **151.0.7922.34**、Playwright **1.62.0**、Linux 6.18.64／glibc 2.41 比較 26-E 和 V5。診斷機另確認 Node **24.24.0**；正式瀏覽器匯出不是 Node 在執行。測試以固定提交的程式與正式 UI 走 localhost，共用既有靜態素材，再用診斷探針觀察時序。不是公開部署成品或實機廣泛測試。

| 用例 | 原生槽 | 正式結果 |
| --- | --- | --- |
| [26-E](../research/phase27-g3/27-G3-01/paired-26e.json)，`2742d5a2` | gzip，43 頁 | 匯入 **30.799 秒**，匯出 **30.840 秒**。瀏覽器完整下載且大小、SHA 相同；零崩潰。 |
| [V5 預設](../research/phase27-g3/27-G3-01/paired-v5.json)，`ea412410` | `materialized-v5`，**111,460 筆／225,246,802 bytes** 分片內容 | 匯入 **44.478 秒**成功。從正式 UI 匯出記到 **1 次 renderer 崩潰**，未收到 Blob，未取得下載檔；外層診斷上限停測。沒有可報告的成功匯出時間。 |
| [同一 V5、舊布局](../research/phase27-g3/27-G3-01/legacy-control-v5.json)，`ea412410` | 以既有 `legacyPages:true` 建立合法的 gzip 槽，再關閉／重新啟動 Chromium | 正式 UI 匯出 **29.997 秒**。完整下載，大小、SHA 相同；零崩潰。它也更換了啟動狀態，不能當成只改布局的嚴格單變因對照。 |

V5 預設匯出最後可見的 Worker 階段：原生讀取 **4.433 秒** → 分片完整性 **4.539 秒** → 組裝 **1.527 秒** → V3 嚴格驗證 **14.957 秒**。完整讀取約 **25.496 秒**後回報完成，此後沒有 Blob 回覆。配對**匯入**的 Chromium 程序族峰值 RSS 約 **1.80 → 2.88 GB**，峰值 PSS 約 **1.45 → 2.41 GB**。這是匯入階段的資源量測，不能冒充失敗匯出的峰值。失敗匯出只有起始 RSS **1,116,454,912 bytes**，沒有完成時的峰值；同版舊槽匯出另有依程序類型抽樣的 RSS／PSS，類型各自的峰值不可相加。

## 3. 根因判定

- **已確定：** [V5 原生儲存整合](https://github.com/franksky1207/teacher-hell/commit/a02c4ce6) 改變預設匯入的布局。26-E 在 [`indexeddb.js`](https://github.com/franksky1207/teacher-hell/blob/2742d5a223084c2d8256702788360de426769faf/src/storage/indexeddb.js#L101) 讀壓縮頁後解碼；V5 [`materialized.js`](../src/storage/materialized.js) 的新布局會取回分片與鍵、驗雜湊並呼叫 [`columns.js`](../src/runtime/columns.js) 組裝，之後仍做 V3 與 opening 的正式檢查。225,246,802 bytes 不是瀏覽器 RAM 用量，也不是 IndexedDB 的磁碟占用。
- **已排除或不受現有證據支持：** 原件損毀、V3 可攜格式改壞、gzip 全面失效、完成槽唯讀拒絕、CAS／ABA 拒絕，均不符合對照結果。兩版的 `save-export-blob.js`、`save-json-chunks.js`、`save-worker-request.js` 逐檔相同；[`progress-worker.js`](../web/progress-worker.js) 匯出分支回覆的是 Blob，不是整個世界物件。失敗在正常下載介面取得回覆之前，沒有證據指向最後的「另存新檔」。
- **高可信推論：** V5 讀取大量分片、重組物件，到準備 JSON／Blob 回覆的階段，可能讓原始記錄、世界物件和輸出配置的存活時間重疊。同版舊布局成功，支持優先調查新布局這段路徑。不代表共用編碼器本身損壞。
- **未確認：** 失敗當下的 RSS／PSS 峰值、渲染程序的終止原因、是不是 OS 或 Chromium 的記憶體上限，以及精確發生在 Blob 建立還是回傳交界。沒有 OOM／程序終止證據；音訊的 `Broken pipe` 與診斷收尾的 `EPIPE` 不能當根因。也未證明所有瀏覽器或資源配額都受影響。目前不能把問題單獨歸因於 Chromium 版本或測試腳本。

## 4. 最小修復方案與風險

1. 後續另行授權後，優先只修 **V5 原生分片的完整匯出路徑**。先補讀取、驗證、Blob 建立及回覆的階段標記；確認哪些分片、鍵或暫存物件可在進入編碼前釋放，不另建整份 JSON 或把整個世界傳回主頁。
2. 若控管存活時間仍不足，再評估有界的分批讀取或串流。必須維持同一可信快照、完整分片驗證、generation、opening／結局檢查與原有序列化語意；不可因分批讀取混入另一分頁的新修訂，也不可把驗證未完成的結果當成功匯出。
3. 舊 gzip 相容路徑應保留。它可作為候選緩解，但不能替代已存在 V5 原生槽的修復；不可默默切回全部 V5 存檔、不覆寫原槽、不改 V3。診斷工具應逐階段落盤，在 renderer 失聯後停止依賴頁面記憶體查詢。
4. 修後定向重驗同份 r18701 的兩種布局、關閉重開、正式完整下載、另一空槽重匯入、SHA 完全相同和原槽不變，並記錄崩潰前各階段的程序資源。無需重跑三年。

**放行：G3 尚未封版。建議另行授權 27-G3-02 定向修復，不只重做一次相同驗收。** 本提交僅正式歸檔，不執行修復、313 項全面驗收、27-C 或部署。完整索引及重現條件見[證據目錄](../research/phase27-g3/27-G3-01/README.md)。
