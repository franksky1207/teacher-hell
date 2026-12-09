/** Presentation only: seats are ordinary numbers, not zero-padded identifiers. */
export const seatLabel=seat=>Number.isInteger(seat)&&seat>0?seat+'號':'';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function seatNameMarkup(seat,name,{stacked=false}={}){
 const label=seatLabel(seat), safeName=escape(name);
 if(!label)return safeName;
 return stacked?'<span class="roster-card-seat">'+label+'</span><span class="roster-card-name">'+safeName+'</span>':
  '<span class="seat-person-inline"><span class="seat-number-inline">'+label+'</span> <span class="seat-name-inline">'+safeName+'</span></span>';
}
