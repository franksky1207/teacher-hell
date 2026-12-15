# 《教師荒謬地獄》｜CV5-NEXT-01-A 歷史盤點與最終瓶頸診斷報告

> 階段：CV5-NEXT-01-A（三年大型存檔效能歷史盤點、最新診斷與施工價值裁決）
> 實際執行 Agent：**Antigravity**（沿用 Codex 專項文件命名規則）
> 工作分支：`work/v5-performance-optimization`
> 開工 SHA：`332d3ca3811a2ef3a45bd98c6a14b5a0c8f16059`
> 原始診斷收據：`test/performance/codex-v5-next-01-a-diagnostics.json`
> 研究工具：`research/codex-v5-next-01/profile_v3_readback.mjs`、`research/codex-v5-next-01/measure_3yr_open.py`
> **本階段未修改任何正式 `src/`、`web/` 或儲存引擎程式碼。**

---

## 1. 開工 SHA 與工作界線

- 開工時遠端 `origin/work/v5-performance-optimization` 與本地 HEAD 均為 `332d3ca3811a2ef3a45bd98c6a14b5a0c8f16059`；`origin/main` 為 `f3eb5727d579693044c0bd35a74e502382bd8ab2`；`origin/gh-pages` 為 `a717b518a719916b0be8cad138861a30002d12b2`。
- 已確認 V5-01～10 原正式成果、Codex `src/runtime/tg-draw.js` 局部最佳化、CV5-NEXT-02 保留之 `CAND-A2` 及 CV5-NEXT-03 人物展示優化皆完整保留。

## 2. 已查閱歷史文件

- `docs/V5優化規劃.md`
- `docs/CODEX-V5-獨立效能優化研究與實測報告.md`
- `docs/V5-01-UI重複計算與渲染優化-成果報告.md` ～ `docs/V5-10-大型V3還原與匯入匯出最終優化-成果報告.md`（含 V5-06、V5-08、V5-09、V5-10 核心報告）
- `test/performance/v5-06-opening-timings.json`、`v5-08-projection-cache-timings.json`、`v5-09-idb-fragments-timings.json`、`v5-09-backpressure-timings.json`、`v5-10-large-save-timings.json`、`v5-10-final-verification.json`

## 3. 過去所有保留／撤回方案總表

