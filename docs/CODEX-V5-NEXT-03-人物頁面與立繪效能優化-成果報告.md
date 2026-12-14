# CV5-NEXT-03｜人物頁面與立繪效能優化

**裁決：保留完成槽的人物展示資料優化。** 三年槽每次切換的主要可消除成本，是重傳、重建及重算整份人物圖的快取成本。預設 Chromium 暖切換從點擊到立繪可見的中位數 60.8 → 42.5 ms。名冊冷圖與忙碌長尾仍不穩定，不能宣稱解碼或所有情境都加速。

- 工作分支 `work/v5-performance-optimization`，開工核對遠端並固定 `4e109c446cae0b14e3e407f6a453bd6e36918144`。相對前輪交付只增研究索引。基準與候選為獨立 detached worktree。
- 最終程式 SHA `d372b73b58bef4ae54619a3adb9baed2db81b92b`。本報告與收據另以文件提交追加。可用 `git log -1 --format=%H --diff-filter=A -- 'docs/CODEX-V5-NEXT-03-人物頁面與立繪效能優化-成果報告.md'` 取得交付提交，避免在提交內容內自指自身雜湊。
- [原始收據及統計](../test/performance/codex-v5-next-03-results.json) · [量測與差異測試](../research/codex-v5-next-03/)

## 研究依據與呼叫鏈

交叉核對 [Codex 專項紀錄](./CODEX-V5-獨立效能優化研究與實測報告.md)、[V5 規劃第十節及後續索引](./V5優化規劃.md)、V5-01 局部更新、03 快照 LRU、04 長工作、05 Worker 傳輸、08 H-08-2、10 最終補驗及 test/performance 下 v5-08、v5-10 收據。舊版 2348.8 → 1861.9、158.4、1577.7 各有不同操作和等待範圍，均未當作本表分母。

1. game.js 的 act 接收 notebook-tab:people 或 notebook-person，fetchNotebook 在一次操作內重用。notebookData 取得 current 快照、token 和 authority，以 owner、slot、token、authority 守住主線 6 MiB LRU。舊版三年人物圖估算 7,860,186 bytes，每次放不下。短槽 1,837,660 bytes 本來就放得下。
2. miss 時鎖控制項，workerRead → projectionRead → requestSaveWorker。progress-worker.js 透過 fence 檢查原生權威，從 resident 世界或 owner.views 24 MiB 快取取得投影。不具可信來源則走 strict。舊版即使 compact 命中，仍 postMessage 完整 120 人。主線讀 event.data，嘗試寫入快取，解鎖並更新畫面。
3. phase20-people.js 的 projectPeople 只用既准許的名冊、已揭露紀錄及單向關係。18 種歷程點占大量小物件。列表、家庭比較、熱力圖只讀數值，僅 renderPhase20PersonDetails 會讀選定人物的歷程。
4. 首次 renderPhase20People 建立名冊。connectRosterArt 用 IntersectionObserver 觀察卡片，drainRosterArt 同時最多兩項。相同分類且無搜尋的點擊更新選取狀態、詳細欄 innerHTML 與捲動，不重建名冊。換分類、搜尋或頁籤才走完整更新。
5. mountStoryPortraits → loadPortraitCalibration → paintStudent → cachedImage。按美術 ID、衣著、素材 SHA 重用 Image Promise，按表情及場景剪裁，檢查 isConnected 才 drawImage 和加 art-ready。名冊與詳細欄各用既有尺寸。標示 ready 後仍需畫面呈現機會。

## 三項候選與實作

| 候選 | 判斷與實作 |
|---|---|
| A 分人保存展示歷程 | **採用**。game.js 僅對有 authority 的 archive people 要求 packHistories。progress-worker.js 在原投影和核對完成後建立傳輸副本。phase20-people.js 的 packPeopleHistories 將每人的 history 編成獨立 JSON，保留其他欄位。只解析選定人物。沒有替換 Worker 原始投影或重算遊戲資料。|
| B 額外解碼或離屏 Canvas | 不採用。暖段沒有新 Image 載入，drawImage 呼叫通常低於 0.1 ms。瀏覽器可延後光柵化，不能從這個數字推出零解碼。額外保留 1536×2304 RGBA 單張約 13.5 MiB，沒有足夠證據值得新增資源生命週期。|
| C 再拆 DOM 或取消選人 | 不採用。原本已局部更新，innerHTML 中位約 0.7 ms。控制項在確認權威前會鎖定，離線舊 Canvas 已檢查 isConnected。避免另設選取狀態或取消正式交易。|

