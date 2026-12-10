# 21-D 自動參數搜尋

只在試驗分支使用。結算、事件日期、故事效果與亂數由第一批 d726f1f 的數值模型提供；初始精神、假日精神增量、精神學期保底是候選控制。其餘三狀態不變，原倍率 200/400、最低狀態優先用卡與原有補給不變。候選文件分別列出簡單、普通、困難的精確值、相對基準與上一輪的變更及機制理由。各路線從原始基準建立，不將上條路線的設定疊到下一條。

- 每組三個 Worker，以同步屏障起跑；成功組的三個時間區間須有交集。首個達 2,000 次者淘汰該輪，立即停止其餘 Worker，不補組，技術中斷不等於淘汰。
- 每組與每輪都有獨立序號，逐筆以原子改名、fsync、前後雜湊保存。重啟先核對整份日誌，跳過已提交組別。開始過但尚未完整提交的組可重跑。
- 排名只接受 100 組 300 筆都完成且 E 嚴格介於 100 和 500 的輪次，按兩段相對誤差排序。搜尋停止容差：兩段比例均落在 2.7～3.3，至少五組。這是試驗操作門檻，不是正式分數或遊戲規則。

從儲存庫根目錄：

1. `node simulation/phase21d-auto-search/recovery-test.mjs simulation/phase21d-auto-search-data`：在隔離測試資料以 SIGKILL 驗證已提交配對、未完整寫入、重啟及毀損拒絕。
2. `node simulation/phase21d-auto-search/run.mjs simulation/phase21d-auto-search-data --replay-baseline`：重播第一批第 24 組，核對三難度四項原始數據。
3. `node simulation/phase21d-auto-search/run.mjs simulation/phase21d-auto-search-data`：啟動或依日誌續跑（Linux/node 24，單一控制器鎖）。
4. `node simulation/phase21d-auto-search/export.mjs simulation/phase21d-auto-search-data simulation/phase21d-auto-search-published`：在不干擾程序的情況下匯出 GitHub 檢查點與每輪四項數據。
5. 必要時，從已驗證備份還原到空目錄：`node simulation/phase21d-auto-search/export.mjs simulation/phase21d-auto-search-published simulation/phase21d-auto-search-data --restore`，再以步驟 3 續跑。丟失任何尚未備份組別時，以日誌為準，不得假造結果。

當已有完整實測的單難度設定，優先用同路線資料搭配有望達標的參數；預估不列排名，新的組合仍完整重跑 300 筆後才評選。
