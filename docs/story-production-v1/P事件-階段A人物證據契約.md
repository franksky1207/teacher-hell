# P 事件階段 A｜逐頁人物證據

依 [P 主規劃 §7.10](./P事件-主規劃.md#710-p-故事人物剪影與-avg-逐頁驗收製作前必備)，本證據是獨立於正式故事 JSON 的審查資料，不生成第二份故事正文，也不會替故事加選項、結算或角色。實作見 [evidence.mjs](../../scripts/p-event-stage-a/evidence.mjs)；[正反例](../../test/p-stage-a-evidence.test.js)只用測試資料。

V1 共用的獨立審查方法見 [05 共用品質與逐頁驗收](./05-故事品質與驗收契約.md#v1-共用品質人物語意與-avg-逐頁驗收)。此文件定義 P 正式 JSON 的專屬 Evidence 形狀，不能取代 T/G 結果／敘事證據；移交時逐檔保留原位元組，不重製已驗收歷史。生涯綁定的真實角色、立繪、服裝和畫面由獨立執行期測試證明，不改固定預覽的歷史 Evidence。

## A：兩次獨立閱讀正文

1. 建議讓初審及複審各自讀取相同版本的標題、正文、自然呈現的場景／日序與必要人物背景。批量製作時，應先輸出獨立閱讀用資料：只給玩家可見正文、需要的世界設定及自然情境；**不給 enter/exit、cast 或 B，以及另一位的判定**。不可先產生一張出入場表再把它當作兩份正文證據。可以由 AI 分別讀兩次；如有語意疑義，交由使用者裁決。
2. 每位審查者都提交 `method: "independent-prose-read"`、可追溯的 `reviewerId`、自己的 `identities` 及完整 `pages`。正式製作應保留生成此審查的來源紀錄，不能自行填上他人的審查識別。程式能驗證兩個不同識別與其輸出的結構、版本及差異，**不能證明 AI 真的已獨立閱讀或完全理解文字**。
3. 對於角色有聲、無聲、先後出入場、遠端通訊、提及或群眾的差異，每頁寫理由。讀到正文要求一個人物，但故事根本漏建對應角色時，仍用一致的臨時語意別名記錄它，不得因為找不到既有 AVG ID 就刪掉該人物；對照器會回報 `prose-role-unbound`。

| A 欄位 | 判讀方式 |
|---|---|
| `reviewerId`、`method` | 兩個不同的審查識別；方法固定 `independent-prose-read`。 |
| `identities` | 證據內以角色別名索引，值為 `{ref, art:{kind,id}, reason}`；每個獨立盤點到的在場及遠端角色須能核對人物、素材及合理性，臨時人物選既有通用剪影。未配置角色照實列入盤點，視為待修；已有專屬立繪者不能換成不相干人物。 |
| `page`、`textSha256` | 1 起算、連續、完整覆蓋；引用該頁 UTF-8 正文，不再儲存第二份可編輯正文。 |
| `background`、`light`、`dayOffset` | 盤點該頁呈現場所、日／昏／夜及相對日偏移；無背景／未指定有效光線可為 `null`。場景或一天的交界仍需逐頁確認，不代表自動退場。 |
| `present`、`enter`、`exit` | 當頁應在畫面中的角色與該頁新進／新離角色，皆為**語意判斷**。延續在場不需要重複進場；必要的同頁退場與重入可同時記錄。導師本身不占 NPC 名額。 |
| `silent`、`remote` | 無台詞但應在場者，是 `present` 的子集；電話／訊息／Email 遠端人物不等同在現場。 |
| `mentioned`、`crowds` | 以短標籤辨別只被提起及背景群眾，不據此強迫增加 AVG 角色。 |
| `reason`、`assessment` | 提供自然語言具體依據，判為 `confirmed` 或 `uncertain`；不得因技術驗證沒有錯誤就覆蓋上面獨立證據。 |

## B：用實際 AVG 轉接重播

`projectPStoryEvidence(story, projectPage)` 逐頁呼叫實際 P AVG 轉接器，產生可存檔的 `actualPages`。記錄正文摘要、場景和實際光線版本、跨日偏移、進退場命令、說話者／通訊格式，以及重播後同框角色的身分、`student`／`silhouette` 素材 ID、位置、表情與姿態；保留任何缺圖／時間相容警示。不複製背景、立繪、剪影或音樂。同一故事輸出的 B 若與驗證時的重播結果不符，視為過期或虛報，必須重新產生並驗收。

固定 V1 發布樹 `33df370da94bdcb0683ce976b4b2a067f5272315` 的 `preview/web/assets/characters/` 與 V1 素材表對照：正式 18 個成人剪影 PNG、44 個學生 ID × 5 套服裝（220 檔）路徑全部存在。真實 AVG 轉接正例使用 `adult-female-01`、`student-001`，測試剪影姿勢、學生表情、通訊與跨日。路徑對照及 Node 重播不等同逐檔瀏覽器圖片解碼驗證。

## 證據封裝與發布界線

```text
{
  kind: "teacher-hell-p-person-evidence", version: 1,
  mode: "production" | "synthetic-test",
  storyId, storySha256: [正式 JSON 原始 UTF-8 位元組的 SHA-256],
  reviews: [A-初審, A-複審],
  actualPages: [B-逐頁重播],
  issues: [{page, question, status: "open" | "user-decided", decisionRef}]
}
```

- 驗證器：`validatePStoryEvidence(story, {storySha256, evidence, projectPage, mode})`。先讀取並驗證正式 JSON，再以同一份實際位元組計算 `storySha256`，交給驗證器；不能信任使用者提供的摘要。正文、人物、場景、演出或素材配置的修訂會使舊故事版本失效；任何相依重播改變也須更新 B、重新確認相關頁。
- 有漏放、誤放、未退場、遠端被放上畫面、錯素材、在場不說話被省略、場景／跨日不符，或兩位讀者對情節判定不一致時，回傳 `blocked` 與具體差異。機器驗證不能發現兩次盤點都一致漏讀的自然語言問題；正式驗收仍須累積獨立語意證據。
- 開放問題未解前維持 `open`，不能發布。使用者裁決後填 `user-decided` 並附可追溯 `decisionRef`，再重做兩份閱讀／B 的差異；裁決紀錄不是豁免，不能讓現有不一致直接通過。
- 合成驗收只有 `synthetic-verified`，永不具備申請正式發布資格。正式通過為 `semantic-verified`，仍需格式、AVG 技術、完整匯出與版本檢查全部通過，才可向使用者申請發布；**本模組沒有部署能力，不將「可申請」視為授權**。發布索引不必公開內部人物審查紀錄或提供第二份完整正文。
