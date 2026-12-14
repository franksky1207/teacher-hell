# CV5-NEXT-02-B｜高二下校務 → T/G 相依交易候選優化實作與交接報告

> **階段狀態：2-B 候選實作與初步定向驗證完成，待 2-C 正式同條件配對與完整安全驗收。**
> 實際執行 Agent：**Antigravity**（承接 Codex 2-A 研究與基準規範）。

## 1. 版本與開工核對

- **工作分支**：`work/v5-performance-optimization`
- **開工基準 SHA**：`89ad5fe2a5af1cba668378326d4ae914bb2a35db`（已確認包含 Codex 2-A 研究報告、工具、`src/runtime/tg-draw.js` 改善與 `CV5-NEXT-03` 成果）
- **最終交付 SHA**：見本報告提交後之遠端 `HEAD`
- **合法高二下檢查點（`r010197-g010197.native.jsonl.gz`）**：搜尋 `/home/antigravity`、`/tmp` 與 Git 歷史皆無匹配，**「目前仍缺少合法高二下可重播檢查點。」** 未重現 `r10204 → r10205`，亦未重跑三年、跳日期或人工改寫存檔。

---

## 2. 瓶頸新證據（方向 A～D 拆解）

沿用 `research/codex-v5-next-02/short.py`（透過新增相容包裝 `research/codex-v5-next-02/run-short.py` 在無 `/usr/bin/chromium` 時改用 Playwright 預設 Chromium，種子 `74/75`、`19B-fixed-2`、`76` 次操作、`49` 筆命令）與 Node 微剖析，對高一短程 `g35`/`g36`（`school-action`）與 `g37`（`tg-career-draw`）定位出兩項純重複計算：

1. **`pTeacherState` 存在時退回全量 `validateWorld()`**：
   - `src/changes/settlement.js` 的 `directPanel()`、`src/runtime/transactions.js` 的 `checkedPanelV4()` 與 `src/runtime/homeroom.js` 的 `compileFailure()` 皆檢查 `!pTeacherState`；一旦執行過 `p-adopt`（正常三年遊戲第 1 天即存在），三處全數繞過快速路徑而呼叫 `deriveWorldPanel(n)` → `validateWorld(n, { stage: 'runtime' })`（每次約 `13–46 ms`）。
2. **`v4-prepare-tail` 內對同一 `school` 物件重複計算 `deriveWorldPanel(school)`**：
   - `src/runtime/transactions.js` 第 796 行 `checkedPanel(world, school)` 剛計算並驗證完 `panelAfter`（`43.5–46.4 ms`），第 800 行 `compileFailure(world, ...)` 緊接著又對**完全未變動的同一 `school` 快照**再次呼叫 `deriveWorldPanel(n)`，形成 100% 重複的 `validateWorld()` 驗證。

方向 B（`writeOwned`：高一短程 `g36` 寫入 `71–74 ms` 屬原生 `readwrite` I/O）、方向 C（前景排程在短程僅 ~`20 ms`）未發現值得改動的新瓶頸。

---

## 3. 候選清單、實作差異與撤回紀錄

### 3.1 保留候選（2-B 候選，待 2-C 正式驗收）

| 候選 ID | 檔案與函式 | 原因與修改內容 | 等價理由 | 回退方式 |
| --- | --- | --- | --- | --- |
| **CAND-A1** | `src/changes/settlement.js` (`directPanel`)、`src/runtime/transactions.js` (`checkedPanelV4`)、`src/runtime/homeroom.js` (`compileFailure`) | 移除 `!pTeacherState` 阻擋，改為在已驗證 `abilities`＋`teacherStates` 上套用 `clamp(base + pTeacherState.offset[name])` | 與 `deriveWorldPanel` 套用 `pTeacherState.offset` 數學與界限完全一致；`trustedDrafts`/`directHeadless` 僅承接已驗證之 settlement snapshot | 還原三檔至 `89ad5fe2` |
| **CAND-A2** | `src/runtime/transactions.js` (`v4-prepare-tail` 第 794–800 行)、`src/runtime/homeroom.js` (`compileFailure`) | 將 `checkedPanel(world, school)` 產出的 `panelAfter` 傳入 `compileFailure(..., { panel: panelAfter })`，避免重跑第二次 `deriveWorldPanel(school)` | 兩行之間 `world.numeric.evolution.world`（`school`）完全未變動，僅重用同一計算結果 | 移除 `panel: panelAfter` 參數傳遞 |

### 3.2 撤回候選

