# G1752 方案 B・B01 研究包

本目錄不被正式遊戲載入。只處理 G0001–G0024。四欄為精神、熱忱、情緒、掌控，單位是整數原值；同一故事中 A 至 D 依序對 R1 至 R4。

- `cardinality.py`、`library.json` 保留單列索引和精確總數。按補數配對數不同列；以欄向 DP 與等列分割容斥獨立核數。不展開一千多萬份完整矩陣。
- `B01-first.jsonl`、`B01-second.jsonl` 是互相獨立的封存判讀。必要相對關係 `[a,b,k,d]` 表示 R[a] 在第 k 欄至少比 R[b] 高 d，索引皆從 0 開始。G0023 的二審相對式筆誤由同一審查者在數學搜尋之前明確更正，另存指紋。
- `B01-review.jsonl` 是二審讀完搜尋證據後的逐篇複核。保留先前判讀而不反改。
- `B01-results.jsonl` 保存正式數值、指紋、每篇四組控制條件、各階段候選數、劇情可接受的單列例子、矩陣或無解理由。聯集去掉相對關係，**僅為診斷，不是語意核准**。
- `B01-summary.json` 是控制比較與歷史比較；`verification.json` 保存來源、輸出、測試及二審更正。

在儲存庫根目錄：

```sh
P=research/g1752-balanced-b
python3 "$P/cardinality.py" --verify
python3 "$P/verify.py" .
python3 "$P/summarize.py" "$P/B01-results.jsonl"
```

`verify.py` 重跑整批，也測正總和、整篇四欄、四列互異、數值範圍、最多兩個零、必要相對關係及 68 組的交集。
