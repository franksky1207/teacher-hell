# 誰可以拿最後一把傘

## 1｜故事基本資料

| 欄位鍵 | 填寫值 |
| --- | --- |
| `story_id`｜正式故事ID | G0006 |
| `seed_id`｜種子ID | S0016 |
| `event_type`｜事件類型 | G |
| `tags`｜T/G共用11類多標籤 | G02、G09 |
| `required_window`｜必要合法日期／活動窗口 | 無 |
| `quota_date`｜配額歸屬日 | 無 |
| `required_conditions`｜人物／知情／日型條件 | 正常上課日可合法離校時，優先處理現場安全及雙方自願；不限定學期與年級，須為本班合法G上課日，排除考試及固定活動日。 |
| `music`｜事件配樂 | school |

## 2｜四欄創意摘要

| 固定欄位 | 故事摘要 |
| --- | --- |
| 事件起因 | 普通放學時轉雨，最後一把借用傘被負責清點的學生留給排在後面、須步行到公車站的同學；先來借的人已寫完登記。 |
| 核心衝突 | 遵守先來先借便於預期，先給路途暴露較長的人更合乎當下安全，但學生無權擅改規則。 |
| 導師困境 | 導師須處理當下等候與到站安全，同時在維持順序、協調共走一段及取得雙方同意讓位間衡量。 |
| 故事獨特性 | 單一可借物的優先順序同時牽涉登記承諾和離校路段。 |

## 3｜四碼種子及角色槽位

- **本篇四碼**：1-1／2-4／9-4／10-3
- **常駐數值角色槽位**：

| 槽位鍵 | 人物資格／類別 | 必要在籍、關係、職權與知情限制 | 參與四碼抽選／合法結算 |
| --- | --- | --- | --- |
| student_a | 當前合法在籍本班學生 | 現任本班學生負責借傘清點，可看登記與詢問實際路線；同學僅說明自身回家安排 | 本人完整持有本篇四碼；僅按本篇實際知情及參與承接，階段二另判斷結算 |

- **無數值情境角色**：其餘本篇出場者僅依當場身分與知情發言，不建立人物ID、持碼或跨篇紀錄；不以其數值填補主槽位。
- **四碼的必要因果用途**：

| 種子碼 | 合法持有者槽位 | 如何參與起因／衝突／人物反應／結果 |
| --- | --- | --- |
| 1-1 | student_a | 清點者主動留下處理自己負責的借還 |
| 2-4 | student_a | 備傘真的派上用場讓他忍不住高興 |
| 9-4 | student_a | 將濕滑路面及步行距離納入安全判斷 |
| 10-3 | student_a | 願在雙方同意時讓原先的優先主張改成共行 |

## 4｜玩家可見開場與四個行動

