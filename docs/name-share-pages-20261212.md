# 《今天也要當導師》正式名稱與分享預覽部署收據

2026-12-12，來源 `6eea281bc6d0775cc470aab62c97facb19ce3c7c`。發布前 main 為 f0f54767a，較來源僅增加前次部署文件。gh-pages 由 59000522e 正常快轉至 [983d8455e](https://github.com/franksky1207/teacher-hell/commit/983d8455ef1d3f7b17677e63a6c853b8bd1036f2)。[Pages 工作流程](https://github.com/franksky1207/teacher-hell/actions/runs/48971976026) 三項成功。

共同 release ID 為 `45e4d8f6fc9be48ee155d12bc2e136936b2658c1802fa51cdde052940aa776b9`。[逐檔變更、雜湊與裝置差異](./name-share-pages-20261212.json)

- 以完整 Pages Git 樹重算三頁增量。新增 6、替換 10、刪除 0，沿用 4,422 檔含 513 個素材目錄檔案。三頁入口、載入器、版本、共同 seal、模組清單、玩家清單及校驗檔同步更新。T/G 索引僅 sourceCommit 改變，P 索引僅 assetCommit、sourceCommit、releaseId 改變。AVG、完成槽回顧及遊戲模組沿用原位元組。
- 26 項定向測試通過。verify-player-resources 驗證 4,354 檔，iPhone、iPad、桌機各 4,246 檔相依完整。三頁共同 SHA-256 一致，正式玩家清單內文字檔及三頁 HTML 無舊名。
- 公開網址有、無版本查詢參數各回讀 24/24 檔與候選逐位元組相符，含全部 16 項增量、教室分享圖、校門圖、遊戲、Worker、工作室、閱讀器與 T/G 基底索引。未重抓全套遊戲或使用真實存檔跑三年，未測社群平台自身快取。
- 受保護素材目錄的 README 保留原檔。三頁增量流程未涵蓋 preview/web/health.html、preview/assets/a4fa996979b7/web/health.html 及歷史靜態副本，直接讀取仍可見舊名。這些檔案未被正式三頁或玩家清單載入。
- 本機模擬 /teacher-hell/ 與公開 Chromium 1280×720、390×844 驗證三頁標題、分享欄位、確認下載入口、工作室背景及 AVG 清單、資料館 2,400 篇與 T1-001 搜尋閱讀。首次手機尺寸讀取 reputation 模組遇 503，直接重抓 200 且內容一致，公開三頁兩種尺寸重跑均通過，未見 404。切換工作室畫面時瀏覽器中止 school.ogg 請求，另直接比對音檔。
