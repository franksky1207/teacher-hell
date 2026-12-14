# 《教師荒謬地獄》｜V5-05：Worker 不必要資料往返優化 成果報告

## 1. 起始與完成 Git SHA

- 儲存庫：`franksky1207/teacher-hell`
- 工作分支：`work/v5-performance-optimization`
- 起始基準 SHA：`94b0b7194d8645a3fe89217d9b1c21f9fff7c0ec`（`origin/main`：`f3eb5727d579693044c0bd35a74e502382bd8ab2`）
- V5-05 程式提交 SHA：**無（未修改正式程式）**
- 實際變更檔案（僅文件）：
  - `docs/V5-05-Worker不必要資料往返優化-成果報告.md`
  - `docs/V5優化規劃.md`

---

## 2. 實際檢查的 Worker 通訊路徑

本次檢查以下 Worker 請求與回覆路徑：

- `web/save-worker-request.js`：`requestSaveWorker()` 之請求送出、回覆驗證（`validSuccess`）、錯誤／逾時／中斷處理。
- `web/progress-worker.js`：`data.summary`、`data.openArchive`、`data.checkViewToken`、`data.view`（`owner.views`、`buildProjection`）、`data.request`（`committedWorldDelta` 與 `worldDelta` 增量回覆）。
- `web/game.js`：`workerRead()`、`projectionRead()`、`notebookData()`（含 V5-03 `notebookDisplayCache`）、`executeProgress()`、`checkOpenView()`。
- `web/notebook-academics.js`：`projectNotebookAcademicsFromStoredWorld()`、`storedAcademicReadingContext()`、`projectStoredAcademicReading()`。

---

## 3. 原有訊息種類與回覆契約

檢查確認現有 Worker 協議已針對大型資料採用精簡傳輸：

1. **日常交易（`data.request`）**：Worker 計算 `committedWorldDelta(proposed, origin)` 後將 `record.payload.world` 設為 `null`，僅回傳 `worldDelta` 與 `baseToken`，主執行緒再以 `applyRecorded` 套用至先前快照，不會每次回傳完整世界。
2. **完成槽開啟（`data.openArchive`）**：Worker 僅回傳 `projectArchivedSlot(payload.world)` 精簡唯讀投影（受 `READ_PROJECTION_LIMIT = 24 MiB` 限制），不傳回 223 MB 世界物件。
3. **唯讀投影（`data.view`）**：Worker 端已由 `owner.views`（24 MiB）快取各頁籤投影；主執行緒端已由 V5-03 `notebookDisplayCache`（6 MiB / 12 筆 LRU）消除同快照重複請求。
4. **前景心跳（`data.checkViewToken`）**：僅於 `projectionWorker` 閒置達 180 秒且筆記本／謝幕開啟時才發送，平常僅用 `storage.inspect` 檢查 token。

---

## 4. 已確認的不必要訊息或 payload

經 3 次隔離 Chromium 實測（記錄每一筆 `Worker.postMessage` 與 `message` 回覆）：

- 在完整場景（開啟筆記本 → 人物頁籤與 A → B → A → 事件日誌首次與重複 → 學業成績首次、切換學生與重複 → 生涯回顧 → 推進 1 時段 → 重開筆記本與事件日誌）中，總計僅發出 **10 次** Worker 訊息，**0 次多餘或重複訊息**：
  - 推進前 6 次（`view:teacher`、`view:people`、`view:events`、`view:academics` 兩位不同學生、`view:career`）皆為各自首次查詢，所有重複切頁與人物 A → B → A 均已命中 V5-03 快取。
  - 推進時 2 次 `request`（日常推進＋自動 P 事件）皆為 `hasDelta: true`（`9,455 bytes` 與 `2,884–3,925 bytes`）。
  - 推進後因 `writesSave` 依法清除 `projectionWorker` 與 `notebookDisplayCache`，重開筆記本與切換事件日誌發出 2 次新查詢（`view:career`、`view:events`），確保不顯示過期資料。
