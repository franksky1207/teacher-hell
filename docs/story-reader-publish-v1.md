# 故事閱讀器與 AVG｜候選及單獨授權發布

正式內容自本儲存庫固定 `main` 提交取得；T/G 採正式 Markdown，P 採單一正式 JSON，三類的原始證據不進公開索引。來源、轉接及允許公開的欄位依 [故事唯一入口](./story-production-v1/00-總覽與規格狀態.md) 及 [P 專屬資料契約](./story-production-v1/P事件-階段A資料契約與兩頁接線.md)。`scripts/export-story-reader.mjs` 用於 T/G 候選匯出；`scripts/p-event-stage-a/pages-plan.mjs` 用於符合契約的 P 隔離增量計畫，不能擅自觸發部署。若發布範圍不符合既有白名單，先規劃並驗收，不可退回整站覆蓋。

1. 先確認有公開發布授權及篇目／路徑範圍，固定來源 main、目標 Pages 與素材版本；合併並非發布。不得只切換來源分支設定或透過每次 push 自動部署。
2. 在隔離目錄產生候選，驗證 `/preview/`、`/stories/`、`/studio/` 的版本及共用素材參照；核對授權差異、完整清單與容量。未經授權的索引、已發故事、素材和其他同站目錄都保留。
3. 經核准才使用手動且符合當次路徑白名單的流程，核對 Pages HEAD 並普通快轉，不強制更新；競爭提交時重做差異計畫。公開後實際確認入口、完整索引、代表故事和資源能載入；保留回退點及兩邊 SHA。無法保證安全時不部署。

第 19～22 批發布後，背景驗收由 `/studio/`「美術素材庫 → 背景圖」承接；`/preview-p/` 是已退役的歷史路徑，不得復建。三頁發布須保留正式原稿與共用素材，依[實際發布和退役紀錄](19-22-三頁增量部署與背景頁退役-20261212.md)及增量工具循序驗收。

## 2026-12-12｜舊單頁 writer 退役

`npm run deploy:preview`、`scripts/deploy-preview.sh`、`scripts/deploy-story-reader.sh` 與 `.github/workflows/phase13-preview-publish.yml` 已移除；它們先前已 fail closed，並非現行正式發布流程。歷史文件中的舊路徑只作溯源，不可恢復整頁覆寫發布。

現行工具分工為 `scripts/three-page-release.mjs`（正式來源契約）、`scripts/assemble-three-page-candidate.mjs`（隔離候選）、`scripts/three-page-pages-delta/`（固定 Pages 基準、白名單及增量驗證），並依第 24 批玩家資源 manifest、seal 與既有正式發布收據核對。這些工具仍不代表自動取得部署授權。

`p-preview-publish.yml`、`story-avg-preview-publish.yml`、`story-reader-publish.yml` 雖沿用歷史檔名，目前僅做唯讀候選驗證，沒有呼叫上述已退役 writer，保留其有用驗收能力。