```avg
{
  "opening": {
    "P01": {
      "speaker": null,
      "presentation": "narration",
      "scene": "school:gate",
      "enter": [
        "student_a",
        "context_first"
      ],
      "expression": {
        "student_a": "happy",
        "context_first": "calm"
      }
    },
    "P02": {
      "speaker": "student_a",
      "presentation": "dialogue",
      "expression": {
        "student_a": "happy"
      }
    },
    "P03": {
      "speaker": null,
      "presentation": "narration"
    },
    "P04": {
      "speaker": "context_first",
      "presentation": "dialogue",
      "expression": {
        "context_first": "surprised"
      }
    },
    "P05": {
      "speaker": null,
      "presentation": "narration",
      "expression": {
        "student_a": "embarrassed"
      }
    },
    "P06": {
      "speaker": "student_a",
      "presentation": "dialogue",
      "expression": {
        "student_a": "embarrassed"
      }
    },
    "P07": {
      "speaker": null,
      "presentation": "narration"
    },
    "P08": {
      "speaker": null,
      "presentation": "narration"
    },
    "P09": {
      "speaker": "student_a",
      "presentation": "dialogue",
      "expression": {
        "student_a": "embarrassed"
      }
    },
    "P10": {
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
          "text": "先登記的同學坐到遮雨的等候處，拿手機確認接送；清點的學生把傘遞出去，又想在本子上把先來者的名字劃掉。你按住筆，請他留下讓位的註記。"
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "surprised"
          },
          "text": "「所以不是我說他比較需要就算喔？」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "他問。已經答應讓傘的人抬頭說，今天可以，不代表以後都要讓。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "embarrassed"
          },
          "text": "清點者有點窘，照著寫下來，送另一人離開屋簷前還提醒轉角地板滑。雨裡少了一個等候的人，登記本上則多了一段原先沒想到要寫的話。"
        }
      ]
    },
    "R2": {
      "pages": [
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你的折疊傘打開時，清點的學生眼睛亮了一下："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "happy"
          },
          "text": "「原來還有！」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "兩個人各拿一把，終於不用盯著同一本登記簿。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "他替你的傘另外夾了一張歸還紙，怕隔天混進公用傘桶，又問你怎麼回去。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你指指屋簷，說得多等一會兒。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "calm"
          },
          "text": "他原本高興的臉收了些，伸手把傘桶裡的水倒乾淨，陪你把借還記完才走。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "exit": [
            "student_a",
            "context_first"
          ],
          "text": "輪到你離開時雨還沒停，背包側袋空著，最後那點躲雨的位置倒是很寬。"
        }
      ]
    },
    "R3": {
      "pages": [
        {
          "speaker": null,
          "presentation": "narration",
          "text": "兩人答應共借後，清點的學生急著把一個名字接到另一個後面，先來者卻指著路線說："
        },
        {
          "speaker": "context_first",
          "presentation": "dialogue",
          "expression": {
            "context_first": "calm"
          },
          "text": "「我只到那個轉角，不陪他到車站。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你們把分開後的接送與持傘安排再對了一遍，才讓他們出發。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "傘面撐開，兩個人嫌對方站太外面，調了半天才走出屋簷。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "exit": [
            "context_first"
          ],
          "expression": {
            "student_a": "happy"
          },
          "text": "清點者看著背影笑出來，又低頭把原本寫的「一起到站」劃掉。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "expression": {
            "student_a": "calm"
          },
          "text": "他還是覺得走遠的比較需要傘，這次卻肯把自己想好的路線改成兩人真的答應的那段。"
        }
      ]
    },
    "R4": {
      "pages": [
        {
          "speaker": null,
          "presentation": "narration",
          "text": "先來者拿回傘，說了聲謝謝就走了。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "exit": [
            "context_first"
          ],
          "expression": {
            "student_a": "angry"
          },
          "text": "清點的學生把登記本合得很大聲："
        },
        {
          "speaker": "student_a",
          "presentation": "dialogue",
          "expression": {
            "student_a": "sad"
          },
          "text": "「我只是想幫他。」"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "你說你知道，沒有叫他再道歉給你看，陪後位者坐回遮雨處等候。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "學生站在旁邊一會兒，問清還有沒有需要清點的，聽到沒有才背起書包。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "exit": [
            "student_a"
          ],
          "text": "你取消原本的離校時間，等到接送到場、交接確認，才收起那兩張椅子。"
        },
        {
          "speaker": null,
          "presentation": "narration",
          "text": "雨仍細細地下，你袋裡的備傘沒有借出去，那句好意卻還留在空掉的走廊裡。"
        }
      ]
    }
  },
  "visualActors": {
    "context_first": {
      "kind": "student",
      "label": "先來者",
      "source": {
        "section": "R3",
        "text": "先來者卻指著路線說："
      }
    }
  }
}
```

### 開場
- **P01｜旁白**：雨一下，清點借傘的學生笑著舉起最後一把：
- **P02｜旁白**：「還好有留！」
- **P03｜旁白**：先來的人把登記本轉過來：
- **P04｜旁白**：「這格是我寫的耶。」
- **P05｜旁白**：他笑不出來了，指著後面的同學：
- **P06｜旁白**：「他要走到公車站，你有人接啊。」
- **P07｜旁白**：先來的說車還沒到，兩人都停在屋簷下。你和值勤老師問清回家的路、誰能等多久，沒讓人先衝進雨裡；你摸了摸背包側袋，裡頭還有一把自己的折疊備傘。
- **P08｜旁白**：清點的學生搓著傘柄，試探著問：
- **P09｜旁白**：「一起走呢？他們有一段不是同路？」
- **P10｜旁白**：登記本還攤在你手上。

### 四個最終教師選項

| 選項ID | 玩家可見短句 | emotional | 教師已完成的客觀行動 | 優點及代價（不顯示玩家） |
| --- | --- | --- | --- | --- |
| A | 先問登記者願不願意讓傘，也安排好他在哪裡等車。 | false | 導師已徵得先登記者同意讓位，另確認其遮雨等候安排。 | 可優先照顧長路線，但讓位不能視為義務。 |
| B | 拿出自己的備傘借其中一人，說好怎麼還。 | false | 導師已提供自己合用的備傘給其中一人，並記下歸還方式。 | 解決短缺，但自己返程不便。 |
| C | 問兩人願不願意一起走安全的同路段，答應了再登記共借。 | false | 導師已詢問雙方共走安全路段的意願，同意後完成共同借用登記。 | 兼顧兩人，但路線與傘面有限。 |
| D | 「我也差點想先給走遠的。」向先來者道歉把順位還他，自己留下陪另一人等車或雨停。 | true | 導師已坦言自己差點偏心、向先來者道歉並恢復其順位，同時親自留校陪後位者安全等到接送或雨歇。 | 承認偏心且守住兩人安全，但清點者失落且導師得延後離校。 |

## 5｜四個固定結果、結算與因果（隔離研究稿，未正式核准）