- `view:people` 回覆約 `280 KB`（含 42 位學生、照顧者、18 項關係與公開事件摘要），為 `renderPhase20People` 實際呈現所需欄位，無明顯無用大型欄位。

---

## 5. 修改內容或不修改理由

- **本次未修改任何正式程式碼**。
- 理由：V5-03 已消除同快照下的重複 `data.view` 請求，交易回覆已採用 `worldDelta` 增量傳輸，完成槽已採用 `projectArchivedSlot` 精簡投影；剩餘耗時主要來自 Worker 啟動與 `strictView` 嚴格 V3 讀取／驗證（1.05–1.36 秒）及交易寫入（1.17–1.70 秒），屬 V5-06／V5-09 儲存與開槽範疇，不應在 V5-05 越界修改。

---

## 6. 修改前後請求次數（短程存檔 3 次基準，單位：次）

| 測量項目 | 第一次 | 第二次 | 第三次 | 中位數 | 修改後 |
| --- | ---: | ---: | ---: | ---: | --- |
| Worker 請求總次數 | 10 | 10 | 10 | **10** | 未修改 |
| Worker 回覆總次數 | 10 | 10 | 10 | **10** | 未修改 |
| 多餘／重複 `view` 請求數 | 0 | 0 | 0 | **0** | 未修改 |

---

## 7. 修改前後 payload 大小（`JSON.stringify(reply).length` 估算，單位：bytes）

| 訊息類型 | 第一次 | 第二次 | 第三次 | 說明 |
| --- | ---: | ---: | ---: | --- |
| `view:teacher`（strict） | 1,493 B | 1,493 B | 1,493 B | 教師資料與能力歷程 |
| `view:people`（resident） | 280,102 B | 280,247 B | 280,172 B | 全班學生與照顧者名冊＋關係 |
| `view:events`（resident） | 179 B | 179 B | 179 B | 短程開局事件日誌 |
| `view:academics`（stu1 / stu2） | 3,107 / 3,505 B | 3,107 / 3,506 B | 3,107 / 3,505 B | 個別學生學業投影 |
| `view:career`（resident / post-write strict） | 532 / 528 B | 532 / 528 B | 532 / 528 B | 生涯時間軸投影 |
| `request` #1 / #2（`hasDelta: true`） | 9,455 / 2,884 B | 9,456 / 3,925 B | 9,454 / 3,419 B | 僅傳送 `worldDelta` 增量 |

---

## 8. Worker 計算與傳輸的分段耗時（主執行緒觀測往返時間，單位：ms）

| 訊息類型 | 第一次 | 第二次 | 第三次 | 中位數 | 耗時歸屬 |
| --- | ---: | ---: | ---: | ---: | --- |
| `view:teacher`（首次 `strict`） | 1049.0 ms | 1219.4 ms | 1098.8 ms | **1098.8 ms** | Worker 啟動＋IDB `strictView` 嚴格驗證 |
| `view:people`（`resident`） | 64.1 ms | 75.2 ms | 50.5 ms | **64.1 ms** | 投影計算＋280 KB 結構化複製 |
| `view:events`（`resident`） | 30.3 ms | 26.3 ms | 32.1 ms | **30.3 ms** | 投影計算＋傳輸 |
| `view:academics`（stu1 / stu2） | 6.9 / 6.7 ms | 9.2 / 5.2 ms | 12.8 / 15.6 ms | **9.2 / 6.7 ms** | 投影計算＋傳輸 |
| `view:career`（`resident`） | 38.0 ms | 36.6 ms | 36.1 ms | **36.6 ms** | 投影計算＋傳輸 |
| `request` #1（交易寫入） | 1238.6 ms | 1699.9 ms | 1167.6 ms | **1238.6 ms** | 交易執行＋IDB 寫入與嚴格讀回 |
| `request` #2（自動 P 事件） | 114.2 ms | 137.5 ms | 100.1 ms | **114.2 ms** | 交易執行＋IDB 寫入 |
| `view:career`（推進後 `strict`） | 1156.0 ms | 1358.9 ms | 1187.8 ms | **1187.8 ms** | 新 Worker 啟動＋`strictView` 驗證 |

