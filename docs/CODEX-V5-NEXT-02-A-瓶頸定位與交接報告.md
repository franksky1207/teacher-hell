# CV5-NEXT-02-A｜高二下校務 → T/G 串接瓶頸定位與交接

**進度 1：來源及檢查點盤點完成。** 呼叫鏈、短程診斷與候選排序尚未完成。高二下重播未驗收。僅限 2-A，不代表第二專項已完成。

唯一工作分支 `work/v5-performance-optimization`。開工遠端及獨立 detached 工作樹均為 `bd0ef5bff1d7b610f75eba495510615756eba5fc`。已確認 CV5-NEXT-03 的 packPeopleHistories、權威核對及前輪 T/G 共用角色列仍在。未修改正式程式。

## 證據與缺件

**目前缺少合法高二下可重播檢查點。** 未重現 r10204 → r10205，最新版高二下時間未知。請優先辨認這一份原生快照：

- [27-B 清冊](../research/phase27b-formal/checkpoint-inventory.json) 及 [V4 停止收據](../research/phase26v4-three-year/stop-summary.json) 對應同一個 V4 自然驗收停止點。r10197/g10197，2028-02-21 p7，高二下 2028:spring，32,063 筆歷史，10,197 次提交。原種子未確認，清冊明載非 25025。
- `r010197-g010197.native.jsonl.gz`，14,206,955 bytes。壓縮 SHA-256 `ef1c3a96cd9b05ca6cbe6adb664a8f606a651c7a83d458c106bb7d0b5995cb7c`。原生 JSONL SHA-256 `334f36c7b7c443b6335d9f05804ccaa244dc8d7957bc6eb8e79388d88ffa5ea6`。這些是歷史指紋，沒有在本輪驗證實體檔。
- 核對 test/fixtures、research、當前分支可達 Git 歷史的檔名與相同大小物件、/workspace 中的同大小檔案及 gzip 雜湊，均無匹配。未找到可直接重播的 r10203。前輪 Codex 專屬槽只有短程 r2、三年封存 r18701 與空槽，未動其資料。未檢查他人機器或私人 profile。
- [第三輪 README](../research/phase26v5-refinement-3/README.md) 明載原件不入庫。逐筆收據可驗算順序、時距、歷史長度與部分操作，但不含完整世界、開局、隨機狀態及權威分片。不得由收據拼造世界或倒退完成槽。

研究入口：[原專項說明](./CODEX-V5-獨立效能優化研究與實測報告.md)、[規劃索引](./V5優化規劃.md)、[第三輪報告](./26-V5-第三輪效能精修.md)、[第三輪收據](../research/phase26v5-refinement-3/)、[人物專項保留版](./CODEX-V5-NEXT-03-人物頁面與立繪效能優化-成果報告.md)。

## Antigravity 接手指引

此節為盤點進度。先取得上述合法隔離副本並核對雙雜湊，未取得前不可把高一數據當成高二基準。禁止改日期、造歷史、重跑三年或改動任何正式程式。
