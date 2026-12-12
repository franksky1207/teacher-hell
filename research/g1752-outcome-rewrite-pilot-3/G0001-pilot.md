# 黑板右下角的星星

## 1｜故事基本資料

| 欄位鍵 | 填寫值 |
| --- | --- |
| `story_id`｜正式故事ID | G0001 |
| `seed_id`｜種子ID | S0002 |
| `event_type`｜事件類型 | G |
| `tags`｜T/G共用11類多標籤 | G02、G03 |
| `required_window`｜必要合法日期／活動窗口 | 無 |
| `quota_date`｜配額歸屬日 | 無 |
| `required_conditions`｜人物／知情／日型條件 | 普通上課日課間，僅涉及班級可調整的校內置物範圍，尚未移動同學私人物品；不限定學期與年級，須為本班合法G上課日，排除考試及固定活動日。 |
| `music`｜事件配樂 | school |

## 2｜四欄創意摘要

| 固定欄位 | 故事摘要 |
| --- | --- |
| 事件起因 | 同學把提議寫在黑板一角，約定畫星星代表已讀。睡眼惺忪的值日生跟著畫了一顆，隔節才發現有人把星數報給導師，說全班同意更換共用置物區。 |
| 核心衝突 | 發起者已按星數準備挪物，部分畫星的人只承認看過公告；若全數作廢，願意表態的人也得重來。 |
| 導師困境 | 導師需決定先凍結移動、單獨重問有爭議的表態，或在無異議的小範圍先試行；都要交代原紀錄還能證明什麼。 |
| 故事獨特性 | 讀過通知被誤作授權，選擇在於如何補足同意及如何使用既有紀錄。 |

## 3｜四碼種子及角色槽位

- **本篇四碼**：2-3／4-4／6-2／10-2
- **常駐數值角色槽位**：

| 槽位鍵 | 人物資格／類別 | 必要在籍、關係、職權與知情限制 | 參與四碼抽選／合法結算 |
| --- | --- | --- | --- |
| student_a | 當前合法在籍本班學生 | 現任本班值日生，看得到公開星記及置物規劃，無權替其他人表示同意；發起同學僅能說明自己如何讀取星數 | 本人完整持有本篇四碼；僅按本篇實際知情及參與承接，階段二另判斷結算 |

- **無數值情境角色**：其餘本篇出場者僅依當場身分與知情發言，不建立人物ID、持碼或跨篇紀錄；不以其數值填補主槽位。
- **四碼的必要因果用途**：

| 種子碼 | 合法持有者槽位 | 如何參與起因／衝突／人物反應／結果 |
| --- | --- | --- |
| 2-3 | student_a | 值日生疲勞時沒追問星星怎麼計 |
| 4-4 | student_a | 重視同伴對自己有參與的認可而不願擦掉星記 |
| 6-2 | student_a | 跟著前面同學的做法畫星 |
| 10-2 | student_a | 搬動前追問導師何時釐清星數的效力 |

## 4｜玩家可見開場與四個行動

