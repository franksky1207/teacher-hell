# 26-H 隔離原型測量方法

原件僅以唯讀開啟：209,665,175 B，revision 16944，SHA-256 `60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37`。執行後再次核對；正式 repo、原件及遊戲 IndexedDB 不改。沒有執行長流程。本目錄只保留程式與彙總收據，不收原始角色、事件、答題或私人存檔內容。

```sh
# CHECKOUT 必須是核准 Git tree 69967af69769bf943448f3102bef600e36bd1cfc
node --expose-gc --max-old-space-size=2800 research/phase26h/partition-prototype.mjs \
  "$CHECKOUT" "$READ_ONLY_209MB_COPY" /tmp/26h-prototype-receipt.json
# 資源較少時可省略額外的單獨程序 RSS 對照；不可把同程序高水位當 A/B 各自峰值。
PHASE26H_FRESH_RSS=0 node --expose-gc --max-old-space-size=2800 \
  research/phase26h/partition-prototype.mjs "$CHECKOUT" "$READ_ONLY_209MB_COPY" /tmp/26h-metrics.json
```

- 大小以 UTF-8 bytes 為主，欄位陣列大小包含 `[]` 與隔行逗號；`duplicateJournalRowDataBytes` 不含最外層 2 個括號。每個 `jointArchive` gzip 是該檔合併存放 `{history,commits}` 的實際大小；不要將分開計算的兩個 gzip 相加冒充 joint gzip。
- 分組依交易 revision：找出冬季已閱讀正式結算、並完成必要離班演出後的交易；暑期的進入交易整筆放在新學期一側。某操作跨午夜或同時多生 history 時，仍以一次正式交易為單位。作用域是本份樣本；不是宣告正式新分割規則已實作。
- A 使用正式 `packStoredPayload` 的完整 v3 逐塊序列化、gzip、頁和摘要；B 用正式 `packStoredText` 的相同 gzip／頁尺寸編碼，各段獨立。B 平常只重寫當期 world 核心及更新小 manifest；opening 核心和先前五段只在建置或邊界產生。B 的 facts、events、stages、effects、numeric receipts、人物狀態均保留在 world/checkpoint 時點，不能視為已被移除。
- Benchmark 的 A / B 以同進程交替三次計算序列化＋壓縮和暫存寫入。壓縮與暫存檔 fsync 為實測，temp 通常是 tmpfs，沒有真正硬體掉電持久性、瀏覽器 IndexedDB、CAS、兩檔原子交易或 schema 升級等效實驗。沒有製造近似或聲稱效能等價。單獨 A/B 子程序只量物理讀碼工作負載，並不代表正式遊戲可執行模式。
- B 熱讀、單學期讀與核心回溯讀都不是可直接遊玩。還原全部 archive+hot+checkpoint 的 v3 byte/hash 完全一致，原先驗證器可判定同一份資料；不能由此宣稱只持有熱世界也能通過原版驗證器或產生同一交易結果。把違反此約束的 A/B 速度比較標成磁碟／資料處理估算。

比較紀律：最終原型以同一主機、固定資料與編碼器交替三次。分離的 A/B codec 子程序各一次，主流程起始與同機另一項授權的單筆正式驗證有部分重疊；不是專用硬體的效能基準、未量 P95、不得將其異常外推。另一次過早並行使測量程序以 137 結束，未列入收據。結案採完成全部檢查並成功重建原件 SHA 的最終收據。每次正式寫入的規則合法性仍須看另外的原版交易基準與後續影子驗證，不能從 3～8 ms 的區塊範圍／參照檢查代入。
