# CV5-NEXT-02-A｜高二下校務 → T/G 串接瓶頸定位與交接

**進度 2**　已核對來源、檢查點、呼叫鏈及高一短程探針。高二下未驗收，候選排序與交接待補。

唯一工作分支 `work/v5-performance-optimization`。開工遠端及獨立 detached 工作樹均為 `bd0ef5bff1d7b610f75eba495510615756eba5fc`。已確認 CV5-NEXT-03 的 packPeopleHistories、權威核對及前輪 T/G 共用角色列仍在。未修改正式程式。

## 證據與缺件

**目前缺少合法高二下可重播檢查點。** 未重現 r10204 → r10205，最新版高二下時間未知。請優先辨認這一份原生快照：

- [27-B 清冊](../research/phase27b-formal/checkpoint-inventory.json) 及 [V4 停止收據](../research/phase26v4-three-year/stop-summary.json) 對應同一個 V4 自然驗收停止點。r10197/g10197，2028-02-21 p7，高二下 2028:spring，32,063 筆歷史，10,197 次提交。原種子未確認，清冊明載非 25025。
- `r010197-g010197.native.jsonl.gz`，14,206,955 bytes。壓縮 SHA-256 `ef1c3a96cd9b05ca6cbe6adb664a8f606a651c7a83d458c106bb7d0b5995cb7c`。原生 JSONL SHA-256 `334f36c7b7c443b6335d9f05804ccaa244dc8d7957bc6eb8e79388d88ffa5ea6`。這些是歷史指紋，沒有在本輪驗證實體檔。
- 核對 test/fixtures、research、當前分支可達 Git 歷史的檔名與相同大小物件、/workspace 中的同大小檔案及 gzip 雜湊，均無匹配。未找到可直接重播的 r10203。前輪 Codex 專屬槽只有短程 r2、三年封存 r18701 與空槽，未動其資料。未檢查他人機器或私人 profile。
- [第三輪 README](../research/phase26v5-refinement-3/README.md) 明載原件不入庫。逐筆收據可驗算順序、時距、歷史長度與部分操作，但不含完整世界、開局、隨機狀態及權威分片。不得由收據拼造世界或倒退完成槽。

研究入口：[原專項說明](./CODEX-V5-獨立效能優化研究與實測報告.md)、[規劃索引](./V5優化規劃.md)、[第三輪報告](./26-V5-第三輪效能精修.md)、[第三輪收據](../research/phase26v5-refinement-3/)、[人物專項保留版](./CODEX-V5-NEXT-03-人物頁面與立繪效能優化-成果報告.md)。

## 正式路徑（開工版）

1. 歷史目標是 progress → tg-career-start，並非故事選項 confirm。web/game.js 的 click 委派 → act('progress') → src/runtime/progression-core.js 的 nextProgression → progressionContext、planProgression → school-action。executeProgress 鎖控制項、設等待提示，workerRead 經 web/save-worker-request.js 送 slot、request、expectedToken。主線準備時間不含校務數值運算。
2. web/progress-worker.js → session.execute（src/storage/session.js）→ inspect、token、重送及 claimTransactionSource 核對。可信常駐路徑在 src/runtime/transactions.js 經 prepareWorldDraftForStoredCommit → cloneCheckedTransactionSource、withCompilerHistory、withStoredDraftAcademicProjection → prepareDraft → execute。school-action 驗證時段，非 period 可進 campus，接 finish-slot，末格且到期才進 academic support，若無待確認回顧再 advance-time。教師、學生及學業變更在此依操作產生，不能因舊探針看到兩次 support 就刪掉一次。
3. 草稿驗證、COW 結果及差量核對後，session 經 writeVerified → src/storage/materialized.js 的 writeOwned，序列化、原生 readwrite 交易內核對權威與舊資料、寫分片及 head，tx.oncomplete 才能成功。Worker 取得 committedWorldDelta 後回覆，主線 workerRead 合入顯示資料。失敗走錯誤及重讀路徑，不以推測結果續抽。
4. executeProgress → showGame → progressionControls → nextProgression，automaticTG 時 schedulePCareerAction 排 RAF，原命令 finally 解鎖。whilePlayable 再核對 screen、world 身分、遮罩、忙碌及 nextProgression 的 request.id，才再次 executeProgress。中間有合併、渲染、等待下一幀及重判。這時只決定要送正式抽選命令。
5. 第二筆重走 Worker、權威及草稿流程。execute 的 tg-career-draw → src/runtime/tg-career-state.js 的 tgDrawRecord → journal、tg-eligibility.js 的 buildTgCareerEligibility、restoreRandom、tgCastingContext（曝光索引）→ tg-draw.js 的 planTgDraw（仍有 carriers.every 共用列分支，資格符合才重用）→ 權重、抽選、randomAfter、來源雜湊及 history。兩次驗證、CAS 和提交串行。成功後再合併、showGame、解鎖，等可見且 enabled 的 tg-career-start，實際觸發並核對下一命令成功。DOM、RAF 和回覆各自都不足以證明這一點。

## 最新版短程工具驗證

