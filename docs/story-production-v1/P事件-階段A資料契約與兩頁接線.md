# P 事件｜階段 A：正式格式與兩頁接線

原階段 A 只做技術整備；其資料契約在 V1 繼續有效，不以歷史當時的施工範圍推定當前進度。P1～P5 專屬規則仍由 [P 主規劃](./P事件-主規劃.md) 與各類文件管理。第一階段 [隔離契約](./P事件-第一階段執行資料契約.md) 原封保留；新的正式 v1 契約重用其被動故事、日偏移、四狀態與演出限制。**沒有創作正式 P 故事，不占任何號，不更新公開網站，不接世界規則。**

## 一、工作來源（階段 A 歷史基準）

| 內容 | 開工固定來源 |
|---|---|
| P 工作分支（包含人物語意驗收整合） | `546e6db8617caacd3730273a5857688a27945dac` |
| main（正式背景 59 場所／73 版本／146 橫直圖） | `5eaf724968c08caf15192c9e1331d33c76d71e5d` |
| Pages（正式發行網站及人物素材） | `33df370da94bdcb0683ce976b4b2a067f5272315` |
| 已發布 AVG／全文 T/G 的來源 | `a4fa996979b79721188b754283136453372f6e30` |
| T/G 製作分支 HEAD | `d565f96d8c0c45b09133bbbbf27f51466fa517df`，未當成已發布版本 |
| 美術來源 HEAD | `00ea62be72d4336540f9a78bf1c50630341cb7b3`，本階段不從美術分支掛候選圖 |

核對了 P1～P5 規劃、各摘要骨架、P 主規劃 §7.10、第一階段契約與相容性盤點、正式校曆／活動／背景名冊。既有程式檢視重點：`web/{game,story-performance-preview,story-preview-picker,story-view,story-scene,story-art-context,story-portraits,scene-background}.js`、`src/runtime/story-performance.js`、`story-reader/{index.html,reader.js,reader-core.js,reader.css}`、`scripts/{export-story-reader.mjs,deploy-story-reader.sh,deploy-preview.sh}` 與固定 Pages 故事索引。P 不往 T/G 四選項讀取器注入資料。

## 二、唯一正式故事 JSON

檔案：`content/events-v1/P/<分類>/<故事ID>.json`。實際正文、表演及場景只改這份；Markdown 可留規格與審查，不保存另一份正式正文。故事版本＝**原始 UTF-8 JSON 整檔 SHA256**，不是只認標題。編號固定、不因修文改號；範圍 P1-001～243、P2-001～063、P3-001～087、P4-001～111、P5-001～102，合計 606 個既有正式生涯稿位（不含旁白）；每類三位數、全域不重複。P6-001～012 另依下列隔離預覽擴充，不納入既有 606 篇生涯目錄或增量發布門檻。未定故事不占號。

最小線性事件示意（以下 JSON 是合成文件測試，不是正式稿）：

```json
{
  "kind": "teacher-hell-p-story",
  "version": 1,
  "id": "test:p1:single",
  "category": "P1",
  "classification": { "groupId": "g1", "topicId": "01" },
  "title": "【合成】單頁旁白",
  "pages": [{"text":"【測試｜單頁】一段測試旁白。","background":"home-kitchen","light":"day"}]
}
```