| 方案 ID／來源 | 原始瓶頸 | 修改位置 | 量測負載 | 原始結果（單次隔離觀察為主） | 安全結果 | 最終裁決 | 現行狀態 | 再試必要性 |
|---|---|---|---|---|---|---|---|---|
| **V5-01**（人物／筆記本 UI） | 重複 `notebookData()` 與整頁人物 DOM 重建 | `web/game.js`、`web/phase20-people.js` | 短程＋3 年完成槽 Chromium | 3 年人物連點 `-20.7%`；短程整套筆記本 5081.8→5472.8 ms | 通過 | 保留 | 存在 | 不需重做 |
| **V5-02**（初始化盤點） | 冷啟動是否提前初始化面板／音訊 | 未改碼 | 3 年＋短程 Chromium | 次要面板已延後；41 s 開槽在儲存／驗證 | 通過 | 不改碼結案 | 存在 | 不需重做 |
| **V5-03**（唯讀投影快取） | 重複 Worker `view` 請求與無上限 LRU | `web/save-reading-session.js` | 短程＋3 年完成槽 | Worker `view` 13→4 次（`-69.2%`）；補上 6 MiB／12 筆真 LRU | 通過（補修後） | 保留 | 存在 | 不可直接調大 6 MiB |
| **V5-04**（UI 長工作） | 1,405 事件／名冊是否需分批 | 未改碼 | 3 年完成槽 | UI 最長 74 ms；立繪 115–186 ms 列觀察 | 通過 | 不改碼結案 | 存在 | 不需重做 |
| **V5-05**（Worker 往返） | 跨執行緒傳輸是否為數秒瓶頸 | 未改碼 | 3 年完成槽 | 跨執行緒傳輸 0.3–65.1 ms，非主要瓶頸 | 通過 | 不改碼結案 | 存在 | 不需重做 |
| **V5-06**（開槽拆解） | 完成槽 41～44 s 開啟原因 | 未改碼 | 3 年完成槽（`v5-06`） | 97.65% 位於 `current-export-snapshot`（15.18 s）＋ `current-strict-readback`（27.82 s） | 通過 | 轉交 08/09/10 | 存在 | — |
| **V5-08 `H-08-1`**（唯讀學業重用） | 首次開啟學業／生涯重播 3 年歷史 3.3 s | `src/runtime/academics.js`、`src/storage/{format,materialized,indexeddb}.js`、`web/notebook-academics.js` | 3 年完成槽 Chromium | 首次學業 4129.6→502.4 ms（`-87.8%`）；首次生涯 3528.2→253.3 ms（`-92.8%`） | 通過（`readOnlyProjections` 隔離） | 保留 | 存在 | 不需重做 |
| **V5-08 凍結 223 MB 方案** | 若對唯讀 223 MB `world` 遞迴 `Object.freeze` | V5-08 評估後排除 | 3 年完成槽評估 | 開槽增加 ~9.5 s | 不適用 | **拒絕** | 未採用 | **已證實不可行** |
| **V5-09 `H-09-1`**（IDB 管線＋消除 BigInt） | 111,460 片 IDB 與 SHA-256 串行空轉 | `src/storage/materialized.js` | 3 年完成槽＋Node | `current-export-snapshot` 13.50 s／15.18 s → 9.45 s（有界背壓 `<=2` 批） | 通過（補修背壓後） | 保留 | 存在 | 不得取消背壓或跳 hash |
| **V5-09 無界預讀初版** | `rows.onsuccess` 無上限遞迴呼叫 `batch()` | `src/storage/materialized.js` | 慢速 SHA-256 審查 | 有潛在記憶體無界累積風險 | 風險（已補修） | **已補修取代** | 已修正 | **禁止回退無界預讀** |
| **V5-10 `H-10-1`**（3 個驗證器 CPU 熱點） | `aftercareAdoption` 線性掃描、`academicSupport` 重算、`validateStoryHistory` O(N²) | `src/runtime/aftercare-calendar.js`、`src/runtime/academics.js`、`src/runtime/story.js` | 3 年完成槽 Chromium＋Node | Node `validateWorldState` 21.49→12.83 s（`-40.3%`）；Chromium `current-strict-readback` 26.81→19.26 s（`-28.2%`）；開槽 37.31→30.73 s | 通過（19/19＋67/67） | 保留 | 存在 | 不需重做 |
| **Codex `tg-draw.js`（B）＋大檔試測** | 抽選展平複製；Node 測 `restoreOwnedText` | `src/runtime/tg-draw.js` | Node 223 MB 嚴格還原 | Node `restoreOwnedText` 11.16 s（固定版）／10.87 s（AB）；**最終 B 未建立大檔 Chromium 配對** | 通過 | 保留 `tg-draw.js` | 存在 | — |

## 4. 主要歷史效能數據與來源

- V5-06 冷測完成槽開啟：`44,034.9 ms`（`current-export-snapshot` `15,180.8 ms`＋`current-strict-readback` `27,820.5 ms`）。
- V5-09 補修後完成槽開啟：`37,307.8 ms`（`current-export-snapshot` `9,445.5 ms`＋`current-strict-readback` `26,814.1 ms`）。
- V5-10 完成槽開啟：`30,731.4 ms`（`current-export-snapshot` `9,540.7 ms`＋`current-strict-readback` `19,255.7 ms`），3 年 gzip 匯入 `70,419.9 ms`（歷史 V5-04/05 為 `97.0 s`／`86.2 s`）。

## 5. 最新版本（`332d3ca3`）有效量測

