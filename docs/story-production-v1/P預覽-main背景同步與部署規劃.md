# P 專用預覽｜main 背景快照與版本同步

> 僅供 `work/p-events-pilot-20261205` 的 P 測試預覽使用；本流程在授權執行之前不會建立公開頁面、上傳素材或修改 main。P 預覽與既有 V1 `/preview/` 分開，目標 `/preview-p/`。

## 一、來源及版本規則

- **P 程式／故事**：來自 P 工作分支當次發布 commit；不拿 main 取代 P 程式。
- **已核准正式背景圖與美術清單**：同一次建置時從**同一個固定 main commit** 取得 `web/background-scenes.js` 及 `web/assets/backgrounds/` 的橫直 WebP。預覽建置時讀取最新 main，再鎖定該 commit，不能使用 main 不同時刻的清單與圖片。
- **兩種時間戳**：`/preview-p/p-preview-background-source.json` 記錄 main 的 40 碼 SHA 和版本／圖片數；versioned JS 目錄採 P commit 前 12 碼加 main commit 前 12 碼，避免舊 JS 混入新圖。
- **不要把背景提交到 P 工作分支**；從 main 取得圖只是在獨立部署產物中暫時放置。正式美術保存於 main，P 事件最後才整體合併 main。
- `art/p-backgrounds` 為 Dot 候選製作及集中審核的分支，**未核准圖片不進 main，也不自動進 P 正式預覽**；需要審核候選時仍可在美術暫存分支或另行授權的候選審核流程處理。

## 二、目前已準備的工具（尚未部署）

1. `scripts/deploy-p-preview.sh`：僅在 P 工作分支上執行；從單一 main commit 取得場景清單與背景圖，建置獨立 `preview-p/`，保留原 `preview/`。
2. `scripts/verify-p-preview-backgrounds.mjs`：檢查每個場景版本都有 desktop/mobile 的非空 WebP 檔、檔名唯一，更新 manifest，記下 main commit；缺圖則直接停止，避免發布半套清單。
3. `.github/workflows/p-preview-publish.yml`：預留手動發布工作流程，與既有 V1 預覽發布共用 concurrency group，避免 Pages 同時寫入。

**限制：** GitHub Actions 的 `workflow_dispatch` 在部分操作入口需要工作流程檔已存在於預設分支；目前新工作流程只存 P 分支，**不能宣稱它已可從 Actions 畫面直接啟動**。未來若決定實際上線 `/preview-p/`，須先確認可用的手動發布入口或另行核准對 main 增加最小啟動器。**本次不部署**。

## 三、每一組圖片的接入時機

1. Dot 在 `art/p-backgrounds` 產圖、完成技術驗證，供使用者集中審核。
2. 使用者美術核准後，經授權把核准 WebP 與合法背景清單一起加入 main，不能先加入圖片卻漏掉清單；既有 V1 美術預覽依 main 發布流程更新。
3. 需要刷新 P 預覽時，從新的 main commit 再執行上述建置／獨立發布；**不必修改 P 故事分支或把圖片複製提交進去**。P 故事場景代碼是否可合法播放仍受 `src/runtime/story-scenes.js` 的映射約束，與圖片清單同步是不同的測試。
4. P 事件／AVG 最終驗收後，P 程式與故事再統一合併 main；之前已進 main 的美術不重複合併。

## 四、相容及驗收

- `main` 既有背景 27 場所／41 版本／82 張為基礎；後續每次以 main 實際核准清單為準，不假定 32 張新場所已存在。
- 每組應用新背景後，檢查八大分類（隨核准進度逐步擴充）、橫式／直式切換、縮放、單雙人＋對話框遮擋與 AVG 場景映射；未知／未核准圖不能以另一場景冒充。
- P 預覽僅是一個測試部署；**不改 V1 現有 `/preview/` 內容、不寫玩家正式存檔、不發布遊戲正式版本**。
- 工作流程、GitHub Pages 實際發布和瀏覽器載入目前**尚未實測**；部署前必須驗證 GitHub Pages 的保護、容量、權限與相容性。
