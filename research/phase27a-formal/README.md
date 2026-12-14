# 27-A 正式候選證據與重建

只在獨立工作區操作，固定 candidate-manifest.json 的 source SHA 與 Pages 基底。不要用收據提交替代 source、不要 checkout／推送到公開分支、不要部署。從完整核對過的 Git tree 取候選程式。取得原 Pages 的遞迴 path／blob／mode／size 清冊（未截斷），其 tree 須與 pinned commit 一致；另按固定 blob 讀取 stories/data/index.json、studio/index.html、three-page-release.json、舊模組 manifest、舊玩家清單與 sidecar。唯讀基底只需物件，不建立 ref。

1. 在 source checkout 執行 `npm ci`、`npm run check`、`npm run build`。由 `python /path/to/hash-engineering-build.py dist` 記錄結果；移開該次工程 dist 再建一次，比對 build-reproducibility.json。兩次建置都不部署。
2. `node --test --test-concurrency=1 test/three-page-release.test.mjs test/player-resources.test.mjs test/player-resource-store.test.mjs`。
3. `node scripts/three-page-release.mjs "$SOURCE" work/27a-input`，再 `node scripts/assemble-three-page-candidate.mjs work/27a-input work/27a-site --require-source-pin`。
4. 只在獨立工作區 `cp -a scripts/three-page-pages-delta scripts/three-page-pages-delta-27a`。用本目錄的 `adapt-overlay-copy.py` 處理複製的 `scripts/three-page-pages-delta-27a/minimal-overlay.py`，在同一 source checkout 執行 `adapt-resource-collector-copy.py`。兩工具都只修改規劃副本，禁止用以直接發布。舊版不通過的閉包保留明確拒絕，不計快取升級差量；新版核驗、Git 差異及回退演練仍嚴格。
5. `bash scripts/three-page-pages-delta-27a/prepare.sh work/27a-site "$PAGES_INVENTORY" "$OLD_TG_INDEX" work/27a-overlay --root-player G0904 T6-015 T6-144`。三筆批准項是舊索引對位，不改故事原稿。
6. `GIT_NO_LAZY_FETCH=1 python scripts/three-page-pages-delta/verify-root-plan.py "$PAGES" "$PAGES_INVENTORY" work/27a-overlay work/27a-overlay-plan.json`。只使用臨時 index 演練反向。
7. `python scripts/three-page-pages-delta/materialize-reviewed-overlay.py "$PAGES_INVENTORY" work/27a-site work/27a-overlay work/27a-www`。對內容不在隔離 site 中、且與固定 Pages blob 相同的重用檔，先取該 Git 物件到隔離物件庫；materializer 會驗 blob SHA 與大小。
8. `node scripts/verify-player-resources.mjs work/27a-www/teacher-hell`，再 `python /path/to/verify-materialized-release.py work/27a-www/teacher-hell`。核對 resource-closure.json、pages-delta-plan.json 及新版版本識別。不以舊公開閉包拒絕的特判代替 27-B 瀏覽器測試。

verify-materialized-release.py 是獨立的模組重算以及三站/雙 worker seal 核對；verification.log 是本輪建置、定向測試、規劃及 player checker 的原始文字重點。頁面與大型素材可依上述來源重製，未提交建置成品、玩家資料或瀏覽器環境。
