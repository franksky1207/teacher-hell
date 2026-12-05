# 第 1 階段驗收摘要｜15 書店

此組是**候選測試，待小馮審核**。未正式接入 main、未合併、未部署、未啟動 Actions，未開始後續場所。

- 分類：休閒與娛樂（`leisure`）；場所 ID `leisure-bookstore`；AVG `leisure:bookstore`；版本 `shared`。
- P 規格來源：`e9a2a90e0e5880757b51d4224041ccba7a42795b`；main 四張指定參考均由 `f741657e80c8ad083fe32865432fb29fed306fd1` 下載並完整解碼。個別來源與 SHA256 見 [progress.json](progress.json)。
- 圖片成對提交：`49c01b696bc910fe7806d0b6bd18247d156bb6c8`。兩圖各產出一次，未重製。直式以橫圖作為空間母圖重新生成，保留書架、新書桌、文具牆及燈軌，增加上下視野。
- 橫直式均完整解碼為不透明 RGB WebP，檔案 RIFF 長度一致。已從上述固定提交回讀並比對 SHA256。

| 方向 | 正式路徑 | 尺寸 | 位元組 | SHA256（與回讀相同） |
|---|---|---:|---:|---|
| 橫式 | `web/assets/backgrounds/desktop/leisure-bookstore-shared.webp` | 1920×1080 | 428,776 | `f198607a892027248b80a9bee0b85778c9ea5df833ff8092ec0392769b29562d` |
| 直式 | `web/assets/backgrounds/mobile/leisure-bookstore-shared.webp` | 1080×1920 | 392,288 | `a32ef235e8f22cffa79bdca9b2d4bacac64ce8b93b57e879caae9da15626555f` |

## 遮擋與畫面

使用 P 預覽的遮擋樣式，以雲端 Chromium 在桌機 1440×1000、手機 390×844 檢查單人及雙人＋底部對話框，另放入現有的兩張便服立繪比對。人物臉未被對話框遮住。直式雙人會遮住部分新書桌，仍能從書架與文具牆辨識書店。此為本機畫面驗證，不是已部署網站的整合測試。

## 續接規則

1. 先固定 `art/p-backgrounds` 分支尖端，同時讀取本摘要與同一提交的 `progress.json`，不可只看狀態。
2. 用 JSON 的 `assetCommit` 與兩個正式路徑重新下載，逐張完整解碼，確認 SHA256、容量與尺寸。另核對最新 art 尖端兩個檔案未被更換。
3. 任一不符即停下；都吻合時從「待使用者審核」續接，不重新生圖、不接入 main，也不擴做。橫式 PNG 半成品已另在私有 Library 回讀驗證，公開分支不保存原圖。
