# 《教師荒謬地獄》｜CV5-NEXT-02 最終效能優化成果報告

> 專項名稱：CV5-NEXT-02（高二下校務 → T/G 串接效能優化）
> 四階段執行分工：2-A 由 **Codex** 執行；2-B、2-C、2-D 由 **Antigravity** 執行
> 共同工作分支：`work/v5-performance-optimization`
> 2-B 施工前控制基準 SHA：`89ad5fe2a5af1cba668378326d4ae914bb2a35db`
> 2-D 最終結案提交：見本報告提交所在遠端 HEAD

---

## 1. CV5-NEXT-02 任務背景

本專項源自 Codex 獨立效能研究（`docs/CODEX-V5-獨立效能優化研究與實測報告.md`）所記錄的高二下「校務 → T/G 相依交易與前景等待長尾」議題（歷史第三輪最慢曾記錄 `1,584.8 ms`），並依《四階段施工與跨 Agent 交接規劃》拆分為 2-A（瓶頸定位）、2-B（候選實作）、2-C（效能與安全驗收）、2-D（整合與正式結案）四個獨立授權階段執行。

## 2. A～D 四階段歷程

- **2-A（Codex）**：完成靜態呼叫鏈定位與高一短程診斷基準，並確認高二下原生檢查點 `r010197-g010197.native.jsonl.gz` 缺件。
- **2-B（Antigravity）**：於隔離工作樹實作並比較候選方案，撤回退步的 `CAND-D1`，暫時保留 `CAND-A1`＋`CAND-A2` 交由 2-C 嚴格驗收。
- **2-C（Antigravity）**：經差異測試與不變量審查，發現 `CAND-A1` 存在世界驗證繞過風險而**正式回退**；對僅保留 `CAND-A2` 之版本完成 10 對 AB/BA 低干擾 Chromium 配對、差異重放與 61/61 回歸／儲存安全測試。
- **2-D（Antigravity）**：復核所有程式差異、原始 JSON 收據、統計口徑、文件同步與遠端狀態，完成工程結案並停止。

## 3. 各階段 GitHub SHA

| 階段 | 執行 Agent | 起始／基準 SHA | 階段提交 SHA |
|---|---|---|---|
| 2-A | Codex | `bd0ef5bff1d7b610f75eba495510615756eba5fc` | `6c16cce6502fe43e9de080415e0dfbba80015d6a` |
| 2-B | Antigravity | `89ad5fe2a5af1cba668378326d4ae914bb2a35db` | `de17ea6398123d200b0f6db568fc460ee6a6301e`（含 A1＋A2） |
| 2-C | Antigravity | `89ad5fe2a5af1cba668378326d4ae914bb2a35db` | `352d213271f7deb5342666b0b9c62ba10e6bd25b`（A1 回退、僅保留 A2） |
| 2-D | Antigravity | `352d213271f7deb5342666b0b9c62ba10e6bd25b` | 本次結案提交（見遠端 HEAD） |

## 4. 真正定位到的效能問題

在 `src/runtime/transactions.js` 的 `prepareDraft()` 交易收尾階段中，主交易先透過 `checkedPanel(world, school)` 計算結算後的世界面板（`panelAfter`），隨後緊接著呼叫 `compileFailure(world, { directHeadless })` 檢查導師狀態歸零與年度失敗條件時，又再次呼叫 `deriveWorldPanel(n)` 並重跑一次完整的 `validateWorld()`，造成同一未變動世界快照上的重複面板計算與驗證成本。

## 5. A1、A2、D1 候選結果

| 候選 ID | 內容摘要 | 最終裁決 |
|---|---|---|
| **CAND-A1** | 在有 `pTeacherState` 時於 `directPanel()`／`checkedPanelV4()`／`compileFailure()` 套用快速面板計算 | **已撤回（REVERTED）** |
| **CAND-A2** | 於 `prepareDraft()` 重用 `panelAfter` 傳入 `compileFailure(world, { directHeadless, panel: panelAfter })` | **正式保留（RETAINED）** |
| **CAND-D1** | 2-B 實驗性調整 | **已於 2-B 撤回（REVERTED）** |

## 6. A1 安全缺陷及回退原因

1. `src/world/validation.js` 第 32 行明確規定 `teacherStates` 與 `pTeacherState` 為互斥狀態來源（同時存在時必拋出 `RangeError('Conflicting teacher state sources')`）。
2. 2-B 的 `CAND-A1` 移除 `!pTeacherState` 檢查後，對同時帶有 `teacherStates` 與 `pTeacherState` 的異常世界會繞過 `validateWorld()`（且 `src/runtime/transactions.js` 內曾引用未匯入的 `STATE_NAMES`）。
3. 2-C 已將 `src/changes/settlement.js`（`directPanel`）、`src/runtime/transactions.js`（`checkedPanelV4`）與 `src/runtime/homeroom.js`（`compileFailure` 前置快篩）的 A1 放寬條件完全撤回；2-D 再次核對確認無任何 A1 殘留。

