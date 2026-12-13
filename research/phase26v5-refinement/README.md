# V5 精修定向驗收

基準為 V5 `3f8c51b`，使用既有 [V5 工具](../phase26v5/README.md) 與原本合法的兩份檢查點。只使用空白隔離 profile 或該次專用 profile，不讀寫原 profile，也不開新局。正式頁面使用 localhost，遊戲與 Worker 的程式皆為各自鎖定的基線／候選，不能用無畫面 runner 的時間冒充玩家等待。

- `indexes.test.mjs`：以 `node --preserve-symlinks indexes.test.mjs CANDIDATE` 執行。查核曝光事實位置、同槽 COW 修改／失效、面板歷史順序、延遲抵達的正式 P 收據及中止不發布。
- `summarize.py BASE_LOGS NEW_LOGS OUTPUT START_REV END_REV`：比對逐筆正式請求、token、歷史增量及畫面游標；輸出只有日期、操作、次數、毫秒，不包含玩家或個別人物資料。完整 V3 比對獨立使用兩邊正式匯出器，執行 `cmp`、SHA-256。
- `native-opening.py`：合法 r3616 V3 存檔複本與同一系列取得的 r3616、r3617、r3618 請求；測試正式原生 abort、舊版遷移、CAS、重送、三槽、關閉並重讀，以及 opening 變更前對非 witness 分片的原子前像驗證。只可用測試 profile。

儲存讀取、驗證、Worker、UI 各自採同一跨階段探針；區間可相互包含，不能相加。歷史異動、正式 JSON／RNG 或存檔不入 Git；報告不把測試環境崩潰當成 gameplay 缺陷或驗收通過。

`late.json.gz`、`early.json.gz` 可用 `gzip -dc` 讀取。兩者為去識別逐筆配對及各階段統計，不含請求原文或存檔。
