/** Display only the official game calendar; never claim a scheduled result
 * was published or a student confirmed just because a date exists. */
import {POST_GRADUATION_MILESTONES,AUGUST_PREFERENCE_WINDOW} from "../src/calendar/post-graduation.r-5dc4b494a07ab653.js";
const examDays=POST_GRADUATION_MILESTONES.filter(node=>node.kind==='exam').map(node=>node.date);
const release=POST_GRADUATION_MILESTONES.find(node=>node.kind==='publication').date;
const allocation=POST_GRADUATION_MILESTONES.find(node=>node.kind==='allocation').date;
const date=value=>'<time datetime="'+value+'">'+value+'</time>';
export function renderPlannedSummerCalendar(stage){
 if(!['teacher-frozen','admissions-pending'].includes(stage))return '';
 return '<details data-summer-admissions-calendar><summary>查看分科與分發時程</summary>'+
  '<p>以下是遊戲內時程，升學結果尚未封存。</p><dl>'+
  '<dt>分科測驗</dt><dd>'+date(examDays[0])+'～'+date(examDays[1])+'</dd>'+
  '<dt>分科成績公布</dt><dd>'+date(release)+'</dd>'+
  '<dt>登記分發志願</dt><dd>'+date(AUGUST_PREFERENCE_WINDOW.start)+'～'+date(AUGUST_PREFERENCE_WINDOW.end)+'</dd>'+
  '<dt>分發放榜</dt><dd>'+date(allocation)+'</dd>'+
  '</dl><p>放榜與確認錄取是不同階段。</p></details>';
}
