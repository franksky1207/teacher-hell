# P-29 學生立繪亮相｜全量敘述製作與六輪審查紀錄

**2026-12-18，內容素材範圍驗收通過。** 不接線、不部署；這不是 P-29 遊戲施工或玩家驗收結案。

- 開工 main：0cd4530c510152b6a967f10773f7488bf9a789ac；全量初稿與44份單人收據：ef3c83880bf49589eef7664b9a9f35403481b8de。
- 全體修正後正式文字來源：178f1de9ba0a5ea9aade8e27798d00402127c235（74檔、37位學生、101段；74檔在更新 main 前逐位元組讀回一致）。
- 全體審查 JSON：fda60c8cb2fb2b1b8805b6bfcec66a95ac3d80e8；本報告為後續純文件提交，最終 SHA 由 GitHub 查詢，不自我寫入。
- gh-pages：b59e9c98dd760f2b474315bb6c4c24a705aa846a 維持開工原值，不執行部署。
- 規格：docs/實際遊戲問題修正.md 的 P-29，以最新導師自然觀察視角為準。未修改規格檔。
- 正式 JSON：web/assets/characters/students/student-XXX/student-XXX-narrations.json，結構 studentId + narrations[服裝][表情]；四套指定服裝、六種表情，casual 未納入。
- 審查收據：research/student-narrations/student-XXX-review.json；四張來源 PNG path、Git blob SHA、24格觀察、前四輪結果、經過的修正及前後字串、正文 SHA-256。

## 一、11 批製作結果

每批四人96段，各學生完成前四輪後入庫，批次間分工平行、互不覆寫。全11批皆完成；僅最後全體審查後才裁定內容驗收。

| 批次 | 學生 | PNG／段數 | 初稿A/B/C修正 | 最終A/B/C修正 | 結果 |
|---|---|---:|---:|---:|---|
| 01 | 001～004 | 16／96 | 2/20/5 | 2/22/6 | 完成 |
| 02 | 005～008 | 16／96 | 0/15/12 | 0/17/12 | 完成 |
| 03 | 009～012 | 16／96 | 0/14/9 | 0/18/10 | 完成 |
| 04 | 013～016 | 16／96 | 1/15/6 | 1/18/9 | 完成 |
| 05 | 017～020 | 16／96 | 3/9/16 | 3/15/16 | 完成 |
| 06 | 021～024 | 16／96 | 6/8/17 | 7/20/19 | 完成 |
| 07 | 025～028 | 16／96 | 1/12/14 | 1/17/15 | 完成 |
| 08 | 029～032 | 16／96 | 2/11/13 | 2/22/15 | 完成 |
| 09 | 033～036 | 16／96 | 4/16/7 | 4/30/8 | 完成 |
| 10 | 037～040 | 16／96 | 2/19/5 | 2/36/9 | 完成 |
| 11 | 041～044 | 16／96 | 1/24/34 | 1/29/38 | 完成 |

## 二、正式資料完整性

- 44／44正式敘述 JSON、44／44單人審查 JSON、176／176 PNG Git blob SHA 與開工合法檔案樹一致；176張原圖均實際檢視六格（直接PNG或原始Git blob核對後本機縮覽、必要時放大）。
- 最終遠端同一 content commit 重新逐檔讀取，1,056／1,056段可解析、正確學生ID/鍵、單段、45～65漢字、2～3句；無空白、無精確重複，44／44正文 SHA-256 與各審查檔一致、沒有未解決欄位或觀察缺漏。
- 實際字數範圍 45～57，平均 50.74 字，中位數 51 字；總正文漢字 53,577。

| 字數 | 段數 |
|---:|---:|
| 45 | 2 |
| 46 | 9 |
| 47 | 31 |
| 48 | 91 |
| 49 | 156 |
| 50 | 180 |
| 51 | 232 |
| 52 | 173 |
| 53 | 97 |
| 54 | 51 |
| 55 | 25 |
| 56 | 7 |
| 57 | 2 |

## 三、六輪實際審查