1. **Node `restoreOwnedText` 嚴格還原剖析**（`research/codex-v5-next-01/profile_v3_readback.mjs`，Node `v22.23.5`，`--max-old-space-size=5500`，59,040 筆 `history`／18,701 筆 `commits`）：
   - `gunzip_utf8_ms`：`8,449.79 ms`（僅測試腳本解壓原件）
   - `restore_owned_text_readonly_ms`：**`25,123.44 ms`**
     - `json_parse_ms`：`2,571.38 ms`（10.2%）
     - `validate_world_ms`：**`14,576.42 ms`**（58.0%）
     - `validate_opening_ms`：**`7,295.94 ms`**（29.0%，`opening` 含 51,938 筆 `history`／16,396 筆 `commits`）
     - `pair_and_envelope_ms`：`679.70 ms`（2.7%）
     - `save_token_ms`：`0.09 ms`
2. **Chromium 完成槽唯讀開啟**（`research/codex-v5-next-01/measure_3yr_open.py`，重用 `/tmp/v5-05-3yr-profile`，`Chrome 159.0.8154.6`，單次隔離觀察）：
   - `cold_start_ms`：`4,038.59 ms`
   - `t1_slots_menu_ms`：`2,075.63 ms`
   - `t3_readonly_open_ms`：**`38,404.52 ms`**（`errors: []`、`heap_bytes: 15,616,988`）
   > 註：不同 Chromium 主版本（158 vs 159）與 VM 負載下單次實測有波動（V5-10 為 `30.73 s`，本次為 `38.40 s`），不可將 Node `25.12 s` 與 Chromium `38.40 s` 直接相減。

## 6. 完成槽與進行中存檔的頻率及成本區分

| 存檔類型 | 讀取路徑（`web/game.js` + `src/storage/materialized.js`） | 共用成本 | 差異成本 | 實測與頻率 |
|---|---|---|---|---|
| **高一初期一般存檔** | `workerRead({transactionLease:true})` → `read(slot, {transactionSource:true})` | `restoreMaterializedV3`（`world`＋`opening`） | `readPhysicalHead({all:true})`＋`primeCommitIndex` | 歷史資料極少，毫秒級 |
| **高二／高三進行中存檔** | 同上（`readOnly === false`） | **共用** `validateWorldState(world)`＋`validateWorldState(opening)`＋`withCheckedAcademicHistory` | 需額外 `primeCommitIndex` 與 `sealStoredTransactionDraft` | **缺少合法高二／高三檢查點，未實測秒數** |
| **三年唯讀完成槽** | `projectionRead({openArchive:true})` → `read(slot, {readView:true, exportRead:true})` | 同上嚴格驗證 | `readExportSnapshot()` 有界背壓（`~9.5 s`）＋ `projectArchivedSlot()`（~54 ms） | 約 `30.7～38.4 s`；僅封存回顧開啟時發生（低頻） |
| **完成槽內頁籤切換** | `projectionRead({view})` ＋ `notebookDisplayCache`（6 MiB）＋ Worker `owner.views`（24 MiB） | 無（免重開槽） | V5-08 已消除學業 3.3 s 重播 | 數十至數百 ms（已優化） |

## 7. 原件完整性驗證

- 檔案：`test/fixtures/teacher-hell-natural-complete-seed25025-r18701.v3.json.gz`
- 實測 gzip 大小：`11,357,687 bytes`（吻合）
- 實測解壓 JSON 大小：`223,196,151 bytes`（吻合）
- 實測解壓 JSON SHA-256：`2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41`（吻合）
- 原件未修改，僅唯讀檢驗並重用既有隔離 `/tmp/v5-05-3yr-profile`。

## 8. 最新完整載入呼叫鏈

`load(1)`（`web/game.js:508`）→ `slotMenuSummary(1)` → 判斷 `readOnly` → `projectionRead({slot:1, token, openArchive:true})` → `web/progress-worker.js:83` `storage.read(1, {readView:true, exportRead:true})` → `readExportSnapshot()`（111,460 片 IDB 讀取＋SHA-256＋`assemble`）→ `restoreMaterializedV3(values, {transactionSource:false, retainAcademic:'readOnly'})` → `checkedSave()` → `validateWorldState(world)`（14.58 s）＋ `validateWorldState(opening)`（7.30 s）＋ pair prefix 核對 → `saveToken`＋`registerWorld` → `projectArchivedSlot` → 主執行緒 `showGame()`。

