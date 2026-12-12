'use strict';
// Exhibition only. Dates describe the pictured uniform, not event triggers.
const moments=[
 ['早自習',2.5,'晨讀之前','翻開今天的第一頁。'],
 ['午餐',2.5,'午間教室','飯盒一開，話也多了。'],
 ['午休',2.5,'午後片刻','把聲音放輕一點。'],
 ['放學',3,'校門黃昏','明天見。', 'school-gate-dusk','touching'],
 ['晚自習',3,'高二週一・留校夜讀','還有一盞燈亮著。','school-classroom-night','serious'],
 ['新生涯建立完成',5,'2026.07.20','從一張空白的名冊開始。'],
 ['課表揭示',3.5,'新學期','一週的節奏，排好了。'],
 ['週會開始',4,'週五・第六節','請各班依序入座。',hall],
 ['班會開始',4,'週五・第七節','今天，先聽你們說。'],
 ['筆記本開啟',2.5,'隨筆','把這一刻記下來。'],
 ['人物關係圖開啟',2.5,'人物卡','從一個名字開始。'],
 ['成績總覽開啟',2.5,'成績冊','攤開這一頁。',day,'serious'],
 ['歷史紀錄開啟',2.5,'時間軸','沿著足跡往回看。'],
 ['學期回顧開啟',4,'學期剪影','那些尋常的日子。',dusk,'touching'],
 ['畢業紀念冊開啟',6,'封存後・相簿','照片裡，還是那間教室。',day,'touching'],
 ['完成槽回顧開啟',3.5,'唯讀回顧','再讀一次，當年的我們。',dusk,'touching'],
 ['三年封存完成',7,'完成槽・封存','三年的光景，收好了。', 'school-gate-dusk','touching'],
 ['高一升高二',7,'2027.07.19','黑板上，多了一筆。'],
 ['高二升高三',7,'2028.07.24','最後一個學年，開始了。',day,'serious'],
 ['三年回憶年表',11,'封存後・年表','原來，已經走了這麼遠。',gate,'touching']
];
moments.forEach(([title,seconds,date,caption,bg=day,music='school'],i)=>{
 const id=i+1;
 const names=id<=5?['光影推近','側移掠景','人物交替']:[date];
 const scenes=id===20?[gate,day,'school-courtyard-day','school-gate-dusk']:
  id===15?[day,'school-courtyard-day',dusk]:[bg];
 const versions=names.map(name=>version(name,date,...scenes.map((bg,k)=>({
  bg,caption,students:[id,id+20],wear:(id===15||id===20)&&k===1?winter:summer
 }))));
 program.push({title,seconds,music,versions,moment:id});
});