主線命中後仍以原 checkViewToken + maintainReading 路徑檢查真實 IndexedDB token 和 authority。失配 STALE，projectionRead 丟棄舊畫面。等待完成再核對 current 身分。若 LRU 淘汰資料，回到完整受檢查請求。未增加快取上限，未改 RNG、交易、世界、V3、學業、存檔、素材或 T/G。無正式候選因安全失敗回退。若要撤銷 A，可正常 revert 上述程式提交，不需存檔轉換。

## 配對方法

Linux，2 CPU 配額、8 GiB。Chromium 154.0.8037.57 headless，1440×900，localhost，不註冊 Service Worker。無 /dev/dri，預設模式不能稱為實體 GPU。基準預設、基準停 GPU、候選停 GPU、候選預設順序，各次重啟瀏覽器。同一專屬隔離 profile、origin 及槽，進槽前清 HTTP 快取，重建頁面與 Worker。主機檔案快取未強制清空。

- 槽 1 是 seed 74/75 國文普通正式開局穩定後 r2，108 人、40 名冊卡。槽 2 是 seed 25025 r18701 完成槽，120 人、42 張學生卡（含歷史人物）。三年 gzip 11,357,687 bytes，完整解壓 223,196,151 bytes，核對 SHA 後經 reviewImport、reviewedImport **只匯入一次**。後續全部重用。兩版均由遊戲選槽載入。
- 首次進入人物頁不預選學生。第一個有可用按鈕的名冊更新後再等一幀，另列首批縮圖繪製，不把兩者混成一個時間。等 2500 ms 後依序選前三人，這三次是首次詳細頁，可能已有縮圖快取。再等 400 ms 進暖段。每環境每版 ABA、ABC 各六組空閒和兩組忙碌。每組包含點 A，直到第三次點擊的立繪完成，包含驅動間隔。ABC 起點可能是已選中的 A，兩版一致。忙碌樣本在點擊後同步負載 35 ms。最後取三張像素、切教師頁再回人物。未排除慢樣本。
- step 記 click、首幀、符合美術 ID 的新 DOM 出現、按鈕可用、art-ready 且 Canvas 中心命中 elementFromPoint，再等下一幀確認仍為同一 Canvas 且目標按鈕選中。可見時間是這項代理值，非實體螢幕掃描時間。使用 DOM click，未含人手移動。原始 rows、jobs、images、draws、dom、long、memory 可對齊重算。
- Worker 的接收與送出用 timeOrigin 換算。post 到事件含結構化複製和排程，首次取 event.data 另計反序列化代理。跨執行緒時鐘捨入造成的 ±0.1 ms 當作近零，原始值保留。projectMs 為投影取得段，不含後續快取複製、包裝或傳輸。HTML 為 setter 耗時。JS Heap 每 100 ms 取主頁樣本，不含 Worker、GPU 或原生解碼器記憶體。P50、P95 用最近秩，小樣本只列中位或單次值。

## 實測比較

時間為 ms。箭頭左側是固定版、右側為候選。單次開頁不能建立 P95，空閒單次切換各 36 筆。收據中 stats 陣列依序為樣本數、P50、P95、最大；小樣本 P95 僅為最近秩的最大觀察。

