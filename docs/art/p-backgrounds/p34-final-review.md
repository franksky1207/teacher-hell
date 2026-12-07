# P3／P4 九組背景總驗收

- 名冊與逐項規格：`f5b3da2db6ffbde4989c86835984053bb08e07b3`。
- 固定驗證版本：P `0b3e4c4b192a13e0e346b8f1fe6f851c6ac873a9`、main `5eaf724968c08caf15192c9e1331d33c76d71e5d`、art `be9217ea0fc2127054a6778264247cc02011689d`、Pages 基準 `b134aa62d8402ffbf887b966f9f194be742e52f9`。
- P3 7 組 14 張；P4 2 組 4 張：均成對、完全解碼、不透明 RGB WebP，從固定圖檔提交回讀與現行美術分支位元組完全一致。
- 六項美術自檢、橫直連續性和各方向單人、雙人及底框檢查見逐組紀錄。烤肉棚和河濱日夜沿用各自同一位置，公園使用原白天版改光；原夏／冬資源保持不動。廟宇前埕與通用活動廣場各有用途；校外公開入口和考生服務／等候用途彼此獨立，不是考試教室。
- 以現有腳本隔離建置並完整解碼：8 分類／71 場所／91 版本／182 張；146 張正式素材沿用 V1 網址，36 張本地候選（P2 18 張美術已核准、P3／P4 18 張待使用者審核）。未打包人物、故事、音樂或正式遊戲。
- 四項目錄測試通過；缺少五組的負例觸發完整性阻擋。Chromium 桌機與手機尺寸隔離切換、三處季節、示意與放大皆實測。
- 預建 Pages 只更動 `preview-p/`；`preview/`、`stories/` Git 樹未變。全站預建 10,365 檔、904,164,993 bytes；低於十進位 1 GB。
- 未接入 main、V1 AVG／生涯、P3／P4 正文；仍待使用者集中美術核准。

| 組別 | 路徑 | 故事 | 尺寸 | bytes | SHA256 | 圖片提交 |
|---|---|---|---|---:|---|---|
| P3-N01 | `web/assets/backgrounds/desktop/leisure-outdoor-barbecue-day.webp` | P3-001、P3-044、P3-080 | 1920×1080 | 993570 | `13d5dc52aa0362838751fafc7834125381c1d92ddaf098048571141894598ccf` | `91dfc9e618e14624638c7dde778f5dffcd6b3012` |
| P3-N01 | `web/assets/backgrounds/mobile/leisure-outdoor-barbecue-day.webp` | P3-001、P3-044、P3-080 | 1080×1920 | 1031756 | `5fadaa8493ece94979c5ff20a54d59fe8188eabb7b8d38802c58985b63e968c6` | `91dfc9e618e14624638c7dde778f5dffcd6b3012` |
| P3-N02 | `web/assets/backgrounds/desktop/leisure-outdoor-barbecue-night.webp` | P3-001、P3-044、P3-080 | 1920×1080 | 665426 | `76518a5f2749a0bb0951c71e6ea6c458fad1b3d452bdb3e4d92b10c47a53e12f` | `6a83a0d93f30a26e4051a257aaeb98d33c6f4cc5` |
| P3-N02 | `web/assets/backgrounds/mobile/leisure-outdoor-barbecue-night.webp` | P3-001、P3-044、P3-080 | 1080×1920 | 725282 | `bbfeeee2dec62bd19d006960a4bc2fb65001a014c277a622e49dfe36978ec42f` | `6a83a0d93f30a26e4051a257aaeb98d33c6f4cc5` |
| P3-N03 | `web/assets/backgrounds/desktop/leisure-riverside-path-day.webp` | P3-019、P3-028、P3-062、P3-075 | 1920×1080 | 796166 | `c96bfcea730499e9a21ab9485af57429e42f9c46838535e3b945bff74faada92` | `c478f0fff04fc46c70e8fc5b90371e00a4108929` |
| P3-N03 | `web/assets/backgrounds/mobile/leisure-riverside-path-day.webp` | P3-019、P3-028、P3-062、P3-075 | 1080×1920 | 805618 | `b11011338d1520d3032d617608c3a0106bf06f65ca94ab574a6675597b30b2e4` | `c478f0fff04fc46c70e8fc5b90371e00a4108929` |
| P3-N04 | `web/assets/backgrounds/desktop/leisure-riverside-path-night.webp` | P3-006、P3-057 | 1920×1080 | 538446 | `6f8c5b801fcf2d95bc9ed1d04a564ff8f042109283ee3e612e37c6315f831d68` | `c79f981d58a6d7dbaeae5bbce50d05ba6ced8546` |
| P3-N04 | `web/assets/backgrounds/mobile/leisure-riverside-path-night.webp` | P3-006、P3-057 | 1080×1920 | 502168 | `8167211b85e6770c04302891daffca340d907dbb7fbd6a855537ea509cbdf278` | `c79f981d58a6d7dbaeae5bbce50d05ba6ced8546` |
| P3-N05 | `web/assets/backgrounds/desktop/leisure-park-path-night.webp` | P3-005 | 1920×1080 | 771654 | `4f6f013d049b32f45f9526b5d3f2aaaf8329a96b4f28721dabcf1f64144604df` | `07ea34d5476561065e8ad8a812202666091da80e` |
| P3-N05 | `web/assets/backgrounds/mobile/leisure-park-path-night.webp` | P3-005 | 1080×1920 | 708794 | `f0f4179ea13ea6782e9a7b185328f7175e453f960634e23fe0f63d89dd7e6922` | `07ea34d5476561065e8ad8a812202666091da80e` |
| P3-N06 | `web/assets/backgrounds/desktop/leisure-taiwanese-temple-day.webp` | P3-041、P3-043、P3-070、P3-071 | 1920×1080 | 863176 | `540a094d79bd4682b564aea5dcf542d3f601830ea45942bfcacbe95483c6d469` | `02d4d11955f066f3db689e517e19eb6a07891a89` |
| P3-N06 | `web/assets/backgrounds/mobile/leisure-taiwanese-temple-day.webp` | P3-041、P3-043、P3-070、P3-071 | 1080×1920 | 844874 | `16611f7b5edb3ea78caac11cd6808158a92fdbcc07360b590035cd08a814b39f` | `02d4d11955f066f3db689e517e19eb6a07891a89` |
| P3-N07 | `web/assets/backgrounds/desktop/leisure-public-event-plaza-day.webp` | P3-020、P3-040、P3-061、P3-072 | 1920×1080 | 892608 | `180c3f15b1c6b4a75f9ad58187d6afc82f06cf78004ef8df124e30eaffd2d3b0` | `452f19e56ed119074139e2b7517cf9bbfe3a6d54` |
| P3-N07 | `web/assets/backgrounds/mobile/leisure-public-event-plaza-day.webp` | P3-020、P3-040、P3-061、P3-072 | 1080×1920 | 891312 | `4affae05b0f683ad9628014815e96eeeefc966ec381cccbc5466361e08e7c5c4` | `452f19e56ed119074139e2b7517cf9bbfe3a6d54` |
| P4-N02 | `web/assets/backgrounds/desktop/outside-exam-venue-entrance-day.webp` | P4-103、P4-111 | 1920×1080 | 707368 | `5c66a245a75095d1a07e7e6ce674dadc629e205e3ecd50c3d3809b6609d32205` | `6fb83340863dad355b4588efc1b08106f17fd2c7` |
| P4-N02 | `web/assets/backgrounds/mobile/outside-exam-venue-entrance-day.webp` | P4-103、P4-111 | 1080×1920 | 743216 | `1b4655ba85662af2f14064a150696cc22c43236573d41f452033735f25b10557` | `6fb83340863dad355b4588efc1b08106f17fd2c7` |
| P4-N03 | `web/assets/backgrounds/desktop/outside-exam-candidate-lounge-day.webp` | P4-104、P4-106、P4-107、P4-108、P4-110 | 1920×1080 | 646900 | `8c3d985c05d0394ac8998530c6347d1d30399327fa7f24847383d31b8f158e46` | `1c36f06bc7047cf14adc434ed387563d48ae32ac` |
| P4-N03 | `web/assets/backgrounds/mobile/outside-exam-candidate-lounge-day.webp` | P4-104、P4-106、P4-107、P4-108、P4-110 | 1080×1920 | 644190 | `c4efa877ac868f24ef117084537d73d245bd3aa36ef2ceb1f5d858a1f17785a2` | `1c36f06bc7047cf14adc434ed387563d48ae32ac` |

