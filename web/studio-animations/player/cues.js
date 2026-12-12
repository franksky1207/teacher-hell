'use strict';
// Every frame, including particles, is derived from the playhead for scrubbing.
const cuts={1:[0,4.65,10],4:[0,3,5,7.5,11,13.5,17,19],7:[0,4,10,13.5,17]};
function cutAt(t){
  const stops=cuts[index]||Array.from({length:shots.length+1},(_,i)=>duration*i/shots.length);
  const n=Math.min(stops.length-2,stops.filter(s=>s<=t).length-1);
  const start=stops[n],end=stops[n+1];
  return {n,start,end,u:(t-start)/(end-start)};
}
function glow(x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function stage(w,h,t,christmas){
  ctx.save();
  ctx.fillStyle='#121635';ctx.globalAlpha=.74-.58*ease(t/3);ctx.fillRect(0,0,w,h);
  for(const side of [-1,1]){
    const x=w*(.5+side*.34);
    ctx.save();ctx.globalAlpha=ease((t-(side+1)*.38)/.7);
    ctx.translate(x,0);
    ctx.rotate(side*Math.atan(w/h*(.06+.69*ease((t-.5)/1.9)+.12*Math.sin(t*2))));
    const beam=ctx.createLinearGradient(0,0,0,h*1.3);
    beam.addColorStop(0,side===1?'#ffddaad9':'#b6e3ffca');beam.addColorStop(1,'#fff3c900');
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,0);
    ctx.lineTo(-330,h*2);ctx.lineTo(330,h*2);ctx.fill();ctx.restore();
  }
  for(let i=0;i<7;i++){
    ctx.globalAlpha=ease((t-i*.21)/.55);
    const x=w*(i+1)/8,y=h*.075;
    glow(x,y,110,'#ffe5a7df');
    ctx.fillStyle='#fffde6';emblem(x,y,15+6*Math.sin(t*4+i),0);
  }
  if(christmas){
    for(let i=0;i<28;i++){
      ctx.globalAlpha=ease((t-1.2-i*.04)/.6)*(.65+.34*Math.sin(i+t*3));
      const x=w*(i*.618%1),y=h*((i*.391+t*.038)%1);
      glow(x,y,39,'#ffe2aaba');ctx.fillStyle='#fff4cd';emblem(x,y,17,t*.32);
    }
  }
  ctx.restore();
}
function rhythm(w,h,t){
  ctx.save();ctx.globalAlpha=ease((t-2)/.8)*(1-ease((t-6)/1.5));
  for(let i=-14;i<=14;i++){
    const v=(.5+.5*Math.sin(i*.71+t*9))*52;
    ctx.fillStyle=i%3?'#ffdb8b':'#faf8e4';ctx.fillRect(w/2+i*20-5,h*.74-v/2,10,v+9);
  }
  ctx.restore();
}
function race(w,h,t){
  if(t<2){
    ctx.fillStyle='#103d40';
    const height=h*.5*(1-ease(t/1.6));
    ctx.fillRect(0,0,w,height);ctx.fillRect(0,h-height,w,height);
    return;
  }
  ctx.save();ctx.globalAlpha=ease((t-2)*3)*(1-ease((t-3.8)*3));
  for(let i=0;i<54;i++){
    const side=i%2?1:-1;
    const p=(i*.391+t*1.5)%1;
    ctx.fillStyle=i%4?'#fffde399':'#ffbc5dc9';
    ctx.fillRect(w*(.5+side*(.1+.5*p)),h*(i*.617%1),side*p*265,2+i%6);
  }
  ctx.restore();
}
function ribbon(w,h,t){
  const split=ease((t-3.1)/.78);
  ctx.save();ctx.globalAlpha=ease((t-2.55)*3)*(1-split);
  for(const side of [-1,1]){
    ctx.save();ctx.translate(w*(.5+side*split*.38),h*.69);
    ctx.rotate(side*(.04+.45*split));
    ctx.fillStyle='#c94838';ctx.fillRect(0,-18,side*w*.55,36);
    ctx.fillStyle='#fff0be';ctx.fillRect(0,-13,side*w*.55,3);
    ctx.restore();
  }
  ctx.restore();
}
function wipe(w,h,p,text){
  ctx.save();
  ctx.translate(w*(ease(p*2)-1+ease((p-.5)*2)),0);
  ctx.fillStyle='#155354';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#f3c576';ctx.fillRect(0,0,22,h);
  label(text,w/2,h/2+28,89);
  ctx.restore();
}
function pageCard(w,h,p,top,bottom){
  ctx.save();ctx.translate(w/2,h*.43);
  ctx.globalAlpha=ease(p*5)*(1-ease((p-.78)*5));
  ctx.rotate(-.055+.09*p);ctx.scale(1,.28+.72*ease(p*4));
  ctx.shadowColor='#0a212890';ctx.shadowBlur=30;
  ctx.fillStyle='#fff5de';ctx.fillRect(-308,-144,616,288);
  ctx.shadowBlur=0;ctx.fillStyle='#ac4935';ctx.fillRect(-308,-144,616,24);
  label(top,0,-38,38,'#ab5038');label(bottom,0,72,83,'#164442');
  ctx.restore();
}
function travel(w,h,n,t,u){
  const dayIndex=[0,0,0,1,1,2,2][n];
  const elapsed=t-[0,7.5,13.5][dayIndex];
  if(elapsed<1.55)pageCard(w,h,elapsed/1.55,'畢業旅行　／　第 '+(dayIndex+1)+' 天','05 . '+(10+dayIndex));
  ctx.save();
  const y=h*.085;
  ctx.fillStyle='#103331ce';ctx.fillRect(w/2-276,y-32,552,64);
  ctx.fillStyle='#fff6dd';ctx.fillRect(w/2-228,y-1,456,2);
  ctx.fillStyle='#f3b360';ctx.fillRect(w/2-228,y-3,76*Math.min(6,n+ease(u)),6);
  for(let i=0;i<7;i++){
    ctx.fillStyle=i<=n?'#ffc56e':'#fff5de';
    ctx.beginPath();ctx.arc(w/2+(i-3)*76,y,i===n?14:7,0,Math.PI*2);ctx.fill();
  }
  if(n===2||n===4){
    ctx.globalAlpha=.6*(1-ease(u*2));
    ctx.fillStyle='#101335';ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=ease(u*4);
    ctx.fillStyle='#fff2cd';emblem(w*.86,y,34,t*.2);
  }
  ctx.restore();
}
function memories(w,h,n,t){
  if(n===1){
    const year=Math.min(3,Math.floor((t-4)/1.5));
    const p=((t-4)%1.5)/1.5;
    ctx.save();ctx.translate(w/2,h*(h>w ? .15:.25));
    ctx.rotate(.025*Math.sin(t*3));ctx.scale(1,.12+.88*ease(p*4));
    ctx.fillStyle='#fff7dc';ctx.fillRect(-133,-67,266,134);
    ctx.fillStyle='#b34b37';ctx.fillRect(-133,-67,266,13);
    label(String(2026+year),0,30,70,'#1e4542');ctx.restore();
    ctx.fillStyle='#fff2cbcc';ctx.fillRect(0,0,w*(1-ease(p*4)),h);
  }else if(n===3){
    glow(w*.09,h*.33,w*.6,'#ffad5177');
  }
}
function bulletin(t,reveal){
  const open=ease((t-.6)/1.5);
  ctx.save();ctx.beginPath();ctx.rect(-220*open,-119,440*open,238);ctx.clip();
  ctx.fillRect(-220,-119,440,238);
  ctx.strokeRect(-213,-112,426,224);
  label('學 測　／　公 告',0,-48,29,'#efd49b');
  ctx.fillStyle='#f6d491';ctx.fillRect(-163,-14,326*ease((t-1.6)/2),3);
  ctx.globalAlpha=Math.abs(1-2*reveal);
  label(reveal<.5?'等待公布':'成績已公布',0,64,51);
  ctx.restore();
}
function award(w,h,t,reveal){
  const ink=['#ffdb78','#ffe5a8','#ffbc86','#e2ecec','#afc0cb','#bcc2cb'][variant];
  const x=w/2,y=h*(h>w ? .15:.33);
  ctx.save();ctx.translate(-x,-y);
  ctx.fillStyle=['#1a152346','#5e341230','#64361b30','#40494f30','#1d30396b','#081525b5'][variant];
  ctx.globalAlpha=reveal;ctx.fillRect(0,0,w,h);ctx.restore();
  if(t<5.4){
    const page=Math.min(2,Math.floor(t/1.8));
    const p=t/1.8-page;
    ctx.globalAlpha=ease(p*5)*(1-ease((p-.8)*5));
    ctx.fillRect(-176,-89,352,178);
    label(['高　一','高　二','高　三'][page],0,-7,47);
    label(['2026 — 2027','2027 — 2028','2028 — 2029'][page],0,48,29,ink);
    return;
  }
  ctx.globalAlpha=reveal;
  const p=ease((t-5.4)/4.5);
  ctx.strokeStyle=ink;
  if(variant===0){
    glow(0,0,345,'#ffcd5ca6');
    ctx.fillStyle=ink;
    for(let i=0;i<46;i++){
      const a=i*2.4+t*.17,r=170+(i*73%165)*p;
      emblem(Math.cos(a)*r,Math.sin(a)*r,4+i%9,t);
    }
    for(const sign of [-1,1]){
      ctx.save();ctx.rotate(sign*t*.17);ctx.strokeRect(-145,-145,290,290);ctx.restore();
    }
  }else if(variant===1)glow(0,0,160+490*p,'#ffe2a5ee');
  else if(variant===2||variant===4){
    const warm=variant===2;
    if(warm)glow(0,0,380,'#ffa55a90');
    for(let i=0;i<12;i++){
      ctx.rotate(Math.PI/6);ctx.fillStyle=ink;
      ctx.fillRect(159+(1-p)*130,0,warm?70:95*(1-p)+6,warm?6:3);
    }
  }else if(variant===5)glow(0,-155,130,'#c5dcff57');
  ctx.fillStyle=['#634419','#61482d','#573d32','#354447','#26323a','#151d27'][variant];
  ctx.beginPath();ctx.arc(0,0,138,0,2*Math.PI);ctx.fill();ctx.stroke();
  label(career?.grade??'SABCDE'[variant],0,31,career?.grade?.length>1?96:130,ink);label(career?'正式評等':'展示範例',0,82,28);
}
function schoolCue(art,w,h,t){
  const x=w/2,tall=h>w;
  ctx.save();
  if(art==='thanks'){
    glow(w*ease(t/6),h*.22,w*.7,'#ffd68a79');
    ctx.globalAlpha=ease(t*3)*(1-ease((t-2.25)/.72));
    ctx.translate(x,h*.41);
    ctx.fillStyle='#ac784a';ctx.fillRect(-341,-127,682,254);
    ctx.fillStyle='#204d40';ctx.fillRect(-331,-117,662,234);
    ctx.beginPath();ctx.rect(-315,-110,630*ease((t-.2)/1.48),220);ctx.clip();
    label('老師，謝謝您。',0,17,72);
    ctx.fillStyle='#ffe6af';ctx.fillRect(-257,54,514*ease((t-1)/.82),5);
  }
  if(art==='fair'||art==='visit'){
    const fair=art==='fair';
    ctx.globalAlpha=ease(t*3)*(1-ease(t-(fair?1.65:2.55)));
    ctx.translate(x,h*.28*ease(t/.68));
    ctx.fillStyle=fair?'#a84028':'#13565b';ctx.fillRect(-345,-90,690,180);
    ctx.strokeStyle='#ffdf9f';ctx.lineWidth=3;ctx.strokeRect(-336,-81,672,162);
    label(fair?'春季園遊會':'日本學校參訪',0,-20,37,'#ffe6b4');
    label(fair?'商 家 攤 位 區':'歡 迎 蒞 校',0,52,57);
    if(!fair&&t>2.55&&t<3.55){ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;wipe(w,h,t-2.55,"歡 迎");}
  }
  if(art==='future'&&t<4.8){
    const zone=Math.floor(t/1.6),u=t/1.6-zone;
    ctx.globalAlpha=ease(u*6)*(1-ease((u-.78)*5));
    ctx.translate(x+(1-ease(u*4))*w*.4,h*(tall ? .17:.2));
    ctx.fillStyle=['#134956','#604967','#884730'][zone];
    ctx.fillRect(-305,-94,610,188);
    label('探索展區  0'+(zone+1)+(career?'':'  ／  示範'),0,-24,32,'#ffdc9c');
    label(['人文與社會','工程與資訊','生命與環境'][zone],0,52,60);
  }
  if(art==='gsat'||art==='ast'){
    const ast=art==='ast';
    const date=versionData.date;
    const open=ease((t-2.15)/1.05);
    ctx.translate(x,h*.18);
    ctx.beginPath();ctx.rect(-395*open,-104,790*open,208);ctx.clip();
    ctx.fillStyle='#132f3ef5';ctx.fillRect(-395,-104,790,208);
    label(date+'　／　'+(ast?'分科測驗':'大學學測'),0,-25,42,'#ffdfa2');
    ctx.globalAlpha=ease((t-3.3)/.85);
    label(ast?(career?.subjects?.join('・')??['物理・化學・數學甲・生物','歷史・地理・數學乙・公民與社會'][variant]):'考場入口　｜　首日',0,51,ast?39:48);
  }
  ctx.restore();
}
