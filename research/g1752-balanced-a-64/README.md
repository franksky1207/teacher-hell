# 方案 A・64 組整數版 B01 研究包

僅 G0001–G0024。遊戲不載入本目錄。

- `library.json` 儲存 64 個固定單列 ID 和數量驗算；用四個互異、依 R1–R4 排列的 0 起算 ID 查矩陣，不另存 64,368 份矩陣。
- `B01-first.jsonl`／`B01-second.jsonl` 是兩份各自封存的逐格語意判讀。所有數字為整數原值。相對條件 `[a,b,k,d]` 指 R[a] 與 R[b] 第 k 欄之差至少 d，索引從 0 開始。
- `B01-review.jsonl` 保存第二審在看到初審與搜尋結果之後的獨立核對，不覆寫前兩份先行判讀。
- `B01-results.jsonl` 保存正式來源指紋、正式原值、同一套語意對應新舊 64/58 庫的精確候選數、放寬診斷與候選／差值。候選必須先符合硬條件；只在合法候選間採原始方向、相對差、幅度、原值差及穩定索引排序。
- `B01-summary.json` 保存新舊三版本的比較。歷史 58 組、半點版是各自當時的判讀；要隔離「64 組規則本身」的效果，請用同一語意允許值下的 `strict58Count` 對照 `count`。放寬聯集只適用診斷，不能當成兩審都接受的值。
- `verification.json` 保存基準與輸出指紋。

在儲存庫根目錄執行：

```sh
P=research/g1752-balanced-a-64
python3 "$P/lib.py" --verify
python3 "$P/lib.py" --matrix 0 9 44 63   # 純數學測例，不是故事候選
python3 "$P/verify.py" .
python3 "$P/evaluate.py" \
  --corpus content/events-v1/G/G0001-G0024 \
  --old research/g1752-balanced-a/B01.jsonl \
  --half research/g1752-balanced-a-half/B01-results.jsonl \
  --adjudication "$P/B01-review.jsonl" \
  --out /tmp/g1752-64-replay.jsonl
cmp "$P/B01-results.jsonl" /tmp/g1752-64-replay.jsonl
python3 "$P/summarize.py" /tmp/g1752-64-replay.jsonl
```
