/** Reviewed G eligibility is separate from the inventory of unverified prose. */
import {historicalGSource} from './tg-historical-source.mjs';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {syncTGCareerCatalog} from './tg-career-catalog.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const generated=resolve(root,'src/runtime/tg-compiled-g.generated.js');
// Only exact-ID interpretations. Each is bound to the approved source and
// verified §1 / §3 and opening evidence, not inferred from a broad G category.
// The columns are: approved manuscript SHA-256, slot IDs, quoted opening
// anchor, and explanation of legal participant/conditions in this opening,
// optionally an explicit non-student role for the current story.
const reviews={
 'G0002': ["5b2e32f49ba7cc2ae1722aefa0b305c1cb6bb4b7512779b65e95cf43294bc216", ["private"], "孩子在旁邊問能不能自己講", "§1／§3／§4 開場及 §5 四結果：普通上課日；建檔主要照顧者主動發照片及通話，孩子本人詢問後才接電話，兩本都由同一學生使用但不宣稱擁有借來的簿子。P01–P08 即時建立同意與所見；R1–R4 不替科任先同意更改給分。限課後兩人能同場接電話的篇內開局。", {"key": "guardian_a", "kind": "caregiver", "mode": "opening-contact"}],
 'G0009': ["a05bc3a1de0fc8c5f541cdde6582cbbbe5288a27b53ac0fd60226abed7e3ee4c", ["noon"], "板書本來就能在班上分享", "§1／§3／§4 開場及 §5 四結果：普通上課日現場。持碼者是親自拍攝及當場出示照片的本班學生；P01–P05 導師核對可分享的板書與不含人的畫面，不屬正式成績或私人資訊，舊圖是否被保存僅據同學所說。四結果都保留更正和原圖已傳的界線。"],
 'G0021': ["3441bf3390f03cd899da268aa72af887164bbe3313a2c1f26788cdb55f8a9d2f", ["p2", "p3", "p5", "p6"], "你止住笑，承認看錯", "§1／§3／§4 開場及 §5 四結果：普通上課日課堂提問。P01–P05 導師在當篇誤會學生點頭，在場學生自己解釋與表示願嘗試，無須假定特定科目或疲勞病因；R1–R4 只給自願重答、短答、當場提示等現有活動。"],
 'G0048': ["0d352ad244267e0c8204358ab675efb6b03d47c59593b41c71d37b3fac9f205f", ["noon"], "你和值勤老師先疏通轉角", "§1／§3／§4 開場及 §5 四結果：普通上課日課間，現場可以分流。P01–P07 本班持碼者目擊並當場通報，值勤教師先處理安全，並無假定其他班學生的病史、規則或新通行許可；R1–R4 可用路線仍由值勤人確認。"],
 'G0069': ["61aab34daf506052fee3f62289e95a9f0acae8c2be0e523b94a991f59fe8bb0b", ["noon"], "這是自願的，不把未交算成沒做", "§1／§3／§4 開場及 §5 四結果：一般上課日合法自願班務，非固定節日。P01–P04 本班學生只自述自己原本寫好的私信，未交未讀；同場整理者只見自己掌管的提交欄。四結果維持本人允許與保留不送的選擇。"],
 'G0073': ["c4574b4ab47094a2d74862e1297e4733032a279f2238321251f0f831ea7bc6ad", ["noon"], "沒讓旁邊同學聽去家事", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。P01–P08 在場本班學生自帶畫稿及親述兩頭家庭聯絡，只在當下自願提供所需內容，不另外建立家庭資料異動或必然知情；四結果保留隱私及既有創作空間規則。"],
 'G0082': ["cf8bb74c4095d120d8f5855f60294e25ec4d9b6dc3cf5b21b08b167a318814f5", ["noon"], "你先止住指名玩笑", "§1／§3／§4 開場及 §5 四結果：普通上課日課間非正式座位改動。P01–P06 本班發起學生當場召集並親口補充動機，另一位學生只說自己的感受；四結果不假設他人同意改位或強迫建立友誼。"],
 'G0101': ["7579af1a7d2be5c00fd6b335ae45e119d5cb48ff54a3d58db2ec61bc12133d73", ["p2", "p3", "p5", "p6"], "你收回連帶責罵", "§1／§3／§4 開場及 §5 四結果：普通上課日一般課堂。P01–P05 本班在場學生即時質疑課中連帶責罵，開場直接撤回；不是要求查得先前懲戒或玩家故事結果。四結果尊重本人自願、不將抗議視為違規。"],
 'G0109': ["53a96cc88f607e109ad700d8ff955ce562a05a27367479297afb70e52a0c95b3", ["p2", "p3", "p5", "p6"], "原定講評的時間還在", "§1／§3／§4 開場及 §5 四結果：普通上課日一般課堂口頭練習。P01–P05 本班報告者在同一節拿自己的稿來討論，台下只聽見已公開內容。R1–R4 不替他改官方成績、開場核實原有講評時間。"],
 'G0414': ["f1718cd29dd8aa2ef3fd3f11951538dbbf2a7fd79f3b27335628be9288f6c561", ["noon"], "我看你常來這裡看", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。P01–P06 現場本人拿自己的畫，主管權由本人保留，口述往常看到導師看鳥不需要既有遊戲紀錄；四結果不等同同意送出作品或固定見面。"],
 'G0629': ["d62c18be0b48e8c4e56493a110d315f8bd69927b3124479b0808a8660b8cfd6a", ["noon"], "是另一位學生的事", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。P01–P05 本班持碼角色的短時班務由其手中實物確認，導師接當下電話，父母的聯絡困難僅當事人資訊，不冒充學生有合法代轉權。四結果共同保留成人正式渠道與退出班務權利。"],
 'G0017': ["92574e863bb6b8f0d14c88ed97a4939226f9b78e84d1cd929ab21e7d3ed8c22f", ["noon"], "上課鐘快響了", "§1／§3／§4 開場及 §5 四結果：普通上課日、作業訂正。§3 原件均屬在場學生；P01–P06 他當場出示錯題、請導師聽口頭步驟，下一節前可談；不冒充科任改分。R1–R4 均未改科任評分。"],
 'G0024': ["26d50a221c5efd033002e1d41ad76c34779ec7e432a01c4b1f2032e879528286", ["noon"], "正式出缺勤照常處理", "§1／§3／§4 開場及 §5 四結果：普通上課日，教室可當面處理草稿。§3 在場本班學生此次代送而無查核權；P01–P04 本人當場否認內容、導師註明不採，未製造請假核准史實。R1–R4 仍由本人依正式入口提交。"],
 'G0036': ["cce3b87b5f59df29f00e8bea94551d03ff255cfa30b0b01701290aae2f548b47", ["p2", "p3", "p5", "p6"], "原本看別人都肯上台才自願", "§1／§3／§4 開場及 §5 四結果：普通上課日一般口語練習、非考試。§3 在場本班學生的本次自願參加由開場敘明，參與可撤回；P01–P07 導師止笑且不追問私人背景，R1–R4 不以同意作為已知長期事實。"],
 'G0039': ["aa8b14ab9b092bafb7039a4751b2066c1f21a39a5abf5218156191d55d341d48", ["noon"], "搬家後，原本固定裝袋的習慣亂了", "§1／§3／§4 開場及 §5 四結果：普通上課日、非固定升學考試。§3 學生只需提供必要材料資訊；P01–P06 本人自帶三天表格說明，搬家屬開場自述背景而非玩家搬遷史、未改學籍或身分。R1–R4 保留科任權限。"],
 'G0149': ["06568791675a9322f281cd224b1ea6af5ec12862df4357caa71a2af0c33c345a", ["noon"], "問過目前沒有別的不適", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。§3 當前在班且本人可拒睡；P01–P04 值勤老師由當篇就在教室，學生自述眼罩及休息擔心，導師確認沒有其他不適；無診斷或舊事件前提。R1–R4 仍由現有值勤照看並維持自願。"],
 'G0653': ["95fffa65ace02a78d157ba9252f31bbba4a811930e31bcc166515ddcaff4814c", ["noon"], "我沒有聽到。我是聽他們講的。", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。§3 本班學生；P01–P05 當事人承認只聽轉述，導師正在區分親見與傳言；不假定任何玩家既有正式史實、不能以學生轉述歸責。R1–R4 之正式澄清與必要保護均承接此案。"],
 'G0704': ["052e1b3060e53275c4bedb9a40cb53e1cbf5422e7c915456cd3c90491df19eea", ["noon"], "想支持我的一起", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。§3 本班現場學生；P01–P05 正在拉同學離席、由導師制止，不授權集體換場。R1–R4 由本人描述昨夜狀況，健康與正式休息安排保留。"],
 'G0706': ["8dac70b596ef8c7649ec5b6f65ae39e6bcfd3f73059fce8fd3ce0d297bbd43eb", ["noon"], "你讓會擾班的聲音停下", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。§3 帶頭的在場本班學生；P01–P04 模仿正在現場發生、立即止擾，前幾次看導師經過是本篇的觀察而非前置事件；R1–R4 不授權強迫表演或錄傳。"],
 'G0747': ["56bb5bf24267b477fc396c90d97799da8ab6f7e312f96a1e96df0bde739f1356", ["noon"], "移到確認過的乾處", "§1／§3／§4 開場及 §5 四結果：普通上課日午休自願練習，非舞蹈正式評量。§3 本班學生；P01–P06 現場指認濕處、導師當即停用與確認乾地；未預設醫療結果。R1–R4 維持安全、可拒絕追加示範。"],
 'G1123': ["c719ff96d8402a29fb943a03a64c229409375fc85bcd2238f92dc6945da129a6", ["early"], "你核對後收回順口那句", "§1／§3／§4 開場及 §5 四結果：普通上課日早自習。§3 在場學生已完成必要訂正，P01–P04 本人展示原件並當場核對，不讀入既有正式分數或以全對另給不合法權利。R1–R4 保留必要學習支持。"],
 'G1294': ["bde3930b7c36248a395f712b7644125ecfd23e5278043e8078bd3f3bebbd489d", ["lunch"], "倒下的椅子已扶好，沒有人受傷", "§1／§3／§4 開場及 §5 四結果：普通上課日午餐。§3 本班在籍目擊者也是親自推椅者；P01–P08 在同一場午餐確認無傷、停止嘲弄與危險、由兩人說明所見，未預判責任；R1–R4 不強迫和解、不免除安全責任。"],
 'G1338': ["5ce4e4577e6804f587db74bdfb288eecc739fe8eaf761e185693f9df8b9e6ba4", ["p5"], "可以撤，還沒公開", "§1／§3／§4 開場及 §5 四結果：普通上課日午休後課間。§3 自己發起趣事交換、本人撤回自己的文字；P01–P05 攤開未公開草稿即時刪除，班級非正式回顧非計分，不需要任何站外既有公開紀錄或另授權。R1–R4 維持撤回權。"],
 'G1407': ["d5df1ffe13bbc776d0c421bd919efad1ff5c0dc06ef3217d6d19703e666abd1a", ["early"], "這張其實只要三十秒就能講完", "§1／§3／§4 開場及 §5 四結果：普通上課日早自習是原稿允許的兩種合法時段之一。§3 在場學生臨時模仿，群體反應已由 P01–P05 出現，老師手持當日通知；不支配過往關係或建立正式競賽。R1–R4 保留必要公告。"],
 'G1498': ["96c29b015d66a70677e995947d95173f2e0f6a09f6b08014af129390ff98adbd", ["noon"], "我接上需要的照護和午休安排", "§1／§3／§4 開場及 §5 四結果：普通上課日午休。§3 在籍當事人當下高負荷並受同儕影響；P01–P04 他本人說只想多算一題，導師當場提供照護，無需偽造既有學業成績或教師命令。R1–R4 保住正常休息和照看。"],
 'G1564': ["999df49625832e631581e11b969f51d4fed8ff5a104ac0901012cef52e97d9cc", ["noon"], "隔壁鐵便當盒飛出去", "§1／§3／§4 開場及 §5 四結果：普通上課日午休末段。§3 本班在場學生為當場發出警告者；P01–P04 由聲音及同學本人所見釐清是鐵餐盒，R1–R4 必須保留已確認無實際墜落與必要安全，不變更校務史實。"],
 'G1683': ["8ec168343728bcb8b81a17f3a9f9b93dfd2c326742dc99e494104885448e1954", ["lunch"], "就是想安靜吃一頓飯", "§1／§3／§4 開場及 §5 四結果：普通上課日午餐且不阻通道。§3 在籍發起者於 P01 當場移桌、同學在 P02–P03 自行表示不願，沒有團體同意；發起者的家中情況只作篇內背景，不寫入學籍或持久事實。R1–R4 留給個人拒絕空間。"],
};

export async function compileGEligibility(){
 const catalog=(await syncTGCareerCatalog()).filter(row=>row.type==='G');
 const result={}, inventory=[];
 for(const row of catalog){
  const review=reviews[row.id];
  const witness={id:row.id,sourcePath:row.sourcePath,sha256:row.sha256,conditions:row.requiredConditions,roleSlots:row.roleSlots};
  if(!review){inventory.push({...witness,status:'needs-individual-review'});continue;}
  const [sha256,slotIds,anchor,evidence,role={key:'student_a',kind:'student',mode:'onsite'}]=review;
  // A version mismatch is an explicit invalidation, never a re-approval.
  const snapshot=await historicalGSource(root,row,sha256);
  const text=snapshot.raw;
  const sourceOpening=text.split(/^### 開場[^\r\n]*$/m)[1]?.split(/^### 四個最終教師選項/m)[0]??'';
  if(snapshot.sha256!==sha256||!sourceOpening.includes(anchor)||row.roleSlots.length!==1||row.roleSlots[0].key!==role.key)
   throw Error('Reviewed G story version, opening or cast changed: '+row.id);
  result[row.id]={sha256,dayKinds:['school'],slotIds,roles:[role],evidence};
  inventory.push({...witness,status:'reviewed-executable',evidence});
 }
 if(Object.keys(result).length!==Object.keys(reviews).length)throw Error('Unexpected reviewed G story ID.');
 return {result,inventory};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv.includes('--check')&&!process.argv.includes('--inventory'))throw Error('Historical narrow-G generator is read-only and retired for new policy. Use node scripts/verify-current-story-content.mjs; --check/--inventory only reproduce historical evidence.');
 const {result,inventory}=await compileGEligibility();
 const output='/** Generated from individually reviewed G originals; no category defaults. */\n'+
  "import {freezeData} from '../calendar/civil.js';\n"+
  'export const TG_COMPILED_G=freezeData({\n'+
  Object.entries(result).map(([id,value])=>' '+JSON.stringify(id)+':'+JSON.stringify(value)).join(',\n')+'\n});\n';
 if(process.argv.includes('--inventory')) console.log(JSON.stringify(inventory));
 else if(process.argv.includes('--check')){
  if(await readFile(generated,'utf8')!==output)throw Error('Stale reviewed G eligibility projection.');
  console.log(`Historical narrow-G archive verified: ${Object.keys(result).length} individually reviewed rows of ${inventory.length}. Current policy: node scripts/verify-current-story-content.mjs.`);
 }else throw Error('Historical G write disabled; use the current read-only content gate.');
}