| 輪 | 實際範圍與結果 |
|---|---|
| 1 圖文逐格 | 全176張、1,056格逐格觀看＋文字對照。人名座號不寫入；不敘述衣著、不虛構事件。 |
| 2 單段自然語言 | 1,056段逐段閱讀，修正姿勢報告、贅語、過度推測與模板化評論。 |
| 3 單人縱向 | 44×24段比較，重點觀察同一表情跨四圖及開頭/結尾；必要修正後重新看圖、純讀。 |
| 4 JSON規格 | 初稿及終稿44檔、1,056鍵、正文長度/句數、去重、個人收據與 SHA-256 全部重新核對。 |
| 5 橫向 | 全體557,040組語意/文字相似；六表情每組176段均人工閱讀，161組候選逐對判定，另人工閱讀不同表情最高40對；修正後兩次重掃。 |
| 6 連續閱讀 | 6組各32段共192不同畫面，44原型、4服裝、6表情；實際依順序閱覽原稿、終稿，31個抽樣鍵修訂再讀。 |

**問題分級（修正紀錄為單一修正事件，配對判定另計）**

| 階段 | A嚴重 | B明顯 | C輕微 | 修正合計 |
|---|---:|---:|---:|---:|
| 第1～4輪 | 22 | 163 | 138 | 323 |
| 第5～6輪 | 1 | 81 | 19 | 101 |
| 合計 | **23** | **244** | **157** | **424** |

- D級：人工判定合理共相的**99個去重配對**，僅列需要辨識的候選；不算缺陷/修正。161初始同表情候選分B91、C13、D57；一個重寫可消除多組近似。不得把配對數、問題數與段數相加。
- A/B 未解決：0；本次登記修正未解決：0。例：閉眼笑卻寫「望向」修正為臉朝向；同生同義重述改用確切人物外貌或不同觀察重心；「嘴也不知道怎麼合了似的」等生硬語句逐圖重寫。

## 四、全體橫向比較證據

- 每兩段均計算本地中文 BGE-small-zh-v1.5 量化 ONNX 語意向量餘弦及2～4字 n-gram TF-IDF，不把相似分數作為自動驗收。模型來源、固定 revision、檔案雜湊、具體閾值、初終稿分布、人工判定及修改前後全文見 cross-student-review.json。
- 557,040組包含同生12,144、跨生544,896；同表情92,400、不同表情464,640。逐表情完整朗讀176段、核對模型候選及人工額外旗標；不同表情最高40對另人工比較。

| 語意餘弦閾值 | 初稿 | 終稿 |
|---|---:|---:|
| ≥0.85 | 4,596 | 3,242 |
| ≥0.88 | 527 | 228 |
| ≥0.9 | 67 | 12 |
| ≥0.92 | 8 | 1 |

- 終稿≥0.90 的12對均人工複判為D；同生雀斑/捲髮自然相同但不同姿勢與情緒，不為追求零相似硬改。精確重複0；最高字面TF-IDF餘弦0.2907→0.1805。
- 常用詞統計（同段出現算一次），用於觀察模板，不以常用字詞本身作缺陷：

| 詞語 | 初稿段數 | 終稿段數 |
|---|---:|---:|
| 有些 | 253 | 249 |
| 有點 | 132 | 126 |
| 這孩子 | 76 | 91 |
| 讓人 | 65 | 62 |
| 看起來 | 109 | 105 |
| 這副 | 17 | 17 |
| 還真 | 7 | 6 |
| 微微 | 2 | 2 |
| 輕輕 | 0 | 0 |
| 淡淡 | 5 | 5 |
| 似乎 | 16 | 19 |
| 帶著 | 11 | 11 |

情緒與立繪本身相關，平靜多見淺笑，難過多見低頭，驚訝多見睜眼。屬正常但連續閱讀仍須避免反覆解說手勢及老師評語；本次改寫高度同義或重複句式，而非機械換詞。仍有「有些」等保留語氣常用詞，不強行消除。

## 五、連續閱讀（第6輪）

