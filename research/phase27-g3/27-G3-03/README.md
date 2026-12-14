# 27-G3-03 定向驗收

原始資料只在本機隔離測試環境使用，測前與測後以 SHA-256 核對。這裡不保存玩家存檔或瀏覽器 profile。

- **open-only**：對未修正的 main 執行原始 JSON 匯入、重新啟動 Chromium、再由原選單開啟完成槽。
- **backup-proof**：將 SHA-256 已證明與 JSON 下載檔逐位元相同的磁碟原件匯入隔離空槽 2，重開後再匯出，最後只在該隔離槽竄改分片雜湊、保留 head，驗證正式入口仍拒讀。這是壓低測試用記憶體磁碟佔用的對照，不改遊戲匯入程式。
- **regression**：對候選執行開啟、唯讀操作／正式總評／去向與謝幕、重啟、兩格式往返及分片損毀拒讀。測試使用 Chrome 真實 IndexedDB、Worker、正式 UI，不預設任何驗收按鈕結果。原始資產來自與 main 相同 Git tree 的現有素材。
- RSS／PSS 為 Chromium 程序群採樣。階段標記的毫秒通常包含子階段，不能直接相加；採樣峰值也不能證明 OS OOM。

範例（`DIST` 為 `npm run build` 產物）：

```sh
python research/phase27-g3/27-G3-03/chromium-archived-slot.py \
  --dist "$DIST" --save "$PRIVATE_R18701_V3" --chrome "$CHROMIUM" \
  --mode regression --out /tmp/g303-receipt.json
python research/phase27-g3/27-G3-03/chromium-archived-slot.py \
  --dist "$DIST" --save "$PRIVATE_R18701_V3" --chrome "$CHROMIUM" \
  --mode backup-proof --out /tmp/g303-disk-proof.json
```
