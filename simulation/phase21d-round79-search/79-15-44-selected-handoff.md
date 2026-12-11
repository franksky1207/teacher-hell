# 21-D｜79-15-44 最佳候選與數值交接

**決議（2026-12-11）：本次測試採 79-15-44 組合作為最優候選。** 這是使用者指定保留的實測候選，不是全域最佳證明，也不是正式遊戲設定。「79-15-44 組合」指簡單取 **79-15-2**、普通取 **79-15-38**、困難取 **79-15-44**。若只從困難的 JSON 讀取 `best.parameters`，不會得到完整三難度設定。

## 完整設定

四狀態順序：精神／熱忱／情緒／掌控。四項共用同一初值與保底；所有玩家可見設定用整數。這組的三難度開局**不是同為 95，也不是同為 100**。

| 設定 | 簡單（79-15-2） | 普通（79-15-38） | 困難（79-15-44） |
| --- | ---: | ---: | ---: |
| 原有六能力初始總和 | 450 | 360 | 270 |
| 四狀態初值（各項） | 98 | 93 | 91 |
| 四狀態學期保底（各項） | 45 | 50 | 56 |
| 負效參考／分母 | 98／200 | 98／200 | 98／200 |
| 正效參考／分母 | 60／400 | 60／400 | 60／400 |
| 開局負面效果倍率（內部計算） | 1.115 | 1.190 | 1.265 |
| 開局正面效果倍率（內部計算） | 1.0375 | 1 | 0.9625 |

以當下六能力平均 **A** 計算：負面效果乘上 `1 + (98 − A) / 200`，正面效果乘上 `1 + (A − 60) / 400`。原故事增減、日期資格、故事選項與結果機率不變。

