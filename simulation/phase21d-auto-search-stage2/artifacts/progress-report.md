# 21-D 第二階段：假日恢復固定 +1，多變因搜尋前五名

狀態：**IN_PROGRESS**。已結算 95 輪。基準：`d726f1f6c6ea4c1307fba2251c7fbd001992e3ea`。第一階段未納入。
所有難度的四狀態假日恢復均採用原始實作 +1；保留日期與觸發條件。現行榜只列採 100 次上限、300 筆全部完成、無觸頂且 1 < N < 5 的實測候選；舊上限實測原樣保存；同機制最多 2 名。

| 排名 | 機制（輪次） | 簡單平均 | 普通平均 | 困難平均 | 以簡單為 1 |
|---|---|---:|---:|---:|---|

目前僅有 0 組符合正式排名條件，沒有以中止樣本補名次。

## 路線與回退
- story-multiplier：13 輪。
- semester-headroom：18 輪。
- rescue-policy：13 輪。
- daily-event-load：13 輪。
- combined-floor-rescue：17 輪。
- three-factor-tail-guard：7 輪。
- four-factor-opening-guard：7 輪。
- five-factor-load-guard：7 輪。

每輪參數、相對前輪與基準的差異、排除原因和下一步，見各輪 JSON。校驗日誌保留 100 個原配對種子、三個 Worker 重疊時間、各筆數值統計；達上限的輪次即時停止，不列入排行。未修改正式遊戲。
