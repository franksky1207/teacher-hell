# V5-09｜IndexedDB 分片讀取、重組、雜湊驗證與寫入效率優化 成果報告

## 1. 版本與環境資訊

- **儲存庫**：`franksky1207/teacher-hell`
- **工作分支**：`work/v5-performance-optimization`
- **執行前 `main` HEAD**：`f3eb5727d579693044c0bd35a74e5e02382bd8ab2`
- **開始基準 HEAD**：`d2b9443fb8a1aefc91f844d355b37b036cecd96a`
- **程式修改提交 SHA**：`b6dc072ab91a4fce59c2618f2da178aa1b90c6c7`
- **正式修改檔案**：[`src/storage/materialized.js`](../src/storage/materialized.js)
- **效能收據**：[`test/performance/v5-09-idb-fragments-timings.json`](../test/performance/v5-09-idb-fragments-timings.json)
- **三年原件與隔離 profile**：重用既有 `/tmp/v5-05-3yr-profile`（`http://127.0.0.1:41739/teacher-hell/` 槽 1，來源 `test/fixtures/teacher-hell-natural-complete-seed25025-r18701.v3.json.gz`，固定提交 `90a5a1f0519530ba4bde738bf73ad0f0afdb0353`，`111,460` 筆分片、`225,246,802` logical bytes，SHA-256 `2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41`）；**未重新匯入 223 MB、未解除唯讀**。

---

## 2. 15.18 秒瓶頸拆解與呼叫鏈分析

追蹤 `web/progress-worker.js` → `src/storage/indexeddb.js` → `src/storage/materialized.js` `readExportSnapshot()` 與 `src/runtime/columns.js` `createPartitionAssembly()`，於修改前在 `/tmp/v5-05-3yr-profile` 實測拆解 `111,460` 筆分片之 `current-export-snapshot`（該次含剖析計時為 `13,499.9 ms`，V5-06 歷史冷測為 `15,180.8 ms`）：

| 子階段 | 實測耗時 (ms) | 占比 | 說明 |
|---|---:|---:|---|
| `idbOpenMs` | 21.8 | 0.2% | `indexedDB.open` 開啟槽資料庫 |
| `idbHeadMs` | 5.5 | 0.0% | `state.get('save')`、`state.get('generation')` 與 `checkHead` |
| `idbBatchReadMs` | 6,173.7 | 45.7% | `110` 批循序呼叫 `pages.getAllKeys`＋`pages.getAll`（每批 `1024` 筆） |
| `hashOnlyMs` | 3,969.8 | 29.4% | `111,460` 次 `verifyFragment`（`encoder.encode`＋`crypto.subtle.digest`＋`BigInt`↔hex 轉換） |
| `appendMs` | 1,708.8 | 12.7% | `111,460` 次 `assembly.append`（`JSON.parse(key)`＋`JSON.parse(body)`＋`Map` 寫入） |
| `finishMs` | 305.4 | 2.3% | `assembly.finish()` 重建世界物件樹 |
| 其餘（`keepSnapshot` `109` 次 ping／排程／GC） | ~1,314.9 | 9.7% | 交易保活輪詢與排程空窗 |

### 關鍵問題

1. **IDB 讀取與 WebCrypto 雜湊完全串行互相空轉**：每批 `1,024` 筆必須等 `getAllKeys`＋`getAll` 完成後，才開始 `HASH_BATCH = 256` 雜湊與 `assembly.append`，期間 IndexedDB 閒置並靠 `keepSnapshot()` 空轉輪詢；等雜湊完成才發下一批 IDB 請求。
2. **每片 `BigInt`↔hex 雙重轉換與重複 `prefix` 配置**：`digest()` 先將 32 bytes 轉 hex 再轉 `BigInt('0x...')`，`verifyFragment()` 又呼叫 `print(hash)` 轉回 64 字元 hex 比對 `r.hash`；且每次皆配置 `encoder.encode(key + '\0')` 與目標 `Uint8Array` 兩塊緩衝區。

---

## 3. 實際修改內容（全部保留完整 SHA-256 與原子契約）

僅修改 [`src/storage/materialized.js`](../src/storage/materialized.js)：

1. **管線化 `readExportSnapshot()` 並將 `EXPORT_READ_BATCH` 調整為 `2048`**：
   - 在單一 `readonly` IndexedDB 交易內，收到第 $N$ 批 `rows.onsuccess` 後**立即**發出第 $N+1$ 批 `pages.getAllKeys`＋`pages.getAll`（維持 `last = ids.at(-1)` 游標與 `ids[at+i] === r.key` 檢查），同時將第 $N$ 批串接至順序 `chain` 執行 `HASH_BATCH = 256` 雜湊驗證與 `assembly.append`。
   - 僅在最後空批抵達後若 `chain` 尚未完成才啟動保活；註：初版管線未限制 `pendingBatches`，原報告「最多僅額外暫存一批」之敘述已於第 7 節安全補修更正為程式碼強制執行之 `EXPORT_MAX_PENDING_BATCHES = 2`（最多 1 批正在驗證＋1 批預讀）。
