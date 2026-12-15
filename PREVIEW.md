# 本機開發預覽與公開發布界線

預覽使用 `development` IndexedDB 命名空間，與 `player` 分開；公開預覽不應有私密資料或玩家存檔。

- 本機：使用 `.nvmrc` 指定的 Node.js，執行 `npm ci --ignore-scripts`、`npm run build`、`npm run preview`。需要驗證實際立繪切圖時，先依素材契約準備 Python、Pillow、NumPy 與核准素材，執行 `python scripts/portrait-calibration.py`。
- 正式故事來源為固定 `main`，內容與審稿界線依 [故事唯一入口](docs/story-production-v1/00-總覽與規格狀態.md)。T/G 與 P 依各自契約生成本機候選，不從某舊工作分支或公開網站倒推原稿。
- 正式公開入口為 [正式遊戲](https://franksky1207.github.io/teacher-hell/)、[故事資料館](https://franksky1207.github.io/teacher-hell/stories/) 和 [演出工作室](https://franksky1207.github.io/teacher-hell/studio/)；已發布結果不等同 `main` 最新提交。背景驗收改由工作室「美術素材庫 → 背景圖」承接。舊 `/preview-p/` 不再建置或重新發布；公開舊目錄已依授權完成退役；歷史證據見 [三頁發布與背景頁退役紀錄](docs/19-22-三頁增量部署與背景頁退役-20261212.md)，不得復建。
- G4 舊 `/preview/` 首頁、`/audio-test/` 皆已退役；`/loading-test/` 維持退役。`/preview/` 下被正式根入口或兩站引用的模組、Worker、清單與素材仍保留，不是第二份可開啟的遊戲。見 [G4 部署與驗收](docs/G4-正式發布與三站驗收-20261215.md)。
- **只有明確發布授權才允許手動部署。** 不在普通 push／PR 中部署，不以舊整站腳本覆寫。固定來源及目標 SHA，先核對差異與素材不可變，再依 [正式發布說明](docs/story-reader-publish-v1.md) 確認。Actions 綠燈不等同站點實際可讀。