```avg
{
  "opening": {
    "P01": {
      "speaker": "context_proposer",
      "presentation": "dialogue",
      "expression": {
        "context_proposer": "happy",
        "student_a": "calm"
      },
      "enter": [
        "student_a",
        "context_proposer"
      ],
      "scene": "school:classroom"
    },
    "P02": {
      "speaker": null,
      "presentation": "narration",
      "expression": {
        "student_a": "calm"
      }
    },
    "P03": {
      "speaker": "student_a",
      "presentation": "dialogue",
      "expression": {
        "student_a": "surprised"
      }
    },
    "P04": {
      "speaker": null,
      "presentation": "narration",
      "expression": {
        "student_a": "embarrassed"
      }
    },
    "P05": {
      "speaker": "student_a",
      "presentation": "dialogue",
      "expression": {
        "student_a": "embarrassed"
      }
    },
    "P06": {
      "speaker": null,
      "presentation": "narration",
      "expression": {
        "context_proposer": "calm",
        "student_a": "surprised"
      }
    },
    "P07": {
      "speaker": "student_a",
      "presentation": "dialogue",
      "expression": {
        "student_a": "surprised"
      }
    },
    "P08": {
      "speaker": null,
      "presentation": "narration"
    }
  },
  "results": {
    "R1": {
      "pages": [
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "context_proposer": "sad",
            "student_a": "calm"
          },
          "text": "空箱一排開，原本喊著要搬的同學先皺眉："
        },
        {
          "speaker": "context_proposer",
          "presentation": "dialogue",
          "expression": {
            "context_proposer": "sad"
          },
          "text": "「這樣我的袋子會卡住。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "值日生蹲下，把箱子轉了半圈，旁邊又有人說那會擋到下面的人。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你們試了兩次，上課鐘就響了。拿紙箱的同學不甘願地把箱子疊回去，留下其中一個歪歪的壓痕當記號。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "值日生臨走前指著黑板："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "calm"
          },
          "text": "「我的星星還是只算看過喔。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "這次沒人笑他。你答應下次從剛才卡住的位置談起，櫃裡的東西仍照原樣。"
        }
      ]
    },
    "R2": {
      "pages": [
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "context_proposer": "surprised"
          },
          "text": "你畫完第二張配置，發起的同學指著第一張說："
        },
        {
          "speaker": "context_proposer",
          "presentation": "dialogue",
          "expression": {
            "context_proposer": "surprised"
          },
          "text": "「那就是現在這樣啊，也要投？」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "calm"
          },
          "text": "他原以為只等一句可以，現在得重新準備說明。值日生倒拿起尺，發現新圖少算一個放水壺的空位，請你補上。有人想先畫星，他把粉筆盒蓋住："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "calm"
          },
          "text": "「班會再投，這裡又不是票箱。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你留下兩圖和班會時間，擦掉旁邊自己還沒抄完的提醒。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "發起者把紙箱帶走，經過講台時低聲問你，到時能不能先讓他把話講完。"
        }
      ]
    },
    "R3": {
      "pages": [
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "surprised"
          },
          "text": "「所以如果我沒講，你也會答應？」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "context_proposer": "angry"
          },
          "text": "值日生睜大眼，你只能點頭。抱紙箱的同學把箱子往桌上一放："
        },
        {
          "speaker": "context_proposer",
          "presentation": "dialogue",
          "expression": {
            "context_proposer": "angry"
          },
          "text": "「那我剛才數半天是在忙什麼。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你接下這句，重說今天不搬，星星只能證明看過。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "exit": [
            "context_proposer"
          ],
          "expression": {
            "student_a": "embarrassed"
          },
          "text": "值日生沒有替你圓場，等對方走開才小聲說："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "embarrassed"
          },
          "text": "「下次你先看完再講啦。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "calm"
          },
          "text": "他把自己的星星描深，旁邊加上「已讀」，又問你之後到底要怎麼問。你站在黑板前重新約好確認時間，這回他拿出聯絡簿記下來。"
        }
      ]
    },
    "R4": {
      "pages": [
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "calm"
          },
          "text": "核對到最後一格，兩個使用者願意換，另一個搖頭。值日生把那格前的箱子拉回來："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "calm"
          },
          "text": "「這個不行，他說不要。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "發起者伸手要幫忙整理，又被他擋住："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "angry"
          },
          "text": "「先別碰。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "後排同學喊，櫃子大家都會經過，怎麼只問放東西的人。你說這次只確認物品能不能搬，走道的意見還沒問。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "calm"
          },
          "text": "原先同意的兩人也停下來，看著箱子不知道先搬哪裡。你把同意範圍記好，沒有把這張局部名單拿來宣布全班通過。"
        }
      ]
    }
  },
  "visualActors": {
    "context_proposer": {
      "kind": "student",
      "label": "發起者",
      "source": {
        "section": "R2",
        "text": "發起者把紙箱帶走，經過講台時低聲問你，到時能不能先讓他把話講完。"
      }
    }
  }
}
```