2. **消除每片 `BigInt` 雙重轉換與 `prefix` 臨時配置**：
   - 新增 `digestBuffer()`、`bytesToHex()`（256 項查表／原生 `toHex()`）、`xorDigest()`（`Uint32Array(8)` 累加器）與 `formatDigest()`。
   - `verifyFragment()` 直接比對 `bytesToHex(new Uint8Array(ab)) === r.hash` 並以 `Uint32Array(8)` 做 256-bit XOR（與原 `BigInt` XOR 逐位元等價），讀取路徑改用單一 `Uint8Array(key.length * 3 + 1 + expectedBytes)` `encodeInto` 同時寫入 `key + '\0' + body`。
   - 寫入路徑 `writeOwned()` 亦改用 `digestBuffer()`＋`bytesToHex()`，免除每片 `BigInt` 建構與 `toString(16)`。
3. **已排除方案**：不跳過 `getAllKeys` 鍵值比對、不跳過或降級 SHA-256、不調高無上限併發批次。

---

## 4. 修改前後效能比較

### A. 三年完成槽實測（`/tmp/v5-05-3yr-profile` 單次隔離觀察，非正式 P95）

| 項目 | V5-06 歷史參考 | V5-09 修改前（含剖析） | V5-09 修改後（無剖析） | 差異（對比 V5-09 修改前 / V5-06） |
|---|---:|---:|---:|---|
| `current-export-snapshot` | 15,180.8 ms | 13,499.9 ms | **9,559.4 ms** | **-3,940.5 ms (-29.2%)** / -5,621.4 ms (-37.0%) |
| `current-strict-readback` | 27,820.5 ms | 31,370.7 ms | 28,495.0 ms | 屬 V5-10 (`H-10-1`) |
| `readOnlyOpenMs`（整體開槽） | 44,034.9 ms | 45,970.7 ms | **39,087.9 ms** | **-6,882.8 ms (-15.0%)** / -4,947.0 ms (-11.2%) |

### B. 寫入路徑分片雜湊微基準（Node 10,000 筆合成片段，`HASH_BATCH=256`）

- 修改前（`BigInt` 轉換＋`prefix` 配置）：`456.0 ms`
- 修改後（`digestBuffer`＋`bytesToHex`）：**`345.9 ms`**（**`-110.1 ms` / `-24.1%`**）
- **未量測限制**：未在瀏覽器重新匯入 223 MB 原件實測完整 `writeOwned()` `readwrite` 原子交易（依規定禁止反覆匯入 223 MB，完整匯入分段留交 **V5-10 `H-10-2`**）。

---

## 5. 安全性與回歸驗收

- `npm run check`：通過（586 個 JS 檔語法正確、286 個 runtime 模組無循環依賴與邊界違規）。
- `npm run build`：通過（3,839 個檔案＋確定性 manifest）。
- 定向單元測試（`node --test test/storage.test.js test/phase26-verified-storage.test.js test/storage-prototype.test.js test/v5-08-retained-academic-read.test.js`）：**36/36 全部通過**（0 失敗、0 略過），完整涵蓋：
  - 分片缺漏／損毀／SHA-256 不符／順序錯誤拒絕；
  - 單一原子交易、失敗回滾、`STALE`、CAS／ABA、generation、三槽隔離與完成槽唯讀；
  - V5-08 `retainAcademic: 'readOnly'` 與 `retainedCheckedAcademicProjection()` 完整保留。

---

## 6. 結論、回退與 V5-10 交接

- **H-09-1 裁決**：**確實改善（分片讀取與雜湊驗證 `-29.2%`／對比 V5-06 `-37.0%`，寫入分片雜湊微基準 `-24.1%`；完整 223 MB 匯入端到端 `readwrite` 實測併入 V5-10 `H-10-2`）**。
- **交接給 V5-10 的明確事實**：開槽剩餘 `39,087.9 ms` 中，`current-strict-readback`（**`28,495.0 ms`**，占 **72.9%**）為絕對主要瓶頸，維持交接 **`H-10-1`**；另 `H-10-2`（86–97 s 匯入）與 `H-10-3`（大型匯出）完整保留。
- **回退方式**：還原 [`src/storage/materialized.js`](../src/storage/materialized.js) 之 V5-09 提交即可無痛恢復原實作。

