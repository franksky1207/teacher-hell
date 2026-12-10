# 21-D 數值試跑交接（來源核對版）

範圍：`experiment/phase21d-fast-runner-20261210`。這是**未具備正式統計等價性的探索性純數值跑法**；不能把 `calendar-end-provisional` 當作正式通關，也不能把 `teacher-state-zero-provisional` 當成完整正式失敗率。

## 已完成且有來源依據

- 正式 T/G 目錄 2,400 篇（T 648、G 1,752），抽選與故事結果使用原始來源檔與 SHA 核驗。
- 正式資格表的**類型盤點**：T 648 篇（256 篇有動態 checks），G 1,752 篇（223 篇有動態 checks）；T 281 篇／G 703 篇屬於「單一在場學生角色、無附加 checks」的來源型態。數量是**故事分類**，不是每天實際可抽到或被排除的比例。
- 對正式 `rolesFor` 的單角色 `student:onsite`（無特殊限制）、`npc:onsite`（場景虛擬角色）、`player:onsite` 進行整數化候選抽選；保留正式目標件數、時段先後、故事權重與零曝光優先。混合角色隨機對照 2,500 案例、4,179 次選擇，亂數最終狀態一致（只涵蓋限制內的角色、以中性方向分數對照）。
- 正式六能力難度起始抽樣；四狀態的故事倍率、假日 +1、學期下限 40、歸零中斷。
- 學生 **48 欄**／家長 **46 欄**（個人與對教師方向數值合併）的 TypedArray 四碼方向投影，已使用正式 `tgFormalDirection` 對照 4,000 組（學生與家長各 2,000 組）全數一致；**尚未由正式建立人物流程填入每次生涯的實際初始值或累積變動**，因此試跑仍不能直接使用它當成正式數值分布。
- 救命卡：正式 20 張起始／上限、5 篇完成後的 20% 補給、對低於 10 且全狀態非零的目標 +5。補給狀態／亂數進行 1,000 案例、8,534 次機會對照。**使用策略非官方自動行為**，`never` 是無干預基準；`lowest` 是明示的模擬玩家決策情境。
- P6 原始目錄有 12 篇（四週各 3 篇），沒有 `teacherDelta`；正式三年終局需要 4 份 H4 週摘要與 4 篇 P6 完成記錄，人物圖像、劇情沒有必要成為數值演算的一部分。

## 尚未解決，不能假裝已等價

1. 多角色／家長聯結／特定性別與轉學生／歷史、學業、入學、段考等 `checks` 影響的**實際合法故事池**；不能把故事分類數目推論成每天合格比率。現已另外納入正式 `rolesFor` 可以直接返回固定場景人物的單一 `npc:onsite` 與 `player:onsite`，而非直接跳過。
2. 學生與家長正式四碼數值對人物抽選的非中性方向權重，以及人物數值自身更新的必要部分；目前中性方向只是一個驗證抽選核心的固定測試條件。
3. 原始遊戲的實際導師職務中止、學業程序、自然狀態轉移與正式學期重試，尚未在獨立數值引擎形成完整閉環。
4. 真實的畢業資格、P6/H4 完成狀態與正式三年終局門檻，尚不能從目前的 `calendar-end-provisional` 判定成功。
5. 現有試跑仍使用固定 40 人數值名冊，不能冒稱已模擬轉入／轉出及升學缺席。

## 直接測試

```sh
node simulation/phase21d-tg-qualification-audit.mjs
node simulation/phase21d-numeric-mixed-role-parity.mjs
node simulation/phase21d-numeric-actor-direction-parity.mjs
node simulation/phase21d-numeric-rescue-parity.mjs
node simulation/phase21d-p6-terminal-source-proof.mjs
NUMERIC_CAREER_SAMPLES=2 node simulation/phase21d-three-year-numeric-exploratory.mjs
NUMERIC_CAREER_SAMPLES=2 NUMERIC_RESCUE_STRATEGY=lowest node simulation/phase21d-three-year-numeric-exploratory.mjs
```

**驗收原則**：只看數值狀態的條件轉移與通關／失敗事件；凡未經來源驗證的數值資格與機率，不得填入假定值或報為正式統計。不要把微秒級零件抽樣當成完整生涯速度。
