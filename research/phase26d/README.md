# 26-D：大型 v3 存檔本機驗收

本目錄只放重現腳本與去識別收據。完整 v3、匯出檔、IndexedDB 資料庫、瀏覽器設定檔與截圖都不進版庫。請先取得已授權的原件；腳本會核對其公開於報告的 SHA-256，不跑生涯來製造測試資料。

- `benchmark-ui.py` 走正式遊戲 HTML、畫面上的檔案選擇、確認、下載與手動入口。使用 localhost、一次性 Chromium。一般模式含兩槽往返、冷／暖選單、完整讀取、筆記本及封存後重播。縮短模式 `--first-export-only` 仍用正式匯入和下載。可使用 `--also-cold-load --long-projection-pair` 檢驗同 token 的接續查閱。
- `benchmark-ui-continue.py` 僅供使用同一份隔離測試資料庫、同一 localhost origin 接續已驗證的往返測試；不改寫任何回顧資料、不使用正式玩家資料。若缺少先前的測試備份，請用上一支腳本完整執行，不另造 v3。
- `slot-summary-browser.json` 是執行 `scripts/verify-phase26-slot-summary-browser.py` 的原生 IndexedDB 55 項安全檢查。
- `ordinary-final.json` 是 `research/phase26a/benchmark-single-slot.py` 相同合法短前綴、原生 Worker/IndexedDB 的定向回歸，不是正式玩家 HTML 操作或晚期大型樣本。

重現主要大檔驗收（先 `npm run build`，`SAVE` 與 `CHROME` 由環境指定；建議 `TMPDIR` 使用有可用容量、非正式玩家檔案的隔離磁碟）：

```sh
python research/phase26d/benchmark-ui.py \
  --dist dist --save "$SAVE" --chrome "$CHROME" \
  --source "$(git rev-parse HEAD)" --receipt evidence.json \
  --compat-worker-probe research/phase26a/worker-probe.js
```

Worker 探針是量測附加層，與 26-A 一致；不進正式資源。程序族 RSS／PSS 和主頁 JS heap 的定義見機器收據；未用 PSS 缺失的 26-A 值推算百分比。
