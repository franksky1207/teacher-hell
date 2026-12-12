/** Player-facing instructions. No development details, spoilers or balance coefficients. */
const relationships=[
 ['信任','相信導師會履約並妥善處理事情。'],['親近','情感上願意靠近與交流。'],['尊重','敬重導師的為人和原則，不等於肯定專業。'],
 ['不滿','對導師感到反感或不滿。'],['專業肯定度','認可專業表現或工作成果。'],['專業質疑度','對專業表現的疑慮，與私人不滿不同。'],
 ['規範接受度','是否認同導師的規範，不等於會配合具體安排。'],['安排配合度','願意配合導師具體安排。'],['決策支持度','支持導師的處理立場，不表示本人也會出力。'],
 ['進度督促度','追問事情進度，不等於擁有正式監督權。'],['協商彈性','協商時調整自己要求的意願。'],['協調合作度','願不願意溝通、一起分工。'],
 ['人力投入度','願意且能實際投入協助。'],['資源提供度','願意且能提供合法資源。'],['程序變更要求度','期待調整處理程序，不表示規則已經改變。'],
 ['導師關注度','留意導師的動態，不等於督促或問責。'],['決策介入度','嘗試影響具體決策，不代表有權指揮。'],['問責要求度','對已做的決策要求說明，不等於正式問責程序。'],
];
const definitions=rows=>'<dl class="career-guide__definitions">'+rows.map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+'</dl>';
const steps=(caption,items)=>'<figure class="career-guide__flow"><figcaption>'+caption+'</figcaption><ol>'+items.map(label=>'<li>'+label+'</li>').join('')+'</ol></figure>';
export const CAREER_GUIDE=Object.freeze([
 ['生涯與難度','<p>你將在同一所學校帶一屆導師班，從高一暑輔開始走過六學期。簡單、普通、困難分別從任教第 20、10、1 年開始，開局的能力和身心狀態也不同。不論選哪個難度，這段生涯都是三年。</p><p>先建立姓名，查看六項能力。你可以重抽開局能力，再選擇任教科目；最後確認才會建立存檔。</p>'+
  steps('建立正式生涯',['選擇存檔與難度','輸入教師姓名','查看或重抽六項能力','選擇任教科目','確認建立生涯'])],
 ['時間與校園生活','<p>日程依固定校曆運作：上課、考試、校務、假日和寒暑輔各有不同安排。你不必管理個人課表。</p><p>可從月曆查固定日期和近期行程。翻月份只是在查資料，不會帶你跳到其他日期。</p>'],
 ['教師專業能力',definitions([
  ['教學能力','處理教材、教學節奏與學生的學習需求。'],['班級經營','維持班級運作並處理共同事務。'],
  ['溝通協調','釐清立場、傳達資訊與協調不同需求。'],['行政應對','處理校務程序、安排與工作交接。'],
  ['危機處理','面對突發情況並判斷可行的處置。'],['情緒調適','承接壓力、整理情緒並維持行動節奏。']
 ])+'<p>這六項是長期能力。正式故事結果可能改變它們；筆記本顯示實際保存的紀錄。</p>'],
 ['教師身心狀態',definitions([['精神','目前可用的精神與注意力。'],['熱忱','對教師工作的當前投入感。'],
  ['情緒','當下的情緒狀況。'],['掌控','目前對處境與工作的掌握感。']])+
  '<p>這四項會隨遊戲進度變動，和六項長期能力分開。四項狀態下方的「救命卡」會顯示剩餘張數。一天結束、還沒進入隔天時，若出現使用提醒，可以選一項畫面顯示可恢復的狀態，手動用一張卡回復 6 點。</p><p>選「暫不使用」不會扣卡；還沒換日，可以從四項狀態下方再打開。用卡後先讀完提示，若還有可恢復的項目，可以再用一張。已經進入學期失敗時，不能用卡撤回。</p>'],
 ['學生與班級經營','<p>從班級人物查看座號、學籍和老師已知道的資訊。班上有人轉出時，舊座號留空；轉入生依制度加入。</p><p>人物關係值是該人物對導師的公開紀錄，不是他的完整性格，也不等於總好感。</p>'],
 ['家長與親師互動','<p>照顧者的身分及主要聯絡人以名冊為準。這些公開數值分開描述不同態度；高信任和高督促可以同時存在。</p>'+definitions(relationships)],
 ['學業與成績','<p>從「筆記本」的「學業成績」看個人成績、學分和修業紀錄。要比較全班，改開「班級總表」，可切換段考、學期成績、學測、分科和升學；點學生姓名可回到個人成績。尚未公布只表示還查不到結果，分數或級分為零則會照常顯示。</p><p>學期成績包含平時表現與正式考試，不含模考。全班的加權平均、班排名與年級排名，以正式公布的紀錄為準。科目尚未取得學分時，可查看這名學生適用的補救安排。</p>'+
  definitions([['補考','已修讀但未及格，且符合資格時，依校方安排再考一次。'],['補修','補上過去沒有修讀、現在需要補足的課程。'],['重修','已修讀但未取得學分，依安排重新修讀並接受評量。']])],
 ['高三升學與畢業','<p>高三的模考、英聽、學測和各升學管道，依月曆上各自的時程辦理。特殊選才、繁星推薦、一般申請、四技申請與分科分發走不同流程；到正式公布後，可從「班級總表」查成績及升學結果。</p><p>修業與畢業資格看高中課程紀錄，錄取則看各升學管道的結果，兩者分開。教師任期結算後，七、八月的報考、分發及確認仍可能在原存檔繼續。若存檔顯示「繼續升學與結局」，可從同一槽接著走；尚未公布或確認的結果，不是最後去向。</p>'],
 ['故事與選擇','<p>日常時段可能遇到不同事件。有些帶選項，有些按頁閱讀到結束。選擇可能改變教師能力、身心狀態，以及與學生和照顧者的關係。</p><p>已正式確認的結果會保存。重進遊戲是延續，不是重新挑選結果。</p>'],
 ['生活與自我照顧','<p>平日不會只因換日就自動恢復。一般假日結束時，身心狀態會回升；長假和特殊日程不會天天照一般假日的方式恢復。</p><p>新學期開始時，偏低的狀態可能回升；已經夠高的項目不會再提高。已判定失敗的學期，要走重試流程。</p>'],
 ['生涯危機與結局','<p>只要有一項身心狀態歸零，當學期就會失敗。讀完失敗結算後，可以重試當學期，或先回主選單。重試會從這個學期的起點重新開始：之前完成的學期保留，這次失敗嘗試的變化會撤回。</p><p>三年總評會顯示專業能力、身心狀態、班級經營、師生與親師關係的成果，以及總分和等第。升學後續處理完畢、確認完成生涯後，原存檔可唯讀回顧，不會再推進時間。</p>'],
 ['操作工具與存檔','<p>從遊戲主畫面的「月曆」、「筆記本」及「選單」開啟各項工具；「導師生涯指南」可從首頁或遊戲中的選單再打開。單純查閱不會推進日期。</p><p>進度會自動保存在目前的存檔槽。存檔保存在這個瀏覽器；要留備份，可到存檔管理匯出，之後再用「匯入存檔」還原。匯入到已有資料的槽會要求確認覆蓋。</p>'+
  definitions([['月曆','查校方已安排的日期與行程。'],['筆記本','查教師、人物、個人成績、班級總表、事件與生涯歷程。'],['選單','調整偏好、查看保存進度或選擇存檔。']])],
]);
const further=[[1,11],[6,11],[3,8],[9,10],[5,6],[4,8],[7,4],[6,10],[2,11],[3,10],[3,7],[0,1]];
export function renderCareerGuide(current=0){
 const index=Number.isSafeInteger(current)&&CAREER_GUIDE[current]?current:0;
 const pick=(n,active=false)=>'<button type="button" data-action="career-guide-chapter:'+n+'"'+(active?' aria-current="page"':'')+'>'+String(n+1).padStart(2,'0')+'　'+CAREER_GUIDE[n][0]+'</button>';
 return '<div class="career-guide"><div class="career-guide__navigation"><button type="button" class="career-guide__toggle" data-career-guide-toggle aria-expanded="false" aria-controls="career-guide-toc">章節｜'+CAREER_GUIDE[index][0]+'</button>'+
  '<nav class="career-guide__toc" id="career-guide-toc" aria-label="十二章目錄">'+CAREER_GUIDE.map((_,i)=>pick(i,i===index)).join('')+'</nav></div>'+
  '<article class="career-guide__article" tabindex="-1" aria-labelledby="career-guide-heading"><header><p>導師生涯指南・第 '+(index+1)+' 章／12</p><h3 id="career-guide-heading">'+CAREER_GUIDE[index][0]+'</h3></header>'+
  '<div class="career-guide__body">'+CAREER_GUIDE[index][1]+
  '<footer><h4>相關章節</h4>'+further[index].map(n=>pick(n)).join('')+'</footer></div></article></div>';
}

/** Replaces only the guide surface. Chapter controls deliberately bubble to the
 * game owner's existing view dispatcher; the mobile TOC toggle is local UI. */
export function mountCareerGuide(host,index=0,{focus=false}={}){
 host.innerHTML=renderCareerGuide(index);
 const frame=host.firstElementChild;
 const asset=variant=>new URL('./web/assets/backgrounds/'+variant+'/school-gate-day.webp',host.ownerDocument.baseURI).href;
 frame.style.setProperty('--guide-art-desktop','url('+JSON.stringify(asset('desktop'))+')');
 frame.style.setProperty('--guide-art-mobile','url('+JSON.stringify(asset('mobile'))+')');
 const nav=frame.querySelector('.career-guide__navigation');
 const toggle=nav.querySelector('[data-career-guide-toggle]');
 toggle.addEventListener('click',()=>{
  const open=nav.toggleAttribute('data-expanded');
  toggle.setAttribute('aria-expanded',String(open));
 });
 if(focus)frame.querySelector('.career-guide__article').focus({preventScroll:true});
 return frame;
}
