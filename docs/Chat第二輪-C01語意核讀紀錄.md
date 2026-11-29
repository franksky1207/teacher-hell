# C01 第二輪語意核讀與數值修正紀錄（2026-11-29）

狀態：**進行中，未驗收**。來源：使用者提供之 C01違規索引（38篇，144個不同R，151個人物×R違規）。已直接讀取已發布之38篇故事JSON的開場、相關違規R正文與客觀後果；針對部分案例讀取選項已完成行動，並核對T1-051 V1原Markdown。未重新審閱已通過結局、未修改劇情。

## 本輪實際完成
- **T1-051 R1、R3、R6、R8：**玩家持有合法碼 9-3（班務參與度）。開場為班級共用空間的使用協調，四選項均有已完成之班務安排／清點／協調，四結局分別形成試行共用時段、明確使用時段、重新配置、限期共用；原本玩家未列值，依已完成行動與實現後果，各補 `teacher:9-3:+1`。僅改4筆原「合法底層增減」，不動故事文字與其他人物。V1 [c014df95](https://github.com/franksky1207/teacher-hell/commit/c014df95fee01c5ee3682886b72464b252f65c99)、G [63ce3583](https://github.com/franksky1207/teacher-hell/commit/63ce3583e06d11ae6428c007db5dfd1e6b2e0fb1)。
- 其餘 **147個人物×R仍未修正／未通過新規**。不得將「已讀過」誤報為「已驗收」；尚須在無法補值的案例中確認是否存在可追溯的已完成教師選項或前文因果，不保證都能達標。
- 已發現**規則與不可修改劇情的衝突**：例如 T1-004 多個R科任教師未收到訊息；T1-005 家長與導師私談的R學生並未知情；T1-075 玩家唯一合法個人碼7-3（生活資源）在八個結局無明確個人資源變化；T1-077同樣為個人資源碼7-3；T1-081玩家唯一合法碼7-4（個人生活穩定）未見明確變動。不得為達標將不存在的反應或資源變化造出來。
- 本次未執行驗證器及正式閱讀器重新匯出；G branch已同步原Markdown，惟正式閱讀器仍需在整批結案後另行發布。既有證據紀錄尚未逐案更新。

## 完整定位（含已修4筆）

### T1-1:single

- T1-004 R1,R2,R4,R5,R6,R7 subject_teacher_a
- T1-005 R1,R2,R4,R6 student_a
- T1-008 R1,R3,R6,R7 subject_teacher_a
- T1-012 R2,R4 student_a
- T1-017 R5 student_b
- T1-018 R2 student_b / R4,R6,R8 subject_teacher_a
- T1-020 R6 student_a
- T1-021 R3,R6 student_b
- T1-022 R6 student_a
- T1-026 R4 student_a
- T1-028 R1 student_b

### T1-2:single

- T1-037 R5 student_a
- T1-039 R1 student_a
- T1-040 R2,R6,R7 student_b
- T1-044 R2,R5,R6 student_b / R3,R7 student_a
- T1-046 R1,R3,R5,R6,R8 subject_teacher_a
- T1-049 R2,R3,R5,R6,R7 student_a
- T1-051 R1,R3,R6,R8 teacher（已修）/ R2 student_a / R5 student_b / R7 student_a
- T1-052 R1,R3,R4,R8 teacher / R4 guardian_a
- T1-053 R1,R8 teacher / R2,R5,R7 student_a / R3,R4,R6 student_b
- T1-054 R1,R3,R5,R6,R8 teacher / R4 student_a
- T1-055 R1,R3,R4,R8 teacher
- T1-056 R6 teacher
- T1-057 R5,R6,R7,R8 teacher
- T1-058 R1,R2,R3,R5,R6,R7,R8 teacher
- T1-059 R2,R4,R5,R8 teacher
- T1-060 R6,R7,R8 teacher

### T1-3:before

- T1-062 R3,R7 guardian_a
- T1-063 R3 student_b
- T1-066 R4 guardian_a
- T1-068 R1,R3,R5,R6 student_a / R2,R4,R7 guardian_a

### T1-3:after

- T1-073 R1,R3,R5 guardian_b
- T1-075 R1–R8 teacher
- T1-076 R1,R4,R7 guardian_a / R3,R8 teacher
- T1-077 R1–R8 teacher
- T1-079 R3 guardian_a
- T1-081 R1–R8 teacher / R1,R3,R4,R6,R7,R8 guardian_a
- T1-083 R1,R3,R4,R6,R7 guardian_a

## 後續處理原則

數值必須配合故事及結局；開場、選項、結局、客觀後果、固定四碼、人物槽位、四直接狀態、AVG全部不可修改。每位有違規的人物獨立核讀；無法找到實際已發生因果，不硬填。此為C01中途紀錄，不得標為C01已完成。
