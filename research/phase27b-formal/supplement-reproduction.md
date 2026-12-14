# 27-B 補驗重現

- Runtime：候選 `e5ac63f68ba5e721c793245202d174a0e5db66bd`。Node v24.24.0，依本次測試限定執行 `node --test test/cohort.test.js` 與 `node --test --test-name-pattern='nine subjects and all three difficulties' test/calendar-career-no-allocation.test.js`。本補修提交只有測試與文件，公開資源及正式候選不變。
- 先依原 27-B 的 Pages 差量工具產生隔離 `work/27a-www/teacher-hell`，不得部署。將舊基底 `a717b518a719916b0be8cad138861a30002d12b2` 的樹盤點 `pages.inventory.json` 與結果檔放同一目錄。用普通短檔做隔離測試槽：在候選根目錄執行 `node --input-type=module -e "import {createSave,encodeSave} from './src/storage/format.js';import {eventWorld} from './test/support/event-fixtures.js';process.stdout.write(encodeSave(createSave(eventWorld(10))));" > short-v3.json`。不建立新的三年生涯。
- 設定 `CHROMIUM_BIN`、`PLAYER_PROFILE_ROOT`、`PLAYER_EVIDENCE`、`PLAYER_LEGACY_CATALOG`（舊 release 的原 manifest JSON），可選 `PLAYER_OLD_POOLS`（以平台路徑分隔符分隔的舊 Pages 位元來源）；執行 `python research/phase27b-formal/rel18-check.py <隔離候選根目錄>`。需要 Playwright。舊資源按已釘住的 Git blob SHA 與大小確認；本機池沒有的檔案僅按已釘住的公用 Git SHA 有限度抓取。舊安裝由正式介面完成，不預造「已下載」記號。
- 若實際故障止於工具或環境，保留最後收據，不把缺失寫成負向產品缺陷。自動更新會自行開始，不能以舊版手動下載的 click 條件推定新版實際進度。這次不要求再次執行大檔／三年壓測。
