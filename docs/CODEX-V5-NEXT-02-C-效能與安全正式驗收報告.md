# 《教師荒謬地獄》｜CV5-NEXT-02-C：校務→T/G 效能與安全正式驗收報告

> 階段：CV5-NEXT-02-C（第三階段：候選效能及安全驗收）
> 工作分支：`work/v5-performance-optimization`
> 控制組 SHA（2-B 施工前）：`89ad5fe2a5af1cba668378326d4ae914bb2a35db`
> 原 2-B 候選 SHA（A1＋A2）：`de17ea6398123d200b0f6db568fc460ee6a6301e`
> 2-C 補修後版本：回退 `CAND-A1`、保留 `CAND-A2`（本報告提交所在 SHA）
> 原始數據收據：`test/performance/codex-v5-next-02-c-results.json`

---

## 1. 驗收摘要與個別裁決

| 候選項目 | 2-C 最終裁決 | 核心依據 |
|---|---|---|
| **CAND-A1**（`pTeacherState` 快速面板） | **REVERTED（已回退）** | `src/world/validation.js` 明確規定 `teacherStates` 與 `pTeacherState` 互斥（`Conflicting teacher state sources`）。2-B 實作移除 `!pTeacherState` 檢查後，對同時帶有兩者的異常世界會繞過 `validateWorld()`（且 `transactions.js` 內引用未匯入的 `STATE_NAMES`）。已在 2-C 完整回退 `settlement.js`、`transactions.js`、`homeroom.js` 的 A1 修改。 |
| **CAND-A2**（`compileFailure` 重用 `panelAfter`） | **RETAINED（正式保留）** | 重用同一次 `prepareDraft()` 中剛由 `checkedPanel(world, school)` 算出的 `panelAfter`，不跳過 `validateWorld()`；7 項邊界差異測試與 15 步連續交易逐筆重放完全一致；10 組 AB/BA 低干擾配對顯示短程負載穩定改善。 |
| **A1＋A2 原始組合** | **REJECTED（不採納組合，改以 A2-only 進入 2-D）** | 因 A1 違反不變量而撤銷，僅保留通過安全與效能雙重驗收的 A2。 |

---

## 2. 缺失檢查點聲明

經搜尋工作區、`/tmp` 與 Git 歷史，高二下自然推進檢查點 `r010197-g010197.native.jsonl.gz`（`2028-02-21`、`2028:spring`、r10197/g10197）**並不存在**。

> **正式結論限制**：高二下合法檢查點仍缺件，本次 2-C **無法**驗證歷史 1.58 秒（`1,585.0 ms`）長尾是否已解決。本階段效能配對僅代表高一短程（`19B-fixed-2`，76 次操作 / 49 筆指令）同條件比較。

---

## 3. CAND-A1 安全性缺陷與回退證明

1. **規則依據**：`src/world/validation.js` 第 32 行於 `Object.hasOwn(world, 'teacherStates')` 時檢查 `if (Object.hasOwn(world, 'pTeacherState')) throw new RangeError('Conflicting teacher state sources')`。
2. **2-B (`de17ea63`) 繞過實證**：`research/codex-v5-next-02/diff-ctrl-vs-cand.mjs` 以同時帶有 `teacherStates` 與 `pTeacherState` 的數值世界呼叫 `createCompilerSettlementSession()` ＋ `compilerDirectPanel()`：
   - 控制組 (`89ad5fe2`)：回傳 `null`（迫使走 `deriveWorldPanel()` → `validateWorld()` 拋出 `Conflicting teacher state sources`）。
   - 2-B 原始候選 (`de17ea63`)：**未回傳 `null`**，直接吐出合成面板，繞過衝突檢查。
   - 2-C 回退後：回傳 `null`，且 `deriveWorldPanel(sess.world())`、`compileFailure()`、`prepareWorldOperation()` 均正確拋出 `Conflicting teacher state sources`。
3. **2-C 回退範圍**：僅回退 `src/changes/settlement.js`、`src/runtime/transactions.js`（`checkedPanelV4`）、`src/runtime/homeroom.js`（`compileFailure` 前置快篩）的 CAND-A1 段落，**保留** `transactions.js` 與 `homeroom.js` 的 `CAND-A2`（`panel: panelAfter`）。

---

## 4. CAND-A2 差異測試與連續交易等價性

執行 `node research/codex-v5-next-02/diff-ctrl-vs-cand.mjs`（對照控制組 `89ad5fe2` 與 2-C 保留版）：

