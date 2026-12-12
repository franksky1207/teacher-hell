# 三年光景｜重要時刻的獨立展示

[開啟展示](https://franksky1207.github.io/teacher-hell/animation-preview/first-classroom/)。
本機從儲存庫根目錄啟動 `python -m http.server 8000 --bind 127.0.0.1`，
開啟 http://127.0.0.1:8000/prototypes/first-classroom-animation/ 。
人物校正資料需要 HTTP。瀏覽器若限制有聲播放，請點「開啟音樂」。需要 Ogg Vorbis 支援。

共 46 類、104 版。原分享碼 A01～A09、B01～B17 仍可使用。新項目 27～46 對應 C01～C20。
[早自習](https://franksky1207.github.io/teacher-hell/animation-preview/first-classroom/#C01) · [工作坊年表](https://franksky1207.github.io/teacher-hell/studio/#animations/C20/1)

## 日常、介面與回顧

moments.js 沿用校正、正式橫直背景及 school、serious、touching 三首配樂。20 種各選一版為 85.5 秒，前五種各有推近、側移與交替入場三版，全部 30 版合計 112.5 秒。每一種使用對應編號及加 20 的人物，變化版共用。日常設定在夏季制服日，放學採未留校的週三，晚自習採高二週一，週會與班會為週五。相簿與年表第二張以冬季制服呈現，其他照片為夏季制服。

筆記本的 notebook-career-mode:album 和 data.album 見 web/phase20-career-view.js。紀念冊採封存後六秒展示，僅展示年份與照片。封存及年表不以 6 月 29 日當作完成日。介面圖形僅為意象，未讀取成績、關係或玩家檔案。所有場景皆由選單手動播放，沒有加入遊戲入口、機率或冷卻。

以 Python Playwright 和 Chromium 跑 `python scripts/verify-moments.py http://127.0.0.1:8000/prototypes/first-classroom-animation/` 檢查 30 版雙向播放及控制。

**已知音畫同步限制（2026-12-12）：** 強化版在公開站 74 版橫直合計 148 組操作測試通過，音樂於片尾停止；但部分完整播放測試中，音訊進度落後動畫畫面，並行測試片尾差距約 0.11～1.82 秒，不能視為逐格同步已通過。播放器畫面與 `Audio` 使用不同時鐘，僅播放起點校時；智慧預載可以減少啟動延遲，**無法保證消除音畫時間差**。展示版暫接受並保留驗收限制；**正式遊戲接入前須修正與重新驗收**，詳細規格見 `docs/2D動畫遊戲內觸發與後續擴充備忘-20261212.md` 的「已知限制：音樂進度偶爾落後畫面」。

## 強化版分鏡檢查

第一批 94.5 秒、第二批 114.5 秒，各類取一版共 209 秒。cues.js 依播放時間重建畫面，配合拖曳、重播和減少動態。音樂與圖檔並行預載，音樂等待上限 1.8 秒，單一播放器依靜音設定及瀏覽器政策播放。

| 代號 | 長度（秒） | 建議停格位置（秒） |
|---|---:|---|
| A01 | 9 | 1.1 晨光和板書、2.8 標題、8 四人 |
| A02 | 10 | 3 終點帶、4.65 校慶換場、9 紙花。兩場皆冬季運動服，高三無攤位 |
| A03 | 8 | 1 逐燈、2.6 交會、4 節奏 |
| A05 | 19 | 1、8.4、14.3 日期翻頁及進度線，三天沿用原七景 |
| A07 | 8 | 1.9 公告展開、5.2 已公布，不顯示分數 |
| A08 | 17 | 0–4 禮堂、4–10 年份翻頁、10–13.5 畢典、13.5–17 校門 |
| A09 | 11 | 2.5 學年、9 等第；切換 S～E 檢查金環、金光、暖線、素色、收束與暗場 |
| B02 | 7 | 1.9 感謝板書、4.5 暖光 |
| B04 | 9 | 2.5 燈束與星光 |
| B05 | 7 | 1.2 商家標牌、後段旗幟紙花 |
| B06 | 8 | 1.5 校門迎賓、3.05 換場 |
| B09 | 8 | 1、2.5、4.1 三組示範展區 |
| B14 | 8 | 4.8 考場與日期 |
| B17 | 8 | 6 切換兩日，科目依 src/calendar/post-graduation.js |

A04、A06、B01、B03、B07、B08、B10～13、B15、B16 沿用原時長與演出。

## 第一批
第一個選單按 01～46 選類型，第二個選年級、場合、學期或示範等第。橫直切換保留時間，
拖曳暫停，略過停在結尾。系統減少動態時預設暫停，播放改為分鏡定格。
第一支沿用原型人物與構圖，強化至 9 秒。原本的單支離線分支未變更。

| 類型 | 選項 | 秒 | 曲名 | 學生（男／女，省略前導零） |
|---|---:|---:|---|---|
| 第一次進教室 | 1 | 9 | school | 15、1／30、21 |
| 運動會與校慶 | 3 | 10 | playful | 2–4／22–24 |
| 班呼與校歌、英文歌曲 | 2 | 8 | conflict | 5–6／25–26 |
| 校外教學 | 3 | 7 | absurd | 7–9／27–29 |
| 高二畢業旅行 | 1 | 19 | playful | 10–12／31–33 |
| 學期結束 | 6 | 5.5 | home | 13、14、16／34–36 |
| 學測成績公布 | 1 | 8 | serious | 17／37 |
| 畢業典禮 | 1 | 17 | touching | 18、19／38、39，回憶 15／30 |
| 三年總評 | 6 | 11 | school | 20／40 |

program.js 記錄分鏡、日期、服裝與配樂。便服格位從零起算，依序冬 A、冬 B、夏 A～D。
scene.js 使用共用秒數、兩種構圖。player.js 按選項載入當前方向素材及 web/portrait-calibration.json。
圖片及音樂取自 web/assets 的 backgrounds/{desktop,mobile}、characters/students 與 music。
Pages 路徑在 preview/web 下。部署只替換 animation-preview/first-classroom 下的 HTML、CSS 和五個 JS。
不匯入遊戲程式、不讀寫存檔。角色為美術編號，S～E 僅供選擇展示，沒有成績或升學結果。

## 第二批・校園片刻

encounters.js 依 GitHub 備忘第五節的 17 組分配，每位核心學生只屬於一組，同一活動各年級可重用。
每列為可選分鏡，末欄供日後核對，沒有新增遊戲觸發。背景欄最後一段是版本，其餘為
web/background-scenes.js 的 ID。兩種構圖使用 web/assets/backgrounds/{desktop,mobile}/欄值.webp。
人物編號補至三位，路徑為 web/assets/characters/students/student-NNN/student-NNN-full-sheet-服裝.png。
0 是平靜，1 是開心。音樂為 web/assets/music/曲名.ogg。

- 活動日期依 src/calendar/calendar.js 的 calendarDay 和兩份 three-year 校曆。高三不含社團、寒輔與大學博覽會。B11 取寒輔後或期末後的休假區段，未把 2029 學測當作放假慶祝。
- 教師節、社團、家長日依 web/scene-context.js 的禮堂或教室。春季園遊會沿用 web/story-art-context.js 的 fair 運動服。日本來訪依 T1-085～096 所述校內接待，以本校校門代表迎接，沒有專用來訪背景。
- B08、11、12、14、15、17 的學生只出現在獨立相簿序幕，服裝是校內回憶用。跨年只翻日曆。其餘考試以無刻度數字的鐘面提示開考，不呈現成績。
- 考試依 src/academics/admissions.js 的模考、報考判定，B16 依高三考期。B17 依 src/calendar/post-graduation.js 的兩個考試日和 src/runtime/official-summer.js 的報考科目交集。無實際存檔，不能據此認定特定學生應試。
- 橫直驗收使用 Chromium 1280×800、390×844（觸控模擬），逐項選版本、等待圖集解碼和音訊時間前進、暫停、拖至第 1 秒、續播、略過及檢查結尾。兩種構圖各 50 個第二批版本、24 個第一批版本。三人構圖另在第 4.5 秒核對前排與字幕。

| 編號與標題 | 版本與日期 | 背景 ID 與版本 | 學生、圖集與格位 | 曲名 | 建議邊界（未接線） |
|---|---|---|---|---|---|
| B01 新學年開學 | 高一 2026.08.24 | school-gate-day | 1、21 uniform-summer 0→1 | school | 正式開學首次入校，避開暑輔與初次進班 |
| B01 新學年開學 | 高二 2027.08.23 | school-gate-day | 1、21 uniform-summer 0→1 | school | 正式開學首次入校，避開暑輔與初次進班 |
| B01 新學年開學 | 高三 2028.08.28 | school-gate-day | 1、21 uniform-summer 0→1 | school | 正式開學首次入校，避開暑輔與初次進班 |
| B02 教師節活動 | 高一 2026.10.01 | school-auditorium-shared | 2、3、22 uniform-summer 0→1 | touching | teachers-day 活動開始 |
| B02 教師節活動 | 高二 2027.09.30 | school-auditorium-shared | 2、3、22 uniform-summer 0→1 | touching | teachers-day 活動開始 |
| B02 教師節活動 | 高三 2028.09.27 | school-auditorium-shared | 2、3、22 uniform-summer 0→1 | touching | teachers-day 活動開始 |
| B03 萬聖節活動 | 高一 2026.10.27 | school-courtyard-day | 4、5、23 uniform-summer 0→1 | absurd | halloween 活動開始 |
| B03 萬聖節活動 | 高二 2027.10.26 | school-courtyard-day | 4、5、23 uniform-summer 0→1 | absurd | halloween 活動開始 |
| B03 萬聖節活動 | 高三 2028.10.30 | school-courtyard-day | 4、5、23 uniform-summer 0→1 | absurd | halloween 活動開始 |
| B04 聖誕晚會 | 高一 2026.12.24 | school-auditorium-christmas | 6、7、24 uniform-winter 0→1 | touching | christmas 晚會開始 |
| B04 聖誕晚會 | 高二 2027.12.23 | school-auditorium-christmas | 6、7、24 uniform-winter 0→1 | touching | christmas 晚會開始 |
| B04 聖誕晚會 | 高三 2028.12.21 | school-auditorium-christmas | 6、7、24 uniform-winter 0→1 | touching | christmas 晚會開始 |
| B05 春季園遊會 | 高一 2027.05.14 | school-spring-fair-stalls-day | 8、25、26 sports-summer 0→1 | playful | fair 活動開始，商家設攤 |
| B05 春季園遊會 | 高二 2028.05.19 | school-spring-fair-stalls-day | 8、25、26 sports-summer 0→1 | playful | fair 活動開始，商家設攤 |
| B05 春季園遊會 | 高三 2029.05.18 | school-spring-fair-stalls-day | 8、25、26 sports-summer 0→1 | playful | fair 活動開始，商家設攤 |
| B06 日本學校參訪 | 高一上 2026.11.11 | school-gate-day | 9、27、28 uniform-summer 0→1 | school | japan-visit 開始，本校迎接來訪者 |
| B07 社團成果發表 | 高一上 2027.01.08 | school-classroom-day | 10、29 uniform-winter 0→1 | playful | clubs 時段開始，排除高三 |
| B07 社團成果發表 | 高一下 2027.06.04 | school-classroom-day | 10、29 uniform-summer 0→1 | playful | clubs 時段開始，排除高三 |
| B07 社團成果發表 | 高二上 2028.01.07 | school-classroom-day | 10、29 uniform-winter 0→1 | playful | clubs 時段開始，排除高三 |
| B07 社團成果發表 | 高二下 2028.06.16 | school-classroom-day | 10、29 uniform-summer 0→1 | playful | clubs 時段開始，排除高三 |
| B08 家長日／親師座談 | 高一上 2026.09.05 | school-classroom-day | 11、30 uniform-summer 相簿 0 | school | parents 早上開始，不假定陪同 |
| B08 家長日／親師座談 | 高一下 2027.02.27 | school-classroom-day | 11、30 uniform-winter 相簿 0 | school | parents 早上開始，不假定陪同 |
| B08 家長日／親師座談 | 高二上 2027.09.04 | school-classroom-day | 11、30 uniform-summer 相簿 0 | school | parents 早上開始，不假定陪同 |
| B08 家長日／親師座談 | 高二下 2028.02.26 | school-classroom-day | 11、30 uniform-winter 相簿 0 | school | parents 早上開始，不假定陪同 |
| B08 家長日／親師座談 | 高三上 2028.09.09 | school-classroom-day | 11、30 uniform-summer 相簿 0 | school | parents 早上開始，不假定陪同 |
| B08 家長日／親師座談 | 高三下 2029.03.03 | school-classroom-day | 11、30 uniform-winter 相簿 0 | school | parents 早上開始，不假定陪同 |
| B09 升學輔導／大學博覽會 | 高一下 2027.03.15 | school-auditorium-university-fair-day | 12、31、32 uniform-winter 0→1 | school | university-fair 時段開始 |
| B09 升學輔導／大學博覽會 | 高二下 2028.03.13 | school-auditorium-university-fair-day | 12、31、32 uniform-winter 0→1 | school | university-fair 時段開始 |
| B10 寒暑輔開始 | 高一暑輔 2026.07.20 | school-gate-day | 13、33 uniform-summer 0→1 | school | 各期首個實際輔導課日 |
| B10 寒暑輔開始 | 高一寒輔 2027.01.25 | school-classroom-day | 13、33 uniform-winter 0→1 | school | 各期首個實際輔導課日 |
| B10 寒暑輔開始 | 高二暑輔 2027.07.19 | school-gate-day | 13、33 uniform-summer 0→1 | school | 各期首個實際輔導課日 |
| B10 寒暑輔開始 | 高二寒輔 2028.02.07 | school-classroom-day | 13、33 uniform-winter 0→1 | school | 各期首個實際輔導課日 |
| B10 寒暑輔開始 | 高三暑輔 2028.07.24 | school-gate-day | 13、33 uniform-summer 0→1 | school | 各期首個實際輔導課日 |
| B11 寒暑假開始 | 高一寒假 2027.01.30 | school-classroom-dusk | 14、34 uniform-winter 相簿 0 | touching | 選定 long-vacation 區段開始 |
| B11 寒暑假開始 | 高一暑假 2027.07.01 | school-classroom-dusk | 14、34 uniform-summer 相簿 0 | touching | 選定 long-vacation 區段開始 |
| B11 寒暑假開始 | 高二寒假 2028.01.22 | school-classroom-dusk | 14、34 uniform-winter 相簿 0 | touching | 選定 long-vacation 區段開始 |
| B11 寒暑假開始 | 高二暑假 2028.07.01 | school-classroom-dusk | 14、34 uniform-summer 相簿 0 | touching | 選定 long-vacation 區段開始 |
| B12 新年跨年 | 2027 2027.01.01 | school-classroom-night | 15、35 uniform-winter 相簿 0 | touching | 12/31 跨至 1/1 |
| B12 新年跨年 | 2028 2028.01.01 | school-classroom-night | 15、35 uniform-winter 相簿 0 | touching | 12/31 跨至 1/1 |
| B12 新年跨年 | 2029 2029.01.01 | school-classroom-night | 15、35 uniform-winter 相簿 0 | touching | 12/31 跨至 1/1 |
| B13 學測模擬考 | 第一次 2028.07.27 | school-classroom-day | 16、36 sports-summer 0 | serious | mock-gsat 各次第一天 |
| B13 學測模擬考 | 第二次 2028.09.06 | school-classroom-day | 16、36 uniform-summer 0 | serious | mock-gsat 各次第一天 |
| B13 學測模擬考 | 第三次 2028.10.26 | school-classroom-day | 16、36 sports-summer 0 | serious | mock-gsat 各次第一天 |
| B13 學測模擬考 | 第四次 2028.12.13 | school-classroom-day | 16、36 uniform-winter 0 | serious | mock-gsat 各次第一天 |
| B14 正式學測開考 | 首日 2029.01.20 | outside-exam-venue-entrance-day | 17、37 uniform-winter 相簿 0 | serious | formal-gsat 首日開考，限已報考者 |
| B15 分科模擬考 | 第一次 2029.03.01 | school-classroom-day | 18、38 sports-winter 相簿 0 | serious | mock-subject 各次開考，限 subjectEligible |
| B15 分科模擬考 | 第二次 2029.05.02 | school-classroom-day | 18、38 uniform-summer 相簿 0 | serious | mock-subject 各次開考，限 subjectEligible |
| B16 高三畢業考 | 高三下 2029.05.09 | school-classroom-day | 19、39 uniform-summer 0 | serious | 高三畢業考第一天 |
| B17 分科測驗開考 | 第一天 2029.07.14 | outside-exam-venue-entrance-day | 20、40 uniform-summer 相簿 0 | serious | ast-sitting-1／2 當日首個已報考科目 |
| B17 分科測驗開考 | 第二天 2029.07.15 | outside-exam-candidate-lounge-day | 20、40 uniform-summer 相簿 0 | serious | ast-sitting-1／2 當日首個已報考科目 |
