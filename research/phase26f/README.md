# 26-F 隔離測量

本目錄的瀏覽器測試以 localhost、全新 Chromium profile 和正式遊戲介面執行。沒有接觸真實玩家資料庫。不要提交存檔本體、下載檔、完整歷史、姓名、私用 profile 或含其內容的截圖。原版 v3 自然完成槽須私下取得，且大小／原始 SHA 須與報告匹配；**不要重新產生三年存檔**。

`benchmark-reading.py` 只為 localhost Worker 回應加入 26-A 原生計時探針與 JSON.parse 字元數，不替代任何正式操作；CPU／RSS 採樣在宿主程序層，DOM 確認用實際正式畫面。等待使用 Python monotonic clock 和真實睡眠，不調系統時計。人物姓名與個人成績不寫入機器收據。測試最後清除本次臨時隔離 profile，不刪除正式存檔。

```sh
npm run check
npm run build

python research/phase26f/benchmark-reading.py \
  --dist dist --save "$PRIVATE_REAL_V3" --chrome "$CHROMIUM_BIN" \
  --source "$(git rev-parse HEAD)" --receipt "$PRIVATE_OUTPUT/reading.json" \
  --compat-worker-probe research/phase26a/worker-probe.js

python research/phase26f/verify-reading-safety.py --dist dist --chrome "$CHROMIUM_BIN" \
  --receipt "$PRIVATE_OUTPUT/short-safety.json"
```

把同一個讀取探針及腳本指向 26-E 的乾淨建置，傳入 `--baseline`，可比較舊版真實等待，不對舊版本要求命中。舊版本的原始基準、未達標試作、最新分段驗收分別保存，不平均或覆寫不同版本／情境的數字。RSS 合計可能重複計算共享頁；PSS 做比例分攤，頻率低於 RSS，所以是觀測值而非每毫秒峰值。5 分鐘的政策和 Worker 長期使用以邊界測試及來源描述為證，30 秒、2 分鐘只有真實計時可宣稱通過。