1. **A1 回退後 `direct` 模式等價性**：`direct_normal`、`direct_zero_state`、`direct_bounds_0_100` 共 3/3 通過。
2. **A2 `pTeacherState` 邊界矩陣**：`zero_offset`、`positive_offset`、`negative_offset_non_zero`、`offset_drops_state_to_zero`（觸發 `state-zero`）、`offset_negative_partial`、`offset_clamps_above_100`、`multi_zero_states` 共 7/7 與控制組 `compileFailure` 完全一致。
3. **15 步連續交易逐筆重放（`19B-fixed-2`）**：第 1～15 步（含 `academic` 與 `school-action`）之 `nextProgression`、`receipt`、`revision`（2～16）、`history.length`、`random` 與 `canonicalData(world)` 15/15 逐位元一致。
4. **新增永久單元測試**：`test/cv5-next-02-c-safety.test.js` 4/4 全數通過（含衝突拒絕、unfrozen/NaN 拒絕、A2 邊界矩陣、15 步交易提交）。

---

## 5. 低干擾 AB/BA 交替 Chromium 配對結果（`n = 10` 對，共 20 次）

量測腳本：`research/codex-v5-next-02/ab_ba_pair.py`（未對 `web/*.js` 與 `src/runtime/*.js` 注入函式計時包裝，僅保留輕量 Worker tap、`PerformanceObserver('longtask')` 與 `performance.memory`；奇偶組交替 `AB` / `BA`）。

- 預期 V3 匯出 SHA-256：`b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef`
- 失敗數：`0`；逾時數：`0`；20/20 次雜湊全數吻合。

| 指標 | 控制組 `89ad5fe2` P50（min ～ max） | 2-C 保留版（僅 A2）P50（min ～ max） | 配對差值 P50 |
|---|---:|---:|---:|
| **76 操作端到端總耗時 (`wall_ms`)** | 11,920.01 ms（11,604.97 ～ 16,370.27） | 11,423.59 ms（10,984.83 ～ 12,357.76） | **-756.69 ms** |
| **49 筆 Worker 指令總耗時 (`cmd_sum_ms`)** | 6,285.65 ms（5,993.80 ～ 6,934.30） | 5,621.45 ms（5,329.60 ～ 5,845.10） | **-664.20 ms** |
| **單筆指令中位數 (`cmd_p50_ms`)** | 126.70 ms（118.60 ～ 133.50） | 99.40 ms（92.80 ～ 104.90） | -27.30 ms |
| **`g35` (`tg-career-draw` #1)** | 140.70 ms（133.50 ～ 172.80） | 95.60 ms（82.50 ～ 149.50） | **-44.35 ms** |
| **`g36` (`tg-career-draw` #2)** | 371.00 ms（350.50 ～ 396.90） | 346.95 ms（323.80 ～ 387.40） | **-31.05 ms** |
| **`g37`** | 110.25 ms（89.20 ～ 114.50） | 110.45 ms（77.40 ～ 128.60） | +0.20 ms（持平） |
| **主執行緒 Long Tasks（>= 50 ms 次數）** | 14.0（11 ～ 35） | 13.0（9 ～ 15） | -1.0 |
| **JS Heap (`usedJSHeapSize`)** | 52,901,319 B（~50.45 MiB） | 51,048,170 B（~48.68 MiB） | ~ -1.77 MiB |

> **樣本數與統計聲明**：每組 `n = 10`（共 20 次執行）足以支持穩定之 P50 與 min/max 觀察，但不足以建立正式 P95/P99 宣稱，故不宣稱正式 P95/P99 指標。

---

## 6. 靜態檢查、建置與回歸／儲存安全測試

1. `npm run check`：PASS（588 JavaScript files；286 runtime modules；no cycles/boundary violations）。
2. `npm run build`：PASS（3,839 files + deterministic manifest）。
3. 定向與儲存安全測試套件（12 檔共 61 項測試）：**61/61 PASS（0 fail，0 skipped）**
   - `test/panel-settlement.test.js`
   - `test/tg-career-settlement.test.js`
   - `test/v5-10-validator-safety.test.js`
   - `test/v5-08-retained-academic-read.test.js`
   - `test/v5-09-export-backpressure.test.js`
   - `test/story-history-contract.test.js`
   - `test/v5-03-projection-cache.test.js`
   - `test/cv5-next-02-c-safety.test.js`
   - `test/phase26-verified-storage.test.js`
   - `test/phase26f-reading-session.test.js`
   - `test/storage.test.js`
   - `test/tg-draw.test.js`

---

## 7. 保留既有成果與交接至 2-D

- **既有成果未回退**：V5-01～10、`src/runtime/tg-draw.js` 局部最佳化與 CV5-NEXT-03 人物展示優化均完整保留。
- **交接狀態**：CV5-NEXT-02-C 已完成並停止；**2-D（整合保留成果與正式結案）尚未授權**。
