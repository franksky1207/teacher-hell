export const AVG_TEXT_PREF='teacher-hell:avg-text:v1';
export const AVG_TEXT_SIZES=Object.freeze({small:'小',normal:'標準',large:'大'});
export function readAvgTextSize(storage){
 try{const value=storage?.getItem(AVG_TEXT_PREF);return Object.hasOwn(AVG_TEXT_SIZES,value)?value:'normal';}catch{return 'normal';}
}
export function setAvgTextSize(root,value,storage){
 if(!root?.dataset||!Object.hasOwn(AVG_TEXT_SIZES,value))return false;
 root.dataset.avgTextSize=value;
 try{storage?.setItem(AVG_TEXT_PREF,value);}catch{}
 return true;
}
export function renderPlayerSettings(size='normal'){
 if(!Object.hasOwn(AVG_TEXT_SIZES,size))size='normal';
 return '<section class="player-settings"><h3>播放與閱讀</h3><label><input type="checkbox" data-music-enabled> 背景音樂</label>'+
  '<label>音量 <input type="range" data-music-volume min="0" max="100"><output data-music-volume-label></output></label>'+
  '<label>劇情文字 <select data-avg-text-size>'+Object.entries(AVG_TEXT_SIZES).map(([id,label])=>
   '<option value="'+id+'"'+(id===size?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
  '<p>偏好保存在這台裝置，三個存檔槽共用。不會改變故事、數值或存檔。</p></section>';
}
