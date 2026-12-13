# 26-I 定向驗收重現

固定原版來源提交 `838a74b5ec0807a71e20067268ec5226a0f22dbc`。晚期樣本原件是 2029-03-08、rev16944、53,440 筆歷史、209,665,175 bytes 的唯一自然生涯中途存檔；只讀副本 SHA-256 必須是 `60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37`。不要把存檔、工作目錄、Chromium profile 或人物資料提交。本目錄不含玩家存檔。

## 建置與限制

兩個正式來源各執行 `npm run build`，保留互相獨立的 dist。原版 dist 同時可作為 Node 測試的獨立驗證來源。瀏覽器用相同機器、相同 Chromium，對同來源各跑一次 late，不混入 Node 時間；每次用全新 loopback origin / 隔離 profile，從原件副本匯入。只按合法 UI 控制項，從指定日期執行校務及分開量測後續操作。沒有跳日期、三年重跑、G3 或公開寫入。

```sh
PHASE26E_BASELINE="$BASE_DIST" research/phase26i/run-targeted.sh
python research/phase26i/authority-browser.py --chrome "$CHROMIUM" --output "$OUT/authority.json"
python research/phase26f/verify-reading-safety.py --dist "$CANDIDATE_DIST" --chrome "$CHROMIUM" --receipt "$OUT/reading.json"
python research/phase26i/benchmark.py --mode late --dist "$BASE_DIST" --save "$LATE_COPY" \
  --chrome "$CHROMIUM" --commit 838a74b5ec0807a71e20067268ec5226a0f22dbc --output "$OUT/browser-before.json"
python research/phase26i/benchmark.py --mode late --dist "$CANDIDATE_DIST" --save "$LATE_COPY" \
  --chrome "$CHROMIUM" --commit "$CANDIDATE_SOURCE" --output "$OUT/browser-after.json"
node --max-old-space-size=6144 research/phase26i/node-comparison.mjs "$BASE_DIST" "$LATE_COPY" "$OUT/node-before.json" baseline
node --max-old-space-size=6144 research/phase26i/node-comparison.mjs "$CANDIDATE_DIST" "$LATE_COPY" "$OUT/node-after.json" candidate
```

`benchmark.py` 源自 26-G 的隔離探針。定向案例用 `--mode late`；其他模式不屬於 26-I 的量測證據。探針只改本機伺服器回傳的模組，加時間戳、物件序號、版本、數量，不改遊戲資料或正式模組，不在操作中印大量日誌，可用 `--no-probe` 關閉。各層時間是 inclusive，同一子段不可相加；原生 gzip 背壓、讀取及摘要包含於封裝 wall time，獨立記錄 generator 序列化 CPU wall，不聲稱相減是純 gzip 時間。記憶體為 0.8 秒取樣的 Chromium process-family RSS/PSS；PSS 可比較但不等於 JS heap 峰值。Node 記錄單行程 RSS high-water mark，不與 Chromium 混用。所有持久化測試為隔離環境；各次成功校務的 revision 和歷史數量由正式 Worker 和 IndexedDB 回傳。
