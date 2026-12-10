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
 ['生涯與難度','<p>你將在同一所學校帶一屆導師班，從高一暑輔開始走過六學期。難度影響你的資歷與開局能力；不論難度，都是三年。</p><p>先建立姓名，查看六項能力。你可以重抽開局能力，再選擇任教科目；最後確認才會建立存檔。</p>'+
  steps('建立正式生涯',['選擇存檔與難度','輸入教師姓名','查看或重抽六項能力','選擇任教科目','確認建立生涯'])],
 ['時間與校園生活','<p>日程依固定校曆運作：上課、考試、校務、假日和寒暑輔各有不同安排。你不必管理個人課表。</p><p>可從月曆查固定日期和近期行程。翻月份只是在查資料，不會帶你跳到其他日期。</p>'],
 ['教師專業能力',definitions([
  ['教學能力','處理教材、教學節奏與學生的學習需求。'],['班級經營','維持班級運作並處理共同事務。'],
  ['溝通協調','釐清立場、傳達資訊與協調不同需求。'],['行政應對','處理校務程序、安排與工作交接。'],
  ['危機處理','面對突發情況並判斷可行的處置。'],['情緒調適','承接壓力、整理情緒並維持行動節奏。']
 ])+'<p>這六項是長期能力。正式故事結果可能改變它們；筆記本顯示實際保存的紀錄。</p>'],
 ['教師身心狀態',definitions([['精神','目前可用的精神與注意力。'],['熱忱','對教師工作的當前投入感。'],
  ['情緒','當下的情緒狀況。'],['掌控','目前對處境與工作的掌握感。']])+
  '<p>這四項是會波動的獨立狀態，不等於長期能力。事件結算與正式恢復各依既定時機入帳；狀態歸零時，依學期失敗流程處理。</p>'],
 ['學生與班級經營','<p>從班級人物查看座號、學籍和老師已知道的資訊。班上有人轉出時，舊座號留空；轉入生依制度加入。</p><p>人物關係值是該人物對導師的公開紀錄，不是他的完整性格，也不等於總好感。</p>'],
 ['家長與親師互動','<p>照顧者的身分及主要聯絡人以名冊為準。這些公開數值分開描述不同態度；高信任和高督促可以同時存在。</p>'+definitions(relationships)],
 ['學業與成績','<p>各科學期成績依平時表現及正式考試加權。一般學期為平時 40%、三次段考各 20%；高三下為平時 40%、第一段考及畢業考各 30%。模考不計入學期成績。</p><p>班排名與同年級排名依公布時的正式成績計算。加權平均會依各科的學分數調整，名次相同者並列。尚未公布、缺考或缺資料，不等於零分。</p><p>一般生科目學期成績達 60 分取得學分；40 分以上、未達及格者才具備該科補考分數資格。其他身分以校方確認的適用標準為準。</p>'+
  definitions([['補考','對已修讀且符合補考資格的科目，在校方安排的時段補考。'],['補修','補上過去未曾修讀、需要補足的課程。'],['重修','對已修讀但尚未取得學分的科目，依安排重新學習並完成評量。']])+
  steps('學業紀錄如何出現',['校方正式評量','成績公布','筆記本查閱成績與排名','依資格處理學分或補救'])],
 ['高三升學與畢業','<p>高三依校曆進行模考、學測、英聽，以及特殊選才、繁星推薦、申請入學等已接入的程序。不同路線有自己的校內與正式時程；學校公布後才可查結果。分科相關工作依當時已發生的程序記錄，任期後尚未發生的結果保持未知。</p><p>高中畢業資格不等於大學錄取。遊戲採用的正式修業門檻為完成六學期，修課至少 182 學分，修畢規定必修，且國文與外語各修讀至少 24 學分、實作類至少 4 學分；取得至少 150 學分，其中必修至少 102、選修至少 40，獎懲相抵後未滿三大過。修業條件完成、取得至少 120 學分但未達畢業資格者，可符合修業證明資格。</p><p>畢典後仍有六月善後。任期完成後，可以用原存檔唯讀查閱已保存的結屆與升學紀錄。</p>'],
 ['故事與選擇','<p>日常時段可能遇到不同事件。有些帶選項，有些按頁閱讀到結束。選擇可能改變教師能力、身心狀態，以及與學生和照顧者的關係。</p><p>已正式確認的結果會保存。重進遊戲是延續，不是重新挑選結果。</p>'],
 ['生活與自我照顧','<p>導師也有私人時間及假日。一般平日不會自動恢復；合法一般假日最後時段結束後，四項狀態各恢復 1 點、最高 100。長假與特殊日程不視為普通假日逐日恢復。</p><p>新學期開始時，低於 40 的狀態補回 40，原已達到 40 的狀態不變；保底不會提前取消先前已成立的失敗。</p>'],
 ['生涯危機與結局','<p>四項身心狀態中任何一項實際達零，該學期會依正式時序判定失敗。讀完失敗結算後，你可重新挑戰當學期，或返回主選單保留失敗存檔。</p><p>三年成果分別從專業能力、身心狀態、班級經營、師生及親師關係呈現。尚未校準的分項或等第不會以假分數代替。</p>'],
 ['操作工具與存檔','<p>月曆看固定行程；筆記本查教師、人物、學業、事件與生涯；選單可切換存檔與調整設定。單純查閱不會推進日期。</p><p>正式遊戲進度會自動保存至目前槽。三個槽可匯出備份與匯入；完成槽維持唯讀，並保留合法覆蓋確認。</p>'+
  definitions([['月曆','查校方已安排的日期與行程。'],['筆記本','查教師、人物、學業、事件及生涯歷程。'],['選單','調整偏好、查看保存進度或選擇存檔。']])],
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