---

## 9. 端到端原始數據及中位數（完整場景 `tTotalMs`，單位：ms）

| 測量項目 | 第一次 | 第二次 | 第三次 | 中位數 | 修改後 |
| --- | ---: | ---: | ---: | ---: | --- |
| 完整場景端到端耗時（`tTotalMs`） | 4684.7 ms | 5712.3 ms | 4764.6 ms | **4764.6 ms** | 未修改 |

---

## 10. 功能、安全及過期回覆回歸

- 3 次 Chromium 實測均驗證：
  - 所有 10 次 Worker 請求與回覆正確配對，無錯誤或 `alert`。
  - 日常推進後 `projectionWorker` 與 `notebookDisplayCache` 正確失效並重新向 Worker 取得最新資料。
  - 所有 V5-03 既有單元測試、token/authority/STALE 契約與 `npm run check` 維持完整有效。

---

## 11. 是否使用三年完整存檔

- **否**。短程存檔實測已確認無任何多餘 Worker 訊息且 `worldDelta` 機制運作正常；三年大檔的 `tTabEvents`（3.2 s）與 `tTabAcademics`（6.5 s）已知為 Worker 端投影計算而非重複 IPC，依規則不重複匯入或開啟三年完成槽。

---

## 12. 未驗證的限制

- 3 次短程測量僅供確認訊息種類、次數與增量機制，不足以建立正式 P95；三年大檔之 `view:events` 與 `view:people` 實際 `postMessage` 位元組數未於本次重新量測。

---

## 13. 回退方式

- 本次未修改任何正式程式碼（僅新增本報告並更新 `docs/V5優化規劃.md`），無需回退程式。

---

## 14. 最終建議裁決

- **裁決**：**無必要修改**。
- **說明**：系統在 Worker 層已具備 `worldDelta` 增量回傳、`projectArchivedSlot` 完成槽精簡投影與 `owner.views` 快取，加上 V5-03 主執行緒 6 MiB LRU 快取後，代表流程中已無多餘 Worker 訊息；剩餘毫秒／秒級等待主要來自首次 `strictView` 儲存讀取與交易寫入（留待 V5-06／V5-09 處理）。

---

## 15. 三年原件與 Worker 傳輸成本定向補測

1. **測試存檔與隔離環境**：
   - 使用 GitHub 固定原件 `test/fixtures/teacher-hell-natural-complete-seed25025-r18701.v3.json.gz`（`90a5a1f0519530ba4bde738bf73ad0f0afdb0353`、JSON 223,196,151 bytes、SHA-256 `2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41`）。
   - 因既有 V5-04 暫存 profile 已清除，本次重新合法匯入一次至獨立隔離目錄 `/tmp/v5-05-3yr-profile`（耗時 `86,206.3 ms`，Slot 1 顯示「唯讀查閱」），並保留該隔離目錄供後續階段重用；量測僅於 `/tmp/v5-05-3yr-site` 暫存複本加入 `performance.timeOrigin + performance.now()` 計時點，正式倉庫程式碼完全未改。
