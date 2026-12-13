# 26-V4：隔離建置與短程驗收

- BASE：從 TEST-004-R 的 `perf-menu` 隔離產物執行 `python build.py BASE PROBE`，只加入相同 profiling。
- RETAINED：`python build.py BASE NEXT --candidate`，只啟用對照驗證過的交易精修。
- TRIAL：`python build.py BASE TRIAL --candidate --cold-trial`，另外啟用試驗的冷讀索引收斂。試驗冷讀量不減、耗時沒有穩定改善，非預設候選。
- 重用 TEST-004-R 的 `import-fixture.py` 匯入 r1474 原件及 `play-clean.py --resume --shared-memory --limit-commits 24 --export-checkpoint`。三份獨立 profile、同正式操作；不得將原件或完整匯出提交到 Git。
- `cold-pair.sh` 比較相同的 r87、r855、r1474 原生 profile 複本。每次全新 Chromium 程序，到真實控制項可操作和第一筆合法交易，另做零寫入正式 V3 匯出。僅複本的第一步交易接受後即停。
- `guards.mjs` 驗證同日重用、非法邊界拒絕和正式新一日無退化；另沿用 TEST-004 Node 與原生 Chromium 安全閘。
- `receipt.json` 留存完整比較、雜湊、樣本分布和逐筆交易摘要。所有實測都在隔離測試命名空間，沒改自動存檔節奏或公開版本。
