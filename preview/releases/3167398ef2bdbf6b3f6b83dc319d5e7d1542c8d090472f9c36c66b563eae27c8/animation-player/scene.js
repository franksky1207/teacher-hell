'use strict';
const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let duration = program[0].seconds;
const layouts = {
  desktop: { w:1600, h:900, board:.377, font:63, pan:[.06,0],
    // horizontal centre, baseline, scale by depth
    seats:[[.145,1.08,.99],[.86,1.08,.99],[.63,1.22,1.18],[.38,1.22,1.18]] },
  mobile: { w:900, h:1600, board:.475, font:48, pan:[0,-.064],
    seats:[[.28,1.015,.82],[.72,1.015,.82],[.79,1.22,.87],[.23,1.22,.87]] }
};
// Alpha bounds from web/portrait-calibration.json, calm and happy (top row).
const cast = [
  ['015',1, [52,98,408,956],[64,98,384,956]],
  ['001',.91,[20,16,472,1134],[36,16,442,1134]],
  ['030',.87,[40,52,430,1050],[32,84,450,984]],
  ['021',.87,[48,48,418,1052],[18,44,444,1056]]
];
async function load(path, objectURL) {
  const image = new Image();
  image.src = objectURL || new URL('assets/'+path,web);
  await image.decode();
  return image;
}
let mode = innerWidth < innerHeight ? 'mobile' : 'desktop';
let time = 0, start, frame;
function ease(t) {
  const x = Math.max(0,Math.min(1,t));
  return x*x*(3-2*x);
}
function classroom(t) {
  const {w,h,board,font,pan,seats,bg} = layouts[mode];
  const push = 1-(1-t/duration)**3;
  const zoom = 1.08+.16*push;
  const x = w*((1-zoom)/2+pan[0]*(push-.5));
  const y = h*((1-zoom)/2+pan[1]*(push-.5));
  ctx.drawImage(bg,x,y,w*zoom,h*zoom);
  ctx.save();
  ctx.translate(x+w*zoom/2,y+h*zoom*board);
  ctx.scale(zoom,zoom);
  ctx.globalAlpha = ease((t-.45)/.5)*(1-ease((t-3.45)/.6));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fffce6';
  ctx.font = 'bold '+font+'px "Noto Serif CJK TC",serif';
  const title='第一次進教室';
  [...title].forEach((letter,i)=>{
    ctx.save();ctx.globalAlpha*=ease((t-.55-i*.18)/.25);
    ctx.fillText(letter,(i-2.5)*font,0);ctx.restore();
  });
  ctx.globalAlpha*=ease((t-1.75)/.8);
  ctx.font = font*.47+'px serif';
  ctx.fillText('二〇二六・夏　｜　三年的開始',0,font*.85);
  ctx.restore();

  const sunrise=ease(t/3.8),door=ease(t/1.15);
  t=Math.max(0,t-1.5);
  if(career)shots.flatMap(s=>s.people).forEach((person,i)=>{
    const enter=ease((t-2.22-i*.51)/.95);
    if(!enter)return;
    const [cx,base,depth]=seats[i];
    ctx.globalAlpha=enter;
    portrait(person,(cx+(cx-.5)*.24*(1-enter))*w,base*h,h*depth*.94,
     person.cell??Number(t>=5.05+i*.35));
  });
  else cast.forEach((student,i) => {
    const enter = ease((t-2.22-i*.51)/.95);
    if (!enter) return;
    const [cx,base,depth] = seats[i];
    const happy = Number(student[0] !== "021" && t >= 5.05+i*.35);
    const [,ratio,calm,smile] = student;
    const [left,top,width,height] = happy ? smile : calm;
    const s = h*depth*ratio/height*(.965+.035*enter);
    const shift = (cx-.5)*w*.24*(1-enter);
    const nod = Math.sin(Math.PI*ease((t-4.9-i*.35)/.52));
    ctx.globalAlpha = enter;
    ctx.drawImage(student.image,happy*512,0,512,1152,
      cx*w+shift-(left+width/2)*s,base*h-(top+height)*s+nod*h*.011,512*s,1152*s);
  });
  ctx.globalAlpha = 1;
  const light = ctx.createRadialGradient(w*sunrise*.58,h*.22,0,w*sunrise*.58,h*.22,w*.72);
  light.addColorStop(0,'#fff2bf');
  light.addColorStop(1,'#fff2bf00');
  ctx.globalAlpha = .12+.47*Math.sin(Math.PI*sunrise);
  ctx.fillStyle = light;
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#fffadd';
  ctx.globalAlpha = .76*ease(t)*(1-ease((t-5)/2));
  for(let i=0;i<42;i++) {
    ctx.beginPath();
    ctx.arc(w*((i*.618)%1)*.72+t*13,h*((i*.4371)%1)-t*(6+i%7),1+i%4,0,Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#142826';
  ctx.fillRect(w*door,0,w,h);
}

// 共用的鏡頭座標。長邊 1600，短邊 900，字級以短邊為準。
function label(text,x,y,size,color='#fff8e4'){
  ctx.fillStyle=color;
  ctx.textAlign='center';
  ctx.font='bold '+size+'px "Noto Serif CJK TC",serif';
  ctx.fillText(text,x,y,canvas.width*.91);
}
function portrait(person,x,base,height,cell){
  const {image,meta}=person;
  cell=person.cell??cell;
  const [left,top,width,visible]=meta.bounds[cell];
  const s=height*meta.scales[cell]/1000;
  ctx.drawImage(image,cell%3*512,Math.floor(cell/3)*1152,512,1152,
    x-(left+width/2)*s,base-(top+visible)*s,512*s,1152*s);
}
function festival(w,h,t,flags){
  if(flags){
    for(let i=0;i<18;i++){
      const x=i*w/17,y=h*.08+Math.sin(i*.37+t)*18;
      ctx.fillStyle=['#ed8064','#f9dc80','#419b9b'][i%3];
      ctx.beginPath();ctx.moveTo(x-22,y);ctx.lineTo(x+22,y);
      ctx.lineTo(x+9*Math.sin(t*6+i),y+55);ctx.fill();
    }
  }
  for(let i=0;i<62;i++){
    ctx.save();
    ctx.translate((i*.618%1)*w+25*Math.sin(i+t*2),((i*.42+t*.28)%1)*h);
    ctx.rotate(i+t*3);
    ctx.fillStyle=['#ffd786','#fff8dc','#f09b93'][i%3];
    ctx.fillRect(-4,-8,8,16);ctx.restore();
  }
}
function montage(t){
  const {w,h}=layouts[mode], tall=h>w;
  const count=shots.length;
  const {n,u,start}=cutAt(t);
  const {image,people,cell,caption}=shots[n];
  const move=reduced?0:ease(u), sign=n%2?1:-1;
  const zoom=1.09+.075*move+(index===6 ? .19*ease((t-1)/3)*(1-ease((t-5)/2)):0);
  const dx=tall?0:sign*(move-.5)*.075,dy=tall?(move-.5)*.08:0;
  ctx.drawImage(image,w*((1-zoom)/2+dx),h*((1-zoom)/2+dy),w*zoom,h*zoom);
  if(index===2||index===7&&n===0)stage(w,h,t,false);
  if(index===1&&n===0)race(w,h,t);
  const finale=index===8;
  const enterAt=index===4 ? .04 : index===2 ? .29 : finale ? .37 : .15;
  people.forEach((person,i)=>{
    // Let the date leaf clear before the first pair enters each travel day.
    const dateLeaf=index===4&&[0,3,5].includes(n);
    const enter=dateLeaf?ease((t-start-1.42-i*.14)/.46):ease((u-enterAt-i*.065)/.21);
    const side=i?1:-1;
    const scale=tall ? .76 : 1.09;
    const spread=tall ? .222 : (finale || index===5 || index===6 ? .29 : .18);
    const bounce=index===1||index===2?Math.sin(t*6+i)*9:Math.sin(t*3+i)*4;
    ctx.globalAlpha=enter;
    portrait(person,w*(.5+side*(spread+(1-enter)*.1)),h*(tall?1.03:1.17)+bounce,
      h*scale,cell??(u>.53+i*.07?(index===6?4:1):0));
  });
  ctx.globalAlpha=1;
  if(index===1&&t>=8.4||index===2&&u>.67||index===7&&n===2)festival(w,h,t,index===1);
  if(index===1&&t>=2.55&&t<4)ribbon(w,h,t);
  if(index===2)rhythm(w,h,t);

  if(index===4)travel(w,h,n,t,u);
  if(index===7)memories(w,h,n,t);
  if(index===3||index===4){
    ctx.strokeStyle='#fff9ecdd';ctx.lineWidth=8;
    ctx.strokeRect(24,24,w-48,h-48);
    ctx.fillStyle='rgba(255,253,235,'+(.8*Math.max(0,1-Math.abs(u-.72)*19))+')';
    ctx.fillRect(0,0,w,h);
  }
  if(index===5){
    // 翻頁後逐格蓋上已經走過的學期。
    ctx.save();ctx.translate(w/2,h*.16);ctx.rotate(-.035*(1-move));
    ctx.fillStyle='#fff7e6';ctx.fillRect(-212,-83,424,165);
    ctx.fillStyle='#af543f';ctx.fillRect(-212,-83,424,18);
    label(versionData.date,0,-3,43,'#1d4543');
    for(let i=0;i<6;i++){
      ctx.globalAlpha=i<=variant?ease((t-.16*i)/.48):.2;
      label(i<=variant?'●':'○',(i-2.5)*54,55,32,'#b75540');
    }
    ctx.restore();
  }
  const shade=ctx.createLinearGradient(0,h*.65,0,h);
  shade.addColorStop(0,'#06232700');shade.addColorStop(1,'#061f26f7');
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
  const reveal=finale?ease((t-5.4)/1.45):ease((t-3.4)/1.9);
  if(index===6||finale){
    ctx.fillStyle='rgba(8,32,44,'+(.55*(1-reveal))+')';ctx.fillRect(0,0,w,h);
    const cy=h*(tall ? .15 : .33);
    ctx.save();ctx.translate(w/2,cy);
    ctx.fillStyle='#123533ed';ctx.strokeStyle='#edcd89';ctx.lineWidth=3;
    if(finale){
      award(w,h,t,reveal);
    }else{
      bulletin(t,reveal);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor='#072322';ctx.shadowBlur=9;
  const sub=index===7&&n===1?'三年的回憶':index===4?'2028.05.'+[10,10,10,11,11,12,12][n]:finale?(career?'正式三年總評':'展示範例・未讀取存檔'):index===5?'學期回顧':versionData.date;
  label(sub,w/2,h*.835,tall?34:28,'#ffdf9c');
  label(index===6&&reveal<.5?'查詢前的幾秒鐘':caption,w/2,h*.915,tall?54:56);
  ctx.restore();
  const join=index===1&&!career?.clip&&t>=4&&t<=5.3;
  if(join)wipe(w,h,(t-4)/1.3,'校　慶');
  const fade=join?1:Math.min(ease(u*9),n===count-1||career?.clip&&t>=clipEnd-0.02?1:ease((1-u)*9));
  ctx.globalAlpha=1-fade;ctx.fillStyle=index===7?'#fff5da':'#0b2a2c';
  ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
}
