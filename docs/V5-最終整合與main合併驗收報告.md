# V5 最終整合與 main 合併驗收報告（預備版，未合併）

**裁決：暫不合併，工作分支不可刪除。** 候選的提交血緣可安全快轉，已做 GitHub 來源盤點；本輪雲端驗收機無法啟動，未完成同一候選所需的建置及整合回歸。以下歷史收據不得視為本輪新跑。保留現有程式和全部收據，未以放寬驗證或擴大優化來替代驗收。

## 固定版本、血緣與發布保護

- 開工 main：`f3eb5727d579693044c0bd35a74e502382bd8ab2`。
- 開工 V5 候選：`d3dd0bc18549b4b1e9fdaf20fb203fbb8a09b278`（樹 `e793c930378b0caeb1fcb5573576d488e52e08fb`）。
- gh-pages：`a717b518a719916b0be8cad138861a30002d12b2`。未部署、未修改設定或公開入口。
- [開工差異](https://github.com/franksky1207/teacher-hell/compare/f3eb5727d579693044c0bd35a74e502382bd8ab2...d3dd0bc18549b4b1e9fdaf20fb203fbb8a09b278)：56 筆完整第一親系提交，ahead 56／behind 0；70 檔：文件 19、研究 17、正式 src 9、web 5、測試與收據 20。main 就是 merge base。沒有必要 squash 或重設。此份預備報告僅加一個文件，不改候選產品樹。
- 核對分支完整工作流清單 17 支，均為 `workflow_dispatch`；本差異不涉及 workflows。未觸發任何工作流。沒有以工作流設定更改來繞過部署權限。
- 以 `352d213271f7deb5342666b0b9c62ba10e6bd25b` 為最後正式功能變更比對點，之後 5 筆只更動文件、研究腳本與診斷收據。該點的 V5 整合測試證據有參考性，但不能替代現行完整驗收或當次收據。

## 正式成果與撤回裁決

| 項目 | 核對到的內容 | 歷史證據邊界 |
|---|---|---|
| V5-01 | `web/game.js` 移除同一操作重複筆記本讀取；人員切換局部更新，不重建整本 | 短程 Chromium 與人物單元；223 MB 代表單次不當成 P95 |
| V5-02 | 延後初始化的正式流程有量測；結案沒有為追求毫秒數再新增正式改動 | 保留新局、讀槽、筆記本 Chromium 歷史收據 |
| V5-03 | `web/save-reading-session.js` 6 MiB／12 項預設 LRU；owner、slot、token、authority 綁定，超限不進快取 | `test/v5-03-projection-cache.test.js` |
| V5-04／05 | 只定位 UI 長工作、Worker 計算／傳輸，未新增拆批或改交易協定 | 大檔資料量的觀察仍是歷史 |
| V5-06／07 | 保留開槽分段與學期回顧收據；持久化／唯讀守門不變，未對已正常的六學期切換增加方案 | `test/performance/v5-06-opening-timings.json`、`v5-07-reviews-timings.json` |
| V5-08 | 經嚴格驗證後保留的唯讀學業投影與歷史／revision／identity 核對；無遞迴凍結整個世界，也不用快取代替驗證 | `test/v5-08-retained-academic-read.test.js`、兩份 V5-08 量測 |
| V5-09 | `src/storage/materialized.js` 上限 2 批待驗、1 批 IDB 正在讀；驗 SHA-256 後才組裝，保活與錯誤中止 | `test/v5-09-export-backpressure.test.js`；無界先讀已撤回 |
| V5-10 | `aftercare-calendar.js`、`academics.js`、`story.js` 驗證熱點；`format.js` 仍嚴格檢查世界及獨立 opening | `test/v5-10-validator-safety.test.js`、V5-10 原始量測及雙格式匯出 |
| Codex | `tg-draw.js` 重用正式來源共享的選角資料，維持陣列順序與抽樣路徑 | 2,304 組抽選/RNG 差異既有收據；不宣稱全遊戲端到端速率 |
| NEXT-01 | 三年大檔 CPU／嚴格還原專項依裁決停止，未重啟 01-B | [停止決定與診斷](CODEX-V5-NEXT-01-A-歷史盤點與最終瓶頸診斷報告.md) |
| NEXT-02 | `transactions.js`／`homeroom.js` 保留同次操作正式面板重用 A2；A1 不安全快徑、D1 均已撤回，無權威捷徑 | [結案與安全差異](CODEX-V5-NEXT-02-最終效能優化成果報告.md)；61 項歷史測試與高一短程 10 對，非高二下 P95 |
| NEXT-03 | `progress-worker.js` 和 `phase20-people.js` 人物歷程分人編碼，完成槽 client 有界快取，重用前仍過權威核對 | [結果與限制](CODEX-V5-NEXT-03-人物頁面與立繪效能優化-成果報告.md)；48 項既有定向及配對人物畫面 |

V5-01～10 各成果報告、Codex 獨立研究、原始 JSON 及研究工具都在候選。沒有在本次覆寫任何量測。完整對照見 [V5 優化規劃](V5優化規劃.md) 與 [Codex 研究報告](CODEX-V5-獨立效能優化研究與實測報告.md)。14 個正式檔案以最新候選讀取，未見新增研究注入、個人環境硬碼或憑證進正式路徑；部分歷史研究腳本／報告保留量測環境資訊。69 個變更文字檔已讀取並做有限的憑證及已知個資特徵檢查，未見命中，並非對所有隱私形式的證明。

未建立需要立即再優化的可重現新問題，未補修產品。既有高二下 `r10197` 合法檢查點仍未提供，不宣告 `r10204 → r10205` 歷史約 1.585 s 長尾已解；不擴大快取、不重啟 CPU 專項、不改學業、升學、事件、RNG 或三年規則。正式程式實際變更含嚴格驗證、儲存和 UI，仍須整合回歸才能放行。

## 大型 fixture 與驗收狀態

候選 [fixture](https://github.com/franksky1207/teacher-hell/blob/d3dd0bc18549b4b1e9fdaf20fb203fbb8a09b278/test/fixtures/teacher-hell-natural-complete-seed25025-r18701.v3.json.gz) 的遠端 Git blob `510ba58d743b29d0ee3f960a23ee7f706e5551db`、11,357,687 bytes，與原上傳、先前遠端逐位元回驗的檔案相同。已驗 gzip SHA-256 `6dd1f3a1204d1db8088364f862850e943fc8ed602e63c6cd17d808c40788fc9e`；展開 223,196,151 bytes，SHA-256 `2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41`。是自然通關合成遊戲資料，備份上傳時未見個資或憑證，這次不再匯入。靜態核對工程組裝只複製 src/web、核准內容及必要資料（工程預覽另有短 `health-fixture.json`），玩家清單依正式相依閉包，不將 `test/fixtures` 整目錄複製。仍須由本次實際產出的清單確認排除大型 fixture。

| 新跑命令／流程 | 本次 | 既有證據 |
|---|---|---|
| npm ci、npm run check、npm run build | 未執行，雲端驗收機無法啟動 | NEXT-02 D 結案 check/build 通過；不列成本輪 |
| npm run test:quick | 未執行 | 無本次通過紀錄 |
| V5 定向、三槽與 Worker 權威、原子交易等 | 未執行 | NEXT-02 C 61/61、D 結案 9/9；NEXT-03 與 V5-08/09/10 有各自收據 |
| Chromium 短程開局、選槽、UI 與 Worker | 未執行 | 既有 V5-02、NEXT-02/03 各有定向 Chromium，但不是本次完整整合 |

下次最小驗收：重查三個 ref；固定候選使用專案鎖版 Node / npm，執行 `npm ci`、`npm run check`、`npm run test:quick`、`npm run build`；定向沿用 `test/v5-03-projection-cache.test.js`、`test/v5-08-retained-academic-read.test.js`、`test/v5-09-export-backpressure.test.js`、`test/v5-10-validator-safety.test.js`、`test/cv5-next-02-c-safety.test.js` 等既有套件與儲存／故事／筆記本守門。另用一個合法短流程 Chromium，查開局、Worker、讀槽、人物／筆記本及存檔隔離；不重跑三年，不把大 fixture 放進產物。按這些項目核對 V3、分片雜湊、RNG、學業、CAS／ABA、STALE／ABORT、revision／generation、合法重送、三槽與完成槽唯讀。未取得證據前一律不放行。

## 合併與退役證明（截至預備版）

| 檢查 | 結果 |
|---|---|
| 所有核准成果均已在 main／工作分支無未合併提交 | FAIL：仍有開工 56 筆及本預備報告 |
| V5 最終文件已納入 main | FAIL：工作分支僅保存預備版 |
| 原始測試與研究資料保留 | PASS：工作分支 |
| 正式遊戲程式通過本次整合驗收 | 未驗證，放行條件未成立 |
| main 未遺失既有成果、gh-pages 未改、未部署 | PASS：無相關寫入 |
| 工作分支仍存在 | PASS |
| 使用者可以自行刪除工作分支 | **NO，尚未整合** |

README 與總覽不先發布「已合併」狀態。待回歸和建置通過，才更新正式入口及最終版報告，用 GitHub 非強制、帶最新預期 ref 的快轉保留完整歷史。快轉後只讀重取兩個分支與 compare、驗證文件／程式／收據；如有錯誤，日後回復用明確的正常 revert 提交，不回寫玩家存檔、不動 Pages。待工作分支沒有未整合提交，使用者可在 GitHub 儲存庫的 **Branches** 頁面找到 `work/v5-performance-optimization`，自行點該列刪除圖示。**本輪不可刪，也沒有刪除任何分支。**