2. **是否沿用舊 profile**：否（重新合法匯入一次至 `/tmp/v5-05-3yr-profile` 並於同工作階段一次完成全部大型測量）。
3. **Worker 計算與跨執行緒傳輸＋排程分段實測（單次三年完成槽觀察，單位：ms）**：

   | 查詢類型 | `totalRoundtrip` | `mainToWorker` | `workerFence/Setup` | `workerProjection` | `workerPostToMain`（傳輸＋排程） | 端到端操作耗時 |
   | --- | ---: | ---: | ---: | ---: | ---: | ---: |
   | `view:events`（首次） | 273.4 ms | 0.7 ms | 3.2 ms | **224.0 ms** | **10.0 ms** | 530.6 ms |
   | `view:events`（再次切回） | —（0 次請求） | — | — | — | — | **58.0 ms**（命中 V5-03） |
   | `view:people`（首次） | 187.7 ms | 0.1 ms | 2.7 ms | **113.8 ms** | **15.9 ms** | 406.0 ms |
   | `view:people`（A→B→A 共 3 次） | 66.1 / 72.4 / 28.3 ms | 0.3–0.7 ms | 2.2–9.5 ms | 0.0–0.2 ms（`compact`） | **25.7–65.1 ms** | 868.0 ms |
   | `view:academics`（首次，含 C12 動畫重入） | 3738.7 ms | 0.1 ms | 1.5 ms | **3724.6 ms** | **11.3 ms** | 4327.5 ms |
   | `view:academics`（切換學生 `stu2`） | 208.4 ms | 0.3 ms | 4.3 ms | **200.2 ms** | **0.8 ms** | 646.4 ms |
   | `view:career`（首次） | 259.6 ms | 0.4 ms | 5.1 ms | **251.9 ms** | **0.3 ms** | 408.0 ms |

4. **Payload 規模與結構（區分 JSON 字元數、UTF-8 位元組數與 `projectionCost`）**：

   | 投影類型 | `JSON.stringify` 字元數 | UTF-8 位元組數 | Worker `owner.views` `projectionCost` 增量 | 主要內容與欄位檢查 |
   | --- | ---: | ---: | ---: | --- |
   | `view:events` | 636,399 chars | **887,573 B** | ~2.47 MB（JSON 字串總計含 `academic-context`） | `entries(1405)`, `today` — 全數為日誌渲染所需 |
   | `view:people` | 1,138,142 chars | **1,244,810 B** | **~7.86 MB**（10.33 - 2.47 MB） | `people(120)`, `vacancies`, `className`, `season` — 超過 V5-03 6 MiB 預算故安全跳過主執行緒快取，由 Worker `compact` 承接 |
   | `view:academics`（總覽） | 1,305,019 chars | **1,395,485 B** | 未入 `owner.views` | `students(42)`, `terms(6)`, `published`, `transcript`, `qualification`, `ast`, `entrance`, `finalPath` |
   | `view:academics`（單一學生） | 74,567 chars | **80,323 B** | 未入 `owner.views` | 含 `summerDestination` 等個別學生修業與升學資料 |
   | `view:career` | 16,661 chars | **28,641 B** | **~84.8 KB**（10.42 - 10.33 MB） | `stages(6)`, `markers(23)`, `album(42)`, `stage`, `terminal` |

5. **重複查詢與 V5-03 快取命中情況**：
   - `view:events`（887 KB UTF-8）成功命中 V5-03 6 MiB 主執行緒快取，再次切回僅耗 `58.0 ms`（0 次 Worker 請求）。
   - `view:people`（7.86 MB 物件圖）因超過 V5-03 的 6 MiB 安全上限而未在主執行緒快取（符合「容量安全優先於命中率」設計），改由 Worker `owner.views`（`mode: "compact"`）以 `0.0–0.2 ms` 計算＋`25.7–65.1 ms` 傳輸回傳。
6. **有無發現不必要傳輸**：**否**。所有欄位皆為 UI 實際顯示所需；真正的跨執行緒傳輸＋排程僅占 `0.3–65.1 ms`（例如 `view:academics` 3,738.7 ms 中僅 **11.3 ms（0.3%）** 為傳輸＋排程，**3,724.6 ms（99.6%）** 為 Worker 端三年學業重播計算）。
7. **有無修改程式與回歸結果**：**否**（未修改正式程式；沿用既有 `npm run check`、`npm run build` 與 18 項單元測試）。
8. **尚未驗證的限制**：單次三年完成槽觀察，未測試進行中三年存檔之日常交易增量；亦未額外拆解 `workerPostToMainMs` 內部瀏覽器結構化複製與事件迴圈排程。
9. **最終裁決**：**維持 V5-05「無必要修改」**（主要耗時確實在 Worker 計算與儲存驗證，留待 V5-06／V5-09／V5-10）。