| JSON 欄位 | 檢查與用途 |
|---|---|
| `kind,version,id,category,classification,title,pages` | 必填。正式包只收正式 ID；合成包只收 `test:pN:...`。`classification` 為 `groupId,topicId` 查規劃／校曆對照。任一不存在或未知欄位拒絕。 |
| `trigger` | 僅描述已知資格（不執行選篇）。P2 `season` 對應寒暑假，跨日須附 `segmentDays`（可合法出現的週段長度清單），校驗**每個**宣告長度能容納最後偏移。P3 春節以 `festivalDays` 0～5 表示除夕至初五，可多天；P3～P5 的 `poolRef` 必須對應 topic，P4 限一個相符年級。時間限定可另標 `slots`；P4 家長日必須明示 `slots: ["morning"]`，因正式校曆只登記半天上午，不以一般課節 `p1` 等代替。不代表時鐘／排程已接線。 |
| `participants` | 可省略。角色別名映射 `{ref,label,art}`。具校驗立繪的學生用其相同的既有 `student-001`…`student-044` 素材參照；這不是在籍認定、現行班級座號或正式生涯綁定。成人無專屬圖用 `person:...` 參照加合適剪影；臨時人物用 `temporary:...` 和既有剪影，不新增永久人物或資產。學生 `wear` 選正式整張圖，便服必指明既有 `cell`；剪影依 V1 既有 PNG ID 與成人 pose。 |
| `pages[]` | 一頁以上。每頁只必填 `text`。有 `speaker` 預設對話，無則旁白，亦可用 monologue（導師）、phone、chat、email；讀者頁不顯示舞台技術指令。可加 `enter,exit,expression,pose`；退後進、最多兩個確實在場 NPC，表情服裝和姿勢依實際素材；遠端角色不自動進場。 |
| `background,light,variant,dayOffset`（按頁） | 場所 ID 與主目錄對應；先指定內容光線，未限定可從該故事唯一合法 slot 推導，否則不猜。shared 共用；若確有對應需求而沒有合理版本，AVG 顯示警示／保留場所中性底色，匯出驗收拒絕。不拿白天代夜晚。P5 聖誕活動禮堂可指定正式 `christmas` 專用版。P2 日偏移非遞減、0～6、不得超合法週段，每日切換重新判定燈光；敘事不推遊戲日期，畫面人物由明示進退場與兩份讀稿核對決定，不無條件清場也不默認一定續留。 |
| `teacherDelta` | P1/P2/P6 禁填；P3/P5 四狀態合計 +8，各項 −1～+4；P4 整數、合計 0、−1～+2、最多一項 0（原 18 組）。不新增世界數值。AVG 只是試演；閱讀器可看原始值。 |
| 結尾 | 最後一頁結束，可重新播放，不請玩家做決定。沒有選項、結果矩陣、種子、正式結算或後續事件。 |

### 分類與索引

