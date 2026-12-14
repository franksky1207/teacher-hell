# 26-V5 第三輪｜定向重現與收據

使用相同 Chromium 151 與同一機器，控制版與候選版逐次量測，不並行跑大型瀏覽器／Node 測試。正式配對用一般探針；單獨的時間線函式探針會改變計時開銷，不混入配對 P95。記錄中 `ms` 為毫秒，P50/P95/P99 用最近秩。完整檢查點、瀏覽器 profile、事件內容及可識別玩家資料不入庫。

必要輸入：既有合法高二下 r10197/g10197（壓縮原生檢查點 SHA-256 `ef1c3a96cd9b05ca6cbe6adb664a8f606a651c7a83d458c106bb7d0b5995cb7c`）、既有合法高一上 r3612/g3612（`a477923d08db57f1738252a0c273b46c6836501bac7de3966b4d71c54473173e`）。舊式原生檢查點只移植至空的測試資料庫，保留正式世界、歷史、分片內容、代數與游標，拓撲欄位對位後一律由正式讀取器嚴格驗證。不要提供玩家 profile。測試端點為本機；為配對控制快取干擾，沙盒不註冊 Service Worker。

## 正式 UI 配對

準備兩個可由本機靜態伺服器提供的完整遊戲構建（不同的程式版本、相同資源；根路徑需含正式入口、`web/` 與 `src/`），各放一個只供隔離探針啟動的 `health-fixture.json`，內容 `{}`。使用 Python Playwright 和相同 Chromium 可執行檔。環境預留足夠的記憶體與暫存容量。

```sh
# 高二下：只推進原有存檔的 28 筆正式操作
python bounded-ui.py --dist "$BUILD" --chrome "$CHROMIUM" --work "$ISOLATED_LATE" \
  --restore "$LATE_CHECKPOINT_GZ" --expected-generation 10197 --stop-after-generation 10225
python export-v3.py --dist "$BUILD" --chrome "$CHROMIUM" --work "$ISOLATED_LATE" \
  --generation 10225 --out "$LATE_V3"

# 完全關閉前一個 Chromium，再使用同一隔離資料做重啟及首筆合法操作。
python bounded-ui.py --dist "$BUILD" --chrome "$CHROMIUM" --work "$ISOLATED_LATE" \
  --expected-generation 10225 --stop-after-generation 10226
python export-v3.py --dist "$BUILD" --chrome "$CHROMIUM" --work "$ISOLATED_LATE" \
  --generation 10226 --out "$RESTART_V3"

# 高一：另一個空的隔離 profile，恰好 16 筆；r3619 由同一 UI 經過。
python bounded-ui.py --dist "$BUILD" --chrome "$CHROMIUM" --work "$ISOLATED_EARLY" \
  --restore "$EARLY_CHECKPOINT_GZ" --expected-generation 3612 --stop-after-generation 3628
python export-v3.py --dist "$BUILD" --chrome "$CHROMIUM" --work "$ISOLATED_EARLY" \
  --generation 3628 --out "$EARLY_V3"
```

兩臂各用不同隔離資料夾。逐一 `cmp` 三個完整 V3、計算 SHA-256。使用 `compare.py BASE_LOG_DIR CANDIDATE_LOG_DIR OUT.json START_GENERATION END_GENERATION` 核對每筆正式請求順序、token、歷史及游標後生成統計。

## 診斷與原生 IndexedDB

另複製一份研究工具至臨時位置，`python install-trace.py bounded-ui.py` 只調整這份探針。從 r10197 只跑到 r10206，多保留 r10204/r10205 兩筆回覆和可用控制項。用 `timeline.py OUT.json BASE_LOG_DIR CANDIDATE_LOG_DIR ...` 生成已去識別的冷讀／串接時間線。子函式相互包含，不能與父函式直接相加；相同瀏覽器的 page/worker 時間原點僅用來對齊相對時刻。

原生 CAS 補測使用本機合法 r3616 V3 gzip 及早期驅動留下的 r3617–r3619 正式操作（不用人工造資料）：
```sh
python native-opening.py --dist "$BUILD" --chrome "$CHROMIUM" --save "$R3616_V3_GZ" \
  --requests "$BASE_EARLY_LOG_DIR/transactions.jsonl" --out native.json
```
只操作新建隔離 profile，清理輸出前先保存 `cmp` 證據及測試摘要，勿上傳完整 V3 或 profile。
