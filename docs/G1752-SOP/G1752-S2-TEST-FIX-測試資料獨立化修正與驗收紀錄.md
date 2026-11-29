# G1752-S2-TEST-FIX｜測試資料獨立化修正與驗收紀錄

- 日期：2026-11-29（臺北時間）。
- Repository：`franksky1207/teacher-hell`。
- 分支：`work/g1752-preproduction-setup-20261126`。
- 起點：重新fetch後，遠端與本地均為`c60848b129cf56d85f68904bf3ae904732e81ceb`，工作樹乾淨。核對近期B01、B02提交、現行階段規則、S2-PRE／S2-PRE-FIX及S2-01施工紀錄。
- 工程提交：`bb558560d95c9421987fc5b771b0db31bd31fc29`。
- 本紀錄另行提交並隨工程提交推送；包含本紀錄的最新遠端完整SHA見本次最終回報及分支Git歷史。

## 問題重現及盤點

修正前實際重跑，第一階段測試6項中1通過／5失敗；第二階段10項中8通過／2失敗，與既有紀錄一致。

| 原依賴 | 失敗或未來風險 | 修正方式 |
| --- | --- | --- |
| 階段一4個案例複製正式G0001 MD與evidence，再抽選或以原預建佔位補齊 | 正式稿已無預建佔位、已具後果與通過狀態，第5區也已是階段二內容；測試初始前提不成立 | 改寫獨立prebuild樣本至各案例暫存目錄，再執行原抽選、補齊及確認流程 |
| 階段一預建／舊ID／匯出排除／24篇CLI案例讀正式B01 | 預期24篇均prebuild-unstarted，隨製作進度變動 | 獨立建立24篇預建批次，保留原預期與舊ID拒絕斷言，補單篇CLI |
| 階段二「未開始不可假冒通過」及單篇／24篇CLI讀正式B01 | 正式B01已stage2-passed，不能再充當stage2-not-started樣本 | 在暫存批次從未開始樣本以原API製作並確認階段一，保留第5區佔位及stage2未開始，再檢驗原狀態與偽造核准拒絕 |
| S2-PRE-FIX人物整合模擬讀正式G1479、G1515、G1538、G1468、G1565、G1567的MD／evidence | 未來stage3核准會使舊階段測試讀到不合前提的stage3狀態；其他正文改動也可能污染案例 | 凍結必要第3區槽位列與固定身分，組合既有獨立stage2模板，不讀正式原稿／evidence；另納入原G1172一般教職員描述的完整驗證 |

這是測試資料前提問題；本次未發現需要改動正式驗證器的實質缺陷。第一階段驗證器要求第5區仍為階段二佔位，並不表示完成第二階段的故事有缺陷，不能為讓舊測試通過而退回正式故事。

## 修改檔案與fixture方式

- `test/g1752-stage1.test.js`：原6項測試全部保留目的及關鍵斷言，改用獨立資料；新增1項混合狀態CLI及不完整資料拒絕核准測試。偽造測試先斷言未偽造樣本有效，避免由其他錯誤造成假陽性。
- `test/g1752-stage2.test.js`：原10項測試保留目的與非法拒絕斷言，移除所有正式故事與evidence的執行期讀取；新增2項未開始／製作中／審查確認拒絕與混合狀態CLI測試。原人物測試中名為badRes但實際仍是合法正增減的案例改稱positiveRes，保留其斷言，另真正注入teacher_self關係碼並確認完整驗證器回報資格錯誤。
- `test/support/g1752-fixtures.js`：共用既有測試候選及補齊步驟、固定RNG seed，以既有選擇／確認API建立需要的階段。批次身分及四碼僅讀唯讀固定種子表，不以正式故事推論狀態。
- `test/fixtures/g1752/prebuild.md`、`prebuild.json`：依既有預建格式建立的固定未開始技術樣本，各階段均未開始、無假抽選或預填通過。只屬測試資料，不是第二份正式故事來源。
- `test/fixtures/g1752/role-slots.json`：以起點SHA凍結7個必要代表槽位列及原固定種子身分；不含故事全文、正式evidence或製作進度。
- `test/fixtures/g1752/README.md`：記錄用途、來源、清理方式與不得當正式內容使用的界線。

