/** Group compact UI text by meaning; descriptions remain free to wrap normally. */
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function labelParts(...parts){
 return '<span class="ui-label-parts">'+parts.filter(p=>p!==null&&p!==undefined&&p!=='').map(p=>'<span>'+escape(p)+'</span>').join(' ')+'</span>';
}

/** Only formal late study IDs; callers retain their own other label fallbacks. */
export const studySlotLabel=id=>typeof id==='string'&&/^study[1-3]$/.test(id)?'晚自習第 '+id.slice(5)+' 節':null;
