/** A presentation of an already committed receipt; the caller owns the CAS
 * acknowledgment. A receipt with no visible change never creates a dialog. */
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderPanelSettlement(receipt){
 if(!receipt)return '';
 if(!receipt.changes.length)return '<div class="panel-settlement" data-panel-settlement><p>此筆已保存結算未達目前顯示精度。</p><button type="button" data-action="panel-settlement-close">關閉結算</button></div>';
 return `<div class="panel-settlement" data-panel-settlement><ul>${receipt.changes.map(({name,start,end,delta})=>
 `<li>${esc(name)}：${esc(start)} → ${esc(end)}（${esc(delta)}）</li>`).join('')}</ul><button type="button" data-action="panel-settlement-close">關閉結算</button></div>`;
}
