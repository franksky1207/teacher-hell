# 26-E 測試重現及機器收據

本目錄不含任何玩家／驗收原始 v3、匯出檔、資料庫、Chromium profile 或個資。僅可用已獲授權且 SHA 相符的唯讀原件；不執行自然三年生涯。正式程式在 `src/` 和 `web/`，這裡的探針不部署。

1. `npm run check && npm run build` 產生正式候選。用以下的 Playwright 指令在一次性 Chromium、localhost profile 走真實玩家 UI。比較版沿用 `research/phase26a/worker-probe.js`，只測時與記錄方法，不替換驗證器、正式 UI 或資料庫。
2. `benchmark-validation.mjs` 是官方 Node v3 原輸出驗證的分段探針。應傳入 Git checkout 的**實體**路徑（例如 `realpath .`，避免 ESM 的檔案 URL 跳過掛鉤），用 `read` 量冷驗證；原始工具的 `active-create` 模式只重建同一個合法晚期檢查點提案，不執行交易。
3. `benchmark-encoding.mjs` 分別以 `full-string` 和 `bounded` 跑兩種純編碼實驗；每次用新 Node 進程、同來源，結果記錄 Node RSS 與 gzip 指紋，不能代替完整正式檢核。
4. `scripts/verify-phase26e-worker-cache-browser.py`、`scripts/verify-phase26e-projection-browser.py` 與 `scripts/verify-phase26-slot-summary-browser.py` 是小型隔離原生安全／相容性測試。它們不宣稱是 223 MB 自然樣本的正式 UI 驗收。

```sh
node --expose-gc research/phase26e/benchmark-validation.mjs "$(realpath .)" "$SAVE" validation.json read
node --expose-gc research/phase26e/benchmark-encoding.mjs "$SAVE" bounded encoding.json
python research/phase26e/benchmark-ui-e.py --dist dist --save "$SAVE" --chrome "$CHROMIUM" \
  --source "$(git rev-parse HEAD)" --receipt browser.json --cold-runs 3 \
  --compat-worker-probe research/phase26a/worker-probe.js
```

請辨別 cold（全新 Chromium 行程或明確重新讀取原生頁＋JSON 解析）、warm（同一 token 已驗的 Worker 世界），以及只有確認最新 token 的 metadata fence。所有 RAM 數值均不代表手機可用 RAM：RSS 程序族加總可能重覆算共享頁；PSS 是抽樣，CDP 回傳主頁的 JS heap 不包含所有 Worker／原生配置。
