# 27-G3-02 定向驗收

基線：`369f6f486655b1b3cd83b390668cfb709e27fb63`。歷史對照見 [27-G3-01](../27-G3-01/README.md)。不可攜帶原始存檔、下載檔或 Chromium profile 進 Git。

- `chromium-backup.py`：用正式存檔 UI 的檔案選擇、確認、匯出、跨槽及下載事件。驗既有 r18701、223,196,151 bytes 和原件 SHA-256。獨立 profile、禁止外站請求、停用 Service Worker，只接入已存在的 Worker 效能探針，不替換交易或驗證行為。
- `chromium-safety.py`／`chromium-safety.mjs`：用短程 v3 測試 fixture 注入失敗和檢查視窗，不把它當自然完成槽。
- `staged-json-initial.json`／`staged-json-repeat.json`：已成功下載原始 JSON，但下一筆 gzip 匯出仍中止，其中只有後者已排除測試工具的重複 RAM 下載檔。這兩份不是最後的分批讀取版本。
- `bounded-native-first.json`：同一次連續下載兩種備份成功，仍使用第一版 gzip 解壓 Blob 的空槽匯入失敗。後續 `roundtrip` 重點驗證取消那份解壓 Blob 之後的匯入與重開。
- `early-release-only.json`：只縮短讀取資料生命週期、尚未分離 JSON 檔案建立時的失敗收據。與最終版分開判讀。

## 重現

1. 以本提交準備 `npm run build` 後的 `dist/`，並使用測試主機既有 Chromium 及 Python Playwright／psutil。確認隔離暫存空間可供大型 IndexedDB 與下載使用，勿同時執行兩個大型瀏覽器案例。
2. 依序執行（`PRIVATE_V3` 應為合法原件的唯讀存取或副本）：

```sh
R=research/phase27-g3/27-G3-02
python "$R/chromium-backup.py" --dist "$PWD/dist" --save "$PRIVATE_V3" \
  --chrome "$CHROMIUM" --mode native --out /tmp/g302-native.json
python "$R/chromium-backup.py" --dist "$PWD/dist" --save "$PRIVATE_V3" \
  --chrome "$CHROMIUM" --mode legacy --out /tmp/g302-legacy.json
python "$R/chromium-backup.py" --dist "$PWD/dist" --save "$PRIVATE_V3" \
  --chrome "$CHROMIUM" --mode roundtrip --out /tmp/g302-roundtrip.json
```

3. 短程安全測試：在另一隔離測試站複製 `dist/`；將 `chromium-safety.mjs` 放入該站根目錄，建立空白 `diagnostic.html`，並用本樹的既有測試 fixture 產生 `fixture.json`。

```sh
node --input-type=module -e "import {createSave,encodeSave} from './src/storage/format.js'; import {eventWorld} from './test/support/event-fixtures.js'; process.stdout.write(encodeSave(createSave(eventWorld(10))));" > "$ISOLATED_SITE/fixture.json"
python "$R/chromium-safety.py" --site "$ISOLATED_SITE" \
  --chrome "$CHROMIUM" --out /tmp/g302-safety.json
```

峰值 RSS／PSS 是 Chromium 程序群抽樣，不是 Worker 獨占或作業系統 OOM 證明；PSS 抽樣頻率低於 RSS。下載時間包含從 UI 點擊到下載檔經過長度與 SHA-256 核驗；gzip 含測試端解壓核驗。Worker 計時不含主頁建立 JSON 下載檔，巢狀步驟不可直接相加。