超過 1 MB（十進位）目標但保留畫質：P3-N01 mobile 1,031,756 bytes。

## 公開複驗

- gh-pages：`b134aa62d8402ffbf887b966f9f194be742e52f9` → [`10dc055687040d23871f75a388d7a851f8ebf371`](https://github.com/franksky1207/teacher-hell/commit/10dc055687040d23871f75a388d7a851f8ebf371)；[Pages 發布工作](https://github.com/franksky1207/teacher-hell/actions/runs/47682216298)成功。
- [公開背景驗收站](https://franksky1207.github.io/teacher-hell/preview-p/?v=10dc05568704)來源紀錄與隔離產物一致。Chromium 在 1280／390 寬度逐一切換 18 組候選的橫直與三組季節版本，單／雙人、對話框與全螢幕正常；桌機逐張解碼 182 張，無資源載入錯誤。此為瀏覽器斷點實測，未使用實體手機或 Safari。
- /preview/ 實際開啟；部署前後 `/preview/` tree `cb5e06a0c658fe9560d7dd85e6d9f02a988c219c`、`/stories/` tree `ba5715d538374c2a95a6ff6026840b296769270f` 均不變，已發布 P1/P2 的 306 篇與 T/G 資料沒有被替換。
- 本次只異動 `preview-p/` 的 24 檔；全站 10,347 檔／890,385,967 bytes → 10,365 檔／904,164,993 bytes。main 與 T/G 正式分支 SHA 均未動。
- 另從公開網址直接下載 182 張，比對來源 SHA256，146 張正式共用及 36 張候選全數一致；再次完整解碼。

## 使用者集中審核（2026-12-07）

使用者於 2026-12-07 已檢視 P3／P4 九組18張背景並確認沒有問題，予以美術核准。此核准不等於授權正式接入 main 或 V1。

原18張圖檔、SHA256與技術驗收紀錄不變。維持 `/preview-p/` 預覽，不修改正式程式或故事。
