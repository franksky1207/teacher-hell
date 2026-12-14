# 初代教室交付原型：歷史封存

本封存僅供研究、追溯與還原，不是正式遊戲或部署來源。原始分支與 main 沒有共同祖先，未將其歷史強行合併至主線。

- 原始獨立根提交：`60854bd85ca22bf4409fc451ddc57b78dfad52a0`（1 個提交，9 個檔案，原始檔案合計 12,538,538 bytes）。
- 原始樹：`9810679390580002b48b234e27b3fa38b4d186f5`。
- `delivery-first-classroom.bundle` 包含完整獨立 Git 歷史與全部 9 檔，無外部 Git 物件前置相依；12,524,608 bytes；SHA-256 `78903f288839acaa71c2f364ea9f675f95cd6a458af6bd57fb05c8ec9677f120`。
- `manifest.json` 記錄來源相對路徑、Git blob SHA、大小、檔案模式與正式對應路徑。六份素材的 blob 與所列 main、gh-pages 查核點逐一相同。三份獨有來源原樣保存於 `sources/`，其 Git blob SHA 與原始提交一致。若要本機重現原型，請從完整封存取出，不要執行不含素材的 `sources/` 子目錄。
- 驗證：在無物件共用的空白 bare Git 儲存庫執行 `git bundle verify`、取得封存 ref、`git fsck --full FETCH_HEAD`；確認根提交、提交數及全部九檔的模式、blob SHA、大小、相對路徑一致，並逐一確認獨立保存的三份來源。

## 還原

在本目錄執行，需使用不存在的目的路徑：

```bash
bundle="$(pwd)/delivery-first-classroom.bundle"
sha256sum "$bundle"  # 比對上列 SHA-256
git init first-classroom-restored
git -C first-classroom-restored bundle verify "$bundle"
git -C first-classroom-restored fetch "$bundle" refs/remotes/origin/delivery-first-classroom
git -C first-classroom-restored fsck --full FETCH_HEAD
git -C first-classroom-restored rev-parse 'FETCH_HEAD^{tree}'
git -C first-classroom-restored ls-tree -rl FETCH_HEAD
git -C first-classroom-restored switch --detach FETCH_HEAD
```

`FETCH_HEAD` 為原始提交，可與本頁及清單核對。封存不需要原遠端分支仍存在。

**完整 Git bundle 的持久位置**：使用者的 ChatGPT Library 檔案 `delivery-first-classroom.bundle`（`libfile_035ebd317db48191aa04b0e6e05a9f3f`）。本 Git 目錄不重複放入同一份 12.5 MB 容器；亦可只憑主線內的資料精確重建，不需要原遠端分支或 Library。原始 commit 物件保留為 `root-commit.raw`，素材從 `manifest.json` 中固定可達的主線版本取出，逐檔檢查 blob 及大小。使用常規 Git + Python：

```sh
python research/delivery/first-classroom/restore.py . /path/to/new-empty-classroom-bare
git -C /path/to/new-empty-classroom-bare rev-parse refs/archive/first-classroom
git -C /path/to/new-empty-classroom-bare ls-tree -r refs/archive/first-classroom
```

上面的 `git bundle verify` 方法則是下載完整封存後使用。