### 開場
- **P01｜旁白**：「老師，三十幾顆了，可以搬了吧？」
- **P02｜旁白**：同學抱著空紙箱站在置物櫃前。值日生打了個呵欠，忽然舉手：
- **P03｜旁白**：「我以為看過就畫。我沒有說好。」
- **P04｜旁白**：旁邊有人笑他睡醒才反悔，他的手僵在半空。
- **P05｜旁白**：「可是不要擦掉，我真的有看。」
- **P06｜旁白**：你請拿紙箱的同學先放下，櫃裡的東西都還沒動。值日生望著黑板，又看看快到下節的鐘：
- **P07｜旁白**：「那要問到什麼時候？他們下節又要搬了。」
- **P08｜旁白**：抱紙箱的人沒鬆手，等著你答覆。

### 四個最終教師選項

| 選項ID | 玩家可見短句 | emotional | 教師已完成的客觀行動 | 優點及代價（不顯示玩家） |
| --- | --- | --- | --- | --- |
| A | 用空紙箱排給大家看，先不搬東西，也不算票。 | false | 導師已用空紙箱示範新配置，不搬物也不計星數。 | 具體可看，但占用課間且尚無決定。 |
| B | 把兩種擺法畫出來，留到班會分別投票。 | false | 導師已把兩個配置畫成圖，約班會逐案表決。 | 全班能比較，但準備成本高。 |
| C | 坦白自己剛剛差點也把星星當成贊成，今天先不准任何人動手。 | true | 導師已坦言自己差點也把星記誤認成贊成，當場明確擋下這次搬動。 | 卸下裝懂的壓力，但學生看見教師也差點誤判。 |
| D | 只問會被搬到東西的人，沒答應的先不動。 | false | 導師已只核對受影響櫃位的使用者，未同意處不動。 | 縮小程序，但可能被認為忽略全班意見。 |

## 5｜四個固定結果、結算與因果（隔離研究稿，未正式核准）

### R1｜先看袋子怎麼拿
- **對應選項**：A
- **玩家可見結果**：紙箱剛推到櫃角，有人提著袋子側身一試，提把立刻勾住。值日生要旁邊的人別急著喊可以，自己又蹲下來拉了一次。「站著看還真的看不出來。」他把同學遞來的粉筆擱回去，問你能不能直接在空箱上記哪裡會卡，不要再在星星旁邊補一筆。你陪他換了兩次方向，直到上課鐘響。你站起來才發現腿有點麻。下一節的講義還沒分，只好抱著整疊往門口走。先前笑他的人拿著自己的袋子過來，低聲問：「等一下可以借一下那個箱子嗎？我想試我的。」「所以你也算同意了齁？」他又問。值日生把箱子往那邊挪：「借你試，不是說我同意。」
- **客觀後果**：試擺完成，位置標在空箱上；沒有移物、也不計票。值日生帶同學親試並堅持分開記錄；導師課間用完，講義來不及預先分好。
- **合法底層增減**：teacher:2-3:+1; student_a:6-2:-1; student_a:4-4:-1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2，1，-1，0

### R2｜先別把兩案算成一案
- **對應選項**：B
- **玩家可見結果**：兩張圖留在黑板上，發起的同學用指節敲敲圖上的水壺架：「那如果我想要下面這樣，上面不要呢？」原先說好會幫忙說明的人看了看，說自己只支持移上層，不替整張圖背書。到班會，大家照原約定逐案投，值日生卻先問你兩案如果都過，到底哪一案算數，什麼時候會再說。兩案牽涉同一段櫃面，你看著兩次都過半的票，只能把原本留給下一件事的時間拿來對兩案共用的地方。下課前，你把票數各自留下，沒有宣布搬法。發起的同學把本來只寫半頁的說明攤回桌上，說下次得分上下層講。值日生在自己抄的意見紙上把「大家都贊成」劃掉，補寫他贊成的是哪一案。
- **客觀後果**：兩案確實畫出並按約逐案表決；兩案都過半時牴觸同一段櫃面，不能直接執行，原排的下一項議程未處理。票數未作假、沒有移物。
- **合法底層增減**：teacher:2-3:+1; student_a:6-2:-1; student_a:10-2:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-1，1，-1，-1