## 9. 真正 CPU／I/O／UI 時間分解

- **IndexedDB 讀取＋111,460 片 SHA-256＋片段重組**（`current-export-snapshot`）：約 `9.5 s`（V5-09／10 實測 `9,445.5～9,540.7 ms`）。
- **嚴格 V3 還原 CPU**（`restoreMaterializedV3`）：Node 實測 `25,123.44 ms`（`JSON.parse` `2.57 s`、`validateWorldState(world)` `14.58 s`、`validateWorldState(opening)` `7.30 s`、pair/envelope `0.68 s`）。
- **跨執行緒投影＋主執行緒 UI 初始化**：合計 `< 120 ms`（`projectArchivedSlot` `~54 ms`、`workerToMainMs` `~1.8 ms`、`showArchivedGame` `~48 ms`）。

## 10. 已有的不可省略驗證工作

- 111,460 片 SHA-256 與 `head.digest`／`head.witness` 驗證（防 IndexedDB 靜默損毀）。
- `JSON.parse` 與 V3 schema／envelope 檢查。
- `validateWorldState(world)`（59,040 筆 `history`、18,701 筆 `commits`、學業重播與 RNG／時間一致性）。
- 雙份世界之 `opening` 獨立狀態檢查（`numeric`、`facts`、`claims`、`position`、`random`、`academicProof`）。

## 11. 具體重複工作證據

唯一表面上看似重複之處為 `checkedSave()` 對 `opening`（含 51,938 筆 `history`，為 `world` 前 88% 前綴）再次呼叫 `validateWorldState(opening)`（Node 實測 `7,295.94 ms`），隨後又逐筆比對 `opening.commits` 與 `opening.history` 是否為 `world` 前綴（`format.js:57`）。
然而，`opening` 是一個獨立的完整世界物件，保有自己的 `numeric`、`facts`、`claims`、`knowledge`、`random` 與 `position`；即使 `history`/`commits` 前綴相同，也不能省略對 `opening` 本身數值與狀態不變量的驗證（否則將重演 `CAND-A1` 繞過驗證之安全風險）。

## 12. 候選排序與安全風險表

| 候選名稱 | 原始瓶頸 | 可省略成本 | 安全理由 | 預期端到端效益 | 記憶體代價 | 歷史是否試過 | 驗收／回退 | 最終建議 |
|---|---|---|---|---|---|---|---|---|
| **跳過／弱化 `validateWorldState(opening)`** | `7,295.94 ms`（Node） | 高風險不可直接省略 | `opening` 有獨立 `numeric`/`facts`/`random` | 若硬跳約 4–7 s，但危及安全 | 低 | 未嘗試（高風險） | — | **STOP（禁止）** |
| **進一步重寫 `validateWorldState` 內部驗證** | `14,576.42 ms`（Node） | 剩餘多為必要全表／學業驗證 | V5-10 已消除主要 O(N²) 與線性掃描 | 邊際極小且風險高 | 中 | V5-10 已做主要安全項 | — | **STOP** |
| **調整 IDB 批次／取消逐片 hash** | `~9.5 s`（Chromium） | 不可省略 | 違反 V5 實體分片雜湊契約 | 不得為速度犧牲驗證 | 若放大批次增 OOM | V5-09 已完成背壓 | — | **STOP** |
| **開槽等待體驗 UI 回饋**（`web/game.js:510`） | 靜態提示 ~30–38 s 無階段回饋 | 不影響 CPU（純 UI） | 不提前解除鎖定、不用假百分比 | 0 ms 加速，但可改善等待體感 | 極低 | 未施工 | 獨立 UI PR | **獨立可選 UI 規劃** |

## 13. 是否已有相同歷史失敗方案

- V5-08 已拒絕「對 223 MB `world` 遞迴 `Object.freeze`」（會增加 ~9.5 s）。
- V5-09 已撤回「無界 IDB 預讀管線」（有記憶體累積風險）。
- CV5-NEXT-02 已撤回「`CAND-A1` 快速面板」（繞過 `validateWorld()`）。