## 7. A2 正式保留的程式差異

對照 2-B 施工前基準 `89ad5fe2a5af1cba668378326d4ae914bb2a35db`，`src/` 下僅保留以下兩處最小必要修改：

- `src/runtime/homeroom.js`：`compileFailure(w, { directHeadless = false, panel: precomputedPanel = null } = {})` 接受可選 `panel`，並於未傳入時回退 `deriveWorldPanel(n)`。
- `src/runtime/transactions.js`：`prepareDraft()` 中以 `let panelAfter = null;` 保存 `checkedPanel(world, school)` 的回傳值，並將 `panel: panelAfter` 傳給同一筆交易內的 `compileFailure()`。

`panelAfter` 的生命週期嚴格限定於單次 `prepareDraft()` 內同一未變動世界快照，無跨交易快取、無跨 Revision／Generation、無跨存檔槽或跨世界權威重用，亦未改變導師失敗判定或取消任何驗證。

## 8. 2-C 安全測試與驗證

- 差異腳本 `research/codex-v5-next-02/diff-ctrl-vs-cand.mjs`：
  - `a1_conflict_proof`：PASS（證實 2-B 曾繞過衝突檢查，2-C 回退後與控制組均拋出 `Conflicting teacher state sources`）。
  - `a1_reverted_parity`：3/3 PASS。
  - `a2_cases` 邊界矩陣：7/7 PASS。
  - `19B-fixed-2` 15 步連續交易逐筆重放：15/15 PASS（`receipt`、`revision`、`history.length`、`random` 與 `canonicalData` 逐位元一致）。
- 永久單元測試 `test/cv5-next-02-c-safety.test.js`：4/4 PASS。
- 2-C 回歸與儲存安全套件（12 檔）：61/61 PASS。
- 2-D 結案最小必要回歸（`npm run check`、`npm run build`、`test/cv5-next-02-c-safety.test.js`、`test/panel-settlement.test.js`、`test/tg-career-settlement.test.js`）：全部通過（589 JS files、286 runtime modules、3,839 build files、9/9 test cases PASS）。

## 9. 10 對 AB／BA 效能結果

源自 `test/performance/codex-v5-next-02-c-results.json`（高一短程 `19B-fixed-2`，76 次操作／49 筆 Worker 指令，低干擾模式，奇偶組交替 `AB`／`BA`，`n = 10` 對共 20 次執行，20/20 次 V3 匯出 SHA-256 皆為 `b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef`，失敗 0、逾時 0）：