- P1：編譯器逐列讀取 P1 現有規劃表，**8 大類、25 小主題、243 篇**；01「居家日常」14 的配額已驗證，未占號。P2：寒 30／暑 33，依週段規則；P3：原四類節日本日＋春節，春節適用日可多選，同稿仍只算一次。P4：高一／高二／高三各16／16／48適用日，現行配稿23／23／65篇；依正式摘要分成 17 池；摘要日期、編號與固定校曆已逐日期核對，見 [P4 技術相容性驗收](../../content/events-v1/P/P4/驗收總報告.md#五p4-技術相容性驗收)。
- P5：按 `07` 活動名稱與三年校曆既有活動 ID 建**查詢參照**及「每活動天數 ×3」。程式對帳 34 天、102 篇。P5 文件有「29 小類」統計，P 分支摘要仍是骨架，沒有列出 29 類到每個活動日期的完整對照，因此不宣稱把 34 個校曆日期鍵改成 34 個正式池，也不重訂 29 類。待開始 P5 個別創作前核定對照；不擋本階段展示或階段 B 的 P1。P4 現行 80 適用日／111 篇／17 池已通過合成與本機相容性驗證；80 只代表校曆適用日，不是稿量。P1／P4 的固定檔名 `零事件旁白.json` 是獨立資源，不進故事匯出；其他非預期 JSON 或以目錄／連結冒充 JSON 檔，匯出時仍須拒絕。上述檢查不等同正式 P4 稿驗收、素材確認或生涯接線。
- 索引列有固定 ID、類別、分類、題名、版本雜湊及詳細路徑。公開既有 TG 索引原樣保留；兩個頁面均透過獨立 P 索引選 P，搜尋、篩選、每 50 篇一頁僅是畫面操作，不是抽選池。

### P6 畢業後生活事件：只新增內容及隔離試演

[核准名冊及逐篇摘要](../../content/events-v1/P/P6/故事主題與摘要規劃.md)與[專屬規格](../../content/events-v1/P/P6/P6-專屬創作與AVG驗收規格.md)管理此類。正式故事沿用同一個 `teacher-hell-p-story` v1、單篇唯一 JSON 與原 A1/A2/B Evidence v1。四個週池依核准名冊讀取，不另建第二份標題、ID 或日期索引。

- `classification.groupId` 為 `after-graduation`，`topicId` 為 `week-1`～`week-4`；`trigger.poolRef` 同週池、`trigger.dates` 明示該週內非空且不重複的合法日、`trigger.slots` 明示 `morning`／`afternoon`／`evening` 中合法時段。P6-007 僅第三週週末；第四週 P6-010～012 共用 2029-06-25～06-29 平日下午，P6-012 不再限定 6/29。禁用 P2 跨日 `dayOffset`、課表欄位及所有結算／數值欄位，包括填零的 `teacherDelta`。
- 畢業生固定試演參照使用合法 `student-XXX` 的 `casual` 與 `graduation-trip-1`～`graduation-trip-3` 已有格位；不當成六種表情，不綁入正式生涯存檔。遠端畢業生也可有固定參照，但通訊時不可入鏡，其他 NPC 只用 `temporary:` 身分與合法剪影。導師內心話用 `speaker: "teacher"`／`presentation: "monologue"`；不增角色。
- 本機雙入口以 `node scripts/p-event-stage-a/v1-loopback.mjs 4174 --with-p6` 匯出 606＋12 篇。分週驗收可用 `--with-p6=1`、`=2`、`=3` 載入前 N 個**完整**週池；不放行任何未驗證的草稿。兩入口讀同一個 P 索引及 SHA 版故事 JSON，不公開 Evidence，也不需要 `p-test=1`。不帶 P6 選項的舊匯出及正式生涯維持 606；`pages-plan.mjs` 本次不納入 P6。
- P6 週別／日期只是可接線資料，並不執行抽選、角色持久化、H4 日期推進或結局。第 20 批須驗證第四週可抽選並鎖定任一篇，在共通合法時點演出；P6-012 無須等待特定日期，也不保證抽到。H4 推進、終局先後與正式生涯交易仍待接線。

## 三、兩頁共用發布資料、但本工具只寫隔離目錄

`scripts/p-event-stage-a/release.mjs` 從同一份正式 JSON 建一份可供兩頁共同使用的 `/stories/p-data/index.json` 和 `story/<id>.<sha256>.json`。**共存一個目錄、每篇只發一份原始位元組**。兩頁使用 `web/p-story-library.js` 驗 index digest、檔名、內容 digest、詳細 ID／分類／標題一致；尋址以不可變的故事 SHA256 防止部分覆蓋混版；索引用 no-store 重新查版本。AVG 使用同一正式資源，全文閱讀把同份 JSON 投影為玩家可讀段落，沒有二份人工稿，也沒有搬 146 張背景或其他素材。

`sourceCommit`、`backgroundCommit`、`assetCommit` 鎖三個來源。正式封包須先提供**固定已發布 V1** 的素材清單，核對每個已選人物 PNG 與實際頁面背景兩個方向；預覽端核對背景版本。QA serve 工具只監聽 loopback，從固定 git 樹**唯讀取得**實際圖片、既有 T/G 索引與詳細資料，沒有第二套圖庫。正式工作流程仍未部署，也不在本次修改；取得部署授權後需把兩頁模組和 P data 封包放入原發布快照、保留既有 T/G `data/` 位元組不變，做發布前的合併路徑核對，不能直接拿合成套件發站。公開程式只接受 production，合成必須 localhost + `?p-test=1`。

立繪驗證分三層：正式清單行與現場／遠端映射、固定 Pages 檔案路徑、Chromium 實際解碼繪畫。固定正式樹核對 18 張既有成人剪影、44 人各 5 套（220 張）學生圖；瀏覽器用合成涵蓋的既有素材作代表，並非逐張人工圖片驗收。舊 T/G 的結果、選角及演出機制不因 P 替換。

### P 生涯動態人物綁定與隔離式 `participants` 的差異

本契約保留階段 A 正式故事格式。隔離式 `participants` 的 `{ref,label,art}` 是固定預覽素材與別名，不是當局學生、學籍、座號或生涯存檔。實際生涯透過獨立適配層處理 A/B/C…→當局有效在籍本班學生 ID 的一對一分配，保存選定故事及角色，沿用共用底層 AVG；不使用 T/G 的 `issueBindings`、四碼種子或 R 結果。新規格不增加出缺勤、請假、知情、熟識或特殊身分限制。不可指派已休學、轉學或離班者；人數真不足須露出明確阻擋，不能加假人物、消掉角色或跳過必出事件。

普通讀檔與重播使用同一已存綁定，不重抽或結算。真正學期重試按有效歷史撤回放棄 attempt，不占已用故事配額；完整行為以 [P 主規劃](./P事件-主規劃.md) 為準。維持嚴格故事 JSON 及 Evidence 位元組，生涯配對及遷移只在另層處理。隔離故事 replay、跨頁同框與相鄰場景 A1/A2/B 查核均須保留；真實生涯身份、重試及一次性結算需另外測試。

## 四、人物驗收與狀態

見 [逐頁人物證據契約](./P事件-階段A人物證據契約.md)。正式故事在同類資料夾下的 `evidence/<ID>.json` 為證據 sidecar，不進玩家資料。兩次可追溯獨立正文盤點不是從 enter/exit 或 B 反推；B 由與 AVG 同一轉接器實際 replay 產生。比對會抓出遺漏人物、無台詞者、已離開殘留、通訊誤入場、錯素材、時間／換景及跨日不一致；兩份盤點有爭議或證據過期即不能申請發布。這不是機器理解了所有自然語言。

`review.mjs` 可建立 B 並稽核狀態；無 A 不代表通過。可記錄的關卡：`draft`（含格式未過）→ `format-verified` → `avg-technical-verified` → `semantic-verified` → `isolated-playable` → `release-request-eligible`。稽核同時保留個別結果與阻擋原因；合成格式／技術過後可測，不冒充通過正式語意或可發布。正式匯出需有效人員語意證據、固定素材檔案存在且版本精確；**申請資格不是公開發布授權**。構成疑慮時以使用者決定為準，不自動把不確定列為通過。

## 五、執行例（隔離、不發布）

```sh
# ASSETS_LIST: 固定 gh-pages 的 preview/ 下已存在路徑；去掉 preview/ 前綴
node scripts/p-event-stage-a/release.mjs synthetic-test \
  scripts/p-event-stage-a/fixtures.json "$P_DATA_DIR" "$MAIN_BACKGROUND_CATALOG" \
  "$P_PIN" "$MAIN_PIN" "$PAGES_PIN" "$ASSETS_LIST"
node scripts/p-event-stage-a/serve-isolated.mjs "$READ_ONLY_LOCAL_GIT_REPO" "$PAGES_PIN" "$P_DATA_DIR" 8773
# 瀏覽器同一個 loopback origin 的 /teacher-hell/preview/?p-test=1
# 或 /teacher-hell/stories/?p-test=1
P_STAGE_CATALOG="$MAIN_BACKGROUND_CATALOG" P_STAGE_ASSETS="$ASSETS_LIST" \
  node --test test/p-stage-a-*.test.js scripts/p-event-pilot/contract.test.mjs
node scripts/p-event-stage-a/review.mjs production "$STORY_JSON" "$MAIN_BACKGROUND_CATALOG" "$ASSETS_LIST"
```

階段 B 技術上可開始 01「居家日常」14 篇的獨立製作與證據流程，仍需使用者另行啟動；不把候選不足、校曆衝突、正式存檔、P5 29 小類對照等留待原規則的問題擴大到本階段。

## 六、階段 A 驗收紀錄

- Node.js v24：指定回歸測試 **2,529 通過、0 失敗、0 跳過**。其中 76 項為 P 隔離套件（41 項新、35 項第一階段）；整體包含原 2,400 件 T/G 的匯出、讀入與 AVG 逐頁投影，以及舊選單、演出、閱讀 UI 回歸。不是宣稱所有歷史遊戲測試均已修復。
- `npm run check`：297 個 JavaScript 檔案語法、130 個 runtime 模組的層級及循環檢查通過。
- Chromium／loopback：AVG 1280×720 與 390×844，全文 1440×900 與 390×844。AVG 用實際正式背景位元組及代表性成人剪影／學生 PNG 繪畫，逐一開啟 P1～P5，驗收 P2 通訊、換日、夜市、返回、結束／重播及手機與桌機路徑；T1-001、G0001 的四選項、8／4 結果正常。全文驗 8／25 導覽、ID 搜尋、正文、相鄰篇及 P3 四原始值；回 T/G 正常，合成不允許在未開測試旗標的入口顯示。PNG 全量為固定樹路徑核對，非逐張瀏覽器解碼。
- 未跑公開預覽部署流程、未跑生涯長期模擬或正式 P 存檔整合、未寫 B 批次故事；只驗證此階段涉及的版面、顯示與發布申請門檻。

重跑已包含的 Chromium 煙霧測試（需 Python Playwright 及本機 Chromium，請先啟動上述 loopback overlay）：
```sh
python scripts/p-event-stage-a/browser-smoke.py http://127.0.0.1:8773/teacher-hell "$CHROMIUM"
```

## 六、P1～P5 正式雙頁增量發布（另有授權才執行）

main 是正式內容及工具的單一維護來源。新候選產物使用該 V1 固定正式背景版本，不引用下列歷史 P2／P3 候選接線；原有雙頁發布仍須另外取得授權。

舊版 `deploy-preview.sh`／`deploy-story-reader.sh` 會重建整個站點目錄；**不要拿它們發布 P，也不要在有 P 內容時直接跑舊流程覆蓋頁面**。本流程只產出增量，使用已發布 V1 和閱讀器的 T/G 資料與素材，不另複製背景、人物或音樂。

1. 固定乾淨 main 工作樹 HEAD 與最新 gh-pages HEAD。執行 `node scripts/p-event-stage-a/pages-plan.mjs <可讀取 Pages 提交的 Git 倉庫> <main 來源 HEAD> <Pages HEAD> <本次已授權類別，如 P1 或 P2,P3> <新輸出目錄>`。以 Pages 實際正式背景名冊、固定素材與既有契約，重驗本次類別及所有保留類別。只讀已發布或本次明確指定的類別；不納入其他草稿／合成資料。完整類別配額從共用分類契約取得。
2. 產物 `changes/` 加上 `plan.json`，供本機隔離疊加與差異白名單核對：只更新兩頁入口和單一 `stories/p-data/index.json`，增添必要的版本化 P 介面模組與不可變 `story/<ID>.<sha256>.json`。原 T/G 索引、詳細資料、程式依賴路徑及其他 Pages 檔案保留，各次舊的不可變故事均保留供既有頁面快取安全讀取；不公開 A1／A2／B。若既有正式介面基準改版，須先檢查相容性、重做差異與雙頁試演再更新基準，不得跳過檢查。
3. 先以原 Pages 樹加上增量，驗證兩頁功能、素材、T/G 與完整容量；核對計劃各路徑 SHA256。核對最新 HEAD 未前進、沒有其他部署競爭後，以同一個非強制 fast-forward 提交更新兩頁、索引、模組及話本；不要分批切換公開索引。如果 HEAD 改變，重新釘住來源、建置、測試，不覆蓋競爭提交。
4. 等 Pages 生效後，實際打開兩個網址，複驗故事、雜湊、桌機及手機、T/G 及獨立背景站。出錯先定向修正；未能安全修復時，用新提交逆轉本次白名單差異，禁止強制重設 Pages 分支。P3～P5 數值只顯示，不觸發結算；這個公開試演流程不改生涯、不套用結算。


### P2 故事測試頁：週段與既有已核准背景（背景接線含歷史方案）

- P2 正式資料以 `segmentDays:[n]` 鎖定單一長度；1～4 天另設 `poolRef` 為驗證器依現行校曆推導的精確休假段 ID，6／7 天只依季節及天數區分。每一規劃日須至少有一頁明示 `dayOffset`。驗證先排除高三正式學測在假期底圖上的三天，再按連休切週，與既定 21 段／112 天逐項對帳；不更改遊戲行事曆與抽選。
- **P2 歷史發布**：當時 9 組由已發布 `/preview-p/` 路徑共用，不複製到 AVG 或 P 分支；圖檔與 checksum 固定於已核准 art 版本。發布前讀固定 art、原背景站發布及最新待發布 Pages 的對應檔案逐張核對。P2 冬假中的公園步道、海岸、山林步道只在白天選 `winter`；暑假仍用既有 `day`，其餘白天背景不變。沒有正常光線版時不拿白天代夜晚。這只服務雙頁試演，不將候選視為已合入 main。

### P3 故事試演：共用既有驗收站圖檔（歷史方案）

- P3 新增七組以 `web/p3-story-backgrounds.js` 限定到核准故事及時段；符合資格的冬季白天可共用已核准的 P2 季節圖。渡輪碼頭只開放摘要指定的 P3-060、P3-074。不改正式遊戲背景名冊或校曆。
- `pages-plan.mjs` 逐張核對使用者核准記錄、原美術提交、固定背景預覽快照及待發布 Pages 快照的 SHA256；拒絕與 V1 正式素材路徑衝突。試演以同網域 `/preview-p/` 的既有檔案載入，使用摘要雜湊作版本參數並驗證內容，不新增任何背景副本，也不使用隔離測試旗標。
- 授權只發布 P3 時，既有 P1、P2 的 306 篇須原樣保留，不得重發已發布類別。四狀態仍僅展示；不增加遊戲日、不執行結算。
