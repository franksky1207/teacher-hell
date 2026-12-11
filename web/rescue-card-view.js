import {SUPPLY_COPY,USE_COPY} from './rescue-card-copy.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {displayPlayerValue} from './phase20-panel-format.js';

const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,disable=false)=>`<button type="button" data-action="${escape(action)}"${disable?' disabled':''}>${escape(label)}</button>`;
const show=(v,state)=>displayPlayerValue(v,state);
export const rescueCardButton=inv=>inv?`<button class="rescue-card-meter" type="button" data-action="rescue-open">救命卡 ${inv.count}／20</button>`:'';
export function renderRescueOptions(inv,states,options,{automatic=false}={}){
 if(automatic)return `<p>持有 ${inv.count}／20。符合條件時，日末自動使用一張，最低狀態恢復 6 點。</p>${button('關閉','rescue-dismiss')}`;
 return `<p>持有 ${inv.count}／20。當天結算完畢後，可用一張卡替一項大於 0、未滿 10 的狀態恢復 5 點。</p>
 ${options.length?'<p role="status">有狀態低於 10，可在跨日前使用救命卡。</p>':''}
 <div class="rescue-choice">${STATE_NAMES.map(k=>`<label><span>${k} ${show(states[k],k)}</span>${button('恢復 +5','rescue-use:'+k,!options.includes(k))}</label>`).join('')}</div>
 <p class="rescue-tip">畫面顯示到小數第一位，實際資格依真實值判定。</p>
 ${button(options.length?'暫不使用':'關閉','rescue-dismiss')}`;
}
export function renderRescueUse(pending,{automatic=false}={}){
 return `<p>${escape(pending.state)}：${show(pending.before,pending.state)} → ${show(pending.after,pending.state)}（+${automatic?6:5}）</p>
 <p data-rescue-use-copy>${escape(USE_COPY[pending.state])}</p>${button('閱讀完成','rescue-card-ack')}`;
}
// Split only at a sentence boundary; keep original punctuation, quotes and
// paragraph divisions when revealing more of the saved narration.
function partial(paragraphs,limit){
 let left=limit,total=0;const visible=[];
 for(const paragraph of paragraphs){
  const sentences=paragraph.match(/[^。！？]+(?:[。！？]+[」』”’]*)?|[。！？]+[」』”’]*/gu)??[paragraph];
  total+=sentences.length;
  if(left>0){visible.push(sentences.slice(0,left).join(''));left-=sentences.length;}
 }
 return {html:visible.map(p=>'<p>'+escape(p)+'</p>').join(''),total};
}
export function renderRescueSupply(pending,{revealed=false,lines=1}={}){
 const copy=SUPPLY_COPY[pending.rotation-1],shown=partial(revealed?(pending.success?copy.success:copy.failure):copy.opening,lines);
 const more=lines<shown.total;
 return `<div class="rescue-copy" data-rescue-supply-copy>${shown.html}</div>
 ${revealed?`<div class="rescue-result" role="status"><strong>${pending.success?'獲得救命卡 × 1':'今日沒有獲得救命卡'}</strong>
 <p>持有 ${pending.beforeCount} → ${pending.afterCount}／20</p></div>`:''}
 <div class="row rescue-controls">${more?button('下一句','rescue-next'):''}
 ${!revealed?button('揭曉','rescue-reveal',more):!more?button('繼續','rescue-supply-ack'):''}
 ${button('略過','rescue-supply-ack')}</div>`;
}
