/** The game's fixed exam dates are still owned by admissionCalendar. Use the
 * CEEC's three-day subject order; Chinese is one mark across its two sections.
 * https://www.ceec.edu.tw/files/file_pool/1/0p300297490221082628/115%E5%AD%B8%E5%B9%B4%E5%BA%A6%E5%AD%B8%E6%B8%AC%E5%A0%B1%E5%90%8D%E8%87%AA10%E6%9C%8828%E6%97%A5%E8%87%B311%E6%9C%8811%E6%97%A5%28%E6%96%B0%E8%81%9E%E7%A8%BF%29.pdf#page=4
 */
import {addDays} from './civil.js';
const order=Object.freeze([Object.freeze(['數學A','自然']),Object.freeze(['英文','國文']),Object.freeze(['數學B','社會'])]);
export function gsatExamDays(node){
 if(node?.kind!=='gsat-exam'||node.dates?.length!==3||node.dates[2]!==node.date||
    !node.dates.every((date,i)=>i===0||date===addDays(node.dates[i-1],1)))
  throw new RangeError('GSAT: three consecutive calendar slots must be planned in date order');
 return node.dates.map((date,i)=>({date,subjects:order[i]}));
}
