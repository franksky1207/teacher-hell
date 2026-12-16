/** Display only. The controller must verify and fence actual storage transactions. */
import {studySlotLabel} from "./ui-label.r-2e067b9b1711157f.js";
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const civilDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
export function playerSemesterLabel(id){
 const match=/^(\d{4}):(autumn|spring)$/.exec(id??'');
 return match?String(Number(match[1])-(match[2]==='spring'?1:0))+'學年度'+(match[2]==='spring'?'下':'上')+'學期':'';
}
export function playerSlotLabel(slot){
 const fixed={early:'早自習',lunch:'午餐',noon:'午休',private:'私人時間',morning:'上午',afternoon:'下午',evening:'晚間',dinner:'晚餐','vacation-day':'假期','festival-day':'春節'};
 if(Object.hasOwn(fixed,slot))return fixed[slot];
 if(/^p[1-8]$/.test(slot??''))return '第 '+slot.slice(1)+' 節';
 return studySlotLabel(slot)??'';
}
export function careerSlotStage(summary){
 const pending=['teacher-frozen','admissions-pending'].includes(summary?.graduationStage);
 if(pending&&summary.summerNextId==='seal')return {readOnly:false,action:'查看結局並封存',status:'升學已完成・等待封存'};
 if(pending)return {readOnly:false,action:'繼續升學與結局',status:'教師任期完成・升學未封存'};
 if(summary?.completed)return {readOnly:true,action:'唯讀查閱',status:'三年完成・唯讀'};
 return summary?.prepared?{readOnly:false,action:'查閱開局',status:'新版開局・尚未開放遊玩'}:
  {readOnly:false,action:'繼續遊戲',status:'生涯進行中'};
}
export function renderPhase20Menu({slot,position=null,summary=null,savedToken=null,currentToken=null,sameToken,busy=false,failed=false}={}){
 const validSlot=Number.isSafeInteger(slot)&&slot>=1&&slot<=3;
 const confirmed=!!(validSlot&&!busy&&!failed&&summary&&civilDate(summary.date)&&savedToken&&currentToken&&sameToken?.(savedToken,currentToken));
 const positionDate=civilDate(position?.date)?position.date:'尚無資料';
 const at=[positionDate,playerSemesterLabel(position?.statisticsPeriodId)].filter(Boolean).join('・');
 const savedAt=confirmed?[summary.date,summary.progressLabel||playerSlotLabel(summary.slotId)||'尚無時段資訊'].join('・'):'';
 const stage=careerSlotStage(summary);
 const status=busy?'正在保存，請稍候。':failed?'尚未確認本次保存。':confirmed?(summary.graduationStage?'教師任期結算：'+summary.date:'最近成功保存：'+savedAt):'正在核對存檔資訊，或存檔已更新。';
 const row=(action,label,disabled=false)=>'<button type="button" data-action="'+esc(action)+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
 return '<section class="phase20-menu"><p class="phase20-menu__date">'+esc(at)+'</p>'+
  '<div class="phase20-menu__save"><strong>存檔 '+(validSlot?slot:'—')+'</strong>'+(confirmed&&summary.completed?'<span>'+esc(stage.readOnly?'完成槽・唯讀':stage.status)+'</span>':'')+
  '<p aria-live="polite">'+esc(status)+'</p></div>'+
  '<nav class="phase20-menu__actions" aria-label="暫停選單">'+row('close',stage.readOnly?'返回唯讀查閱':summary?.completed?'返回任期成果':'繼續遊戲')+row('settings','遊戲設定')+
  row('help','導師生涯指南')+row('export:'+slot,'匯出目前存檔',!confirmed)+
  row('menu-choose-slot','選擇存檔',!confirmed)+row('menu-return-title','返回標題畫面',!confirmed)+'</nav></section>';
}
