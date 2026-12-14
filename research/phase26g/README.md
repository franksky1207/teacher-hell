# 26-G｜隔離診斷重現

本目錄只含診斷工具及沒有原始人物、遊戲存檔本文的計時收據。不要提交任何私用 v3 或 Chromium profile。不要重新執行三年生涯。使用 main `838a74b5ec0807a71e20067268ec5226a0f22dbc` 正式建置，Node 24、Chromium 151、Python Playwright＋psutil。使用新 localhost origin／新 profile；建置正式模組只在隔離伺服器回應加入唯讀計時呼叫，所有檢核、資料及 IndexedDB commit 用原程式，正式檔案不改。

## 三個資料來源

1. **前期進行中**：本輪的既有合法短前綴最初輸入 SHA-256 `df59e3d6af0800d84d08108073af2bd6c1314fa2c0656c26194a75d77d576d4c`。以既有 `research/phase26a/prepare-ordinary.mjs` 跑合法的兩個短劇情命令（confirm、finish）產生 2026-07-22／p1／revision 68、1,373,864 bytes 的樣本。SHA-256 `287e250954a1fbdecd9173092fda325c08a06b4f69e9f65ae9ead64774651f05`。用合法自建的新生涯樣本也可重跑方法，但不要把異種子或異日期資料混為本輪同樣本。
2. **晚期進行中**：只讀出唯一自然生涯已留下的 2029-03-08 進行中檢查點（209,665,175 bytes，revision 16944，SHA-256 `60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37`）。UI 只做很少數合法短步，**不前進到 2029 終局**。工具不改原檔。
3. **唯讀封存**：唯一 223,196,151 bytes 完成槽，SHA-256 `2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41`。可以走正常匯入，也可用 `--closed-engineering-profile` 複製已關閉、已驗證的 26-F 隔離測試 profile，以該測試的原 loopback port 開啟；工具只接受指定的工程隔離路徑並驗 revision、容量與實體 checksum。不可以選玩家自己的 profile。

```sh
# 在固定 SHA 的正式原始碼建置（沒有部署）
npm run build
# 另外準備私用輸出目錄，不把三種樣本放到 Git
python research/phase26g/benchmark.py --mode active --seconds 605 \
  --dist dist --save "$PRIVATE_SHORT" --chrome "$CHROMIUM" \
  --commit "$(git rev-parse HEAD)" --output "$PRIVATE_OUT/active.json"
python research/phase26g/benchmark.py --mode late \
  --dist dist --save "$PRIVATE_LATE" --chrome "$CHROMIUM" \
  --commit "$(git rev-parse HEAD)" --output "$PRIVATE_OUT/late.json"
python research/phase26g/benchmark.py --mode sealed \
  --dist dist --save "$PRIVATE_SEALED" --chrome "$CHROMIUM" \
  --commit "$(git rev-parse HEAD)" --output "$PRIVATE_OUT/sealed.json"
python research/phase26g/summarize.py "$PRIVATE_OUT/active.json" "$PRIVATE_OUT/late.json" "$PRIVATE_OUT/sealed.json"
```

- 活躍計時由載入後開始。以真正的 Playwright 點擊推進畫面、選項及確認，間隔約 3.5 秒；切頁與已合法可開的介面都不靠變更遊戲日期。封存槽不執行正式遊玩或寫入。30／120 秒屬於額外閱讀，不算在 10 分鐘走流程。
- Worker reply 內只保留操作類型、版本數字、尺寸、階段與時間；沒有學生資料、事件正文、秘密或 portable JSON。封存解除 Worker 測試用正常的 pagehide 清理入口，沒有清資料庫。錯誤／未完成的步驟不算通過。
- 計時以毫秒，在 UI click 後等正式面板／儲存完成到可再次操作。表中 P95 使用 nearest-rank 且至少 20 筆回傳；少量測試只提供個別值。Browser family RSS/PSS 為約每 0.8 秒取樣，而非 JS heap 或精確峰值。CPU 是已取樣瀏覽器子行程的累計 user+system 時間；不足以分辨某一 Worker 執行緒的 CPU 或推定電量。晚期／封存另取 Chromium 主頁可取得的 JS heap 值，不代表 Worker 或瀏覽器全域。

## 本輪資料索引

- `active-fast-partial-receipt.json`：原 3.5 秒操作節奏（完整 1／5 分鐘，後續 observer 超時）；`active-paced-receipt.json`：相同前綴、6.5 秒節奏的獨立 Chromium 操作。用 `--pace 6.5` 重現後者。不合併兩者的運算／畫面分布。
- `late-receipt.json`：唯一自然生涯既有的晚期進行中檢查點，一筆可追溯的已確認校務操作，後續沒有回覆的請求不算成功或失敗存檔。
- `sealed-receipt.json`：實際前景 30／120 秒、主動釋放後嚴格回讀；封存物理 token、壓縮頁與原始 SHA 均保持不變。
- `summary.json`、`windows.json` 由 `summarize.py` 與 `window-index.py` 計算；曾失敗的 UI 步驟保留在原始資料，未混入成功分布。
- `node-checks.log`：`node --test test/phase26-verified-storage.test.js test/phase26f-reading-session.test.js test/save-recovery-worker.test.js test/save-worker-request.test.js test/save-write-reconcile.test.js`。
- `short-safety-browser.json`：最新正式建置另跑原先 26-F 的 `research/phase26f/verify-reading-safety.py`（兩分頁、跨槽、錯版及計時器到期 27／27）。真實閱讀驗收另見原始計時收據，不使用此小檔到期加速。