- 假日：原有合法日期四狀態各 +1。學期保底只在原本的學期保底時機套用，並非持續下限。
- 救命卡：三難度共用 `lowest`；初始 20 張、上限 20，符合原補給條件時 20% 機率補 1 張。合法日結時，四狀態都大於 0 且最低值低於 10 才用 1 張，最低狀態 +6，上限 100。同一套規則適用四狀態。
- 每日 T/G 事件件數 0～5 的權重依序是 **9%、15%、25%、31%、15%、5%**。T/G 類型比例、P 事件、日期與題庫使用原有設定；不另外調第五學期。
- 以 `d726f1f6c6ea4c1307fba2251c7fbd001992e3ea` 的受控模型為基礎；執行模型 SHA-256：`81bbe9b6a73d53245206bad91bec3e8d324a0bfb0691b9adf2893a4927c532ac`。原 100 組配對種子沿用，參見 [engine.mjs](https://github.com/franksky1207/teacher-hell/blob/2c0a2bcb63e0d464b5ce9ad8d579fcf4b32ba022/simulation/phase21d-round79-search/engine.mjs) 的 `seedFor`。失敗回溯當前學期，保留已完成學期與失敗統計。單筆生涯重跑到 100 為本試驗停止上限，**不是**遊戲難度規格。

## 四項實測統計

| 指標 | 簡單 | 普通 | 困難 |
| --- | ---: | ---: | ---: |
| 三年總重跑（每筆平均） | 63（0.63） | 183（1.83） | 575（5.75） |
| 歸零次數：精神／熱忱／情緒／掌控 | 39／5／4／16 | 101／8／14／63 | 278／38／41／223 |
| 六學期重跑（第 1～6 學期） | 0／0／0／0／59／4 | 0／0／0／0／178／5 | 0／0／14／8／549／4 |
| 零重跑率 | 91% | 68% | 36% |

- **100 筆／難度皆完成，沒有觸頂。** 這是三份實測的組合：79-15-2 原本有一次三難度並行，這裡只取其簡單欄；79-15-38、79-15-44 分別是普通單跑、困難單跑。使用同一受控模型和種子順序，**這組完整設定尚未同步跑過同一批 300 筆**。
- 平均重跑為 **0.63／1.83／5.75**，以簡單為 1 的比例為 **1：2.90：9.13**。以簡單 63 次計，普通理想 189、實測少 6；困難理想 567、實測多 8。困難是普通的約 **3.14 倍**。簡單平均高於目前的 0.5 下限。
- 單筆最高重跑 **48／56／87**。困難的 **549／575 次**發生在第五學期；最重一筆的 87 次也都在第五學期。同次失敗可有多項歸零，所以歸零次數總和可以超過重跑次數。

## 直接查原始資料

| 用途 | JSON／程式 | 擷取位置 |
| --- | --- | --- |
| 簡單 | [79-15-2 結果](https://github.com/franksky1207/teacher-hell/blob/ccc631e70308c23be5217add2a35ec3cb70ef65f/simulation/phase21d-round79-search/79-15-2-result.json) | `result.parameters.easy` 和 `result.summary.out.easy` |
| 普通 | [79-15-38 結果](https://github.com/franksky1207/teacher-hell/blob/2c0a2bcb63e0d464b5ce9ad8d579fcf4b32ba022/simulation/phase21d-round79-search/79-15-normal-all-integer-result.json) | `rounds[]` 中 `label === "79-15-38"`（亦為 `best`） |
| 困難 | [79-15-44 結果](https://github.com/franksky1207/teacher-hell/blob/2c0a2bcb63e0d464b5ce9ad8d579fcf4b32ba022/simulation/phase21d-round79-search/79-15-hard-all-integer-result.json) | `rounds[]` 中 `label === "79-15-44"`（亦為 `best`） |
| 受控模型與種子 | [engine.mjs](https://github.com/franksky1207/teacher-hell/blob/2c0a2bcb63e0d464b5ce9ad8d579fcf4b32ba022/simulation/phase21d-round79-search/engine.mjs)、[三難度 Worker](https://github.com/franksky1207/teacher-hell/blob/2c0a2bcb63e0d464b5ce9ad8d579fcf4b32ba022/simulation/phase21d-round79-search/worker.mjs) | 引擎版本、參數、種子與運算屏障 |
| 原始交接 | [PHASE21D_NUMERIC_HANDOFF.md](https://github.com/franksky1207/teacher-hell/blob/d726f1f6c6ea4c1307fba2251c7fbd001992e3ea/simulation/PHASE21D_NUMERIC_HANDOFF.md) | 控制變因與測試器限制 |

## 未採用對照與後續界線

- 困難保底 55：[79-15-45（初值 91）](https://github.com/franksky1207/teacher-hell/blob/97c4a2e0cba2b4e7b5812cc80d229fa1a58719b8/simulation/phase21d-round79-search/79-15-45-result.json) 與 [79-15-46（初值 100）](https://github.com/franksky1207/teacher-hell/blob/123bf63e52932850e92a229449b76df7707a7798/simulation/phase21d-round79-search/79-15-46-result.json) 都在同一種子的第 28 筆、第五學期觸頂。不是完整 100 筆平均。
- [79-15-47](https://github.com/franksky1207/teacher-hell/blob/08f1a21f9376eaa14b612745e0f8db9886bdece5/simulation/phase21d-round79-search/79-15-47-result.json) 三難度初值全 100、保底 45／50／56：63／102／479；[79-15-48](https://github.com/franksky1207/teacher-hell/blob/a005cebc180927a53113381d6909986aee4b0bb0/simulation/phase21d-round79-search/79-15-48-result.json) 初值全 95、同保底：77／153／495；[79-15-49](https://github.com/franksky1207/teacher-hell/blob/3bf31809b0c90a46b4f382dd81875c13d44e4e12/simulation/phase21d-round79-search/79-15-49-result.json) 初值全 95、只把簡單保底升到 46：9／153／495，簡單低於下限。三組均為 300 筆同步完成，但均不取代 79-15-44 組合。
- 本文件是交接，不執行新一輪試驗。沒有批准修改存檔、學期檢查點、回溯、事件抽選或救命卡使用的底層機制，也沒有批准套用正式遊戲或部署。