- **CAND-D1（已撤回）**：於 `src/runtime/tg-eligibility.js` 的 `buildContext` 預建 `homeSet`、`homeCaregiverIds`、`caregiverStudents` 以加速 `rolesFor` 家長過濾。實測 `short.py` `g37` `buildTgCareerEligibility` 反由基準 `53.3 / 77.3 ms` 升至 `84.8 / 83.4 ms`（`g37_elapsed` `97.4/100.1 → 120.8/123.8 ms`），已立即 `git checkout -- src/runtime/tg-eligibility.js` 撤回，僅保留收據於 `test/performance/codex-v5-next-02-b-results.json`。

---

## 4. 初步效能結果（僅限高一短程診斷，非高二下端到端證明）

原始數據見 `test/performance/codex-v5-next-02-b-results.json`（樣本數 n=2，僅列觀察值，不報 P95）：

| 指標（ms） | 基準 `89ad5fe2` (Run 0 / 1) | `CAND-A1` (Run 0 / 1) | `CAND-A1 + A2` (Run 0 / 1) | 觀察變化 |
| --- | ---: | ---: | ---: | --- |
| `g35` `v4-prepare-tail` | 111.1 / 90.9 | 90.9 / 88.3 | **53.0 / 60.5** | 明顯下降（消除重複 `deriveWorldPanel`） |
| `g35` `prepareWorldDraftForStoredCommit` | 161.7 / 117.4 | 124.1 / 121.0 | **76.7 / 89.8** | 下降 |
| `g35` 往返 `elapsed` | 260.5 / 131.2 | 135.5 / 136.8 | **86.6 / 107.2** | 下降 |
| `g36` `v4-prepare-tail` | 144.1 / 142.1 | 135.7 / 144.6 | **98.9 / 106.7** | 下降 ~35–45 ms |
| `g36` `prepareWorldDraftForStoredCommit` | 318.3 / 297.1 | 265.2 / 266.3 | **240.1 / 238.8** | 下降 ~58–78 ms |
| `g36` 往返 `elapsed` | 402.1 / 378.5 | 342.5 / 337.2 | **323.9 / 330.4** | 下降 ~48–78 ms |
| `click 56 → click 57` 總間隔 | 579.1 / 549.2 | 524.9 / 516.8 | **490.0 / 516.7** | 觀察改善，樣本少尚待 2-C 正式配對 |

- **V3 匯出一致性**：所有測試（基準、A1、A1+A2+D1、A1+A2）匯出之 V3 bytes 與 SHA-256 皆逐位元一致：`1,196,112 bytes`、`b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef`。
- **退步樣本**：`A1+A2` Run 1 之 `g37_elig` 單次波動至 `91.4 ms`（Run 0 為 `56.3 ms`、基準 `53.3 / 77.3 ms`），因 A1+A2 未修改 `tg-eligibility.js`，屬背景排程波動，但仍如實保留於收據供 2-C 觀察。

---

## 5. 定向安全與建置驗證（2-B 範圍）

- `npm run check`：`PASS syntax: 588 JavaScript files; architecture: 286 runtime modules; no cycles/boundary violations.`
- `npm run build`：`PASS build: 3839 files + deterministic manifest`
- 定向回歸測試（19/19 通過）：`node --test test/v5-10-validator-safety.test.js test/v5-08-retained-academic-read.test.js test/v5-09-export-backpressure.test.js test/story-history-contract.test.js test/v5-03-projection-cache.test.js`
- 結算與 T/G 測試：`node --test test/panel-settlement.test.js test/tg-career-settlement.test.js`（全數通過）
- **待 2-C 補齊之驗收**：高二下（`r10197` 或合法替代多樣本）端到端 AB/BA 配對（P50/P95/P99）、`direct` 職業模式含 `pTeacherState` 之長期模擬回歸、以及完整 CAS/ABA/STALE/ABORT/三槽隔離壓力驗收。

---

## 6. 2-C 跨 Agent 接手指引

- **2-C 基準 SHA（控制組）**：`89ad5fe2a5af1cba668378326d4ae914bb2a35db`
- **2-C 候選 SHA**：本次提交 SHA（僅含 `CAND-A1`＋`CAND-A2`）
- **接手檢查**：先以 `git fetch origin work/v5-performance-optimization` 核對遠端 HEAD，若取得 `r010197-g010197.native.jsonl.gz` 則以 `research/codex-v5-next-02/late.py` 執行高二下 AB/BA 配對；否則先於無函式探針條件下以足夠樣本數補齊端到端與安全驗收，並保留「高二下檢查點缺件」限制。
