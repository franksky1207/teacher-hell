# 26-TEST-001 驗收工具

semester-ui.py 透過 Chromium 的正式 UI 逐步操作、用 IndexedDB 正式寫入；只在隔離 localhost 使用觀測，不建立替代生涯狀態、改時鐘、改亂數或改事件。提供 --dist、--chrome、--output、--profile 和 --commit。第一次從空槽登記，--resume 才可重開同一合法 profile；必須使用相同 localhost port。--export-checkpoint 以原 UI 匯出、再用原 UI 重開比對實體 head。對合法匯出執行 node research/phase26test001/verify-checkpoint.mjs PATH 做獨立完整 v3 驗證。profile 和存檔原件必須私密，不送到 GitHub。

每次正式操作都有原始紀錄。事件只計入有正式 T/G 或 P 完成紀錄的不同實體事件，不以翻頁、數值確認、零事件或普通時段推進重複計數。共用 T/G 抽選按抽中事件數分攤各事件的讀取、驗證及存檔時數，組內完整檢查總次數則去重。來源讀取時間含資料可用前的嚴格還原、驗證及必要權威核對；持久存檔耗時含序列化、壓縮、原生 CAS 及完成確認。壓縮頁讀取量排除小型 metadata；原生 CAS 的舊頁複核是寫入的一部分，不誤寫成零 I/O。前景「有 DOM 變更後的第二個 rAF」是可畫面化的代理，不是實體螢幕光子延遲。未觀測到就留空，不填零。

compare-reads.py BASELINE CANDIDATE OUT 對同一正式建立、同 revision 的隔離 profile 副本，以 operation ID、native CAS 完成後的 revisions/generations 與確切壓縮頭 SHA 配對；摘要檔不含遊戲原件。authority-browser.py 是獨立安全回歸。記錄與進度不構成 26-TEST-002 的啟動授權。
