# P 專用預覽｜三來源背景快照與獨立發布

> 2026-12-05 更新：P 預覽使用 **P 工作分支程式 + main 正式背景 + art/p-backgrounds 候選圖**，不將候選圖複製提交到 P 分支，也不逐組推送 main。P 預覽仍是獨立的 `/preview-p/`，不觸碰 V1 的 `/preview/`。`/preview-p/` 是純背景美術驗收頁，不是 P 遊戲預覽。只打包背景網頁、CSS、背景元件、清單和圖檔，不發布遊戲、立繪、人物剪影、表情圖、故事播放器、音樂或 AVG。遮擋測試以 CSS 示意。

## 一、三個來源與固定版本

| 來源 | 用途 | 狀態 |
|---|---|---|
| `work/p-events-pilot-20261205` | 背景驗收網頁、樣式、元件與 32 場所正式規格名冊 | 當次 P commit |
| `main` | 既有正式背景與 `web/background-scenes.js` | 固定 main commit |
| `art/p-backgrounds` | 已提交的候選 WebP（橫直完整一組） | 若分支存在，固定 art commit；尚不存在時為 `none` |

發布時依 [正式技術名冊](./P背景素材-候選名冊.md) 讀出 32 個新場所及版本，從固定 main commit 取得原有正式背景與清單，再只從 art commit 取得**名冊中允許且橫直成對**的候選 WebP；不取用 art 分支其他素材、原圖、ZIP 或進度文件。預覽產物中的 `web/background-scenes.js` 在**建置時生成**八大分類、73 個時段版本，對 32 個新場所標示候選或尚未製作。P Git 歷史不保存候選二進位圖或生成清單。

## 二、狀態與影像處理

- 原有 main 圖：`正式素材`。新圖在候選分支成對存在：`候選測試（未核准）`；尚未上傳或只有單一方向：`尚未製作`。**預覽狀態不是正式核准紀錄**；核准以使用者審核與 Dot 進度表為準。
- 若之後 main 已有同檔名的正式圖，應**以 main 優先**，不可讓 art 候選覆蓋正式圖。新的正式場所若已進 main，完整分類與狀態應在後續正式接入工作中與 main 清單對齊。
- 建置時驗證 8 分類、73 場景版本及 32 新候選的狀態；已顯示圖片橫直檔案須非空且是 WebP；缺少候選可以正常發布，缺少 main 正式圖則停止。檔案格式與完整解碼驗收仍由 Dot 原始圖檢查負責，預覽檢查不是正式素材驗收。
- `p-preview-background-source.json` 記錄 P/main/art 的實際 commit、可顯示與待製作數量；`p-preview-background-index.json` 記錄候選完整組清單。部署時以三個固定 SHA 建置，並透過 manifest 保存發布檔案雜湊。
- 一組新圖上傳 art 分支**不會自動觸發 Pages 部署**。需使用者明確要求，才集中更新 P 預覽。不影響 main 的現有 Actions。

## 三、實際檔案與發布限制

- `scripts/deploy-p-preview.sh`：P 分支手動發布腳本；下載固定 main 版本的背景，選取固定 art 版本的成對候選，建立 P 預覽再寫到 gh-pages 的**單獨 `preview-p/` 路徑**，保留原 `preview/`。
- `scripts/assemble-p-preview-backgrounds.mjs`：將 main 背景清單與 P 名冊合成**只存在於建置輸出**的預覽清單，產生候選狀態。
- `scripts/verify-p-preview-backgrounds.mjs`：比對預覽清單、橫直圖與來源版本，更新建置 manifest、記錄快照。
- `web/background-preview.js`：沿用現有的分類、時段、橫直及放大控制；單人、雙人及對話框都是 CSS 示意。入口為 `web/p-background-preview.html`。
- `.github/workflows/p-preview-publish.yml`：保留**手動**工作流程，與 V1 發布使用同一 concurrency 群組；不因 art 或 main push 自動觸發。工作流程只在 P 分支，GitHub Actions 手動啟動可能仍受預設分支註冊限制；此限制尚未實測或解除。

## 四、分支、更新頻率與批次合併（補充確認）

| 時點 | 提交／使用位置 | 發布行為 |
|---|---|---|
| Dot 完成單一場所橫直式並驗證 SHA256 | 只提交 `art/p-backgrounds` 及進度 | 不觸發 main Actions，也不自動刷新 P 預覽 |
| 使用者需要集中檢視數組候選圖 | 以固定 P／main／art commit 組裝 `/preview-p/` | 經另行授權才手動發布，與 V1 `/preview/` 隔離 |
| 使用者核准某批圖片 | art 分支進度記錄已核准 | 不等於正式圖已合併 main |
| 決定正式整合已核准圖片 | 依另行授權將核准 WebP 及必要場景清單**批次**進 `main` | 原本 main 對背景檔案的 push 監聽仍可能觸發 V1 Actions；不表示已停用 |
| P1～P5 事件、AVG、相關功能全部完成驗收 | 另行合併 P 程式與故事進 `main` | 不與每組美術製作綁定 |

**預覽與正式發布各自獨立。** P 測試站可以使用 art 分支尚未核准的完整候選圖，並標示「候選測試（未核准）」；正式來源仍是 main。P Git 歷史不保存候選 WebP；`art/p-backgrounds` 不因完成一組圖片就觸發 Pages。首次發布以實際 Pages 版本與瀏覽器驗證為準。

## 五、整合與驗收界線

1. Dot 在 `art/p-backgrounds` 每完成一組即提交；P 預覽只在需要時整批刷新，供使用者看候選效果。
2. 使用者集中核准後，**不必立刻放 main**；待核准背景批次整合 main，再依當時策略更新 V1 美術預覽。既有 main 發布監聽可能在批次推送時觸發一次 Actions，此次不修改其設定。P 故事／AVG 完整測試後另行整合 main。
3. **素材清單與 AVG 合法場景代碼是兩回事**。八大分類的預覽並不表示 `src/runtime/story-scenes.js` 已能播放這 32 個新場所；AVG 接線仍待後續獨立完成。
4. 純背景發布不修改 main、T/G、故事或正式人物系統；任何超出背景驗收的功能須另行授權。
