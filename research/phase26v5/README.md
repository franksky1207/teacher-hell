# 26-V5｜定向驗收

**只能使用合法檢查點的隔離複本。不要指定原本暫停的 Chromium profile。** `prepare-ui.py REPO NEW_TOOLS` 以工作分支既有的 V4 正式 UI 測試器產生有界工具。將指定的正式 `src/` 及 `web/` 建為本機候選，沿用正式來源素材；不應再對遊戲程式套研究補丁。

- 指定 `--restore` 限空白隔離 profile，另指定預期 generation 與終點（最多 32 筆）。測試器只能使用既有生涯。高二下 r10197→10225，關閉 Chromium，重開後 r10225→10226；高一上 r3612→3616→重開→3628。
- `export-slot.py` 由關閉遊戲畫面後另開 Chromium 執行正式匯出 Worker；比對 SHA-256 與 `cmp`，不在活著的完整遊戲 Worker 旁邊多開一個全世界匯出。
- `native.py` 用已合法保存的 r3616 可攜 V3 與測得的正式下一筆請求。先以原 gzip adapter 匯入同一個玩家 slot DB，讀取時不改格式。對正式考試提交注入原生 abort，驗證 revision／generation、原生 head 仍相同；再測合法首寫轉換、重送、兩個 Session CAS、重啟後合法匯出。不建立新生涯。
- `core.mjs` 可用 `node --preserve-symlinks research/phase26v5/core.mjs CANDIDATE` 單獨執行。 `measure.py` 驗證同一操作及歷史／token 後產生去識別的 P50／P95／P99／最大值。
- 可攜 V3、原生檢查點、完整 Chromium profile 與原始未去識別的測試資料不進 Git。遊戲 V3 格式不變；本機資料布局改為 V5 後，較舊可執行版若需回讀，透過已驗證的 V3 匯出／匯入，不能直接把舊程式指向新實體布局再次寫入。
