// 純展示資料。每組是兩個正式美術編號，沒有座號或成績。
const pairs = [[15,30],[1,21],[2,22],[3,23],[4,24],[5,25],[6,26],[7,27],[8,28],[9,29],
 [10,31],[11,32],[12,33],[13,34],[14,35],[16,36],[17,37],[18,38],[19,39],[20,40]];
const summer='uniform-summer', winter='uniform-winter';
const day='school-classroom-day', dusk='school-classroom-dusk';
const shot=(bg,caption,group,wear=summer,cell=null)=>({bg,caption,group,wear,cell});
const version=(name,date,...shots)=>({name,date,shots});
const program=[
 {title:'第一次進教室',seconds:9,music:'school',versions:[
  version('高一暑輔','2026.07.20',shot(day,'',0),shot(day,'',1))]},
 {title:'運動會與校慶',seconds:10,music:'playful',versions:
  ['高一','高二','高三'].map((grade,i)=>version(grade,(2026+i)+'.12.'+['11–12','10–11','08–09'][i],
    shot('school-field-day','運動會　｜　最後一棒！',2+i,'sports-winter'),
    shot(i===2?'school-courtyard-day':'school-anniversary-stalls-day',
      i===2?'校慶　｜　今年，換我們逛校園':'校慶　｜　我們班開張了！',2+i,'sports-winter')))},
 {title:'班呼、校歌與英文歌曲',seconds:8,music:'conflict',versions:
  ['班呼與校歌','英文歌曲'].map((name,i)=>version(name,['2027.04.09','2027.11.19'][i],
   shot('school-auditorium-competition-day',i?'英文歌曲　｜　和聲響起':'班呼與校歌　｜　全班一聲',5+i)))},
 {title:'校外教學',seconds:7,music:'absurd',versions:
  ['科學博物館','自然生態園區','歷史文化園區'].map((name,i)=>version(name,
   ['2026.12.04','2027.05.07','2027.12.03'][i],
   shot('fieldtrip-'+['grade1-fall','grade1-spring','grade2-fall'][i]+'-day',name,7+i,'casual',[0,2,1][i])))},
 {title:'高二畢業旅行',seconds:19,music:'playful',versions:[version('三天兩夜','2028.05.10–12',
  ...['rest-stop-day','creative-park-day','hotel-lounge-night','amusement-park-day','evening-party-night','old-street-day','gate'].map((bg,i)=>{
   const n=[0,0,0,1,1,2,2][i];
   return shot(i===6?'school-gate-dusk':'graduation-'+bg,'第'+(n+1)+'天　｜　'+
    ['下車，伸個懶腰','文創園區','飯店集合','遊樂園','今晚的舞台','老街散步','遊覽車回到校門口'][i],10+n,'casual',3+n);
  }))]},
 {title:'學期結束',seconds:5.5,music:'home',versions:
  ['高一上','高一下','高二上','高二下','高三上','高三下'].map((name,i)=>version(name,
   ['2027.01.22','2027.06.30','2028.01.19','2028.06.30','2029.01.19','2029.06.29'][i],
   shot(i%2?dusk:day,name+'　｜　第 '+(i+1)+' 學期結束',13+Math.floor(i/2),i%2?summer:winter)))},
 {title:'學測成績公布',seconds:8,music:'serious',versions:[version('高三下','2029.02.26',
  shot('school-corridor-day','學測成績公布',16,winter))]},
 {title:'畢業典禮',seconds:17,music:'touching',versions:[version('畢業日','2029.06.01',
  shot('school-auditorium-graduation-day','畢業典禮',17),
  shot(day,'還記得，第一次進教室嗎？',0),
  shot('school-auditorium-graduation-day','恭喜畢業！',18),
  shot('school-gate-dusk','老師，再見。',17))]},
 {title:'三年總評揭曉',seconds:11,music:'school',versions:
  [...'SABCDE'].map(rank=>version('示範・'+rank,'2029.06.29',shot(dusk,'三年總評',19)))}
];