| 三年完成槽 | 預設 | 停用 GPU | 判讀 |
|---|---:|---:|---|
| 首次頁籤可用，各 1 次 | 145.8 → 140.3 | 268.7 → 129.6 | 觀察較快，尚不能推論穩定 |
| 再次進入，各 1 次 | 42.0 → 27.5 | 44.6 → 127.3 | 方向相反 |
| 首批名冊最後一次縮圖 draw 結束 | 826 → 1453 | 1332 → 1127.2 | 首次載圖仍有波動 |
| 冷名冊長工作次數，至首次選人 | 1 → 11 | 8 → 6 | 預設較差 |
| 初選 A、B、C 各一次 | 119.8、102.5、117.4 → 49.6、246.1、94.4 | 137.3、103.6、96.7 → 81.0、69.6、82.8 | 預設 B 退步 |
| 暖 A→B→A 全程 P50 | 191.0 → 151.9 | 183.5 → 135.8 | 兩模式皆降低 |
| 暖 A→B→C 全程 P50 | 148.1 → 137.7 | 185.0 → 123.3 | 兩模式皆降低 |
| 暖按鈕可用 P50 | 42.8 → 17.2 | 41.9 → 13.9 | 控制項先於立繪 |
| 暖立繪可見 P50 | 60.8 → 42.5 | 61.1 → 38.8 | 降 30.1%／36.5% |
| 暖立繪可見 P95 | 91.5 → 91.7 | 82.7 → 68.5 | 預設無改善 |
| 暖立繪最慢 | 100.2 → 106.1 | 88.3 → 80.9 | 預設尾端較慢 |
| 暖切換長工作次數 | 0 → 0 | 1 → 0 | 樣本有限 |
| 忙碌單次 P50，各 12 筆 | 115.1 → 83.2 | 94.5 → 106.5 | 停 GPU 時退步 |
| 忙碌最慢 | 175.3 → 268.3 | 223.0 → 180.1 | 未解決長尾 |
| 主頁 JS Heap 採樣峰值，十進位 MB | 56.58 → 28.32 | 57.77 → 27.60 | 兩模式皆降低，非整機峰值 |

| 暖切換 P50 分段 | 預設 | 停用 GPU |
|---|---:|---:|
| 請求到讀出回覆 | 22.5 → 1.5 | 23.6 → 2.1 |
| Worker 收到至送出 | 1.2 → 1.2 | 1.4 → 1.6 |
| Worker post 到主線事件 | 6.8 → 0.1 | 7.1 → 約 0 |
| 主線首次讀取 event.data | 10.5 → 0 | 10.3 → 0 |
| post 到資料可用 | 20.9 → 0.1 | 20.0 → 約 0 |
| 資料可用至詳細 HTML 寫完，含快取計價與渲染 | 11.8 → 1.3 | 11.1 → 1.3 |
| 詳細欄 innerHTML 本身 | 0.7 → 0.7 | 0.7 → 0.7 |
| 詳細 drawImage 呼叫 | 約 0 → 約 0 | 約 0 → 約 0 |

不同階段的中位數不可直接相加。暖段基準 post 到資料可用最大 42.4／46.7，沒有重現歷史單次 158.4 為常態。每次 56 次人物操作含首次、重新進入、三次像素核對。原版主線 0/56 命中，Worker 首次 resident、55 次 compact，仍回傳 56 份完整投影。候選主線命中 55/56（98.2%），Worker 首次 resident，其餘 55 次只回覆權威核對。每個模式各自一致。

首次投影 JSON 等價 UTF-8 1,244,810 → 1,419,770 bytes，因歷程字串跳脫增大 14.1%。這是估算傳輸內容的指標，並非瀏覽器複製線路的實際 bytes。快取計價反而為 7,860,186 → 2,858,420 bytes。短槽仍只回一份 253,375 bytes 投影、主線命中 55/56。首個 Worker 取得投影預設 46.7 → 57.3，停 GPU 48.7 → 68.6，未加速。沒有以略過權威核對換速度。

### 短槽對照

| 指標 | 預設 | 停用 GPU |
|---|---:|---:|
| 初開／再入 | 199.7 → 139.3／26.7 → 22.8 | 66.6 → 51.7／124 → 122.3 |
| 暖 ABA P50 | 138.5 → 126.6 | 110.2 → 109.8 |
| 暖 ABC P50 | 137.8 → 128.6 | 112.7 → 101.5 |
| 暖立繪可見 P50 | 38.1 → 34.8 | 34.3 → 31.9 |
| 忙碌可見 P50 | 59.7 → 61.1 | 48.0 → 48.8 |
| JS Heap 採樣峰值 MB | 23.04 → 25.60 | 23.03 → 22.77 |

