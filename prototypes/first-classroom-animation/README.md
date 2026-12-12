# 三年光景｜九種重要時刻的獨立展示

[開啟展示](https://franksky1207.github.io/teacher-hell/animation-preview/first-classroom/)。
本機從儲存庫根目錄啟動 `python -m http.server 8000 --bind 127.0.0.1`，
開啟 http://127.0.0.1:8000/prototypes/first-classroom-animation/ 。
人物校正資料需要 HTTP。瀏覽器若限制有聲播放，請點「開啟音樂」。需要 Ogg Vorbis 支援。

第一個選單選類型，第二個選年級、場合、學期或示範等第。橫直切換保留時間，
拖曳暫停，略過停在結尾。系統減少動態時預設暫停，播放改為分鏡定格。
第一支沿用 7.5 秒原型。原本的單支離線分支未變更。

| 類型 | 選項 | 秒 | 曲名 | 學生（男／女，省略前導零） |
|---|---:|---:|---|---|
| 第一次進教室 | 1 | 7.5 | school | 15、1／30、21 |
| 運動會與校慶 | 3 | 7 | playful | 2–4／22–24 |
| 班呼與校歌、英文歌曲 | 2 | 6 | conflict | 5–6／25–26 |
| 校外教學 | 3 | 7 | absurd | 7–9／27–29 |
| 高二畢業旅行 | 1 | 15 | playful | 10–12／31–33 |
| 學期結束 | 6 | 5.5 | home | 13、14、16／34–36 |
| 學測成績公布 | 1 | 6.5 | serious | 17／37 |
| 畢業典禮 | 1 | 13 | touching | 18、19／38、39，回憶 15／30 |
| 三年總評 | 6 | 7.5 | school | 20／40 |

program.js 記錄分鏡、日期、服裝與配樂。便服格位從零起算，依序冬 A、冬 B、夏 A～D。
scene.js 使用共用秒數、兩種構圖。player.js 按選項載入當前方向素材及 web/portrait-calibration.json。
圖片及音樂取自 web/assets 的 backgrounds/{desktop,mobile}、characters/students 與 music。
Pages 路徑在 preview/web 下。部署只替換 animation-preview/first-classroom 下的 HTML、CSS 和三個 JS。
不匯入遊戲程式、不讀寫存檔。角色為美術編號，S～E 僅供選擇展示，沒有成績或升學結果。
