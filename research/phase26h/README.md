# 26-H Research receipts and reproduction

以 [正式架構報告](../../docs/26-H-學期分割式存檔架構可行性研究-20261213.md) 和 [安全設計](../../docs/26-H-學期封存與正式驗證安全設計-20261213.md) 為準。此目錄僅提交彙總數字與可重現程式；不放任何原始 v3、角色／故事／試卷資料硬碟複本、瀏覽器 profile、私人路徑或有效存檔憑據。

- `prototype-method.md`、`partition-prototype.mjs`、`codec-rss-child.mjs`、`prototype-receipt.json`、`distribution.tsv`：原始 209 MB 的同環境實體對照、真實欄位與可重組壓縮段。
- `official-baseline.mjs`、`official-transaction-receipt.json`：未改原版引擎驗證雙世界、一筆自然的正式 school-action、原版壓縮、逐位元拆分還原並測實際新熱世界。另附第一輪 A 對照 `official-transaction-repeat-a.json`，未測 B；是同一個短操作的獨立副本，不是第二場生涯。
- `journal-split.mjs`、`formal-retry-sample.mjs`、`formal-retry-sample.json`：小型正式失敗 fixture 的同收據回溯，比對薄狀態拒絕和完整重建後的 v3。高三檔本來並未失敗，沒有把它改成失敗來做測速。
- `archive-index-sample.mjs`、`archive-index.json`：完整 ID／owner 鍵的索引大小示例。它不是可替代正式前綴的安全權杖。
- `runtime-boundaries.md` 與 `targeted-tests.json`：正式呼叫鏈、期別、哪些欄位還在熱世界，及未改原始 Node 回歸證據。

僅對合法唯讀隔離副本執行，輸出用私有 temp 目錄（勿填任何玩家檔名或正式檔名）：

```sh
node --expose-gc --max-old-space-size=2800 research/phase26h/partition-prototype.mjs \
  "$CHECKOUT" "$READ_ONLY_209MB_COPY" "$PRIVATE_OUT/prototype.json"
node --max-old-space-size=5600 research/phase26h/official-baseline.mjs \
  "$CHECKOUT" "$READ_ONLY_209MB_COPY" "$PRIVATE_OUT/official-transaction.json"
node research/phase26h/formal-retry-sample.mjs "$CHECKOUT" "$PRIVATE_OUT/retry.json"
node research/phase26h/archive-index-sample.mjs "$READ_ONLY_209MB_COPY" "$PRIVATE_OUT/index.json"
```

大檔工作建議 sequential 執行避免記憶體干擾；樣本為 2029-03-08、revision 16944、SHA-256 `60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37`。原型不部署，不寫正式遊戲 IndexedDB，不能用 Node 暫存檔 fsync 或只驗 checksum 代稱正式玩家體驗。