### R1｜借出去的不是順位
- **對應選項**：A
- **玩家可見結果**：等車的同學把手機螢幕轉給你看，車還要一會兒。他自己坐進屋簷裡，把傘讓給要走到站牌的人。清點的同學剛要把先來的名字劃掉，那人就把手伸過來壓住本子：「我今天可以等，你明天不要照這個排。」你陪著把兩個人的安排分開補註在本子上，又確認他坐著看得到接送的車。清點的同學原本想把這欄寫成「走遠的先」，想了一下，改在旁邊寫「本人同意」，再提醒已借到傘的人下階梯別踩白線。你回辦公室時，桌上那口茶早已涼了；翻到那一本，至少不用再猜哪一格被誰擦過。
- **客觀後果**：先登記者本人同意讓位並在已安排的屋簷下等車；長路線者用傘離開。修正登記，但沒有更動一般順位；導師多花一輪核對時間。
- **合法底層增減**：teacher:9-4:+1; student_a:1-1:+1; student_a:9-4:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2，1，-1，0

### R2｜藍色的扣環
- **對應選項**：B
- **玩家可見結果**：兩個人各撐一把走了，清點的同學把公傘那欄打勾，正要把你的名字一起抄上去，又停下來說：「這把有藍扣環，不能丟回傘桶。」他把約好的歸還位置另寫一張紙，自己留下來把滴水的地磚擦乾。你打開背包時，側袋空了，原本約好一起走的同事已經先走。等雨細一點，你把批到一半的作業翻出來；翻了三本才發現剛剛都看的是同一頁。清點的同學離開前把抹布擰乾，對著備忘紙笑了一下：「我明天會認得是你的。」
- **客觀後果**：公傘、私傘已各自借出且歸還方式照約保留，未混回公傘桶。清點者主動收尾，導師錯過原同行返程，等待時注意力下降。
- **合法底層增減**：teacher:1-1:+1; student_a:1-1:+1; student_a:2-4:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2，0，-1，1

### R3｜兩個人走到同一條白線
- **對應選項**：C
- **玩家可見結果**：兩人都答應，名字也都登好了。到第一個轉角前，清點的同學指著路線圖上自己畫得太長的箭頭：「我以為你們會走到站。」先來的同學搖頭，說只一起走到騎樓白線。你跟他一起再問一遍分開後誰拿傘、誰在屋簷下等接送，他才把箭頭擦短，又提醒兩人過斜坡慢一點。兩人一人抓著傘柄，另一人靠攏一點才下階梯，沒有跟他原本想的一樣一路走。繞了一圈才出發，你耽誤了原來的收拾時間，但沒再追出屋簷重問一次。
- **客觀後果**：已雙方同意並登記共借；僅走確認安全的共同段，分開後持傘及遮蔽接送已確認。清點者修正原來走到站的想定並主動確認安全。
- **合法底層增減**：teacher:9-4:+1; student_a:1-1:+1; student_a:9-4:+1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-1，-1，-1，1

### R4｜椅子不用收那麼早
- **對應選項**：D
- **玩家可見結果**：先來的同學把傘接過去，你對他道歉，沒改那格順位。清點的同學把椅子推過來，動作有點重：「我只是想讓走遠的人別淋到。」你說你知道，但先登記的人不必替大家讓。他沒有回你，只把另一張椅子往屋簷裡挪，問後位者這樣會不會被雨打到。你陪那人等到接送真的來了才離開，沒把他交給學生。清點的同學早先就背包走了。離開前，他問你：「有兩個人都在等，下次可以先多搬一張椅子嗎？」
- **客觀後果**：道歉並恢復原順位，先來者持傘離開。導師親自陪至安全接送；清點者不滿尚未完全消失，但轉為改善等候條件，不再試圖替同學改順位。
- **合法底層增減**：teacher:1-1:+1; student_a:9-4:+1; student_a:2-4:-1
- **玩家四狀態**（精神、熱忱、情緒、掌控）：-2，-1，0，1

---

**研究結算欄說明**：四狀態為 58 庫的比較探針，不代表全數通過語意或逐欄均衡；逐篇異議、來源指紋及精確搜尋見本目錄報告。未修改正式 Evidence。

**R1 底層因果**

- teacher 9-4 +1：檢查遮雨等候位置實際可看接送車
- student_a 1-1 +1：自己留下正確的本人同意註記，避免以一般規則交接
- student_a 9-4 +1：提醒避開濕階梯白線

**R2 底層因果**

- teacher 1-1 +1：履行承諾借傘，自己延後離校
- student_a 1-1 +1：自留擦乾地磚與分類備忘紙
- student_a 2-4 +1：認出扣環、對備忘紙笑，借傘卡關解除讓本人愉快

**R3 底層因果**

- teacher 9-4 +1：分開後仍核對遮蔽與接送，沒有採整段硬共走
- student_a 1-1 +1：另追問分開後持傘與接送，親自修正其負責的借還登記
- student_a 9-4 +1：另外核驗分開後等候遮蔽並提醒斜坡

**R4 底層因果**

- teacher 1-1 +1：親自履行等候至安全接送，不轉嫁學生
- student_a 9-4 +1：另將椅子移到不被雨打的位置並詢問
- student_a 2-4 -1：明確不滿且推椅動作重，幫忙不等同已心情轉好