固定種子，44人中每組選32個不同學生、各抽一個未在樣本出現的組合。6組192不同段、44個學生、全部服裝/表情；重讀同一順序的最終稿，31個抽樣鍵修訂。這是獨立文字模擬閱讀，不是正式遊戲、正式權威抽選或玩家實機。

| 組 | 種子 | 段數 | 終稿複閱 |
|---|---:|---:|---|
| 1 | 2026121801 | 32 | 多情緒交錯時仍可辨認學生狀態；兩段害羞用語不自然及背身閉眼的開心圖誤用望，均已重開圖修正。終稿未發現新增的必要修正。 |
| 2 | 2026121802 | 32 | 多位抱臂生氣描述相近但不同髮型/手勢/神情及導師反應，仍有節奏變化；修正的平靜及生氣文字不再重複同類印象。終稿可連讀。 |
| 3 | 2026121803 | 32 | 害羞集中12段，為相似感最大的一組。保留合理紅臉、後頸等共相，修正相近／冗語及難過段生硬文字。終稿仍有常見羞怯詞，但不構成A/B。 |
| 4 | 2026121804 | 32 | 平靜、驚訝和生氣交錯，修改生氣不精確的眼睛「皺」、難過用語及驚訝贅句後較順。終稿畫面指向清楚。 |
| 5 | 2026121805 | 32 | 多段平靜穿插生氣，平靜的低調笑與抱臂、叉腰情緒互異。兩段經全體修正後避開通用式笑容、情緒判斷；終稿接受自然重複。 |
| 6 | 2026121806 | 32 | 改掉開心「威嚴」、驚訝「眼睛放得」、難過「原本端正」、害羞「兩個臉頰」等不自然句。終稿前後仍保留各自圖像與不同情緒的節奏。 |

完整樣本次序、種子、服裝/表情分布、初讀問題與終稿判定收錄於 cross-student-review.json。

## 六、提交清單及裁定

只新增44個正式敘述檔、44個單人審查檔、全體審查JSON與本報告，共90檔。前四輪各人兩檔分筆入庫，後續全體修正一次原子提交。無新增分支、PR、正式功能、圖片或部署。

