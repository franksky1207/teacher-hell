# G1752・方案 A 68 組整數版 B01

僅研究 G0001–G0024，正式遊戲不載入本目錄。四狀態依序精神、熱忱、情緒、掌控，整數原值，A 對 R1 至 D 對 R4。

- `library.json` 存 68 個零起算單列 ID；四個互異 ID 按 R1–R4 排列即可重現矩陣。
- `B01-first.jsonl`、`B01-second.jsonl` 保留分開封存的先行判讀；`[a,b,k,d]` 指 R[a] 減 R[b] 的第 k 欄至少為 d，索引從 0 開始。`B01-review.jsonl` 是第二審在看到搜尋結果後的逐篇覆核。
- `B01-results.jsonl` 對同一套允許值記 `strict58Count`、`strict64Count`、`count`，保留候選與原值差、各 R 單列、獨立的互異／四欄門檻、逐欄可達整數與相對條件。聯集診斷放寬跨結果限制，不能當成通過。
- `G0017-historical-sensitivity.json` 單獨把 68 庫套進舊 64 判讀的聯集。它不是現行判讀，也不倒推新評分。
- `B01-summary.json` 與 `verification.json` 提供四版 B01 對照、指紋和驗證結果。

在儲存庫根目錄：

```sh
P=research/g1752-balanced-a-68
python3 "$P/lib.py" --verify
python3 "$P/verify.py" .
python3 "$P/evaluate.py" --corpus content/events-v1/G/G0001-G0024 \
  --old research/g1752-balanced-a/B01.jsonl \
  --half research/g1752-balanced-a-half/B01-results.jsonl \
  --old64 research/g1752-balanced-a-64/B01-results.jsonl \
  --adjudication "$P/B01-review.jsonl" --out /tmp/g1752-68-replay.jsonl
cmp "$P/B01-results.jsonl" /tmp/g1752-68-replay.jsonl
python3 "$P/summarize.py" /tmp/g1752-68-replay.jsonl
python3 "$P/historical_g0017.py" research/g1752-balanced-a-64 /tmp/g1752-g0017-replay.json
cmp "$P/G0017-historical-sensitivity.json" /tmp/g1752-g0017-replay.json
```
