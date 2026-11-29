#!/usr/bin/env node
// Specific, reviewer-readable corrections after the G0001-G0144 numeric-only audit.
// Never regenerate a numeric delta, change any choice or change any direct player state.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {validateG1752Stage2Story,confirmStage2Passed} from './g1752-stage2.js';
const cases={
 G0007:{
  'R4:teacher_a:4-4':'任課同事已按自己時間限制離開，僅以訊息確認導師接妥，而未因維持「可靠同事」形象再次折返延留；對外在認同的依賴傾向因這次明確守界略降。'
 },
 G0030:{
  'R3:teacher:4-1':'導師主動私下核對學生各科待辦，找出一項尚未到期的任務並協助排出今晚真正必要部分，面對學習改善問題的成就投入略增；不表示其他科已減量。'
 },
 G0080:{
  'R1:teacher:6-4':'導師面對學生受起鬨影響、不敢繼續錄音的困境，主動提出不必公開的多種祝福替代方式並讓學生自行試錄，而非迴避難題，衝突迴避傾向略降。',
  'R2:teacher:6-4':'導師確實停下待辦陪坐五分鐘，聽完父親生日帶來的壓力，並直接確認學生有權決定不錄，不藉勸錄或逃開話題迴避困難對話。',
  'R4:teacher:6-4':'導師主動向校內管理人員查詢合法安靜場地申請方式，坦承換房間仍不能消除被猜測的顧慮，持續處理實際困境而未推開責任。'
 },
 G0087:{
  'R4:teacher:6-1':'導師私下引導原先帶頭要求速解的學生辨認分式題漏掉的限制，學生回班時已自行補上檢查；此舉對原先由他帶動的班級學習風氣有小幅可預期影響，但不假稱全班當場已改變。'
 },
 G0089:{
  'R1:teacher:6-2':'導師主動將先前以書包外觀推定學習意願的錯誤寫成書面更正，並交家長確認而非以「只是提醒」卸責，對自我辯護的依賴傾向略降。',
  'R2:teacher:6-2':'面對家長質問若未發現袋內物品是否還會照樣批評，導師承認自己也不知道，沒有辯稱原判斷無害，自我防衛傾向略降。',
  'R3:teacher:6-2':'導師向家長回報只談一般負重原則後，仍承認通則不能代替當初針對孩子的不當評語更正，沒有以宣導活動遮掩原失言。',
  'R4:teacher:6-2':'導師私下明確向學生收回缺乏根據的書包評語，不要求孩子立即原諒，也未以背帶整理問題替自己辯解，防衛反應略降。',
  'R4:guardian_a:8-2':'導師已向孩子親自撤回缺乏根據的外觀判斷並承諾保護家務隱私；此已發生的更正對照顧者後續評價教師專業有小幅可預期的緩和效果，不宣稱家長當下已聽見私談。',
  'R4:guardian_a:12-4':'導師已實際向孩子收回原指責且承認選擇整理背帶不代表原評語正確；當此處置後續被照顧者確認時，對本次錯誤評語的追問要求可略降，並非家長當場接受道歉。'
 },
 G0091:{
  'R3:teacher:3-2':'導師能辨明先前課堂停頓不是既有萬用妙招，而是臨場確認學生講過的條件、必要時收回追問；將不確定判斷說清楚，對自身教學判斷有小幅正向整理。',
  'R3:staff_a:12-2':'教務同事未取得預期的完整方法，從持續提問轉為合起本子回辦公室；本次對導師進一步觀察與追問的關注因此略降，不代表不再關心其教學。'
 },
 G0094:{
  'R1:teacher:3-4':'導師沒有以兄弟誰學得快作評價，而是請學生自行選一段修訂最多的文字，依作品具體差異調整回饋方式，對教學引導方法的學習與應用略有精進。',
  'R2:teacher:3-4':'導師將學生願意分享的朗讀檢查法與不願公開的家庭照顧分開，依其授權整理方法讓同學試做，對兼顧學習示範與隱私的引導方式有所精進。',
  'R3:teacher:3-4':'導師引導學生從新舊稿比較找出節奏差異，再補充尚未釐清的轉折，依具體作品證據調整回饋策略，對教學判斷與引導技巧有小幅積累。',
  'R4:teacher:3-4':'導師針對學生最在意的結尾句追問寫給誰，讓學生實際改寫兩字，並訂下可履行的後續回稿時間，對有限時間內的精準回饋方式有小幅累積。'
 },
 G0124:{
  'R3:student_a:1-3':'交件學生在走廊另一頭看見導師與被排開者私談，選擇不湊近代答，保留對方由本人決定是否再參與的空間；這是對他人處境較為顧慮的細微後續效果，不宣稱聽見私談內容。',
  'R3:student_a:6-4':'交件學生在走廊另一頭等待，沒有直接加入導師與被排開者的私下談話；面對尚未解決的組內衝突，選擇保持距離，衝突迴避傾向略增。'
 },
 G0133:{
  'R1:teacher:4-3':'導師在任課教師已確認的安全限制內，主動讓學生自行選場邊觀察或計時，不以「想參與」為由強迫跑濕滑區，對處理導師可負責部分的自主判斷略增。',
  'R2:teacher:4-3':'導師主動向有授課權責的教師提出安全小活動並協助排開人群，保留任課核准而不是自行改課，對合規協調自身工作方式的自主性略增。',
  'R3:teacher:4-3':'導師主動與任課教師協商安全乾地、短距離替代方案，且將原場地清理交還權責人員，能在職權界線內自主處理現場銜接。',
  'R4:teacher:4-3':'導師主動要求學生表達自身可負荷程度，再交由任課教師核定強度，而非代替學生與任課做主，提升在既定職責內自主採取合適協調方式的程度。'
 }
};
const expectedProblemIds=Object.keys(cases);
const seedJson=JSON.parse(await readFile('data/g1752-fixed-seed-assignments.json','utf8'));
const mapping=new Map(seedJson.assignments.map(x=>[x.storyId,x]));
const review='ChatGPT（2026-11-29 B01～B06 數值調整後定向語意核讀；保留原階段二審查證據）';
const all=[];
for(const id of expectedProblemIds){
 const n=Number(id.slice(1)),s=Math.floor((n-1)/24)*24+1,e=s+23;
 const dir=join('content/events-v1/G','G'+String(s).padStart(4,'0')+'-G'+String(e).padStart(4,'0'));
 const md=join(dir,id+'.md'),evPath=join(dir,'驗收紀錄','evidence',id+'.json');
 let mdText=await readFile(md,'utf8');
 const evidence=JSON.parse(await readFile(evPath,'utf8'));
 if(evidence.status!=='stage2-passed'||evidence.stages?.stage2?.status!=='in_progress')throw Error('unexpected evidence state '+id);
 const before=validateG1752Stage2Story({mdText,evidence,filePath:md,expectedAssignment:mapping.get(id)});
 const missing=(before.errors??[]).map(x=>String(x.location??x.code??'').replace(/^evidence\.stage2\.nonZeroDeltaReasons\./,''));
 const expected=Object.keys(cases[id]);
 if(before.state!=='invalid'||missing.length!==expected.length||new Set(missing).size!==expected.length||missing.some(k=>!expected.includes(k)))throw Error('unexpected error inventory for '+id+': '+JSON.stringify(before.errors));
 if(id==='G0124'){
  const old='底層為無：持碼者未參與私談，只保持距離，不足以推定衝突迴避、同理、怒氣或對導師不滿已有變化；另一學生為無數值情境角色。';
  const replacement='原交件學生未參與私談、只在走廊另一頭等待；另一學生為無數值情境角色。合作意願與往後分工仍待確認。';
  if(mdText.split(old).length!==2)throw Error('G0124 original obsolete assertion not found exactly once');
  mdText=mdText.replace(old,replacement);
  await writeFile(md,mdText,'utf8');
 }
 const previousReviewer=evidence.stages.stage2.reviewer;
 evidence.stages.stage2.nonZeroDeltaReasons={...evidence.stages.stage2.nonZeroDeltaReasons,...cases[id]};
 if(id==='G0124'){
  const old='底層為無：持碼者未參與私談，只保持距離，不足以推定衝突迴避、同理、怒氣或對導師不滿已有變化；另一學生為無數值情境角色。';
  const replacement='原交件學生未參與私談、只在走廊另一頭等待；另一學生為無數值情境角色。合作意願與往後分工仍待確認。';
  const current=evidence.stages.stage2.resultCausality.R3;
  if(current.split(old).length!==2)throw Error('G0124 R3 old causality not found exactly once');
  evidence.stages.stage2.resultCausality.R3=current.replace(old,replacement);
 }
 evidence.stages.stage2.numericReconciliation={
  originalReviewer:previousReviewer,
  previousSourceVersion:evidence.stages.stage2.sourceVersion,
  scope:'Only result-specific numeric causality notes; G0124 removes obsolete objective consequence asserting no bottom-layer deltas',
  reviewedKeys:expected,
  newReviewer:'ChatGPT',
  reason:'Recheck after 2026-11-29 numeric pass. Prior stage2 story/choice reviews remain historically preserved.'
 };
 await writeFile(evPath,JSON.stringify(evidence,null,2)+'\n','utf8');
 const check=validateG1752Stage2Story({mdText,evidence,filePath:md,expectedAssignment:mapping.get(id)});
 if(check.state==='invalid'||check.state==='stage2-in-progress')throw Error('failed after note corrections '+id+': '+JSON.stringify(check.errors??check.incompleteReasons));
 const confirmed=await confirmStage2Passed({mdPath:md,evidencePath:evPath,expectedAssignment:mapping.get(id),reviewer:review,semanticReviewConfirmed:true});
 const finalEv=JSON.parse(await readFile(evPath,'utf8'));
 const final=validateG1752Stage2Story({mdText,evidence:finalEv,filePath:md,expectedAssignment:mapping.get(id)});
 if(final.state!=='stage2-passed')throw Error('not passed '+id+': '+JSON.stringify(final));
 all.push({id,correctedReasons:expected.length,sourceVersion:confirmed.sourceVersion,objectiveNoteCorrected:id==='G0124'});
}
if(all.length!==9||all.reduce((a,x)=>a+x.correctedReasons,0)!==24)throw Error('wrong count');
console.log(JSON.stringify({stories:all.length,reasonNotes:24,approved:all.length,changes:all},null,2));
