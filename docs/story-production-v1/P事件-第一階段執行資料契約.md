# P 事件｜第一階段執行資料契約

狀態：**已實作隔離契約，不是 V1 執行介面。** 只接受合成測試包，沒有正式 P 故事、抽選、持久化、數值結算、網頁入口或部署。故事規則以 [P 主規劃](./P事件-主規劃.md) 及各分類文件為準；與現有 V1 的接線限制見 [相容性盤點](./P事件-第一階段V1相容性盤點.md)。

## 1. 單份資料

以 UTF-8 JSON 為執行資料的單一來源。Markdown 可以保存創作大綱、驗收與規格，不當成第二份完整發布故事正文。部署決策留在後續，未來只發布必要的 JSON 與小型索引，讀取同一份 V1 背景、立繪、剪影、音樂；不另複製遊戲與美術。第一階段不產生任何公開檔案。

入口為 `scripts/p-event-pilot/contract.mjs` 的 `validatePilotBundle`（等效可執行 schema，包含跨欄位檢查）。只接受 `kind: "teacher-hell-p-events"`、`version: 1`、`purpose: "synthetic-test"` 的集合。缺少欄位、未知欄位、未知版本和跨分類測試 ID 皆拒絕。正式編號未定，不是替 575 篇預配 ID。

最簡單合法案例：

```json
{
  "kind": "teacher-hell-p-events",
  "version": 1,
  "purpose": "synthetic-test",
  "stories": [{
    "id": "test:p1:short",
    "category": "P1",
    "title": "【測試】單頁",
    "pages": [{"text": "測試旁白。", "background": "home-living-room"}]
  }]
}
```

| 欄位 | 內容與邊界 |
|---|---|
| `id`、`category`、`title` | 同一資料包唯一；測試 ID 為 `test:p1:…` 至 `test:p5:…`，不得用於正式名冊；類別僅 P1～P5。歷史去重將用穩定故事 ID，不以重命名、換角色或修訂版本重新取得抽選資格。 |
| `trigger`（按需） | 描述資格，不執行抽選。可標籤 `slots`（既有遊戲 slot ID；P1 僅上午／下午／晚上）、`grades`（1–3）、`poolRef`；P2 必填 `season: "winter" / "summer"`；P3/P4/P5 需指定一個測試情境標籤，P4 必須只屬一個年級池。正式節日／活動／全日弱依附情形的詞彙、複合資格及多日適用（例如適合初一與初二）由後續對照表處理，而非改成多篇。隔離樣本的標籤不證明某日期可播放。 |
| `participants`（按需） | 演出用角色別名 → 索引中的人物／可解析的綁定參照。驗證使用呼叫端提供的受控人物索引，範例只接受測試人物。導師 `teacher` 隱含，不需登場。實際同班、依日期在籍、可聯絡、知情、熟悉度，交由日後合格性檢查；不集合所有 NPC 硬湊。通訊發言不使人自動在場。 |
| `pages` | 陣列由前到後，至少一頁；每頁必填 `text`。不填 `speaker` 即旁白；有 `speaker` 預設對話，可選 `phone/chat/email`。演出可選 `enter/exit`，先退後進，最多兩位同框，不能重複入場或未入場就退場；現場對話須在場，通訊對象只須已綁定。場景切換不暗中替作者指定角色何時離開；必要時明寫退場。資料格式不硬訂字數或切場數。 |
| `pages[].background/light`（按需） | 使用 main 正式清單的**場所 ID**，不是 WebP 檔名或舊 TG `sceneTag`。同一場所的連續頁可省略背景；未指定光線時，由接線時決定如何沿用合法遊戲時段。切入新場所清除前一場明示光線；若指定 `day/dusk/night`，必須有對應版本或 `shared`，不得借白天代夜晚。未指定光線不代表驗收過所有時段；整篇可沒有特定場所，待顯示轉接從合法上下文取得。海外／機場僅 P2；場景適用活動與故事情境的核對仍須上層完成。 |
| `pages[].dayOffset`（僅 P2） | 故事內相對第幾天，從 0 起、0–6、不倒退，可略過日期；省略沿用前一頁。由 `assertFitsP2Window(story, days)` 核對該合法週段可用天數（含首日），支援尾段。傳入的實際合法窗口及起點由日後排程供給，格式不從 UTC／星期推算，也不推進遊戲校曆。其他分類不可用此欄位。 |
| `teacherDelta` | P1/P2 禁填。P3/P5 的精神、熱忱、情緒、掌控合計 +8，各項 −1～+4；沒有額外規定這兩類的整數精度。P4 四項必填整數 −1～+2、合計 0、最多一項為 0（與 18 組一致）。這是**限幅前**原始資料驗證，不套用數值、恢復或保底。 |
| 結束 | 唯一線性序列最後一頁可結束，不需要選項、分歧、T/G 結果、續篇、待辦或額外腳本。隔離 `passiveControls` 只產生翻頁／結束控制，不發出正式世界操作。 |

## 2. 版本與回復識別

隔離 `validatePilotCheckpoint` 驗證獨立的 `teacher-hell-p-checkpoint` v1：穩定故事 `storyId`、外部固定內容 SHA256 `revision`、唯一一次選中或排定的 `occurrenceId`、零起算 `pageIndex`、`status: "reading" / "ended"`。`ended` 僅允許最後一頁；錯版本、錯故事、錯內容或無效頁碼拒絕。測試以固定序列化的樣本位元組產生雜湊；正式 canonical bytes、候選版本持久化及遺失時如何處理待定。

此識別碼**不是**新的存檔根欄位，也不決定分數套用時點。未來需由正式 transaction 同步寫已抽中的候選、合法日／週段 key、實際參與者綁定、播放指標、完成／結算證據；綁定不得讀檔再抽。重入須從同一 occurrence 還原顯示並保證一次結算；故事修訂不得讓同一生涯重抽。既有舊檔沒有此資料時不得回補先前日期或清除 T/G 紀錄；採用策略需另案核定。原本同一 attempt 及學年重試要怎麼認定已使用集合，目前沒有實作判定。

## 3. 手動執行（不部署）

```sh
node scripts/p-event-pilot/validate.mjs
node --test scripts/p-event-pilot/contract.test.mjs
node scripts/p-event-pilot/validate.mjs scripts/p-event-pilot/synthetic.json /path/to/main/web/background-scenes.js
P_PILOT_CATALOG=/path/to/main/web/background-scenes.js node --test scripts/p-event-pilot/contract.test.mjs
node scripts/p-event-pilot/probe-v1.mjs /path/to/pinned-v1-checkout
```

不指定 catalog 時只讀該工作分支自身的 catalog（既有樣本不依賴新增素材）；正式版本檢查使用固定 main catalog。probe 針對本盤點固定 V1 版本，驗證現行落差，不適用於已改過相容性規則的未來版。目錄外無入口、依賴或部署流程改動。驗證成功僅代表格式／已知引用與個別 V1 能力通過，並非 P 可以正式排程、對外試演或覆蓋舊存檔。
