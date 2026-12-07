# 第三階段｜07 便利商店

候選圖，待使用者核准；未合入 main、未部署。圖片提交：`3dc0c3a4295b31b548a6a4d16cd9179e636f305e`。

核對 P 工作分支 `f6aa291bb29b00d5cddcc9856cbb7bd409d026ed`；正式參考圖來源 main `f741657e80c8ad083fe32865432fb29fed306fd1`。
橫式生成 1 次；直式生成 1 次。

| 方向 | 正式路徑 | 尺寸 | 位元組 | SHA256（回讀一致） |
|---|---|---:|---:|---|
| desktop | `web/assets/backgrounds/desktop/outside-convenience-store-shared.webp` | 1920×1080 | 424,604 | `8cdb0912efeab543255666e98d2cd80caf540ca30afdd9545176aa9464523be8` |
| mobile | `web/assets/backgrounds/mobile/outside-convenience-store-shared.webp` | 1080×1920 | 418,358 | `77ce982aaceed528e984fce4f207a5da2c4e64c1b2b97484e41abde8a64a7da6` |

兩張均為不透明 WebP，完整解碼，與固定提交下載檔 SHA256 一致。

## 六項美術自檢

- 細節密度：便當、三角飯糰、冷藏飲料、微波爐、掃描槍及櫃台熱食展示均可辨。
- 空間層次：入口即食架、中段貨架、玻璃冷藏列與後門，右邊櫃台不堵住走道。
- 光影氣氛：天花板偏中性的光與冷藏照明分開，櫃台小範圍偏暖，無戶外日夜。
- 材質差異：冷藏玻璃、金屬貨架、透明餐盒、木貼面與磨石地板有不同反射。
- 場所辨識度：小坪數、即食品與收銀加熱區為便利商店，不是超市，無真實店家標識。
- AVG 構圖：直式重取同一場景，保留前左即食品、後左冷藏櫃、中央貨架、右邊收銀和微波區；橫直用 CSS 遮擋。

## 續接

讀取同一美術提交的 [JSON](./phase-03-07-outside-convenience-store.json) 與此摘要，再依圖片提交讀回兩張圖片並核對 SHA256、尺寸與解碼。都符合才保留待審狀態，不重製；任何不一致即停止。
