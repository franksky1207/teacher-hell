# 26-A：隔離效能量測重現

僅供分析。用正式 main `61f6cda73df948e6b4e8c5c0d18a7abecb83ec40` 的乾淨工作樹、
Node 24.24.0、Chromium 151、Python Playwright 與 psutil。編譯產品只是本機建置，
不是部署。所有腳本均須在隔離環境執行；瀏覽器用 localhost 及一次性 profile，
不讀玩家的原本瀏覽器資料庫。不要將測試存檔、工作目錄或完整交易歷史提交 GitHub。

1. 把已保存的自然封存 v3 私下取出解壓至新位置。確認 **223,196,151 bytes**、SHA-256
   `2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41`。不要重新跑一場三年。
2. 將量測輸出指向本機私有目錄。對正式引擎分段計時（mode `read`、`encode`）：

   ```sh
   node --expose-gc --max-old-space-size=3700 benchmark-node.mjs \
     "$CHECKOUT" "$SEALED_JSON" "$OUT/node-read.json" read
   node --expose-gc --max-old-space-size=2700 benchmark-node.mjs \
     "$CHECKOUT" "$SEALED_JSON" "$OUT/node-encode.json" encode
   ```

   `restore-plain` 模式不裝 Node hook；`active-create` 僅接受具同一固定指紋的第 25 批晚期
   合法檢查點，不對完成槽提交進度。可使用已由正式讀檔器驗證的同 SHA 收據，另行量組件：
   `node benchmark-projections.mjs "$CHECKOUT" "$SEALED_JSON" "$OUT/node-read.json" "$OUT/projections.json"`；末尾加 `journal` 時只量一次正式歷史入口。所有樣本均唯讀。先建立本機輸出目錄；若有外部強制終止，檢查私用目錄是否殘留暫存 profile／下載，切勿提交。

3. 以 `npm run build` 在 `CHECKOUT` 本機生成 dist 後，使用 Chromium：

   ```sh
   python benchmark-browser.py --mode physical --dist "$CHECKOUT/dist" \
     --save "$SEALED_JSON" --receipt "$OUT/physical.json" \
     --chrome "$CHROMIUM" --source 61f6cda73df948e6b4e8c5c0d18a7abecb83ec40
   python benchmark-browser.py --mode player --worker-probe --lookup 3 --timeout 380 \
     --dist "$CHECKOUT/dist" --save "$SEALED_JSON" --receipt "$OUT/player.json" \
     --chrome "$CHROMIUM" --source 61f6cda73df948e6b4e8c5c0d18a7abecb83ec40
   ```

   `--worker-probe` 僅在 localhost 測試回應前加上計時包裝；不修改檔案、跳過驗證或隱藏失敗。
   想縮小成本，可以降低 `--lookup`；`0` 做單槽匯入/匯出/冷載入，`3` 也試跨槽與
   可查閱畫面。這對 223 MB 樣本可能需多分鐘。請在獨立程序上設總時間限制，避免同時
   多跑，也不要對真實玩家的資料庫使用檔案覆蓋或清除。
   `--mode reopened --profile-source "$PRIOR_ENGINEERING_PROFILE"` 只適用於已停機、已證實輸入 SHA 的舊工程 profile：僅複製 IndexedDB，以完全相同的 loopback origin 用本版讀回，並不重做匯入。

4. 合法短前綴與採樣：

   ```sh
   node prepare-ordinary.mjs "$CHECKOUT" "$SHORT_V3" "$PRIVATE_INPUTS"
   python benchmark-single-slot.py "$CHECKOUT" "$PRIVATE_INPUTS" "$CHROMIUM" "$OUT/small.json" --runs 3
   ```

   只用既有第 25 批約 1.35 MB 短前綴；準備輸出和請求必須私下保存。這不是大型正常交易
   基準，也不是完整三年驗收。

收據只記雜湊、容量、已執行的操作、計時、統計與測量限制。不把單一次大型結果當成中位數。