預設短槽暖 ABA 最慢 174.1 → 296.3。短槽未啟用新編碼，這些波動不能算作該方案帶來的收益。

### 圖片負載與解碼

fullSheetAssetUrl 和實際檔頭確認學生資產為 **PNG**，不是舊 V5-04 所記 WebP。未轉檔。正式頁面 Image.src 到 load 含排程、下載及瀏覽器處理，大槽學生素材 P50 預設 79.0 → 137.1，停 GPU 111.8 → 95.3。暖段兩版均無新增學生 Image.src，仍各次畫新詳細 Canvas。無法據此保證瀏覽器沒有驅逐解碼快取。

另以兩槽前三名去重後的五張同源 PNG，在相同瀏覽器獨立測量 load 後顯式 image.decode() 等待。預設首次中位 153.1 → 236.3，重用同 Image 2.9 → 1.0。停 GPU 首次 190.6 → 213.1，重用 0.4 → 0.2。探針另記 draw 和強制像素讀回。這是獨立診斷，遊戲未呼叫 decode，不能把這個等待直接扣入 UI 或當作程式加速。沒有實測不同的 WebP 資產、實體 GPU 或系統級合成完成時刻。

## 安全、限制與重現

- 首日與完成槽展示資料還原後的雜湊逐槽一致，全部 108／120 人 × 18 項關係指標的詳細 HTML 彙整雜湊相同。兩版 A/B/C 詳細 DOM、像素 SHA-256、衣著、表情、位置一致。首日學生美術編號 002/014/017，完成槽 010/019/017。性別與服裝依舊版映射及定向測試核對，未逐一肉眼檢查所有表情。
- 同一頁面透過正式選單槽 1 → 2，沒有沿用前槽人物。每槽四組快速 ABA，在允許下一次點擊後立即送出，刻意把 B 的圖延遲 500 ms，最後 A 的像素不受污染。控制項鎖定時的點擊本來就不接受。注入壞圖保留身分及替代顯示，再次選取正常。手機 393×852 捲到肖像後與桌面橫式位置均逐版一致。較早反向測試從基準槽 2 點選單後等待 menu-choose-slot 逾時，未完成該方向，未更動選單。
- 每輪開始及結束的 token、generation、authority 指紋不變。向獨立 Worker 送錯權威或舊代數均拒絕 STALE，未寫入錯誤資料。全部量測後經原生嚴格唯讀回讀，槽 2 sealed、r18701、59,040 筆歷史，V3 重編碼 223,196,151 bytes，SHA-256 `2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41` 與原件一致。槽 1 r2，槽 3 空。未重跑三年、全 313、CAS／ABA 競爭或長期洩漏壓測。無 OOM 或崩潰。沒有新增 ImageBitmap、永久畫布或素材快取。
- npm run check、npm run build 通過，588 JS、286 runtime 模組、3839 建置檔。定向測試 48 通過，0 失敗。Node 24.19.0 指令如下。

```bash
node --test --test-concurrency=1 research/codex-v5-next-03/verify.mjs test/{notebook-people,phase20-g-people,phase20-g-notebook,phase26f-reading-session,v5-03-projection-cache,save-worker-request,phase27-archived-slot,scene-art-integration}.test.js
```

重現工具需 Python Playwright、/usr/bin/chromium、兩個版本各自 dist。從候選根目錄執行 `python research/codex-v5-next-03/measure.py DIST WORK MODE`，WORK 為同一專屬目錄，僅首次空目錄用 seed 建立。不得對既有 profile 重做 seed。依序基準 base、basecpu，候選 nextcpu、next。基準 auditpairbase 與候選 auditpairnext 為獨立安全查核。圖片測試基準 artbase、artbasecpu，候選 artnext、artnextcpu。最後 integrity 唯讀驗證。各程序需序列執行以避免 localhost 41936 衝突。本次一個圖片探針啟動時埠被佔用，釋放後單獨完成。將測試 stdout 存為 WORK/tests.log，`python research/codex-v5-next-03/results.py WORK d372b73b58bef4ae54619a3adb9baed2db81b92b` 彙整至專項 JSON，重現時請在獨立副本保留原始收據。
