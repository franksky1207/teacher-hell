# 《今天也要當導師》公開工程檔案退役收據

2026-12-12。開始時 main 為 `f40cb44621131919702cc7f52aee169dc8b7888b`，發布前納入 `56b29bdcb3cda69058dcdc140933d318a483aaf3` 的存檔稽核文件，排除規則提交後 main 為 `72446586ced0267a93d98f1112de8b79165d819f`。gh-pages 由 `983d8455ef1d3f7b17677e63a6c853b8bd1036f2` 正常快轉至 [94b5f6ee2bf8254b28365e854c137deafa8c8bcf](https://github.com/franksky1207/teacher-hell/commit/94b5f6ee2bf8254b28365e854c137deafa8c8bcf)，樹 `8f96ed2bef7be4282a9eccba7219fbb42af2d9c7`。

## 精確刪除

依 19–22 獨立退役程序從完整 Git 樹鎖定路徑及 blob。7,999 檔僅刪 10 檔，釋出 305,289 bytes。逐項比較其餘 7,989 檔的路徑、模式、大小及 Git 物件，並執行 inspectThreePageOverlay，無其他差異。一般發布的禁止刪除規則不變。未建置整站。

| 路徑 | 原 Git blob | 退役依據 |
|---|---|---|
| `preview/assets/a4fa996979b7/web/assets/README.md` | `59e56fcc1c536e2f75c17e2a85be3c553339ca2d` | 素材目錄技術說明副本，未被程式載入，來源仍在 main |
| `preview/assets/a4fa996979b7/web/health.css` | `0f1ff2950270b25461bf79329c69930f10a13b1f` | 只供工程驗收頁使用 |
| `preview/assets/a4fa996979b7/web/health.html` | `b5f8ae9b39b01940776f508db6796c798ffb88f1` | 只呈現工程合成驗收，正式三頁無引用 |
| `preview/assets/a4fa996979b7/web/health.js` | `c0674f01e1627cbaead91133105319ca4daba202` | 只由退役工程頁載入 |
| `preview/health-fixture.json` | `ff1df196d80bf5fda314ffc63377065199ed6b9c` | 合成測試資料，僅 health.js 讀取 |
| `preview/web/assets/README.md` | `59e56fcc1c536e2f75c17e2a85be3c553339ca2d` | 素材目錄技術說明副本，未被程式載入，來源仍在 main |
| `preview/web/health.css` | `0f1ff2950270b25461bf79329c69930f10a13b1f` | 只供工程驗收頁使用 |
| `preview/web/health.html` | `b5f8ae9b39b01940776f508db6796c798ffb88f1` | 只呈現工程合成驗收，正式三頁無引用 |
| `preview/web/health.js` | `c0674f01e1627cbaead91133105319ca4daba202` | 只由退役工程頁載入 |
| `preview/manifest.json` | `1b8c8e7924151c4ea0357fb928c3a3ef452d3302` | 已退役的無版本工程盤點，無正式載入方，隔離工具已切換 |

## 相依追查與防止重發

- 公開樹只有五份 HTML，移除兩份後僅剩三個正式入口。舊無版本盤點曾記錄工程檔案。全樹公開程式與網頁無直接讀取該盤點的引用。現行三頁載入器、minimal-overlay.py、build-player-resources.mjs、verify-player-resources.mjs 與 player-resource-store.js 使用共同 seal 的 moduleManifest 與 SHA-256。Service Worker 使用已固定的玩家清單，不依賴舊盤點。
- main 中 serve-isolated.mjs 原可提供舊盤點，已改依固定 Pages 提交的共同 seal 限定清單路徑並驗雜湊。隔離實測 seal 與現行清單逐位元組相符，舊路徑及不符當前 seal 的請求均為 404。正式站仍保留歷代版本化清單。
- assemble-three-page-candidate.mjs 排除工程 HTML、JS、CSS 及素材 README。合成資料和 dist/manifest.json 僅由 project.js 供本機測試，正式增量只產生版本化清單。舊 deploy-preview.sh 在任何建置前已停用。存檔研究、三年模擬、工程瀏覽器驗收與 preview-p 歷史盤點使用不同路徑，保留其本機來源。
- 保留兩個歷史 assets 模組樹其餘檔案、舊 reader 模組、studio/v-* 及所有歷代入口載入器，因仍有歷史匯入或缺乏完整退役證據。story-performance-demo.js 仍在版本清單。未移除任何故事、美術、音樂、資料庫、存檔或修復資源。

## 驗收

- npm run check 及三頁、玩家相依、資源與儲存 30 項測試通過。共同 release ID 維持 `45e4d8f6fc9be48ee155d12bc2e136936b2658c1802fa51cdde052940aa776b9`，三頁共同 SHA-256 均一致。
- 四份版本化模組清單共 1,062 筆逐檔雜湊相符。兩份玩家清單各 4,354 筆，sidecar、路徑、相依閉包均通過。現行清單逐檔驗證，iPhone、iPad、桌機各 4,246 檔。歷史版以清單、相依和未變更物件驗證，未模擬既有玩家快取或執行三年遊戲。
- [Pages 部署成功](https://github.com/franksky1207/teacher-hell/actions/runs/48972973181)。表中每個網址均以原路徑及附加時間參數兩種方式檢查。部署前 20/20 為 200 且符合原 blob，部署後 20/20 為 404，均非原內容，另確認十個回應頁面標題均為 GitHub Pages 的 Page not found。
- 公開三入口、三份 release、三個載入器、共同 seal、四版模組清單、兩版玩家清單與 sidecar、Worker、三份故事索引、教室圖及校園音樂共 24/24 檔與驗收樹相同。
- 本機與公開 Chromium 1280×720、390×844 確認下載入口、工作室背景及 AVG 清單、資料館 2,400 篇及 T1-001 搜尋閱讀。公開手機尺寸首次固定切換列表後搜尋欄不可見，改依實際可見狀態開啟列表後重測通過。工作室切換時瀏覽器中止 school.ogg 請求，另以公開網址完整取回比對成功。
