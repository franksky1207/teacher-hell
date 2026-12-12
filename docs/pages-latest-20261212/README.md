# 《今天也要當導師》歷史發布資源退役收據

2026-12-12。僅保留線上最新版。以 [退役清單](retired.tsv) 鎖定原始路徑、Git blob、大小及理由。[保留清單](current.tsv) 逐檔列出相依來源。

| 公開檔案 | 檔數 | 位元組 |
|---|---:|---:|
| 清理前 | 7,989 | 837,786,727 |
| 精確刪除 | 3,599 | 76,626,353 |
| 清理後 | 4,390 | 761,160,374 |

Git 樹的檔案大小合計下降 9.15%。新增與替換均為零，正式遊戲下載量不變。未重寫 Git 歷史。

- 起始 main 為 `d5b4eec096ec8fd42d1d7d6b3e83edc99047c71a`。保留施工中新進的存檔修復 `23a1072d1b5625d08bee64be9d5e0750f760945f`，在其上提交[發布規則](https://github.com/franksky1207/teacher-hell/commit/8030a0ca14e3b1df391ee0cb4e8d62a20c8fb019)。本次不發布額外遊戲變更。
- gh-pages 由 `94b5f6ee2bf8254b28365e854c137deafa8c8bcf` 正常快轉至 [0cf1d40497d0fc15985ef2f20bbe470f7bc760cd](https://github.com/franksky1207/teacher-hell/commit/0cf1d40497d0fc15985ef2f20bbe470f7bc760cd)。GitHub 遞迴樹 API 完整回讀 `feab6ef2e0a3fe9c7a93c3b1a05271f81f606d1e`，全部 4,390 個路徑、大小與 blob 相符。
- 三頁共同 release ID 維持 `45e4d8f6fc9be48ee155d12bc2e136936b2658c1802fa51cdde052940aa776b9`，正式內容來源為 `6eea281bc6d0775cc470aab62c97facb19ce3c7c`。三份 release.json 均指向相同共同 seal 雜湊。

## 保留集合與退役判定

1. 以三頁 HTML、release.json 和對應 release-entry 為入口，核對 HTML、CSS 及 262 份 JavaScript 中由專案解析器辨識的 1,204 條相對模組引用。共同 seal 指定 preview/manifest-45e4d8f6fc9be48e.json，其中 270 個模組及樣式逐一核對 SHA-256。部分路徑帶有較早的版本字串，仍由現行清單固定，例如遊戲及工作室載入器實際匯入的 game.r-7d1563d9b090e183.js 和 studio.r-7d1563d9b090e183.js。
2. 玩家清單 4,354 筆全部保留。補入 25 份未包含在玩家下載的正式模組清單項目、6 份工作室與資料館入口檔，以及 .nojekyll、玩家清單及 sidecar、註冊用 Service Worker、AVG 的 preview-release.json。後者由 story-performance-preview 的 loadPreviewReleaseInfo 讀取。
3. 三個載入器與 pinned-tg-story.js 都驗證 stories/data/index.json、formal-data 差量及 P 索引。舊基底索引仍參與現行版本指紋。舊 detail 欄位是格式驗證用的識別字串。工作室以 formal-data/ 取得 sha256-pinned-markdown，資料館同樣使用 loadPinnedStoryDetail，兩者從 preview/content 取正式原稿。逐 ID 核對後移除 2,400 份舊 T/G JSON、500 份同 ID 已被新雜湊取代的 P 匯出及舊讀者封裝。所有 3,018 份正式 T/G/P 原稿與 main 位元組相同，現行 618 份 P 索引指定的詳細檔也完整保留。
4. 移除兩棵歷史 assets 樹、舊工作室、舊讀者、過期程式和樣式、12 個過期入口、3 份舊模組清單、1 份舊玩家清單及其 sidecar、空目錄佔位。18 張歷史 PNG 均另有現行路徑且 blob 相同。無任何正式媒體或故事來源刪除。
5. assemble-three-page-candidate 排除 .gitkeep。minimal-overlay.py 在增量計畫列出 currentPaths 及 reviewOnlyOutsideRelease，保留原始刪除與素材保護，未提供自動刪除權限。用線上 seal 對應的固定來源重算，與獨立保留集合完全一致。以清理後清單再試算一次，新增、替換、刪除及集合外路徑均為零。未來版本仍應分開審核退役差異。

## 隔離驗收

- npm run check 及三頁、玩家相依、資源儲存與智慧預載共 34 項測試通過。verify-player-resources.mjs 驗證現行玩家清單、sidecar、完整位元組、雜湊、裝置選擇和相依閉包。每裝置 4,246 檔，手機 694,215,919 bytes，平板及桌機 694,023,921 bytes。
- 直接使用候選版 loadStoryIndex、loadStoryPreview 及 loadPRelease、loadPStory，逐篇編譯 648 篇 T、1,752 篇 G，驗證 618 篇 P。216 張背景全數校驗。Chromium 模擬手機、平板及桌機均完整下載並顯示首頁，各取正確方向 108 張背景。手機和平板另測旋轉。未逐幕人工評估。
- verify-player-download-browser.py 使用獨立暫存設定檔測暫停續傳、同版重載、關閉瀏覽器後離線冷啟動、指南、T1-023、G0904、P1-001、缺件阻擋及連線補正。verify-player-device-browser.py 操作工作室系統開場、G0904 閱讀、離線建立新生涯、首日重開、匯出及匯入，短流程零網路回應。未清除 IndexedDB，未跑三年、日期快轉或製作通關存檔。
- verify-player-update-browser.py 以隔離舊站切換至刪除後的新站。破損位元組重試三次後拒絕啟動，已知有待更新時阻止離線誤開舊版。修正後切換成功，背景未重抓，混版索引遭拒。Service Worker 的 client pin 限制已開分頁使用同一份本機快照，未提供從已刪除路徑重新下載歷史版本的入口。保留本機更新交易和雜湊快取隔離，不要求舊分頁即時清空。實際公開測試不操作個人存檔。

## 公開回讀

[GitHub Pages 工作流程](https://github.com/franksky1207/teacher-hell/actions/runs/48974413851) 已成功。[驗證紀錄](verification.json) 包含裝置、斷線、更新及公開抽驗的 SHA-256。下載與離線測試在與發布 Git 樹相符的隔離站完成。sameV3Saves 欄位記錄是否啟用額外的設定測試資料，本次未啟用。

- 公開 Chromium 1280×720 與 390×844 均顯示下載入口、工作室背景及 T1-001 演出、資料館 2,400 篇與 T1-001 搜尋正文。切換畫面時瀏覽器中止 school.ogg 或 conflict.ogg 的載入，另從公開站逐首完整取得 7 首音樂，比對內容相同。
- 現行資源抽驗共 37 個不同網址，含三頁、共同 seal、載入器、模組及玩家清單、校驗檔、Worker、T/G/P 原稿與索引、背景、人物及音樂。均為 HTTP 200 且與驗收樹逐位元組相同。current.tsv 的「—」表示只透過完整 Git 樹與隔離版驗證，未另做逐檔 HTTP 抽驗。
- 3,599 個退役路徑逐一向公開站執行 GET，全部取得 HTTP 404 且回應本文包含 GitHub Pages 及 Page not found。逾時、連線錯誤或 5xx 均不計為成功。完整結果見 retired.tsv 的 http 欄。
