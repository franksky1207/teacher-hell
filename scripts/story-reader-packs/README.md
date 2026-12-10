# 故事資料館單篇加速

只更新 `gh-pages` 的 `stories/`，不更新工作室、遊戲、正式數值或共用 release。發布提交 `46aafed3910fde466a41a0fba4acd3c7f994b284`。

工作分支只保存可重建工具。先依 `scripts/story-reader-fast` 及三頁增量流程建立同一來源的快速入口、校驗後的 T/G 閱讀投影與發布候選，再執行：

```sh
python3 scripts/story-reader-packs/build.py FAST_STORIES TG_READER_DETAILS PREVIEW_ROOT PAGES_ROOT NEW_OVERLAY_ROOT
```

- 2,400 篇依正式 ID 排序，由已校驗的 JSON 投影生成 60 個 gzip 區段，約 6.13 MB，按選到的故事才取一段，而非首屏全載。
- 每篇正文字句、選項、結果、數值與來源 SHA 對應不變。生成時核對原 Markdown SHA 和來源版本；實際載入時核對壓縮區段與故事自己的 SHA。僅當瀏覽器不支援 gzip stream 時使用既有校驗原稿讀取。
- 支援同段再切篇免下載、快取至多六個解壓區段，以及空閒時低成本預讀一個相鄰區段（省流量或 2G 時不預讀）。
- Chromium 壓測 150 ms／約 3 Mbps：冷開 G0001 舊版 2.735 秒、改後 2.691 秒；G0002、G0003、G0004、G0022 的切換舊版 226–264 ms、改後 46–70 ms。未快取的任意區段仍有下載，不能等同所有情況都秒開。
- 已核對候選包 G0001／G0904／G1752 的 R1 結算，隔離瀏覽器驗證能拒絕遭修改的資料包。部署前測試未執行全站回歸。
