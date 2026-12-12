'use strict';
// Independent showcase. Calendar dates are curated examples, never game triggers.
const grades=['高一','高二','高三'];
const terms=grades.flatMap(g=>[g+'上',g+'下']);
const hall='school-auditorium-shared',gate='school-gate-day';
const entrance='outside-exam-venue-entrance-day',lounge='outside-exam-candidate-lounge-day';
const winterSport='sports-winter',summerSport='sports-summer';
function register(art,title,seconds,music,students,locations,dates,names,words,wardrobe){
  const versions=dates.split(' ').map((date,i)=>{
    const name=names[i];
    const wear=Array.isArray(wardrobe)?wardrobe[i]:wardrobe;
    const bg=Array.isArray(locations)?locations[i]:locations;
    return version(name,date.replaceAll('-','.'),{bg,students,wear,caption:words[i]??words[0]});
  });
  program.push({title,art,seconds,music,versions});
}
register('gate','新學年開學',6,'school',[1,21],gate,
 '2026-08-24 2027-08-23 2028-08-28',grades,
 ['從今天起，是高中生了。','又走過這道校門。','最後一次，迎接新學年。'],summer);
register('thanks','教師節活動',7,'touching',[2,3,22],hall,
 '2026-10-01 2027-09-30 2028-09-27',grades,['老師，謝謝您。'],summer);
register('night','萬聖節活動',6,'absurd',[4,5,23],'school-courtyard-day',
 '2026-10-27 2027-10-26 2028-10-30',grades,['今天的校園，有點不一樣。'],summer);
register('stars','聖誕晚會',9,'touching',[6,7,24],'school-auditorium-christmas',
 '2026-12-24 2027-12-23 2028-12-21',grades,['燈亮了，晚會開始。'],winter);
register('fair','春季園遊會',7,'playful',[8,25,26],'school-spring-fair-stalls-day',
 '2027-05-14 2028-05-19 2029-05-18',grades,['商家攤位前，先逛哪一攤？'],summerSport);
register('visit','日本學校參訪',8,'school',[9,27,28],gate,
 '2026-11-11',['高一上'],['歡迎來到我們的學校！'],summer);
register('clubs','社團成果發表',6,'playful',[10,29],day,
 '2027-01-08 2027-06-04 2028-01-07 2028-06-16',terms,
 ['這學期的練習，今天見。'],[winter,summer,winter,summer]);
register('parents','家長日／親師座談',6,'school',[11,30],day,
 '2026-09-05 2027-02-27 2027-09-04 2028-02-26 2028-09-09 2029-03-03',terms,
 ['留一點時間，聽彼此說。'],[summer,winter,summer,winter,summer,winter]);
register('future','升學輔導／大學博覽會',8,'school',[12,31,32],'school-auditorium-university-fair-day',
 '2027-03-15 2028-03-13',['高一下','高二下'],['有好多條路，慢慢看。'],winter);
register('camp','寒暑輔開始',5.5,'school',[13,33],
 [gate,day,gate,day,gate],'2026-07-20 2027-01-25 2027-07-19 2028-02-07 2028-07-24',
 ['高一暑輔','高一寒輔','高二暑輔','高二寒輔','高三暑輔'],['輔導課的第一個早晨。'],[summer,winter,summer,winter,summer]);
register('break','寒暑假開始',6,'touching',[14,34],dusk,
 '2027-01-30 2027-07-01 2028-01-22 2028-07-01',
 ['高一寒假','高一暑假','高二寒假','高二暑假'],['下回見，教室。'],[winter,summer,winter,summer]);
register('year','新年跨年',7,'touching',[15,35],'school-classroom-night',
 '2027-01-01 2028-01-01 2029-01-01',['2027','2028','2029'],['日曆翻過一頁。'],winter);
register('mock','學測模擬考',5.5,'serious',[16,36],day,
 '2028-07-27 2028-09-06 2028-10-26 2028-12-13',['第一次','第二次','第三次','第四次'],
 ['第一天，沉住氣。'],[summerSport,summer,summerSport,winter]);
register('gsat','正式學測開考',8,'serious',[17,37],entrance,
 '2029-01-20',['首日'],['考場入口　・　開考在即'],winter);
register('subject','分科模擬考',5.5,'serious',[18,38],day,
 '2029-03-01 2029-05-02',['第一次','第二次'],['分科模考　・　應試同學準備'],[winterSport,summer]);