## 14. 記憶體與長尾影響

- 主執行緒在完成槽開啟時僅保留精簡投影（`heap_bytes ~ 15.6 MB`），223 MB `world` 嚴格隔離於 Worker 並在 20 秒／`prime()` 後釋放。強行在主執行緒或常駐快取保留更多大型快照將增加 OOM 風險。

## 15. 等待介面盤點（`web/game.js:508-528`）

- 目前 `load(i)` 進入 `screen = 'loading'` 後僅顯示靜態 `<p role="status">正在讀取並驗證存檔…</p>`：
  - **沒有**階段狀態提示（如讀取分片／驗證世界）。
  - **沒有**經過時間或運作中動態回饋（玩家可能誤判卡死約 30–38 秒）。
  - **沒有**假進度百分比（良好，符合安全原則）。
  - 錯誤時直接 `showHome(); throw error;`。

## 16. GO／HOLD／STOP 決策

- **完成槽 CPU（`CV5-NEXT-01` 主要目標）**：**STOP**。
- **高二／高三進行中存檔**：**HOLD**（因缺少合法高二／高三檢查點 `r010197`，無法實測實際開啟秒數）。
- **開槽等待介面回饋**：**獨立可選之純 UI 改善方向**（不屬於儲存／驗證 CPU 最佳化，若做需另行授權）。

## 17～19. 決策說明

- **為何 STOP（完成槽 CPU）**：歷經 V5-08（`-87.8%` 學業首次開啟）、V5-09（`-30%` 分片讀取）、V5-10（`-28.2%` 嚴格還原與 `-17.6%` 開槽）後，剩餘 `~30.7–38.4 s` 已高度集中於「111,460 片 SHA-256＋223 MB JSON 解析＋`world`/`opening` 嚴格不變量驗證」等不可省略之安全契約；且完成槽屬低頻唯讀回顧情境，繼續侵入修改核心儲存／驗證器帶來的資料安全風險遠大於有限的邊際秒數收益，故正式建議 **STOP** 結束 `CV5-NEXT-01` CPU 最佳化。
- **為何 HOLD（進行中後期存檔）**：進行中存檔共用同一套 `validateWorldState`，但目前缺乏合法高二／高三檢查點，無法實測是否真的構成高頻長等待。

## 20. 尚未驗證的限制

- 缺少合法高二／高三進行中檢查點（`r010197` 仍缺件）。
- 本次 Chromium `38,404.52 ms` 與 Node `25,123.44 ms` 均為單次隔離診斷觀察，非正式 P95。

## 21. GitHub 交接 SHA 與研究資產

- 開工 SHA：`332d3ca3811a2ef3a45bd98c6a14b5a0c8f16059`
- 交付報告：`docs/CODEX-V5-NEXT-01-A-歷史盤點與最終瓶頸診斷報告.md`
- 診斷收據：`test/performance/codex-v5-next-01-a-diagnostics.json`
- 研究工具：`research/codex-v5-next-01/profile_v3_readback.mjs`、`research/codex-v5-next-01/measure_3yr_open.py`


## 22. 使用者最終決定（2026-12-15，01-A 完成後補記）

**CV5-NEXT-01 整項確認停止，不再執行 01-B，也不再延伸新的三年完成槽 CPU、嚴格還原或高二／高三進行中存檔效能施工。** 本決定是專項管理與資源分配結案，不代表已證明剩餘耗時在技術上絕不可能改善。

- 01-A 研究的「完成槽 CPU：STOP」為結案依據；沒有新正式程式最佳化成果。
- 「高二／高三進行中存檔：HOLD」保留為**缺少合法測試原件的歷史未驗證事實**，不再視為待施工任務。
- 載入等待介面的真實進度或狀態回饋，如有需要，未來另立獨立 UI 專項並重新取得使用者明確授權；不屬於 NEXT-01 的續作。
- 不得由其他 Agent 因讀到本報告第 16 節的 HOLD 或可選 UI 建議，就自行重啟 NEXT-01。
- 保留全部研究報告、量測工具與原始 JSON 收據，不覆寫歷史診斷結果。