### R3｜粉筆放回去
- **對應選項**：C
- **玩家可見結果**：「所以你剛才是真的差點答應？」值日生沒替你壓低聲音。你點頭，請抱箱子的同學把箱子放回來，今天不搬。他用腳尖把箱子推到櫃邊：「那下次不要叫我幫你拿。」你一時不知道該回哪句。值日生把自己那顆星旁邊寫上「看過」，又把粉筆放回盒裡，不替任何同學代寫。你本來還想立刻排下一次確認，話到嘴邊停住，把那張暫排的紙翻過來，告訴他們等有空的班務時間再通知。值日生追了一句：「那到時候會跟我們說一聲吧？」回座位時，你翻完講義，這回沒有再分心想剛才那句要怎麼圓。
- **客觀後果**：已坦白、已叫停、無人搬物；學生拒絕下次代拿箱子，後續沒有定下重啟時點。導師不再當場補救，卸下必須立刻自圓其說的負擔，仍須擇期通知。
- **合法底層增減**：teacher:4-4:-1; student_a:6-2:-1; student_a:10-2:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：1，-1，-1，-1

### R4｜名字底下那一格
- **對應選項**：D
- **玩家可見結果**：你照櫃位逐個問完，有人答應，有人說不行。有人催你把答應的人都算一票，值日生本來要照著寫在同一欄，筆停了一下，改在每個名字底下寫同意的是哪一格。下課後，後排同學拿自己的書包從櫃前走過一次，請你不要以為只要問東西的主人就夠了。另一個同學正站在櫃前拿東西，他得停下來等人讓開。「這張只算物品，走道另外記。」你抽出原本打算收起來的紙。值日生把不同意的那一格圈住，等原主人自己來拿，沒替他改口。走前又回頭問你：「走道那張，下次要去哪裡看？」
- **客觀後果**：保留逐格核對及未同意處不動。值日生只逐項記錄、拒絕代答；走道確有獨立疑慮，導師追加處理，不把局部同意當全案。
- **合法底層增減**：teacher:6-2:-1; student_a:6-2:-1; student_a:10-2:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-1，-1，-1，1

---

**研究結算欄說明**：四狀態為 58 庫的比較探針，不代表全數通過語意或逐欄均衡；逐篇異議、來源指紋及精確搜尋見本目錄報告。未修改正式 Evidence。

**R1 底層因果**

- teacher 2-3 +1：兩次蹲試後腿麻，且課前準備被擠掉，疲憊有本人證據
- student_a 6-2 -1：拒把結果再記於星旁，自己操作
- student_a 4-4 -1：不靠同伴同意，自選用箱子記卡點

**R2 底層因果**

- teacher 2-3 +1：班會額外對圖、原議程未處理，新增即時負擔
- student_a 6-2 -1：把集體說法劃掉並確認個別選項
- student_a 10-2 +1：在班會投票前率先追問導師如何銜接兩個結果

**R3 底層因果**

- teacher 4-4 -1：公開坦承後停止急於替自己辯解並回到講義
- student_a 6-2 -1：保留本人認定的已讀而不代同儕寫
- student_a 10-2 +1：當場追問何時會告知後續，沒有把未定時點寫成已確定

**R4 底層因果**

- teacher 6-2 -1：未把幾位同意換算為全班同意
- student_a 6-2 -1：拒依同儕想法把不同範圍混成一欄
- student_a 10-2 +1：另詢問導師後續在哪裡公布走道討論，非代替同學表決

