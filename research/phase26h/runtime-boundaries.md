# 26-H｜正式存檔呼叫鏈、學期與回溯邊界

基準：GitHub `main@838a74b5ec0807a71e20067268ec5226a0f22dbc`（tree `69967af69769bf943448f3102bef600e36bd1cfc`）。校曆欄位與日期由正式函式 `semester`、`assessmentCalendar`、`calendarDay`、`yearData` 查詢；實存內容取自唯一自然生涯既有 2029-03-08 檢查點（209,665,175 bytes；SHA-256 `60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37`）。本項唯讀觀測，不運轉新生涯，不改寫原件或正式程式。

## H1｜持久層與邏輯驗證

1. 外部 v3 schema 為 `kind/version/world/opening`，另容許符合正式凍結規則的 `postGraduation`。實際兩個世界各有 `kind/schemaVersion/versions/identity/position/numeric/random/enrollments/events/extensions`。現況 runtime journal 在 `extensions["teacher-hell/world"]`：`revision/plan/facts/claims/knowledge/disclosures/history/commits/stages/effects/numericArchives`（另含版本）。`numeric` 有 `version/attemptId/evolution/random/receipts`，其 evolution.world 持有教師能力與狀態、班級、人物、學籍、關係等有效世界。版本／政策、救命卡、學期與年度基準等 extensions 不等同歷史展示；不可直接移出熱狀態。[格式](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/format.js#L13-L60)、[模型](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/model.js#L217-L265)。
2. 每次短命的寫入 Worker 進入正式 session（`web/progress-worker.js` 的寫入分支；`src/storage/session.js:30–47`）。`storage.read(slot)` 從同一原生唯讀交易取得 head、持久 generation 與全頁；依摘要核對 gzip 的頁數／checksum，依宣告大小解壓並嚴格 UTF-8，解析完整 JSON；`checkedSave` 獨立驗證 world 和 opening，再比較兩世界的正式規則、人物、校曆、能力收據前綴、journal 前綴等。有效 slot token 是 generation + careerId + attemptId + revision，壓縮實體權威另含實體大小、頁數與雜湊。單看 token 或畫面快取不會使未驗世界變可信。[IndexedDB 讀取](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/indexeddb.js#L69-L131)、[格式](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/format.js#L15-L71)。
3. `execute` 核對預期 token 與現行 head，同一 `(attemptId,operationId)` 精確請求才可回放收據；發現 payload 或世代改變不能把舊結果提交。`prepareWorldOperation` 在前後各作 `restoreWorldState`（正式檢查＋分離副本），產生 `historyIds/numericReceiptIds/draws`，再由 `prepareVerifiedCommit` 走一次 `createSave(world,opening)` 嚴格檢查並隔離提案，產生一用 capsule。這些是分開的實際驗證，不是只在讀檔做一次 checksum。[session 交易](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/session.js#L74-L109)、[prepare](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/transactions.js#L715-L789)、[一用 ownership capsule](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/verified-import.js#L7-L33)。
4. `writeVerified` 消耗 capsule 後走 `writeOwned`；大檔從完整兩世界的 v3 結構分塊序列化後送同一 gzip stream，再生成實體頁與壓縮 checksum。完成壓縮才開 IndexedDB 讀寫交易；重新比對 expectedToken／必要 generation，更新持久計數，整份重寫頁與 head。不是增量只寫尾端，也不是為 opening 重用已壓縮物理頁。[完整壓縮](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/indexeddb.js#L45-L67)、[CAS 寫入](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/indexeddb.js#L181-L217)。26-F 的查閱 Worker 在同槽同實體版本重用驗證過的投影，不會替正式 Writer 供給寫入可用世界。
5. 進入七八月後資料有獨立 `postGraduation`，但不是另一個槽或可隨意首尾連接的世界。年度和職涯結算必須先凍結六月教師檔，暑期收據必須綁定 `careerId/attemptId/completionId`、政策及前一收據，重播再比等效結果。`advanceSummer` 正式讀 durable 版本和核對同槽，寫新暑期 envelope 仍走現有存檔契約。[夏季持久層](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/summer.js)、[凍結／夏季收據](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/post-graduation.js)。

### 資料可封存不代表規則可不讀

| 資料 | 應視為何種候選 | 現行完整依賴或限制 |
| --- | --- | --- |
| `history[]` 舊學期已提交列 | 可以把位元封存；不能丟棄、重排或重新編號。查閱和稽核要能取回原列。 | `order === i+1`、日曆 cursor/slot、不得倒序、每列必須有擁有它的同 attempt commit；facts/claims/knowledge/disclosures/stages/effects 多用 `history[order-1]`，還要追同 note 中的事件及事實引用。 |
| `commits[]` 舊學期請求／結果 | 不可變原始收據可封存，保留 global revision、canonical request 字串和所有 owners。 | `revision === i+1`、`commits.length === revision`；精確重送、重複 ID、canonical 內容衝突、open 來源及歷史／數值收據反向 join 仍會跨學期讀。 |
| `numeric.receipts` 舊收據及 `numericArchives` | 有機會用 durable 原始收據與 index 共用；不可只把最後值當成歷史證據。 | `validateSettlement`、數值效果 ownership、RNG、舊 attempt 保留的六能力 head，v3 還驗 checkpoint/world 的有效 receipt 前綴。失敗回溯若建立 retry 會重置當前 attempt 對應 receipts 並產生 archival 資料，不是簡單 append-only 到同一容器。 |
| 事件與事實、claims、knowledge、disclosures、stages、effects | 初版保留在活躍世界；針對確定不可變的列獨立找共用，不能因故事 UI 已結束就搬走整棵子樹。 | 比對既存事件結果和 stage、跨日程序、因果、人物可見權限與關係鏈，`semesterReviewData` 還允許「尚未到期的 waiting story」留存；不能假設所有跨學期關聯都是錯。 |
| 教師和人物／班級當前狀態、學籍 effective registry、關係、歷史 affiliations | 有效現在世界須留；原始、轉出及已知歷史人員的身分不能重建猜測。名冊與學籍本身不等同查閱歷史。 | 轉入轉出 FIFO、當年已用名額、原學生／現在學生分類、人物關係倒溯、導師配屬與學籍連續性、事件資格和權限。 |
| 學業 `academic` 交易歷史，期末結果與有效學業狀態 | 完成學期的原始輸入／輸出收據或封存，需能重播；若要讓日常寫入不逐次重播，先證明正式 replay 續接狀態，不引入另一套成績權威。 | `academicProjection` 從首筆版本與合法 RNG 重播；新學期熟練度、學分與補考、歷史名冊、正式分數核對、學測與甄選、期末與學年成果相互依賴。公布還依正式遊標及公布收據。 |
| 當前 cursor、calendarVersion、plan、attempt lineage、所有 RNG／資格狀態、年度比對基準、救命卡 | 一律留熱資料或等價已驗證的 active state。 | 時間、劇情抽選與季節事件採樣不能跨切點重新抽；同日季節／校務與未處置安排也不可丟失。 |
| 歷史查閱投影、跨頁長條與聚合 | 可按需，再按 26-F 的可信槽位和記憶體界線快取；不是正式事實。 | 投影是讀者入口，不可用來批准正式交易或覆蓋實益證據。 |

最重要的依賴衛哨：

- [核心模型](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/model.js#L272-L390) 的 `validateWorldState` 同時核對雙向 attribution 與外部領域驗證。只保留歷史顯示摘要會破壞它。摘要需要由已驗 cohort 的實際來源確定內容和唯一鍵，不是新 loader 實作一小套近似規則。
- [學業](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/academics.js#L252-L330) 的 `validateAcademicHistory` 依歷史切前綴，核對交易擁有者、校曆、校務與 RNG；`academicProjection` 在相同驗證範圍內才合法重用。學期末已結帳不等於學分、補救教學、出缺席及 admission portfolio 是否全數終止變動。
- [升學](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/entrance.js) 使用正式日期末時段和歷史名冊、報考/學測、活動與審查輸入；[認列](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/transfer-academics.js) 追來源進場、轉學查核、學籍收據；[年結](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/annual.js) 要同學年的兩份已讀學期報告，並重訪年度的 slot、school、academic、case 與數值效果，還可用後續 effect 倒推歷史關係；[職涯結算](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/career.js#L163-L236) 從歷年事件、學籍、證據與回憶建凍結結果。
- T/G/P 一則故事完就沒有理由常駐其靜態原稿；正式 T/G start/confirm/finish 才為新交易載進預約該筆必要的素材來源。但 [T/G 日誌驗證](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/tg-career-state.js)、[P 日誌驗證](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/p-career-state.js) 的已用、預約、事件 RNG、輪替／數值和來源指紋不會隨學期重置。可建立承接狀態，但必須證明繼續抽同結果。
- 樣本沒有 claims/knowledge/disclosures 舊資料和 numericArchives，不等於所有合法 v3 都沒有。sample 中 `facts`、`stages`、`effects` 的前綴剛好逐 JSON 列相同；正式程式明確比較 opening/world 的 runtime `history`、`commits` 與有效數值 receipts 前綴，而不是保證其他子樹可以一律共同持有並忽略變動。

## H2｜六學期：正式課程、結算與回溯日期分離

校曆版本 `tw-school-2026-2029-senior-h1-v3`。下表「學期結算」指 teacher semester review 邊界，即 `calendarDay.finalReview` + 正式最後時段完成後生成，不是把任一列期末考日期當成封存命令。前四學期的學期成績結帳日與學期結算日同日。表列放假橋段日期是校曆歸屬，不代表每一天都上課。

| 教師統計學期 | 正式課程起日 | 寒暑輔／空檔 | 成績結帳 | 正式學期結算（最後時段） | 此學期的回溯點 |
| --- | --- | --- | --- | --- | --- |
| 高一上 `2026:autumn` | 2026-08-24 | 2026-07-20～08-16 暑輔屬本期；之後假期不重開槽 | 2027-01-22 | 2027-01-22 `private` | 2026-07-20 `early` 原版正式開局；初始化收據，不等 08-24 |
| 高一下 `2027:spring` | 2027-02-15 | 2027-01-25～01-29 寒輔屬本期；寒假來自前一秋期結算的過渡 | 2027-06-25 | 2027-06-25 `private`；其後獨立第一年年度結算 | 2027-01-22 `private` 善後 review-read 與必要離班演出完成 |
| 高二上 `2027:autumn` | 2027-08-23 | 2027-07-19～08-15 暑輔屬本期；2027-06-26～07-18 是教師統計已跨、回溯尚未換的橋段 | 2028-01-21 | 2028-01-21 `private` | 2027-07-19 `early`，先有年度成功和升年／學籍改變；當日合法入場和可能的介紹完成 |
| 高二下 `2028:spring` | 2028-02-14 | 2028-02-07～02-11 寒輔移到農曆假期之後，屬本期 | 2028-06-30 | 2028-06-30 `private`；其後獨立第二年年度結算 | 2028-01-21 `private` review-read 與必要離班演出完成 |
| 高三上 `2028:autumn` | 2028-08-28 | 2028-07-24～08-20 暑輔屬本期；2028-07-01～07-23 同樣是統計先跨、回溯後換的橋段 | **2028-12-27**（高三上提前結帳） | **2029-01-19 `evening`**，高三學測前放假，不是最後一場期末考；最後時段仍是正式結算邊界 | 2028-07-24 `early`，年度、學籍先行，當日合法入場和可能介紹完成 |
| 高三下 `2029:spring` | 2029-02-19 | 2029-01-22 是名義校曆參數，實際 **高三沒有冬季寒輔**；01/20～22 正式學測屬升學事件；現行轉入於 02/19，舊快照已合法發生的 01/22 轉入不改 | **2029-05-10**；05-31 修業完成／學業 review、06-01 畢業典禮，不等於教師任期末 | **2029-06-29 `vacation-day`**；aftercare、學期閱讀、年度／職涯結算及凍結依法分交易執行，七八月用 `postGraduation` 續行 | 2029-01-19 `evening` 的秋期 review-read 與必要離班演出完成；不等 02-19 |

實際邊界的程式證據：

- [校曆](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/calendar/calendar.js#L28-L63) 與 [position/statistics](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/calendar/calendar.js#L103-L134) 分別管理課程、假期、統計、年級、正式年初。`latestPreparedSemester`、課程 `teachingTerm`、`statisticsPeriodId`、`serviceYear`、`retrySemester` 不是同一概念。程式會在暑輔入場升學籍，但 `serviceYear`/年度基準的 `academic-opening` 等到正式秋開學日；不能以年度事件切學期。
- [秋轉春、春轉秋回溯](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/retry-checkpoint.js#L9-L40)：春期以冬期最後一格、slot-complete、review 和獨立 review-read 為底。如果已觸發離班，最後一筆必須是完成該演出的原命令，之前不可拍快照。秋期以暑輔首格 `time` 入場、學籍已升等、可能介紹完成為底。同一曆日可在跨點前後處於不同 retry semester。若暑輔當天跨入授予年度救命卡/教師政策/校務 check，不能把同一交易分給兩方。[入場、年度和學期正式交易](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/transactions.js#L322-L355)、[期末關帳及報告](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/transactions.js#L610-L646)、[高三新舊轉入保護](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/academic-movement.js#L9-L25)。
- [年度及學期末比較](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/reviews.js#L68-L120)：報告是史料中的有權交易；代表事件依 `fromOrder/untilOrder`、正式數值與事實，還要用同一 commit 作業及相鄰 slot-complete。年度結算以兩份已讀報告及跨期資料為準。六月後 public 夏季與完整封存不是第二份遊戲，亦不可從舊學期寫回教師紀錄。
- 回溯本身是 `forkWorldAttempt` 重建合法 opening 並授權 failure、挑新 attempt 和 seed；保留正式 retry lineage 並發布新的 generation，可能把當前 revision 回退到 opening + 1，不能用升序 revision 作唯一 CAS 防護、也不能把被放棄嘗試的尾端併回正式歷史。[retry 許可與發布](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/storage/session.js#L100-L109)、[建立新 attempt](https://github.com/franksky1207/teacher-hell/blob/838a74b5ec0807a71e20067268ec5226a0f22dbc/src/runtime/transactions.js#L889-L916)。

### 209 MB 檢查點的實證

- `opening.position`: **2029-01-19 evening**；`statisticsPeriodId` **2028:autumn**，但 `retrySemester(opening)` 返回 **2029:spring**。開端不是新 snapshot 播放出的 2/19，也不是 2028-12-27。
- opening revision **16,396**、history **51,938**；當前 revision **16,944**、history **53,440**，當前尾端差額 **548 個 commits / 1,502 列歷史**。兩容器的 opening history/commits 逐項比對每列的 UTF-8 JSON 序列，同樣本確為完全相同前綴。opening 的 history array 58,020,300 B、commits array 22,943,816 B（UTF-8 小型 JSON.stringify，含各陣列括號及分隔）。這個重複量不能直接視為可以移除全部回溯點。
- opening 尾端有 review acknowledgement、轉出查核（本樣本未轉出）、教師學期政策及 panel-settlement receipt。同日 review 前後狀態分屬不同 retry semester；封存若只用日期或 `statisticsPeriodId` 會錯。
- 舊樣本的學籍收據有 2028-02-07、2029-01-22 的入班；現在的新 2/19 規則由時間／版本證據區分。不可重寫這些歷史。
- `2027-07-19` 入場 `time` 的 owner revision 6,433（history order 19,823），`2028-07-24` revision 13,072（order 40,827）。兩個入場命令同時擁有 `rescue-annual-award/school-movement-check/teacher-state-policy/panel-settlement-record`；即使事件互相獨立，交易所有權不能拆。切過往學期應採 **正式邊界收據與版本、commit owner/順序保留**；同一 owner 的跨日流程不可依每列日期物理切割。
- 學期標籤與 commit 的儲存切點需分開編目：例如上列春入秋之間的放假仍在舊 retry 世界，新學期統計已變。保守做法是交易完整地分到前後相鄰封存塊之一，另用日期和正式 `statisticsPeriodId` 作查閱索引；需要過渡獨立塊，不應改動 v3 原始 `history` 全域順序。下一學期合法 checkpoint 之前不能將本學期目前的 rollback suffix 宣告不可改。

既有六月凍結檔另已唯讀核對：`world.position` 為 2029-06-29／`vacation-day`，尾端有正式 `cohort-completion`、`career-completion`，`postGraduation` 有 `version/stage/anchor/admissions` 欄位，但 `opening` 仍是 2029-01-19／`evening`，非 6/29 為第七次快照。

本附錄證明可用正式來源驗認邊界和依賴，沒有宣稱完成增量驗證或在封存後完全不用舊史；正式舊語意和 byte 對帳仍是 H4–H7 的放行條件。
