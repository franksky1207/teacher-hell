/** Pure calendar presentation shared by routine game and studio. Neither a
 * selected studio date nor its background requests a progression operation. */
import {slotActivityKinds} from './music-context.js';
import {scheduledPhase} from './presentation.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const slotDisplayName=id=>({early:'早自習',lunch:'午餐',noon:'午休',private:'私人時間',morning:'上午',afternoon:'下午',evening:'晚間',dinner:'晚餐','vacation-day':'假期','festival-day':'春節'})[id]??(id.startsWith('p')?`第 ${id.slice(1)} 節`:id);
export function systemSceneContext(day,slotId,{opening=false,completed=false,failed=false,aftercare=false,grade=day.grade}={}){
 return {opening,completed,failed,aftercare,slotId,dayKind:day.kind,activityKinds:slotActivityKinds(day,slotId),grade,termId:day.term?.id??day.courseSemesterId};
}
export const routineNotice=(phase)=>phase==='aftercare'?'學生已離校，導師繼續處理六月善後。':phase==='graduation'?'畢業典禮依正式校曆進行。':'依正式校曆處理課程、校務及事件。';
export const renderScheduledNotice=(day,slotId)=>{
 const label=scheduledPhase(day,slotId);
 return label?'<p>'+esc(label)+'</p>':'';
};
const button=(label,action,disabled=false)=>'<button type="button" data-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
export function ceremonyNarrativePages(summary,personName){
 return [summary?.description??'畢業典禮依正式校曆進行；資格與錄取仍以當時正式紀錄為準。',
  ...(summary?.representatives??[]).map(p=>(personName(p.personId)??p.personId)+'：'+p.interaction)];
}
export function renderCeremonyNarrative(pages,page,{readOnly=false}={}){
 return `<p>${esc(pages[page])}</p>${!readOnly&&pages.length>1?`<nav aria-label="畢典敘事分頁">${button('上一頁','ceremony-page:-1',page===0)} ${page+1}／${pages.length} ${button('下一頁','ceremony-page:1',page===pages.length-1)}</nav>`:''}`;
}
export function renderAftercareSummary(state){
 const last=state.weeks.at(-1);
 return `<p>${esc(state.adoption?.notice??'從目前日期接續六月教師善後，保留先前歷史。')}</p>${last?`<p>${esc(last.startDate)}～${esc(last.endDate)}：${esc(last.summary)}</p>`:''}${state.next.status==='boundary'?'<p>已到六月教師結算邊界。</p>':''}`;
}
export function renderVacationPlanner({readOnly=false}={}){
 const action=(label,id)=>readOnly?'<button type="button" disabled>'+label+'</button>':button(label,id);
 return `<p>快轉會停下來等你讀完本週的 P2 故事，也不會越過目前假期。</p>
 <label>週數 <input type="number" data-vacation-weeks min="1" max="52" step="1" value="1" required${readOnly?' disabled':''}></label>
 <p>${action('休息','p-vacation-start:rest')} ${action('私人生活','p-vacation-start:private-life')}</p>`;
}

// A routine menu is meaningful only where the controller actually offered a
// choice. A reserved story, fixed lesson or zero-day closing line owns its turn.
export function routineChoices(next,slotId,zeroLine){
 if(next.request?.operations[0]?.type!=='school-action'||zeroLine)return [];
 const options=slotId==='early'?[['routine','維持日常'],['classwork','處理班務'],['class-talk','與全班交流']]:
  ['private','morning','afternoon','evening'].includes(slotId)?[['rest','休息'],['private-life','私人生活']]:[];
 const available=options.filter(([id])=>next.activities?.includes(id));
 return available.length>1?available:[];
}