---

## 7. V5-09 安全補修：管線背壓與 IndexedDB 交易生命週期

1. **原管線無界累積確認**：原 `b6dc072` 之 `readExportSnapshot()` 在 `rows.onsuccess` 內無條件遞迴呼叫 `batch()`，若 IndexedDB 讀取快於 WebCrypto SHA-256 驗證，`entries` 與 `ids` 閉包會在 Promise `chain` 上無界累積；因此第 3 節先前「最多僅額外暫存一批」之敘述不正確，已予更正。
2. **實際風險與修改前呼叫鏈**：`batch()` → `pages.getAllKeys/getAll` → `rows.onsuccess` → `chain.then(HASH_BATCH 驗證 + assembly.append)` → 立即再呼叫 `batch()`，缺少 `pendingBatches` 與在途讀取上限。
3. **補修方案與程式碼強制限額**（[`src/storage/materialized.js`](../src/storage/materialized.js)）：
   - `EXPORT_READ_BATCH = 2048`、`EXPORT_MAX_PENDING_BATCHES = 2`。
   - `maybeReadNext()` 強制檢查 `!failure && !txEnded && !reading && !eof && pendingBatches < EXPORT_MAX_PENDING_BATCHES`：
     - **最多在途 IDB 讀取批次數**：`1`（`reading` 布林鎖）。
     - **最多待驗證批次數**：`2`（1 批正在執行 SHA-256＋`assembly.append`，最多 1 批預讀等待）。
     - **邏輯上界**：最多 `4,096` 片（約 8–10 MB 邏輯 bytes；僅邏輯上界，未另行量測瀏覽器 JS Heap 峰值）。
4. **交易保活與結束方式**：`keepAlive()` 僅在 `!reading` 且（`pendingBatches >= 2` 等待消化，或 `eof` 後等待最後 `chain`／`assembly.finish()`）時，每次最多發出 1 筆 `state.get('generation')` 請求；一旦 `reading` 恢復、`txEnded` 或 `failure` 發生即自動停止，無無限輪詢或微任務風暴。
5. **慢速 SHA-256 延遲注入測試**（[`test/v5-09-export-backpressure.test.js`](../test/v5-09-export-backpressure.test.js)、[`test/performance/v5-09-backpressure-timings.json`](../test/performance/v5-09-backpressure-timings.json)）：
   - 使用執行 IDB 自動提交語意之嚴格 Mock（`pending === 0` 且無新請求即自動提交）與合法 V3 存檔（271 片、`exportReadBatch = 64` 共 5 批），於 `crypto.subtle.digest` 注入每 32 次延遲 `8 ms`。
   - 實測：`maxInFlightReadBatches = 1`、`maxPendingVerifyBatches = 2`、`maxPendingFragments = 128`（`<= 2 * 64`）、`271/271` 片完整驗證通過、未發生交易提早關閉、0 筆未處理 Promise rejection。
6. **故障注入與邊界批次**：`bad-hash`、缺片 `missing-row`、`bad-key` 皆於中間批次正確拋出 `CORRUPT` 且不發布部分 snapshot；`abort` 測試正確拒絕；`0`、整批（`271`）、批加一（`270`）、大於一批（`512`）邊界全數通過。
7. **修改前後效能（三年完成槽 `/tmp/v5-05-3yr-profile` 單次隔離觀察）**：
   - `current-export-snapshot`：V5-09 修改前 `13,499.9 ms`（V5-06 `15,180.8 ms`）→ 補修後 **`9,445.5 ms`**（`-30.0%`／`-37.8%`，不僅無退步且因減少過度暫存略優於無背壓版 `9,559.4 ms`）。
   - `readOnlyOpenMs`：`45,970.7 ms` → **`37,307.8 ms`**（含 `current-strict-readback = 26,814.1 ms`）。
8. **對 V5-08 與回歸測試**：`npm run check`、`npm run build` 及 5 檔共 **39/39** 定向單元測試全部通過（含 V5-08 `retainAcademic: 'readOnly'` 與 `retainedCheckedAcademicProjection()` 3/3 通過）。
9. **未驗證限制與回退**：三年完成槽為單次隔離觀察且僅驗證邏輯上界（未測實際 Chrome JS Heap 峰值）；還原 `src/storage/materialized.js` 與 `test/v5-09-export-backpressure.test.js` 即可回退。
10. **最終安全裁決**：**已完成且確實改善（有界背壓 `<= 2` 批、交易保活與完整 SHA-256 驗證均獲實測證明）**。