[原始資料](../test/performance/codex-v5-next-02-a-baseline.json) 中 grade11Spring 為 null。Linux，Node 24.19.0，Chromium 154.0.8037.57，Python Playwright。根目錄 npm run build 後執行 `python research/codex-v5-next-02/short.py /tmp/cv02-new-output`，輸出目錄須不存在。兩次新 profile，loopback 測試槽 1，建立 74、開局 75、19B-fixed-2，76 次 UI 操作，49 筆命令。只在 HTTP 回應及測試頁包計時器。兩次 V3 均 1,196,112 bytes，SHA-256 b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef。只證明此路徑重複一致。

|高一短程，ms|第一次|第二次|
|---|---:|---:|
|首筆抽選 g4 往返|53.1|56.8|
|普通校務 g35 往返|75.7|81.2|
|暖串接 click 56 → g36 送出|0.3|0.5|
|校務往返 / handler / 草稿|224.9 / 224 / 191.8|201.5 / 200.8 / 167.4|
|校務 writeOwned / 原生 readwrite|28.3 / 20.6|30.8 / 23.3|
|收到 → g37 送出|20.2|20.1|
|T/G 往返 / handler / tgDrawRecord|57.3 / 57 / 50.9|59.5 / 59.3 / 50.5|
|其中資格 / planTgDraw|41.4 / 8.3|39.7 / 9.8|
|T/G writeOwned / 原生 readwrite|2.3 / 1.6|5.1 / 4.5|
|回覆 → click 57|36.5|25.0|
|click 56 → click 57，g38 另確認成功|339.2|306.6|

rows 的 click.t、t、arrived、parsed 為頁內點擊、送出、測試監聽收到及取得 data 的時間。Worker stages.startEpochMs 減 origin 對齊，handler 到回覆前，idb-transaction 到 complete，writeOwned 包含它。main 為函式起訖，frames 僅下一 RAF。15 ms 輪詢後程式點擊，含探針、排程與輪詢誤差，不測實體輸入、像素上屏或純 IPC。首筆抽選和暖串接狀態不同。兩筆全保留，不報分位數。

## 歷史歸因，不作現版基準

第三輪 Chromium 151，r10197 起 28 筆命令、44 個混合控制間隔（含無交易點擊）。[late-runtime-only](../research/phase26v5-refinement-3/late-runtime-only.json.gz) 的 refinement.uiClicks 中 before 10203、after 10205 是 1584.8 ms。當年對照 → 精修 P50 304 → 296、P95 488.1 → 441.3、最大 1373.4 → 1584.8。2028-02-22 early 的單次拆分如下，時間線末點和直接差值有 0.1 ms 捨入差。

|相對點擊 ms|校務送出|收到|抽選送出|收到|下個控制|
|---|---:|---:|---:|---:|---:|
|精修|47.5|684.4|1006.4|1321.2|1584.7|
|拒絕的 UI 試作|47|910.1|1381.3|1620.3|1896.1|

- refinement.rows 中排除 r10204 後的另 14 筆 school-action，往返、草稿、writeOwned 各自中位 178.1、141.1、7.95 ms。任務量不同，僅供定位。r10204 歷史 32,103，往返 636.9、草稿 394.5（prepareDraft 352.5）、writeOwned 219.2（序列化 15.4），259 片 188,026 bytes。舊對照草稿 524.4、寫 56.5。寫入波動抵消了部分計算收益。
- r10205 歷史 32,104，往返 314.8、草稿 129.3（曝光索引 420 列 28.5）、寫 8.5，5 片 2,567 bytes。餘 177 ms 包含未分解的工作及排程，無法指為純傳輸。中間 322 ms、末段 263.5 ms 也不能全歸渲染。
- [另一組函式探針](../research/phase26v5-refinement-3/timeline-runtime-only.json.gz) 有 render 263.8（含下一步 90.8）、RAF 重判 44.4、合併 19.3、support 10 和 7.5、資格 74.7、曝光 31.1、整體 draw 122.1。不可與上列相加。[退回試作](../research/phase26v5-refinement-3/late-ui-rejected.json.gz) 同時省 RAF 重算和部分回顧投影，校務往返升至 863.1，間隔升至 471.2，寫入也達 301.2。無法把退步單獨歸因 RAF，無理由照搬。

## 缺件時可做的預檢

從根目錄執行 `python -B research/codex-v5-next-02/late.py --check`。已通過函式定位、舊 restore 載入及錯檔拒絕，沒有執行合法還原。取得指定原件後才執行下列命令，輸出必須是新路徑。

```sh
npm run build
python -B research/codex-v5-next-02/late.py /isolated/r010197-g010197.native.jsonl.gz /tmp/cv02-late-001.json
```

只接受雙雜湊及版號匹配，沿用第三輪 bounded-ui.py 的 restore，在空 test profile 轉實體 layout 和摘要連結，保留原始列，經正式讀槽驗證。用原 SELECT、15 ms 輪詢、1366×820，最多跑至 g10206 驗證下一按鈕。核對 matched、日期、early、命令和權威，失配另存查因。舊瀏覽器、輪詢及版本不同，不與第三輪算改善率。尚未證明新版能讀此舊原件或走到相同事件。
