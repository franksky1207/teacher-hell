# 26-V4 增量運算候選：重現方式

1. 先依上一階段 `research/phase26v4/README.md` 建立 **RETAINED**，不要使用冷讀試作。執行 `python research/phase26v4-incremental/build.py RETAINED NEW_OUTPUT`。新增目錄只掛載未改的檔案，15 個程式由 [補丁](incremental.patch) 及 SHA-256 鎖定。此工作分支不改公開發行流程。
2. 執行 `node --preserve-symlinks research/phase26v4-incremental/guard.mjs NEW_OUTPUT`；測試只用最小的索引資料，不會建立遊戲生涯。
3. `prepare-pair.py REPO NEW_TEST_TOOLS` 從上輪測試工具生成正式 UI 配對工具；必須指定已確認的來源 revision、最多 32 筆合法操作及終點。**只在已關閉原 Chromium 的隔離複本上跑測試，切勿指定原 profile。** 高二下固定 r10197 → r10225 → 關閉 Chromium → r10226。高一上從已驗證 r3612 快照各自還原到新隔離目錄，跑 r3616 → 重開 → r3628。
4. 每輪透過正式 Worker 匯出並比對完整 V3。逐筆資料以 `measure.py` 輸出的去識別收據為準；其中 UI 時間從點擊到下一個實際控制項，含自動化輪詢與頁面動作，不是 Worker 純計算。Cold 導航時間到正式讀檔成功；不把它當成操作已就緒的總啟動時間。
5. `native-abort.py` 讀取實際 baseline 請求，在候選複本的 IndexedDB 原生寫入排入後呼叫既有測試 hook 中止；只驗證既有原子性和重開，沒有另加備援。已執行 r3616 考試操作，在同一相同 generation 重新打開，下一步仍由 UI 照原流程完成。

未提交正式存檔、檢查點原件、Chromium profile、私人存檔身分或遊戲原稿。只保存可追溯的操作、日期、時間、輸出 SHA-256 與程式。