| 學生 | 敘述初次入庫 | 單人審查初次入庫 |
|---|---|---|
| student-001 | [a36b3fc](https://github.com/franksky1207/teacher-hell/commit/a36b3fc5f157d6f68ecf44c79ec18687c27902d7) | [37dfcf8](https://github.com/franksky1207/teacher-hell/commit/37dfcf8cb65d3c96235c9cf11d79a542f26a81c8) |
| student-002 | [f44856a](https://github.com/franksky1207/teacher-hell/commit/f44856a406194f85bb0a68ec582bd35ac247e5bc) | [6766168](https://github.com/franksky1207/teacher-hell/commit/676616839812b83098ba228f5d44b9b5f0a25f9a) |
| student-003 | [736fd54](https://github.com/franksky1207/teacher-hell/commit/736fd54d0a360c60368c847eb88d834be699eba4) | [08bd819](https://github.com/franksky1207/teacher-hell/commit/08bd819fd96632fbc81b0b35a4b9ed82ef04e980) |
| student-004 | [048e83c](https://github.com/franksky1207/teacher-hell/commit/048e83c4de91cb02dfa8bbbea89c8affacda9fd3) | [2b52de5](https://github.com/franksky1207/teacher-hell/commit/2b52de53478f434b673438f0e0cc29101b40884b) |
| student-005 | [d37b6b6](https://github.com/franksky1207/teacher-hell/commit/d37b6b636011683aa97398431202c2ca50b788f4) | [bfe614a](https://github.com/franksky1207/teacher-hell/commit/bfe614aa6ec5c13987b295d8d6612c92ae55c689) |
| student-006 | [f08554a](https://github.com/franksky1207/teacher-hell/commit/f08554a8a4a56ea5cb9aeba2c096ac9bb3a35eef) | [24d621c](https://github.com/franksky1207/teacher-hell/commit/24d621ce313cddd1639a3b3650628d338653d5fa) |
| student-007 | [b96472f](https://github.com/franksky1207/teacher-hell/commit/b96472f99b6c1f798b51ca6a2ab4c7ed7800e4ee) | [25d0398](https://github.com/franksky1207/teacher-hell/commit/25d039883d938401c20f4fe4f8412c32c503f3ba) |
| student-008 | [e3f9dcd](https://github.com/franksky1207/teacher-hell/commit/e3f9dcd63fea186b1646aa80dda4e4839921c8af) | [3153ea2](https://github.com/franksky1207/teacher-hell/commit/3153ea22f2f583d19fe125773e996f397d26f1a7) |
| student-009 | [ef52e6a](https://github.com/franksky1207/teacher-hell/commit/ef52e6a2eedb3f7436023ab4dc16797f25728920) | [21d8fa2](https://github.com/franksky1207/teacher-hell/commit/21d8fa2b3c73bd4c8f11af92b6ea2e7438ae4e46) |
| student-010 | [10deaee](https://github.com/franksky1207/teacher-hell/commit/10deaeeb490fb67e10d0a079e00fe9402d59799a) | [bb20e31](https://github.com/franksky1207/teacher-hell/commit/bb20e3130d5d5a22f5b9a60b5d7256df9272f626) |
| student-011 | [b28eff3](https://github.com/franksky1207/teacher-hell/commit/b28eff3e8a21dcadf5a783ac617cb33daeef03a9) | [df37da3](https://github.com/franksky1207/teacher-hell/commit/df37da33c9894c47a5679526618029aa3ccb85d7) |
| student-012 | [4a409ee](https://github.com/franksky1207/teacher-hell/commit/4a409ee3e565e655adfde29910bc6faa3e535f28) | [25ae0a1](https://github.com/franksky1207/teacher-hell/commit/25ae0a15617c9890236b2f2241e6cec7130621f3) |
| student-013 | [cdc31e9](https://github.com/franksky1207/teacher-hell/commit/cdc31e9f10243e9c41a8d5c640169ad6d5e000d3) | [4b1872a](https://github.com/franksky1207/teacher-hell/commit/4b1872a096630e04841e69800f75368fab23b228) |
| student-014 | [18185d7](https://github.com/franksky1207/teacher-hell/commit/18185d7da888d576180794ee435bf1d14f77a9d4) | [1bed323](https://github.com/franksky1207/teacher-hell/commit/1bed3230e075d328080c63b6414198b327767830) |
| student-015 | [fc7416f](https://github.com/franksky1207/teacher-hell/commit/fc7416f5349c4a263d11df2d4fef318da6e1c08d) | [ee78752](https://github.com/franksky1207/teacher-hell/commit/ee78752b8f203d351f44af83e8b60b99208e77b9) |
| student-016 | [7a54d11](https://github.com/franksky1207/teacher-hell/commit/7a54d111c7c8e6d0791782e5a360146c21f2625b) | [9ff83ee](https://github.com/franksky1207/teacher-hell/commit/9ff83eed90d615d137b76e9836a738dfe28c1c60) |
| student-017 | [d2a014c](https://github.com/franksky1207/teacher-hell/commit/d2a014c780eb46a2969ed88c1d61e40b2f6eac22) | [7a3724c](https://github.com/franksky1207/teacher-hell/commit/7a3724c01fa5a59be5fb082cfce719d44a35c250) |
| student-018 | [2be16c0](https://github.com/franksky1207/teacher-hell/commit/2be16c0117aa1c8cd19b98306c86824bfbdcdece) | [2b045d4](https://github.com/franksky1207/teacher-hell/commit/2b045d47b9a8916b564a83e7ce282027c182d55f) |
| student-019 | [0a2f256](https://github.com/franksky1207/teacher-hell/commit/0a2f256db3b71df07b0d076e11f1e69490ba5a8d) | [216303f](https://github.com/franksky1207/teacher-hell/commit/216303f0ce5926f75a3eac21102ea26519ecb43a) |
| student-020 | [757b5cb](https://github.com/franksky1207/teacher-hell/commit/757b5cb6e73b27bba85bc7f4ed4c6c8e1c1c9cfa) | [7a05ac3](https://github.com/franksky1207/teacher-hell/commit/7a05ac3d54c5a3b9aee16517c3fc492e40c82d38) |
| student-021 | [3461338](https://github.com/franksky1207/teacher-hell/commit/346133858c751dde71b014ebc8bfb4fca9b5c52e) | [77895bf](https://github.com/franksky1207/teacher-hell/commit/77895bfcf2deb22152bd6c966c558e88725cb497) |
| student-022 | [5f79da1](https://github.com/franksky1207/teacher-hell/commit/5f79da1758198603ddcbb57f34e0591833d69787) | [b314127](https://github.com/franksky1207/teacher-hell/commit/b314127b5eaced9c619aae02ac3ce9ae6659a45d) |
| student-023 | [6816313](https://github.com/franksky1207/teacher-hell/commit/68163131849359470a487c20583ce98f73d57f0c) | [cb7026b](https://github.com/franksky1207/teacher-hell/commit/cb7026b709ddde459d1fefc0b77d190b152259e3) |
| student-024 | [0920da1](https://github.com/franksky1207/teacher-hell/commit/0920da124bc5cdda409d40d258ddde7fd5b571dd) | [ba2e5df](https://github.com/franksky1207/teacher-hell/commit/ba2e5dfb107db4140201fe56e6545250c29a61b7) |
| student-025 | [5f13f64](https://github.com/franksky1207/teacher-hell/commit/5f13f64c9b80d250b1952bc9fc26c230bedfe43d) | [47c0857](https://github.com/franksky1207/teacher-hell/commit/47c08578f9dac93ee5a208eb6f2b86d8affb5fb7) |
| student-026 | [a0d57d5](https://github.com/franksky1207/teacher-hell/commit/a0d57d56d93213b1baa72da0528536e419ab201f) | [cb68897](https://github.com/franksky1207/teacher-hell/commit/cb68897e4dd136386b94fe7a4de86ec502403ccf) |
| student-027 | [9eb07a4](https://github.com/franksky1207/teacher-hell/commit/9eb07a49db68366aec381730cbf27041e20e4234) | [576921b](https://github.com/franksky1207/teacher-hell/commit/576921be79f248fae8d573c0de7c953a75da0b64) |
| student-028 | [dfb4387](https://github.com/franksky1207/teacher-hell/commit/dfb4387b6dd83c12933c48743ac02c4c38c915eb) | [30e70d5](https://github.com/franksky1207/teacher-hell/commit/30e70d56c3e530701995dac2253cf05df7b6cdd6) |
| student-029 | [8ed17b9](https://github.com/franksky1207/teacher-hell/commit/8ed17b9817af0678b83dd677bfd7178eb1dd2a7a) | [d93bb0b](https://github.com/franksky1207/teacher-hell/commit/d93bb0b934f1f6445b6a6fae06670975535031c9) |
| student-030 | [d428063](https://github.com/franksky1207/teacher-hell/commit/d42806312e2d8ab4d375f3742c49114b57881aad) | [1baa955](https://github.com/franksky1207/teacher-hell/commit/1baa95524e981f5c5d98e960a856832b2f49e352) |
| student-031 | [a28201c](https://github.com/franksky1207/teacher-hell/commit/a28201caa82566c91325f46830a641bbc96b9e4f) | [ac71142](https://github.com/franksky1207/teacher-hell/commit/ac711425f48b232a63fc6edfb3607e937ee09439) |
| student-032 | [6238351](https://github.com/franksky1207/teacher-hell/commit/62383514dd283e69b69d2774f209ecdd36ced78f) | [ef3c838](https://github.com/franksky1207/teacher-hell/commit/ef3c83880bf49589eef7664b9a9f35403481b8de) |
| student-033 | [f877d24](https://github.com/franksky1207/teacher-hell/commit/f877d2446ff7eda9b37d50cdd36f41c0cd2144e2) | [78f20fa](https://github.com/franksky1207/teacher-hell/commit/78f20fa17dbb33deedfcee98c31a017922f04365) |
| student-034 | [356d87d](https://github.com/franksky1207/teacher-hell/commit/356d87d4a6d8ebe3c75fea35035a2c9624bf3e5d) | [ad99a55](https://github.com/franksky1207/teacher-hell/commit/ad99a552a73a76580327be0d94a4307d6edbccf8) |
| student-035 | [c28163f](https://github.com/franksky1207/teacher-hell/commit/c28163f239cbafcc61fe453cb5dfb40b5aa27207) | [d6a1092](https://github.com/franksky1207/teacher-hell/commit/d6a10925962e3b2927dd10eba12bbeee777e95cd) |
| student-036 | [0919729](https://github.com/franksky1207/teacher-hell/commit/09197296f42f910edc34a18db62a58110263e098) | [1206821](https://github.com/franksky1207/teacher-hell/commit/12068219cb2e513a8ee6300dc6fba17449cc11cf) |
| student-037 | [bf79efc](https://github.com/franksky1207/teacher-hell/commit/bf79efc28892f24b69fe62d950ffbd00790166f3) | [999cb14](https://github.com/franksky1207/teacher-hell/commit/999cb140b96301050e20b0e0d4174a8e3ceef37a) |
| student-038 | [409b128](https://github.com/franksky1207/teacher-hell/commit/409b12864c89209af47f2601b2b46768527a5db0) | [baea9e3](https://github.com/franksky1207/teacher-hell/commit/baea9e3e71a52952196bfb53bc8a0340d5fe9545) |
| student-039 | [d32cee3](https://github.com/franksky1207/teacher-hell/commit/d32cee3f96677856e16e2774c536631f0aac66eb) | [7af57d0](https://github.com/franksky1207/teacher-hell/commit/7af57d0671af2c7a0d2bd6f654dbe9e4db8cd6b9) |
| student-040 | [440b2a4](https://github.com/franksky1207/teacher-hell/commit/440b2a4bb409f2501c892bea34542ce5d3cab250) | [98c0d95](https://github.com/franksky1207/teacher-hell/commit/98c0d95b5e7319a11a8bc268fda24e078347ab19) |
| student-041 | [3b5e07d](https://github.com/franksky1207/teacher-hell/commit/3b5e07d449c5390abaf7cf2d84c7e035fab81e9f) | [301f589](https://github.com/franksky1207/teacher-hell/commit/301f5891445ebdaffe07250cd6a5dbef14bbe949) |
| student-042 | [5133e56](https://github.com/franksky1207/teacher-hell/commit/5133e565b7f61dc7a504f1582a10dd4acd71ec6a) | [1f43f15](https://github.com/franksky1207/teacher-hell/commit/1f43f1527cb54939d6a39c81d004cfd7eac2094a) |
| student-043 | [acae079](https://github.com/franksky1207/teacher-hell/commit/acae079208a6a6750637f9a4cc9b9b3eddbc4bb0) | [15ab066](https://github.com/franksky1207/teacher-hell/commit/15ab066273da8afe43060c8d6e3f7d4538696d93) |
| student-044 | [21da6fa](https://github.com/franksky1207/teacher-hell/commit/21da6fa8b496f3d1dbc0005058fd97abc7644825) | [5c023b6](https://github.com/franksky1207/teacher-hell/commit/5c023b62f7bcf8c6051230d9afad0444f2ae810b) |

- 全量修正：[178f1de](https://github.com/franksky1207/teacher-hell/commit/178f1de9ba0a5ea9aade8e27798d00402127c235)。
- 全體審查資料：[fda60c8](https://github.com/franksky1207/teacher-hell/commit/fda60c8cb2fb2b1b8805b6bfcec66a95ac3d80e8)。

**最終裁定：六輪內容審查通過，44人／1,056段完整。** 本輪限於文字品質，不聲稱每位真人玩家閱讀感受一致，不保證全無合理重複。遊戲接線、存檔、日界觸發、正式AVG排版與裝置實測不在此輪授權，尚未施工或驗收，更未發布。
