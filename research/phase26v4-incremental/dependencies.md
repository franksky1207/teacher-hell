# 26-V4｜交易運算依賴盤點

範圍是第四代保留候選的執行路徑，不把主分支或公開站當成已採用。以下「仍全量」須區分：(a) 正常暖路徑剩餘工作；(b) 合法邊界需要正式全量；(c) 本次尚未量到或未驗證。不能用一次大型 Hash 相同證明所有歷史長度及所有流程都等價。

| 正式系統 | 一筆普通交易的入口、依賴與修復 | 已保留或尚未增量化 |
|---|---|---|
| 學業、成績、學分、考試、升學 | `transactions.js` 的 `school-action`／`finish-slot`／`advance-time` 到 `academicTermStatus`、`compileAcademic`。`academics.js` 的日常學業投影從嚴格已驗證輸出開始，只套用新增列，核對 academic RNG 鏈。 | 真正的學業輸入編譯及效果仍按原模型；寫入時仍需要完整分離學業物件，學期考試會計算所有應考者，`entrance.js` 依資格及最新收據，七八月流程未測。 |
| 教師四狀態及六能力 | `transactions.js` 的 `syncNumeric`、`naturalAt`、`prepareDraft` 延續 V4 同日快徑及可信數值來源；`homeroom.js`／`annual.js` 的已失敗、已結算查詢改走共享歷史鍵。 | `changes/settlement.js` 及 `evolution` 原本的相互依存校驗保留。跨日、救命卡、實際狀態歸零及結算不可重用上一日結果。未證明所有數值收據查詢都不再掃舊資料。 |
| 人物狀態及學籍 | `academic-movement.js`、`academic-roster.js` 仍以正式名冊、轉入及當日時段查人；`phase20-avg-state.js` 從指定類型讀制度演出而非每次掃完整 history。 | `model.js` 人物及事件參照、整份名冊投影和學籍異動原驗證不變。未把排除轉出或歷史學籍的查詢改成只用目前名冊。 |
| 關係、信念、知識、事件影響 | `model.js` 的 `findEvent`、`findFact`、`findKnowledge`、`syncWorldKnowledgeReferences`；`transactions.js` 的 learn/belief/result 依現時關係及事實。 | V4 原有 COW 及舊的序列內參照索引保留。本批未把跨交易人物信念、關係聚合或所有事件／事實 ID 索引正式化，避免將目前資料當成歷史視圖。 |
| T/G/P 故事 | `p-career-state.js` 用原 reducer 續算日鎖、使用 ID、翻頁及零事件旁白輪播；`tg-career-state.js` 以同一契約續算日鎖、RNG 來源、使用 ID；生命週期依事件 ID 查首筆正式歷史。 | 角色資格、候選目錄、`tg-career-casting.js` 的曝光證據及權重仍按原規則計算。須另證明 exposure facts／人物隨時間的有效性可從增量狀態攜帶。P/T/G 的驗證器未改。 |
| 校務、班級、學籍、制度 | `campus.js`、`transactions.js` 以當日、cursor 或少數 history 類型檢查已處理、預約和事件；相同純 `pendingSchoolEvent` 檢查不重複呼叫。 | 既有 `institution-rules.js` 到期案件及文件驗證、既有有效事件和名冊掃描保留。短測含正式校務，不等同驗收每一種行政案件或學籍異動。 |
| 日期、課表、假期、到期 | `schedule.js` 與 `transactions.js` 用 cursor 查本時段收據、用日期查活動。正式教學、假期與預留活動用原日曆，不改跨日順序。 | 不合併多日或略過法定交易。後段暑期流程、長假界線及特殊待辦仍需要定向驗收。 |
| 歷史、交易收據、事實與索引 | `history-query.js` 預建 type/date/cursor/event 桶給內部 compiler；原有 `commit-index.js`、原生列級差異及 CAS 保留。後繼只依當次追加更新索引，不建立另一個 journal。 | 嚴格 V3 讀取及外部匯入必須重建、驗證所有必需資料；本批未重寫原生資料行或證明所有歷史視圖已增量化。 |
| 學期、學年、結算 | `reviews.js` 日常只看正式回顧／閱讀類別，`annual.js` 查已正式年度成果。 | 正式學期事件推薦、結算及年末確有需要讀期間事實，維持原優先次序。早期短測包含期末考及回顧；年度結算與三年後升學未測。 |
| Worker、交易與寫入 | `storage/session.js` 原生成功後發布共用索引及學業狀態；`format.js` 僅在嚴格證據已知時把已做完的投影留作來源；`tracked-cow.js` 拒絕非同一原身分的舊列前綴。 | 不動 `materialized.js`、原子提交、Worker 差異或公開 V3。冷啟動仍完整讀取邏輯材料；部分 renderer 載入、舊參照與非增量操作需專項量測。 |

## 共同規則

只允許現有可信存檔 Session 的獨占同步 compiler 使用：已驗證凍結 source → Exact COW prefix → 局部 projection / reducer → V4 原有驗證 → 原生 CAS 完成 → 發布。若任一條件不成立，同一查詢恢復原始讀法；失敗草稿不寫回來源索引，不能先發布。有新 opening、特殊非增量操作時，只有原嚴格驗證成功後產生的擁有狀態才可能在持久提交後重新裝入，不憑頭部長度承接。位置不同而規則允許重算的操作仍重算。

首要後續精查：在期末大筆操作、日常校務和 T/G 確認分開剖析，尤其 `pendingSchoolEvent` 的動態候選、事件／事實／知識參照索引、數值快照與正式驗證。其次是冷讀材料的實際依賴，**不要藉由推遲嚴格驗證或增加第二個引擎達標**。
