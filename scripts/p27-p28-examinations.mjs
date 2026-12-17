/** Census of actual examination/personal procedure owners, pinned to the school-world calendar. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {calendarDay,semester,assessmentCalendar,SENIOR_CALENDAR_VERSION,seniorCalendar} from '../src/calendar/calendar.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {gsatExamDays} from '../src/calendar/gsat.js';
import {POST_GRADUATION_MILESTONES} from '../src/calendar/post-graduation.js';
import {GSAT_SUBJECTS} from '../src/academics/gsat-score.js';
import {AST_SUBJECTS} from '../src/academics/ast-score.js';
import {addDays} from '../src/calendar/civil.js';
import {pDay} from '../src/runtime/p-career.js';
import {ordinaryCalendarAdmission} from '../web/ordinary-progression.js';
import {scheduledPhase} from '../web/presentation.js';

const [inventory,out]=process.argv.slice(2);
assert.ok(inventory);
const {baseline,curricula}=JSON.parse(readFileSync(inventory,'utf-8'));
const nodes=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
const n=id=>nodes.find(x=>x.id===id);
const slot=(date,grade)=>{
 const d=calendarDay(date,grade),p=pDay(date);
 return {date,grade,dayKind:d.kind,examFlag:d.exam,holidays:d.holiday.map(h=>h.name),activities:d.activities.map(a=>[a.id,a.kind]),category:p.category,p4Pool:p.poolRef??null,
 slots:d.slots.map(s=>({id:s.id,kind:s.kind,protected:s.protected,activityIds:s.activityIds,notice:scheduledPhase(d,s.id),admission:ordinaryCalendarAdmission({day:d,slotId:s.id,category:p.category})}))};
};
const school={
 modules:['src/calendar/calendar.js::examSchedule/assessmentCalendar','src/runtime/transactions.js::finish-slot','src/runtime/academics.js::applyAcademic/readRankings','src/academics/learning.js::assess/closeTerm/ranking','src/runtime/notebook-assessment.js','src/runtime/notebook-class-summary.js','web/presentation.js::scheduledPhase'],
 scoreUnit:'校內 0–100，原模型一位小數，段考加權平均畫面顯示兩位',
 currentSubjects:'assess 依該人全部課程，包括非主科；以此平均做同年級/同班競賽排名，不依科組分群',
 recommendedSubjects:'同回已開且列為校內紙筆的課程 ID 與核准主科交集；各組課程與已登記學分見主清冊 curricula；不自動納入選修或不同考卷',
 averageAndRanking:'目前依所有修課學分；建議僅依該場核准考科與原學分，競賽排名限相同考卷及權重，分班/年級顯示人口，零分仍有效',
 receipt:'最後考試日自 p8 起首個合法 finish-slot 僅一筆 assess，依 term/round 核對名單、result、學業 RNG；日期控制公布，不因查詢重抽。保全閉學期原收據。',
 v3:'舊收據 immutable，唯讀重算；新考試／非主科學期政策需要版本，不能替換既有 reducer',
 stops:'保留 planner／正式故事 P4、救命卡、動畫、評量交易與日末；只放行可驗證的空格原例行命令',
 tests:'六學期日期靜態全量；2026-10-05 的工程版桌機與手機 Chromium、兩個合法原交易；10/07 首段與12/07 第二段合法 stored V3。其他輪／高三未逐日端到端重玩'
};
const records=[];
for(const t of curricula)for(const r of t.exams){
 const examDays=r.dates.map(x=>slot(x,t.grade));
 for(const d of examDays){
  assert.equal(d.holidays.length,0);
  assert.equal(d.activities.length,0);
  assert.equal(d.slots.filter(s=>s.kind==='exam').length,8);
  assert.equal(d.category,'P4');
 }
 records.push({...school,type:r.kind==='graduation-exam'?'graduation-exam':'term-exam',term:t.term,round:r.round,grade:t.grade,
  dates:r.dates,playerSlots:true,byDay:examDays,publication:t.publications.find(q=>q.round===r.round).date,
  countsTowardSemester:true,semesterWeight:t.grade===3&&t.term.endsWith(':spring')?30:20,
  downstream:'主科／非主科期末仍由全課程政策結算；補考重修、繁星歷史學期及畢業另依各自規則。',
  defects:t.grade<3?['exam-round-undefined','noncore-in-marks-and-rank','formal-slot-manual']:['noncore-in-marks-and-rank','formal-slot-manual-risk']});
}
const mockMods=['src/calendar/three-year-senior.js','src/calendar/calendar.js::mockPhaseSummary','src/runtime/campus.js','src/runtime/entrance.js::mockEvidence/nextEntranceOperations','src/academics/admissions.js::scoreFor/applyEntrance','web/notebook-academics.js','web/phase20-academics.js'];
for(const m of seniorCalendar.nodes.filter(a=>a.kind.startsWith('mock-'))){
 const dates=m.dates??[m.date],byDay=dates.map(d=>slot(d,3));
 assert.ok(byDay.every(d=>!d.examFlag&&d.activities.length===1&&d.category==='P4'&&d.slots.filter(s=>s.protected).length===2));
 records.push({type:m.kind,grade:3,round:m.sequence,id:m.id,dates,byDay,playerSlots:true,modules:mockMods,
  subjects:null,subjectContract:'現行每人只有一個整體準備度模擬分，無單科考卷／級分或同年級名次；不是把全科逐科考試',
  currentScope:m.resultScope,eligibility:m.eligibilityContract,scoreUnit:'0–100 模擬單分，非級分',
  averageAndRanking:'已提交樣本按日期／family 顯示班均，無個人名次；缺資料不當零。整體主體能力/準備度可能參考全部領域，不是科目 marks。',
  semester:false,receipt:'最後一天的上午、下午摘要 fact + slot-complete、最後格完成，走一筆 entrance；同輪一次。多日模考目前這一驗證沒有逐首日雙相 receipts 條件。',
  publication:n(m.id).date,publicationMeaning:'同一筆模考授權提交，無獨立延後公布節點。calendar moment 不是結果已存在的證據。',
  v3:'原 entrance 模擬分與 preparation/亂數；不能把老單分拆成六／八科或覆寫',
  downstream:'只輔導／準備度；T/G 模考進步條件與升學準備可受影響，不計校內學期',
  stops:'保留 P4 AVG、B13/B15 開場條件、上午/下午實際收據、最後一格、跨日確認；不能直接結束。',
  tests:'日曆每一天＋現行 reducer、receipt 負向門檻；未自然走高三全套／未逐輪 Chromium。',
  defects:['無獨立科目級分現為摘要資料契約；若要單科化是新規則','兩日模考首日證據未獨立驗證，需在未來自動化定向驗收']});
}
const gs=n('gsat-exam'),gd=gsatExamDays(gs),gdays=gs.dates.map(d=>slot(d,3));
assert.ok(gdays.every(d=>d.category==='P4'&&!d.examFlag&&d.activities.length===1&&d.slots.filter(s=>s.protected).length===2));
records.push({type:'formal-gsat',grade:3,round:null,dates:gs.dates,byDay:gdays,playerSlots:true,subjects:[...GSAT_SUBJECTS],papersByDay:gd,
 modules:['src/calendar/admissions.js','src/calendar/gsat.js::gsatExamDays','src/runtime/entrance.js::gsatEvidence','src/academics/gsat-journal.js','src/academics/gsat-score.js','src/academics/admissions.js::applyEntrance/publicEntrance','src/runtime/notebook-class-summary.js','web/notebook-academics.js'],
 scoreUnit:'六科原始分／獨立 0–15 級分；非校內百分制平均。有效 raw=0 和 grade=0 並非缺漏',
 averageAndRanking:'不算段考班／年級平均；正式方案看合法科目門檻、級分、總級分及甄選／分發規則',
 registration:n('gsat-register').date,receipt:'正式全在籍名單固定、三日各末格收據、依安排完成六科；歷史例外與核准原校紀錄另驗',
 publication:n('gsat-release').date,publicationMeaning:'只在正式日公開完整結果，公布前 publicEntrance/班級總表不得露出 sealed。',
 downstream:'繁星、申請入學、對應暑期分發門檻，不計校內或畢業考成績。',
 stops:'P4 進場、正式演出、三日開始與日末確認、當日日誌、後續公開 gate；保留私人時間格',
 v3:'考生名單、各日證據、sealed 與 published、原校證明、亂數受歷史核對，不套校內重算。',
 tests:'三日 physical calendar + 0/缺科/嚴格發布 Node 現有測試；未跑同一新版高三整條 Chromium',
 defects:['正式學測六個保護格 scheduledPhase 無提示（不是日曆無名稱）；共用呈現可補「正式學測・上午／下午」，不可誤顯示模考或段考次序']});
records.push({type:'formal-ast',grade:'畢業後',round:null,dates:POST_GRADUATION_MILESTONES.filter(r=>r.kind==='exam').map(r=>r.date),
 playerSlots:false,byDay:POST_GRADUATION_MILESTONES.filter(r=>r.kind==='exam'),subjects:Object.keys(AST_SUBJECTS),
 modules:['src/calendar/post-graduation.js','src/runtime/official-summer.js','src/runtime/summer-admissions.js','src/academics/ast-score.js','src/academics/distribution-score.js','web/phase20-academics.js','web/notebook-academics.js'],
 registration:n('subject-register').window, publication:POST_GRADUATION_MILESTONES.find(r=>r.kind==='publication').date,
 scoreUnit:'具出席 raw 0–100、每科 0–60 級分；未選考不列分；正式 writer 註冊組合、到考證據與舊缺考案例分開',
 averageAndRanking:'不同選考不平均、不套校內名次；分發校系最低採計／合格與加權排序，有自身法定 receipt',
 receipt:'正式報名與資格證明、7/14–15 選科坐場、8 科政策只替選考生成、按 7/30 出完整成績、8/01–05 選填 8/13 名額分發；保留 sealed 與時間軸',
 stops:'正式任期停在 6/29；暑期是另一權威交易／名額與學生確認，不能加學校日 cursor 或用 P21 skip',
 v3:'暑期 sealed/正式 release/offer 另驗，不複製校內 GPA 進去。',downstream:'分發與後續缺額、志願、確認；不影響已結算學分。',
 tests:'日期與 8 科矩陣全量；分發/級分/0 分/缺漏相關 Node；未實測現行完整夏季 Chromium／Safari'});
for(const id of ['listening-exam','listening-exam-second','skills-exam','stars8-interview','application-review']){
 const notice=n(id),listening=id.startsWith('listening'),is2=id.endsWith('second'),skills=id==='skills-exam';
 records.push({type:id,grade:3,round:listening?(is2?2:1):null,dates:[notice.date],byDay:[slot(notice.date,3)],programmeWindow:notice.window??null,
  playerSlots:false,kind:'背景程序，日期原有教師時段保留，不新增試場 cursor',
  modules:['src/calendar/admissions.js','src/runtime/entrance.js::nextEntranceOperations/entranceAbsent','src/academics/admissions.js::applyEntrance/publicEntrance','web/notebook-academics.js'],
  subjects:listening?['英文聽力']:skills?['藝術或體育術科，group 4–7']:null,
  scoreUnit:listening?(is2?'沒有第二場成績出分路徑':'個人封存 0–100；公布等級 A/B/C/F'):skills?'個別已登記群 0–100':'個別審查／面試分',
  averageAndRanking:'非段考平均；只供適用管道／類組／校系必要門檻，不把不同試卷混合',
  publication:listening?(is2?null:n('listening-release').date):skills?n('gsat-release').date:id==='stars8-interview'?n('stars8-result').date:n('application-result').date,
  receipt:'合法日末 entrance 以入場當時名單、正式事件史取得可核對結果；未公布投影剝除秘密值；第二次英聽目前僅排程／缺席／milestone，不覆蓋首次或新增第二分。',
  v3:'重播各自事件／名單與已公告狀態，不借校內成績改造它。',stops:'原本日末交易必留，沒有玩家實際考試按鈕；不可生成新的玩家考試。',
  downstream:listening?'繁星第 8 類與指定校系採計；等待是否要製作真正第二次結果與取用規則的裁決':skills?'適用術科群與升學門檻':'唯各自甄選評比，不入學期課程學分',
  tests:'正式日程、原 reducer 及遮蔽測試；無背景節點全程 Chromium',
  defects:is2?['當前可觸發背景 milestone 但未出分及未定公布、取用規則；應標清楚而非默默並入第一次']:[]});
}
for(const c of curricula)records.push({type:'coursework-and-term',term:c.term,grade:c.grade,round:0,playerSlots:false,dates:[c.exams.at(-1).dates.at(-1),assessmentPublication(c).closeDate],
 subjects:'完整正式課程，包含非主科',scoreUnit:'校內 0–100',assessmentPolicy:c.assessmentPolicy,
 averageAndRanking:'全部課程學分；既有 40/20/20/20 或高三下 40/30/30，非段考課程未來要獨立政策',
 receipt:'評量0與 close 不另做考試日，校務正式交易生成，已有的 round0 與舊 assessment 保留。',
 publication:assessmentPublication(c),
 modules:school.modules,v3:school.v3,stops:'正式 close、release、補救與學期回顧停止點',tests:'學期課程測試、固定期末矩陣；未做新政策全程'});
function assessmentPublication(c){const p=assessmentCalendar(c.term,c.grade);return {calendarPublicationFloor:p.publicationDate??addDays(p.ordinaryAssessmentDates.at(-1),1),closeDate:p.marksCloseDate??semester(c.term).end,seniorSpringAdditionalReleaseReceipt:!!p.assessmentPolicy};}
records.push({type:'remediation',grade:[1,2,3],round:null,playerSlots:false,dates:[],datePolicy:'依當期真正 close 日期、個案資格及日曆；補考在 +2 至 +30 天，高三下另受畢業前合法窗；重修依讀書時數，補修依合法開課',
 subjects:'合法原未通過／缺修的單一課程，包括非段考主科',scoreUnit:'個人課程 raw、整數登記、通過門檻及學分；不進段考公開榜',
 averageAndRanking:'保留原分、補救和學分登記各自證據；只有相應學期修讀紀錄被法定補救更新',
 modules:['src/runtime/academics.js::applyAcademic/academicEligible','src/runtime/academics.js::academicSupport','src/academics/rules.js::creditResult','src/runtime/transactions.js::finish-slot'],publication:null,
 stops:'需完成原學業、正式測驗和核可證據；不插入固定段考節次或自動代決',v3:'保留個案權威因果、日期、登記和門檻；舊歷史不可重算來製造通過',tests:'既有規則與 Node 定向；未驗新課程政策後全部補救。'});
const data={schema:'teacher-hell/p27-p28-all-examinations/1',baseline,
 rangeNote:'所列為本遊戲固定時程，不是實際台灣未來考程公告。數量不重算 P27 日曆總格；發生在 6/29 之後的紀錄單獨列出。',
 potentialScope:{applications:['特殊選才','繁星','申請第一二階段','分科分發','術科及英聽門檻','暑期缺額與最後志願']},
 aggregate:{schoolRounds:records.filter(r=>r.playerSlots&&r.term).length,schoolDays:records.filter(r=>r.playerSlots&&r.term).flatMap(r=>r.dates).length,schoolExamPeriods:records.filter(r=>r.playerSlots&&r.term).flatMap(r=>r.byDay).flatMap(d=>d.slots).filter(s=>s.kind==='exam').length,
  mockRounds:records.filter(r=>r.type.startsWith('mock-')).length,mockDates:records.filter(r=>r.type.startsWith('mock-')).flatMap(r=>r.dates).length,formalGsatDays:gs.dates.length,formalAstDays:2,firstListening:1,secondListeningProcedure:1,skillsProcedure:1},
 records,seatAllocationCalendar:POST_GRADUATION_MILESTONES.filter(x=>x.kind!=='exam'),
 admissionsMilestones:nodes.map(({id,date,kind,window})=>({id,date,kind,window:window??null})),
 evidenceLevels:['static calendar','production code path','isolated reducer test','legal V3','Chromium','not separately verified']};
if(out)writeFileSync(out,JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify(data.aggregate));
