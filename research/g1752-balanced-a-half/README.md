# G1752 方案 A 半點 B01 研究包

僅 G0001–G0024。既有正式數值、原稿、Evidence、兩代研究與 G0001 複驗不替換。本目錄不被遊戲載入。

- `library.json` 保存 340 列與驗算資料，不重存 825 萬份矩陣。4 個依 R1–R4 排列、零起算 row ID 即可定位；`lib.py --matrix` 解碼。
- `B01-first.jsonl` 與 `B01-second.jsonl` 是在看到數學結果之前分別封存的語意判讀。每格 `ideal`、`allow`、`why`；相對限制 `[a,b,k,d]` 指 R[a] 第 k 格比 R[b] 至少高 d，索引皆零起算。
- `B01-review.jsonl` 是封存後第二審逐篇核對候選／零解，不倒填盲審紀錄。
- `B01-results.jsonl` 含原稿與 Evidence 指紋、原值、初審、複審、兩審交集與放寬後聯集的完整機算證據；矩陣、差異、門檻、列／欄界與分數距離以「原值 ×2」儲存。除了「至少一正一負」「最多一零」「四結果互異」「四欄各合計 −2」外，也必須先過全部語意硬門檻。
- `B01-summary.json` 為比較清冊彙整。整數對照來自最初嚴格審查 B01，不是強制配值或 G0001 的加權複驗。另記同一新語意允許條件下的 all-even 整數子集對照。
- `verification.json` 保存輸入錨點、輸出指紋及驗證範圍。

## 在儲存庫根目錄重現

```sh
P=research/g1752-balanced-a-half
python3 "$P/lib.py" --verify
python3 "$P/verify.py" .
python3 "$P/lib.py" --matrix 0 4 239 339  # 純數學例，非故事候選
python3 "$P/evaluate.py" \
  --corpus content/events-v1/G/G0001-G0024 \
  --old research/g1752-balanced-a/B01.jsonl \
  --adjudication "$P/B01-review.jsonl" \
  --out /tmp/g1752-half-replay.jsonl
cmp "$P/B01-results.jsonl" /tmp/g1752-half-replay.jsonl
python3 "$P/summarize.py" /tmp/g1752-half-replay.jsonl
```

先用 `R1+R2` 對 `R3+R4` 的互補欄和查找，只對允許的單列做配對，不對每篇重掃全庫；同批另用逐列笛卡兒積實測交叉驗證兩審、交集的候選數與整數子集。聯集診斷可混合一審／二審的值、也去掉相對限制，**聯集有解並不代表有候選通過**。若這種更寬情況仍為零，可為兩審無解提供較強的證據。個別孤立單列有解不能代替整篇通過。