register('last','高三畢業考',6,'serious',[19,39],day,
 '2029-05-09',['高三下'],['畢業考首日，準備作答。'],summer);
register('ast','分科測驗開考',8,'serious',[20,40],[entrance,lounge],
 '2029-07-14 2029-07-15',['第一天','第二天'],['只限當日報考科目'],summer);

// Photos are shown in a separate album prologue, not composited as attendees.
const album=new Set(['parents','year','break','gsat','subject','ast']);
const exams=new Set(['mock','gsat','subject','last','ast']);
function photoIntro(people,w,h,u){
  const opacity=1-ease((u-.27)/.13);
  if(!opacity)return;
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.fillStyle='#143634';ctx.fillRect(0,0,w,h);
  people.forEach((person,i)=>{
    ctx.save();
    const side=i?1:-1;
    ctx.translate(w/2+side*187,h*.48+side*16+(1-ease(u*6))*70);
    ctx.rotate(side*.075);
    ctx.fillStyle='#fff7e0';ctx.fillRect(-172,-225,344,464);
    ctx.fillStyle=i?'#b8d3ce':'#f5c5a0';ctx.fillRect(-157,-210,314,400);
    ctx.beginPath();ctx.rect(-157,-210,314,400);ctx.clip();
    portrait(person,0,357,555,0);
    ctx.restore();
  });
  label('班級相簿　／　回憶照片',w/2,h*.48+332,38);
  ctx.restore();
}
function emblem(x,y,r,angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,m=i%2?r*.25:r;
    ctx.lineTo(m*Math.cos(a),m*Math.sin(a));
  }
  ctx.fill();ctx.restore();
}
function dial(x,y,t,art){
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#102e35ed';ctx.strokeStyle='#f4dcad';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(0,0,98,0,Math.PI*2);ctx.fill();ctx.stroke();
  for(let i=0;i<12;i++){
    ctx.rotate(Math.PI/6);ctx.fillStyle='#f4dcad';ctx.fillRect(-2,-87,4,11);
  }
  // Deliberately unnumbered; no claim about the official exam time.
  ctx.rotate(Math.floor(t*3)*Math.PI/30);
  ctx.fillStyle='#f4dcad';ctx.fillRect(-3,-66,6,75);ctx.restore();
  const code={mock:'模 擬',gsat:'學 測',subject:'分 科 模 考',last:'畢 業 考',ast:'分 科'}[art];
  label(code,x,y+153,34);
}
function accents(art,w,h,t,u){
  if(art==='fair'&&t>1.4)festival(w,h,t-1.4,true);
  if(art==='clubs'||art==='stars'){
    for(const side of [-1,1]){
      ctx.save();ctx.translate(w*(.5+side*.4),0);ctx.rotate(side*(.28+.12*Math.sin(t*2)));
      const light=ctx.createLinearGradient(0,0,0,h*.85);
      light.addColorStop(0,'#fffad0e0');light.addColorStop(1,'#fff7ca00');
      ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-215,h);ctx.lineTo(215,h);ctx.fill();ctx.restore();
    }
  }
  if(['thanks','stars','night','visit','future','year'].includes(art)){
    ctx.fillStyle=art==='night'?'#ffc062':'#ffefae';
    for(let i=0;i<36;i++){
      const x=w*((i*.618)%1),y=h*((i*.437+t*.06)%1);
      const r=4+8*(1+Math.sin(t*3+i))/2;
      if(art==='thanks'||art==='visit'){
        ctx.beginPath();ctx.ellipse(x,y,r*1.5,r*.55,i+t,0,Math.PI*2);ctx.fill();
      }else emblem(x,y,r,i+t*.35);
    }
  }
  if(art==='camp'||art==='gate'||art==='break'){
    const glow=ctx.createRadialGradient(0,h*.24,0,0,h*.24,w*.86);
    glow.addColorStop(0,'#ffedb9bc');glow.addColorStop(1,'#fff3d400');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  }
  if(art==='night'){
    ctx.fillStyle='#39245355';ctx.fillRect(0,0,w,h);
    for(let i=0;i<12;i++){
      const x=(i+.5)*w/12,y=65+26*Math.sin(t+i*.8);
      ctx.fillStyle=i%2?'#663e79':'#ffc270';
      ctx.beginPath();ctx.moveTo(x-25,y);ctx.lineTo(x+25,y);ctx.lineTo(x,y+50);ctx.fill();
    }
  }
}
function encounter(t){
  const {w,h}=layouts[mode],tall=h>w;
  const {art,title}=program[index];
  const {image,people,caption}=shots[0];
  const u=t/duration, memory=album.has(art),exam=exams.has(art);
  const special=art==='ast'||art==='gsat';
  const phase=ease((u-.04)/.9),zoom=1.09+.075*phase+(special ? .16*(1-ease((t-3)/3)):0);
  const pan=(phase-.5)*.075;
  ctx.drawImage(image,w*((1-zoom)/2+(tall?0:pan)),h*((1-zoom)/2+(tall?pan:0)),w*zoom,h*zoom);
  ctx.save();
  accents(art,w,h,t,u);
  if(art==='stars') stage(w,h,t,true);
  if(memory){
    ctx.fillStyle=art==='year'?'#082232af':'#08223255';
    ctx.fillRect(0,0,w,h);
  }else{
    const trio=people.length===3;
    people.forEach((person,i)=>{
      const delay={thanks:2.4,stars:1.6,fair:1.8,visit:3,future:4.25}[art]||0;
      const enter=ease(((t-delay)/(duration-delay)-.12-i*.085)/.23);
      const middle=trio&&i===2;
      const side=middle?0:i?1:-1;
      const spread=tall?(trio ? .264:.215):(trio||exam ? .29:.19);
      const depth=tall?(trio?(middle ? .70:.80):.79):1.02;
      const base=tall?(trio?(middle?1.055:1.015):1.035):1.145;
      ctx.globalAlpha=enter;
      const smile=!exam&&u>.57+i*.065;
      portrait(person,w*(.5+side*(spread+.1*(1-enter))),h*base+Math.sin(3*t+i)*4,
       h*depth*(.95+.05*enter),smile?1:0);
    });
  }
  ctx.globalAlpha=1;
  ctx.shadowColor='#071c22';ctx.shadowBlur=12;
  if(exam)dial(w/2,h*(special ? .5:memory ? .43:tall ? .15:.31),t,art);
  if(art==='year'){
    const turn=ease((u-.55)/.17);
    ctx.save();ctx.translate(w/2,h*.48);
    ctx.scale(1,Math.max(.01,Math.abs(1-2*turn)));
    ctx.fillStyle='#fff5df';ctx.fillRect(-285,-160,570,320);
    ctx.fillStyle='#aa4835';ctx.fillRect(-285,-160,570,32);
    ctx.shadowBlur=0;
    const year=Number(versionData.name);
    label(String(turn<.5?year-1:year),0,24,120,'#183b39');
    label(turn<.5?'12 月 31 日':'1 月 1 日',0,109,44,'#aa4835');
    ctx.restore();
  }
  if(art==='parents'||art==='break'){
    ctx.fillStyle='#123732e6';ctx.fillRect(w/2-320,h*.44-76,640,152);
    label(art==='parents'?'親 師 座 談':versionData.name,w/2,h*.44+21,58);
  }
  const shade=ctx.createLinearGradient(0,h*.62,0,h);
  shade.addColorStop(0,'#0a222700');shade.addColorStop(1,'#061c22fa');
  ctx.fillStyle=shade;ctx.fillRect(0,h*.62,w,h*.38);
  const center=w/2;
  const line=260*ease(u*4);
  ctx.fillStyle='#ffe2aa';ctx.fillRect(center-line,h*.842,2*line,2);
  label(versionData.date+'   /   '+versionData.name,center,h*.81,tall?35:29,'#ffdda1');
  const switchAt=memory ? .7:.54;
  const swap=ease((u-switchAt)/.12);
  ctx.globalAlpha=Math.abs(1-2*swap);
  label(swap<.5?title:caption,center,h*.921,tall?50:54);
  ctx.restore();
  schoolCue(art,w,h,t);
  if(memory)photoIntro(people,w,h,special?t/6.5:u);
  if(art==='gate'){
    const curtain=w*.5*(1-ease(u*5));
    ctx.fillStyle='#112e2f';ctx.fillRect(0,0,curtain,h);ctx.fillRect(w-curtain,0,curtain,h);
  }
}