function momentScene(t){
 const {w,h}=layouts[mode], tall=h>w;
 const id=program[index].moment, p=t/duration;
 const {n,u}=cutAt(t), {image,people,caption}=shots[n];
 ctx.textBaseline="middle";
 const mid=w/2, gold='#ffdf98', ink='#20423e', paper='#fff4d8';
 const phase=(a,b)=>ease((p-a)/(b-a));
 const box=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b)};
 const zoom=1.12+(variant===1?0:.09*ease(u));
 const pan=variant===1?.11*(ease(u)-.5):0;
 ctx.save();
 ctx.drawImage(image,w*((1-zoom)/2+pan),h*((1-zoom)/2),w*zoom,h*zoom);
 box(0,0,w,h,id===19?'#14264688':id>=10?'#10263165':'#15293a20');
 const light=id===5?'#a2caff70':id===3?'#daeaff65':'#ffd48399';
 glow(w*(.14+.7*ease(u)),h*.12,h*.73,light);
 // Light follows the room: slatted morning sun, quiet blinds, or fluorescent night.
 if(id<=5){
  ctx.save();
  ctx.transform(1,0,-.27,1,0,0);
  for(let j=0;j<7;j++)box(w*(j*.22+.11*p),0,w*(id===3?.16:.09),h,
    id===3?'#14304b29':id===5?'#a8deff0d':id===4?'#ffac5320':'#fff5c523');
  ctx.restore();
  if(id===5)glow(mid,h*.08,h*.42,'#b0ecff93');
  if(id===1||id===4)for(let j=0;j<24;j++){
   const x=w*((j*.618+.08*p)%1),y=h*((j*.371+.15*p)%1);
   box(x,y,4,4,'#fff5c4ac');
  }
 }
 const cards=id===6||id===7||(id>=10&&id<=17)||id===20;
 if(!cards){
  people.forEach((person,i)=>{
   const side=i?1:-1;
   const enter=phase(.02+i*(variant===2?.29:.08),.33+i*(variant===2?.29:.08));
   ctx.globalAlpha=enter;
   const inset=id>=18||id===9;
   portrait(person,w*(.5+side*((tall?.23:inset?.34:.21)+.13*(1-enter))),
    h*(tall?1.06:1.17)+5*Math.sin(4*t+i),h*(tall?(inset?.67:.79):1.04),
    id===3||id===5?0:Number(p>.53+i*.09));
  });
  ctx.globalAlpha=1;
 }
 // A single design space for the book, chalkboard and photograph frames.
 ctx.save();
 ctx.translate(mid,h*(cards?.436:tall?.21:.32));
 const scale=Math.min(w/940,h/840);
 ctx.scale(scale,scale);
 if(cards){
  const seal=id===17, album=id===15, archive=id===16||seal;
  const close=seal?phase(.8,1):0;
  ctx.translate(0,480*close+65*(1-phase(0,.28)));
  ctx.scale(1-.48*close,1-.48*close);
  ctx.globalAlpha=1-close;
  const cover=archive?'#7b4833':ink;
  for(let j=3;j>=0;j--){
   ctx.save();
   const gather=seal?(1-phase(.08*j,.22+.08*j)):1;
   ctx.rotate(j*.024*gather);
   box(-370+j*8*gather,-245-j*10*gather,740,490,j?j%2?'#d4b88b':paper:cover);
   ctx.restore();
  }
  box(-361,-236,722,472,id===11?'#244850':id===12?'#e0eced':paper);
  if(id===10){
   for(let k=0;k<10;k++)box(-380,-195+k*43,42,12,'#b18556');
   box(268,-245,44,124*phase(.05,.44),'#b64f3c');
  }
  if(id===6||id===16||id===14){
   const tag=id===6?'2026  /  07':id===16?'唯 讀':'學 期';
   box(-352,-229,185,80,'#905139');
   label(tag,-260,-188,26,paper);
  }
  if(id===7||id===12){
   for(let j=0;j<6;j++){
    const x=-330+132*j;
    box(x,-145,2,315*phase(.04*j,.4+.04*j),'#ae9276');
    box(-330,-145+63*j,660*phase(.03*j,.4+.03*j),2,'#ae9276');
    if(j<5&&id===7)label('一二三四五'[j],x+66,-114,23,ink);
   }
  }else if(id===11){
   for(const side of [-1,1]){
    box(0,0,side*180*phase(.2,.8),3,gold);
    for(const step of [-1,1])label('○',side*118,step*132,30,gold);
   }
  }else if(id===13||id===20){
   box(-320,164,640*(id===20?p:phase(.05,.75)),4,'#a9673e');
   const count=id===20?4:5;
   for(let k=0;k<count;k++){
    const x=-285+570*k/(count-1);
    label('●',x,166,24,(id===20?k<=n:k/5<p)?'#b15335':'#d8c8ad');
    if(id===20&&k<=n)label(String(2026+k),x,205,28,ink);
   }
  }else{
   for(let j=0;j<7;j++)box(-320,-104+j*48,640*phase(.02*j,.34+.02*j),2,'#d4b88b');
   box(-2,-230,4,460,'#dfcba4');
  }
  const title=album?(2026+n)+' — '+(2027+n):id===20?String(2026+n):program[index].title.replace(/開啟|完成$/,'');
  label(title,0,-183,40,id===11?gold:ink);
  if(id===7){
   for(let j=0;j<5;j++)box(-312+132*j,-70+j%3*63,96*phase(.08*j,.35+.08*j),29,['#daa565','#82a99f'][j%2]);
  }
  if(id===12||id===10||id===13){
   for(let j=0;j<4;j++)box(-291,-69+48*j,(234+j%2*92)*phase(.09*j,.48+.09*j),7,id===12?'#638c9a':'#af805e');
  }
  people.forEach((person,i)=>{
   const side=i?1:-1;
   ctx.save();
   const enter=ease((u-.08*i)*3.8);
   if(id===7){
    ctx.translate(side*272,145+75*(1-enter));ctx.scale(.46,.46);
   }else if([10,12,13].includes(id)){
    ctx.translate(204+72*(1-enter),side*75+15);ctx.scale(.49,.49);
   }else ctx.translate(side*(id===11?224:156),75*(1-enter));
   ctx.rotate(side*(.05+.17*(1-enter)));
   box(-116,-135,232,278,'#bda787');
   box(-120,-140,232,278,'#fffdf4');
   ctx.beginPath();ctx.rect(-109,-129,210,240);ctx.clip();
   box(-110,-130,212,242,i?'#dec8ab':'#a7c9c3');
   const cell=id===12?0:1;
   const height=480000/(person.meta.bounds[cell][3]*person.meta.scales[cell]);
   portrait(person,-4,365,height,cell);
   ctx.restore();
  });
  if(id===11)label('◇',0,0,56,gold);
  if(id===10||id===14||album||id===16||id===6){
   const fold=1-ease(u*3);
   box(-368,-242,736*fold,484,cover);
   if(fold>.7)label(album?'畢 業 紀 念 冊':versionData.date,0,0,43,gold);
  }
  if(seal){
   const drop=phase(.42,.59);
   ctx.translate(0,108*drop);
   box(-372,-45-720*(1-drop),744,90,'#9c3f2c');
   ctx.globalAlpha=phase(.56,.66)*(1-close);
   label('封　存',0,0,54,gold);
   glow(0,0,300,'#ffdc8377');
  }
 }else if(id>=18||id===9){
  box(-310,-140,620,280,'#ac7950');box(-298,-128,596,256,'#163936');
  const change=phase(.21,.46),write=phase(.46,.76);
  const chalk=(word,amount)=>{
   ctx.save();ctx.beginPath();ctx.rect(-280,-90,560*amount,180);ctx.clip();
   label(word,0,0,102);ctx.restore();
  };
  if(id===9)chalk('班　會',phase(0,.5));
  else{
   chalk(id===18?'高　一':'高　二',1-change);
   chalk(id===18?'高　二':'高　三',write);
   box(-214,84,428*write,5,gold);
   if(id===19){
    const flip=phase(.22,.58);
    ctx.translate(0,161);ctx.scale(1,Math.abs(Math.cos(Math.PI*flip)));
    box(-116,-46,232,92,paper);box(-116,-46,232,14,'#ae4534');
    label(flip<.5?'2027':'2028',0,5,44,ink);
   }else{
    for(let j=0;j<28;j++)box(270-540*change+35*Math.sin(j),j*7-100+30*change,4,4,'#ffffff83');
   }
  }
 }
 ctx.restore();
 const shade=ctx.createLinearGradient(0,h*.68,0,h);
 shade.addColorStop(0,'#081f2900');shade.addColorStop(1,'#061e29fa');
 ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 ctx.globalAlpha=phase(.04,.32);
 label(program[index].title,mid,h*.825,34,gold);
 label(caption,mid,h*.91,tall?47:52);
 ctx.globalAlpha=1;
 if(n)box(0,0,w*(1-ease(u*5)),h,paper);
 ctx.restore();
}
