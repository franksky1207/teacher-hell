# 第一次進教室｜獨立 2D 原型 01

下載 main 並解壓，保留目錄結構。在儲存庫根目錄執行
`python -m http.server 8000 --bind 127.0.0.1`，開啟
http://127.0.0.1:8000/prototypes/first-classroom-animation/ 。
允許本機檔案的瀏覽器也可嘗試直接開啟 index.html。

若要精簡下載，可在空目錄使用 Git（支援部分複製及 sparse-checkout）只取展示所需檔案。

```sh
git clone --depth 1 --branch main --filter=blob:none --no-checkout https://github.com/franksky1207/teacher-hell.git
cd teacher-hell
git sparse-checkout set --no-cone '/prototypes/first-classroom-animation/' '/web/assets/backgrounds/*/school-classroom-day.webp' '/web/assets/characters/students/student-001/*uniform-summer.png' '/web/assets/characters/students/student-015/*uniform-summer.png' '/web/assets/characters/students/student-021/*uniform-summer.png' '/web/assets/characters/students/student-030/*uniform-summer.png'
git checkout main
```

自動播放 7.5 秒，無聲。橫直切換保留秒數，拖曳可暫停逐段檢視或跳到結尾，重播從頭開始。
2026 暑輔日間教室採 desktop、mobile 各自的 WebP。開場推向黑板，2.22 秒起依序出現
015、001、030、021。前三位從平靜轉為開心，021 保持平靜。下方預留對話空間。

身高與上排格位取自 web/student-portrait-layout.js 和 web/portrait-calibration.json。
換圖時須同步校正。固定美術編號只供構圖測試，未讀取當局名冊或存檔。
展示預載兩種背景方便比較，日後接入應依裝置選圖，另核對開場時機與當局服裝。