| 指標 | 控制組 `89ad5fe2` P50（min ～ max） | A2 保留版 P50（min ～ max） | 各組 P50 差值 | 配對差值 P50 |
|---|---:|---:|---:|---:|
| **76 操作整段耗時 (`wall_ms`)** | 11,920.01 ms（11,604.97 ～ 16,370.27） | 11,423.59 ms（10,984.83 ～ 12,357.76） | **-496.42 ms（-4.16%）** | -756.69 ms |
| **49 筆 Worker 總耗時 (`cmd_sum_ms`)** | 6,285.65 ms（5,993.80 ～ 6,934.30） | 5,621.45 ms（5,329.60 ～ 5,845.10） | **-664.20 ms（-10.57%）** | — |
| **單筆 Worker 指令中位數 (`cmd_p50_ms`)** | 126.70 ms（118.60 ～ 133.50） | 99.40 ms（92.80 ～ 104.90） | **-27.30 ms（-21.55%）** | — |
| **`g35` (`tg-career-draw` #1)** | 140.70 ms（133.50 ～ 172.80） | 95.60 ms（82.50 ～ 149.50） | -45.10 ms | -44.35 ms |
| **`g36` (`tg-career-draw` #2)** | 371.00 ms（350.50 ～ 396.90） | 346.95 ms（323.80 ～ 387.40） | -24.05 ms | -31.05 ms |
| **`g37`** | 110.25 ms（89.20 ～ 114.50） | 110.45 ms（77.40 ～ 128.60） | +0.20 ms | — |
| **Long Tasks（>= 50 ms 次數）** | 14.0（11 ～ 35） | 13.0（9 ～ 15） | -1.0 | — |
| **JS Heap (`usedJSHeapSize`)** | 52,901,319 B | 51,048,170 B | -1,853,149 B | — |

## 10. 原始數據統計口徑

- **各組 P50 之差**（如 `11,423.59 - 11,920.01 = -496.42 ms`，約 `-4.2%`）與**成對差值的 P50**（`median(cand_i - ctrl_i) = -756.69 ms`）屬不同統計量，兩者皆已核對原始 JSON，互不混用。
- 樣本數 `n = 10` 對不足以建立正式 P95／P99 宣稱，故不宣稱正式 P95／P99。
- 本數據僅代表高一短程 `19B-fixed-2` 負載，不宣稱三年遊戲全面加速 4.2%、不宣稱高二下加速 4.2%，亦不宣稱所有情境記憶體下降。

## 11. V3、RNG、歷史及學業一致性

- 20/20 次 Chromium 執行之 V3 匯出 SHA-256 完全一致（`b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef`）。
- 15 步差異重放中 `random`、`history`、`receipt` 與 `canonicalData` 逐位元一致。
- 未修改任何學業計算、RNG 或 V3 編碼格式。

## 12. IndexedDB 及交易安全

2-C 儲存安全套件（含 `test/phase26-verified-storage.test.js`、`test/phase26f-reading-session.test.js`、`test/storage.test.js`、`test/v5-09-export-backpressure.test.js`、`test/v5-10-validator-safety.test.js`）與 2-D 回歸均維持通過，CAS／ABA、分片雜湊與三槽隔離不變。

## 13. 原 V5-01～10 保留確認

Antigravity V5-01～10 已結案成果與正式程式均完整保留，無任何回退。

## 14. Codex `tg-draw.js` 保留確認

Codex 先前於 `src/runtime/tg-draw.js` 完成之局部最佳化完整保留，亦未將其效能數字與本專項 `CAND-A2` 數字混算相加。

## 15. CV5-NEXT-03 保留確認

CV5-NEXT-03 人物頁面與立繪效能優化成果完整保留。

## 16. 高二下檢查點缺失

歷史檢查點 `r010197-g010197.native.jsonl.gz`（遊戲日期 `2028-02-21`、Revision／Generation `10197`、gzip `14,206,955 bytes`、gzip SHA-256 `ef1c3a96cd9b05ca6cbe6adb664a8f606a651c7a83d458c106bb7d0b5995cb7c`、JSONL SHA-256 `334f36c7b7c443b6335d9f05804ccaa244dc8d7957bc6eb8e79388d88ffa5ea6`）於 2-A～2-D 全程均未尋獲合法原件。

> **正式聲明**：歷史高二下 `r10204 → r10205` 約 1.58 秒長尾，因原生合法檢查點缺件，未能完成最新版同條件驗證。

## 17. 已驗證成果與未驗證問題的明確分界

- **工程成果結案**：`CAND-A2` 已通過高一短程效能配對與完整安全／差異／回歸驗收，正式保留。
- **特定歷史問題未驗證**：高二下 `r10204 → r10205` 歷史長尾是否仍存在或是否受 `CAND-A2` 改善，因缺少合法原件而維持「未驗證」狀態，兩項結論並存且不互相掩蓋。

## 18. 未來若取得合法高二下原件時的補測方法

1. 先驗證 gzip（`14,206,955 bytes`、`ef1c3a96...`）與解壓 JSONL（`334f36c7...`）兩層 SHA-256。
2. 於隔離測試環境透過正式儲存匯入並沿用 `research/codex-v5-next-02/late.py` 與低干擾 AB/BA 配對，比較 `89ad5fe2` 與保留 `CAND-A2` 版本於 `r10204 → r10205` 的端到端與分段耗時。

## 19. 所有原始 JSON、研究工具及 GitHub 連結

- `docs/CV5-NEXT-02-校務T-G串接效能優化四階段施工與跨Agent交接.md`
- `docs/CODEX-V5-NEXT-02-A-瓶頸定位與交接報告.md`
- `docs/CODEX-V5-NEXT-02-B-候選優化實作與交接報告.md`
- `docs/CODEX-V5-NEXT-02-C-效能與安全正式驗收報告.md`
- `test/performance/codex-v5-next-02-a-baseline.json`
- `test/performance/codex-v5-next-02-b-results.json`
- `test/performance/codex-v5-next-02-c-results.json`
- `test/cv5-next-02-c-safety.test.js`
- `research/codex-v5-next-02/`（`short.py`、`run-short.py`、`late.py`、`ab_ba_pair.py`、`diff-ctrl-vs-cand.mjs`）

## 20. 最終工程結案裁決

**CV5-NEXT-02 四階段（2-A～2-D）正式工程結案**：正式保留 `CAND-A2`，確認撤回 `CAND-A1` 與 `CAND-D1`，保留高二下 `r10204 → r10205` 長尾未驗證之誠實紀錄。停止於 `work/v5-performance-optimization`，不合併 `main`、不部署、不開啟其他專項。