每個案例使用獨立暫存目錄，24篇CLI目錄仍具有合法批次名稱、故事ID及evidence相對位置。`test.after`清除各案例暫存資料，不共用可寫來源。測試透過暫存路徑執行原單篇／批次CLI，未修改CLI根目錄或新增測試專用驗證分支。

正式故事路徑字串僅可能留作技術evidence的sourcePath欄位，沒有拿它讀檔；執行期讀取來源僅為測試fixture、該案例暫存資料及不隨故事進度改變的固定種子表。因此全庫完成第二、第三階段後，測試仍從自身所需的階段起點出發。

## 狀態、斷言與錯誤拒絕

沒有新增狀態名稱；沿用prebuild-unstarted、stage1／stage2-in-progress、ready-for-review、passed及staleApproval。

- 階段一混合24篇：8未開始、4製作中、4待審查、4已通過、4通過後改稿。CLI實際回報8 prebuild、4 in-progress、8 ready-for-review（含4失效）、4 passed，單篇確認失效標記為true。
- 階段二混合24篇：各4篇預建未開始、stage2未開始、製作中、待審查、已通過、核准後改稿。CLI實際回報4 prebuild、4 stage2-not-started、4 in-progress、8 ready-for-review（含4失效）、4 passed。
- 保留抽選偽造、情緒旗標、行動與選項摘要值不一致、實質行動更改拒絕、缺審查確認／審查者、未完成不准通過、58庫非法值與重複、固定映射、持碼／槽位、非零理由、範圍及SHA失效檢查。
- 額外對暫存CLI注入+9，單篇與批次均要求exit code 1、具體`section5.R1.delta_range`錯誤；批次須有且僅有1篇invalid。沒有跳過、刪除失敗案例、單改舊預期值或放寬驗證規則。

## 實際驗證結果

| 指令／檢查 | 最終結果 |
| --- | --- |
| `node --test test/g1752-stage1.test.js` | 7／7通過，0失敗／跳過 |
| `node --test test/g1752-stage2.test.js` | 12／12通過，0失敗／跳過 |
| `node --test test/story-draft-validator.test.js` | 124／124通過，0失敗／跳過 |
| `node scripts/g1752-verify-stage2.mjs --batch content/events-v1/G/G0001-G0024` | ok，24 stage2-passed、0 invalid |
| `node scripts/g1752-verify-stage2.mjs --batch content/events-v1/G/G0025-G0048` | ok，24 stage2-passed、0 invalid |
| `node scripts/g1752-verify-stage2.mjs --batch content/events-v1/G/G0049-G0072` | ok，24 stage2-not-started、0 invalid |
| `npm run check` | PASS：291個JavaScript檔語法；128個runtime模組，無循環或邊界違反 |
| `git diff --check` | 通過 |
| 對起點比對故事、evidence、scripts、data、package.json、package-lock.json | 均無異動 |

本次起初`import.meta.resolve('acorn')`確實回報ERR_MODULE_NOT_FOUND。依現有package-lock執行`npm ci --ignore-scripts --no-audit --no-fund`成功安裝1個套件，原固定版本acorn 8.15.0；沒有升級套件或修改任何依賴規格／lockfile。安裝後`npm run check`實際通過，前置紀錄的缺套件障礙在本工作環境已排除。

## 交付界線與停止

未解決的本次測試失敗：無。未執行其他全庫測試、AVG匯出／播放或發布檢查，未宣稱它們通過。測試結果為本工作環境實測，待ChatGPT獨立複核，不冒稱外部終審。

本次僅測試程式、必要fixture及本工程紀錄變更，未修改G0001～G1752原稿或正式evidence、58庫、固定種子、故事／T648規格、main，未建立PR或發布。S2-01仍停在48篇、192個結局，G0049為後續故事續作點，沒有開始B03。提交推送本紀錄後停止，不自動恢復故事施工。
