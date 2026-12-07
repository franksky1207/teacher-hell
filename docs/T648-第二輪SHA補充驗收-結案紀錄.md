# T648 第二輪 SHA 補充驗收｜2026-11-29

## 範圍與版本

- 固定驗收目前 `work/g1752-preproduction-setup-20261126` 分支的 T648 故事資料；G 事件獨立持續創作。
- 新增程式：`scripts/t648-supplemental-evidence.mjs`。
- 新增專用 Actions：`.github/workflows/t648-supplemental-evidence.yml`。
- 成功執行：[Actions #46273747956](https://github.com/franksky1207/teacher-hell/actions/runs/46273747956)，來源 `3905630676a70143d601a632426bb5f2361e6560`。
- 在該次驗收時，T648 與 `content/events-production-v1` 發布資料對應，原稿版本為 `574b9010a18e016402dbf80483a7fb7a243f68b8`；後續如改動原稿必須重新執行。
  
## 新版現稿的機械驗收

1. 原稿 648 篇，4 選項及 8 結局，總計 5,184 個結局。
2. 第二輪數值硬規則 0 errors、正號格式 0 warnings、超出數值欄位的差異 0。
3. `second-round-original-validator.mjs` 648/648 通過；其警示是另行保留的非阻擋品質警示，不等於 0 警示。
4. `test/story-preview-catalog-playback.test.js` 成功，涵蓋故事索引、正式故事匯出與 AVG 演出投影。
5. 產生 `work/t648-supplemental-evidence.json`，列出每一篇現稿 SHA、歷史證據位置及其舊／新 SHA。
6. Actions artifact 包含新版數值、完整草稿及歷史 SHA 比對報告。

## 舊證據與新版驗收的關係

共有 300 份含 `sourceBlobSha` 的歷史證據，涉及 186 篇 T 故事。

- 37 份：歷史 Git blob 與新版只差 `合法底層增減` 數值欄。
- 263 份：歷史 Git blob 與新版存在數值欄以外的編輯差異。
- 歷史原稿無法讀取或 SHA 不可驗證：0 份。
- 舊證據沒有被重新寫入或變更。
- 這 263 份不得標為「原本的人工核准原封不動有效」；任何要求新版**人工／獨立語意審查**的正式升級流程仍需另行取得對當前版本的簽核。新的機械驗收不能取代人工內容簽核。

## 使用方式

1. 在 GitHub Actions 執行 `T648 supplemental SHA verification`。
2. 必須依序通過 T648 嚴格數值及原文保護、648 篇完整草稿檢查、AVG 演出測試、歷史 Git blob 可驗證性。
3. 在 artifact 查閱 `t648-supplemental-evidence.json` 的 `manuscripts`，取得當前版本逐篇 SHA。
4. 若某項工作需要人工內容簽核，仍以 `evidence` 中 `historical text differs outside numeric result lines` 項目進行補審；**不得**以本機械稽核冒充人工核准。

## 結論

**T648 現稿可重跑的自動化與 SHA 版本索引已驗收通過。** 歷史證據與現稿的差異已全面量化、保留可追溯紀錄，並從新版機械驗收證明鏈中獨立標示。這完成了 SHA 追蹤／自動化驗收的修復，但不代表 263 份歷史內容審查已被人工重新簽核，也不代表主遊戲三年事件引擎已接線。

## 專案負責人確認：T648 最終人工核准（2026-11-29）

專案負責人於本次對話明確表示「我人工驗收過了，直接全通過吧」，確認 **T648 現稿 648／648 篇已完成其人工內容驗收並同意結案**。將此確認獨立記錄為 [`docs/t648-owner-acceptance-20261129.json`](./t648-owner-acceptance-20261129.json) 的**新版專案負責人核准**，與舊的 300 份證據各自獨立。

- 以上核准針對 `content/events-production-v1` 來源 Commit `574b9010a18e016402dbf80483a7fb7a243f68b8`，並鎖定 T1～T6 六個資料夾的 Git tree SHA。
- 自動化比對目前分支與已核准來源的 T1～T6 目錄 SHA。只要其中一個故事更動，就會阻止沿用此核准。
- **最終狀態：T648 全部已核准（由專案負責人確認）＋機械驗收通過。**
- 263 份舊證據的文字差異仍如實保留，並**不宣稱歷史第三方簽核曾重新進行**；本次不再要求重做額外獨立人工簽核。
- 不涵蓋 G 事件，不表示正式三年遊戲事件觸發接線已完成，亦不更動 `main`。

本節為上述稽核當時留下的「仍待簽核」結論提供**後續專案負責人核准**，不會抹除原歷史情況。
