// Standalone P-23 time-based shots; no player registration or side effects.
const shots = [
  ["P23-02-01", "冷氣終於吹來", "終於不用再忍熱了。", [0.613, 0.27, 0.22, [0.485, 0.244, 0.255, 0.034, 0.754, 0.187, 0.024]], [0.582, 0.22, 0.24, [0.392, 0.217, 0.35, 0.023, 0.936, 0.214, 0.016]]],
  ["P23-02-02", "剛換好的床單", "今晚可以睡個好覺。", [0.55, 0.68, 0.33], [0.54, 0.64, 0.33]],
  ["P23-02-03", "浴室的暖霧", "把今天的疲憊洗掉。", [0.48, 0.43, 0.24], [0.35, 0.42, 0.33]],
  ["P23-02-04", "冬夜電暖器", "外面冷，這裡不冷。", [0.407, 0.555, 0.35, 0.233], [0.391, 0.524, 0.3, 0.274]],
  ["P23-02-05", "週末前的鬧鐘", "明早不必被叫醒。", [0.612, 0.506, 0.15], [0.645, 0.486, 0.13]],
  ["P23-02-06", "窗邊的躺椅", "什麼都不做，也很好。", [0.52, 0.59, 0.35], [0.56, 0.56, 0.29]],
  ["P23-02-07", "足浴的水溫", "讓腳也休息一下。", [0.518, 0.638, 0.29, 0.272], [0.536, 0.542, 0.317, 0.46]],
  ["P23-02-08", "換掉刺眼的白燈", "下班了，燈也下班。", [0.557, 0.086, 0.22], [0.53, 0.11, 0.29]],
  ["P23-02-09", "陽台上的晚風", "就讓風進來吧。", [0.6, 0.25, 0.18], [0.686, 0.23, 0.22]],
  ["P23-02-10", "手機安靜的一晚", "今晚，先不回了。", [0.579, 0.548, 0.18], [0.578, 0.492, 0.3]],
];
const smooth = (v) => {v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
const phase = (t,a,b) => smooth((t-a)/(b-a));
const rand = (i) => { const z=Math.sin(92.837*i+17.25)*19563.281;return z-Math.floor(z) };
const TAU = Math.PI*2;
function oval(c,x,y,a,b,color){
  if(a<=0||b<=0)return;
  c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fillStyle=color;c.fill();
}
function soft(c,x,y,a,b,color,alpha=1){
  c.save();
  c.translate(x,y);c.scale(a,b);
  c.globalAlpha*=alpha;
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.27,color);g.addColorStop(1,'transparent');
  oval(c,0,0,1,1,g);c.restore();
}
function stroke(c,x,y,u,v,color,size){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=size;c.stroke();
}
function softenRegion(c,im,x,y,w,h,fn){
  // Paint an eased displacement back into the existing image. The edges
  // return to the source pixels, so no separate or generated filler is visible.
  c.save();
  c.beginPath();c.rect(x,y,w,h);c.clip();
  const gap=Math.max(1,Math.ceil(h/75));
  for(let j=0;j<h;j+=gap){
    const v=j/h;
    const [tx,ty]=fn(v);
    c.drawImage(im,x,y+j,w,Math.min(h-j,gap+3),x+tx,y+j+ty,w,Math.min(h-j,gap+3));
  }
  c.restore();
}
function wash(c,x,y,w,h,color,alpha){
  c.save();c.globalCompositeOperation='screen';soft(c,x,y,w,h,color,alpha);c.restore();
}
function air(c,im,t,w,h,[x,y,s],p,detail){
  const a=phase(t,.46,1.34),b=phase(t,1.4,3.8);
  const cw=w*.24;
  if(Array.isArray(detail)){
    const [ax,ay,aw,ah,dx,dy,ds]=detail;
    const xx=ax*w,yy=ay*h,ww=aw*w,hh=ah*h;
    c.save();
    c.beginPath();c.moveTo(xx,yy+hh*.38);c.lineTo(xx+ww,yy+hh*(p?0:.38));
    c.lineTo(xx+ww,yy+hh*(p?.64:1.17));c.lineTo(xx,yy+hh*1.17);c.closePath();c.clip();
    c.globalAlpha=a*.73;
    c.drawImage(im,xx,yy,ww,hh,xx,yy+hh*.16*a,ww,hh*(1+.17*a));
    c.restore();
    if(t>.45&&dx){
      const k=ds*Math.min(w,h);
      c.save();c.fillStyle=p?'#152335':'#2b221e';
      c.fillRect(dx*w-k*.94,dy*h-k*.62,k*1.89,k*1.23);
      c.textAlign='center';c.textBaseline='middle';c.font=`bold ${k}px monospace`;
      c.fillStyle=p?'#cfe4ff':'#f2c385';c.fillText(String(t>2.75?26:t>1.58?27:29)+(p?'°C':''),dx*w,dy*h,k*1.76);c.restore();
    }
  }
  softenRegion(c,im,w*(p?.003:.125),h*.12,w*(p?.108:.096),h*.65,v=>{
    const bend=Math.sin(Math.PI*v);
    return [cw*.028*b*bend*Math.sin(4.4*t+7*v)+cw*.008*b*bend,0];
  });
  wash(c,x,y+s*.6,s*1.9,s*.8,'#65c6f2',.15*a);
  c.save();c.globalAlpha=a*.45;c.lineCap='round';
  for(let i=0;i<8;i++){
    let q=(t*.33+i*.22)%1;
    stroke(c,x+s*((i-3.5)*.23-q*.2),y+s*(.29+q*.78),x+s*((i-3.5)*.23-q*.3),y+s*(.41+q*.81),`rgba(194,232,252,${.15*Math.sin(q*Math.PI)})`,2);
  }
  c.restore();
}
function linen(c,im,t,w,h,[x,y,s],p){
  const a=phase(t,.3,2.1),lamp=phase(t,1.9,2.47);
  const bw=Math.min(w-x+s*1.2,s*2.3),bh=Math.min(h-y+s*.55,s*1.12);
  softenRegion(c,im,Math.max(0,x-s*1.2),Math.max(0,y-s*.55),bw,bh,v=>[Math.sin(v*Math.PI)*s*.04*Math.sin(12*v)*(1-a),Math.sin(v*Math.PI)*s*.058*(1-a)]);
  wash(c,w*(p?.54:.68),h*(p?.37:.30),s*1.55,s*1.27,'#ffb36d',.30*lamp);
  c.save();c.translate(x+s*(a-.55),y);c.rotate(-.39);
  c.globalCompositeOperation='screen';soft(c,0,0,s*.65,s*.31,'#ffdbb3',.20*lamp);c.restore();
}
function bath(c,im,t,w,h,[x,y,s],p){
  const a=phase(t,.38,1.65),b=phase(t,2.95,4.52);
  wash(c,x,y,s*1.12,s*1.47,'#d9e4e4',.37*a*(1-.67*b));
  c.save();c.globalAlpha=a*(1-.80*b);
  for(let i=1;i<=31;i++){
    const q=(.09*t+rand(i+72))%1;
    const X=x+(rand(i*4)-.5)*s*1.6,Y=y+(q-.45)*s*1.55;
    const r=(1.4+rand(i*3)*3.5)*w/1000;
    stroke(c,X,Y-r*(2+q*6),X,Y,'#edf8ff58',r*.38);
    oval(c,X,Y,r*.53,r*.80,'#d8eeef9c');
    oval(c,X-r*.16,Y-r*.26,r*.13,r*.23,'#f4ffffb0');
  }
  c.restore();
  wash(c,w*(p?.75:.86),h*(p?.55:.23),s*.88,s*.47,'#ffd88e',.33*b);
}
function heater(c,im,t,w,h,[x,y,s],p,detail){
  const on=phase(t,.40,2.65);
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<3;i++){
    let a=phase(t,.51+.57*i,1.06+.57*i);
    let yy=y+(i-1)*s*detail;
    soft(c,x,yy,s*.73,s*.105,'#fa4e13',a*.88);
    if(a>.02){
      c.save();c.globalAlpha=a*.68;c.lineCap='round';
      stroke(c,x-s*.53,yy,x+s*.53,yy,'#ffad71',s*.016);
      c.restore();
    }
  }
  soft(c,x+s*.52,y+s*.67,s*2.0,s*.96,'#ff7337',on*.32);
  c.restore();
}
function clock(c,im,t,w,h,[x,y,s],p){
  const a=phase(t,.20,.6)*(1-phase(t,1.4,1.94));
  const r=s*.14,q=s*.085;
  if(a>0){
    c.save();c.globalAlpha=a*.85;c.shadowColor='#f4b070';c.shadowBlur=r*.43;
    c.fillStyle='#f7b88c';c.beginPath();
    c.moveTo(x-q,y+r*.22);c.quadraticCurveTo(x-q*.61,y-r*.04,x-q*.54,y-r*.48);
    c.quadraticCurveTo(x,y-r*.93,x+q*.54,y-r*.48);
    c.quadraticCurveTo(x+q*.61,y-r*.04,x+q,y+r*.22);c.closePath();c.fill();
    oval(c,x,y+r*.37,r*.18,r*.10,'#f7b88c');c.restore();
  }
  wash(c,x,y,s*1.4,s*.73,'#e8a269',.087*(1-phase(t,2.1,3.72)));
}
function chaise(c,im,t,w,h,[x,y,s],p){
  const a=phase(t,.66,1.74),settle=Math.exp(-Math.max(0,t-1.72)*2.6);
  softenRegion(c,im,Math.max(0,x-s),Math.max(0,y-s*.42),Math.min(w-x+s,s*2),Math.min(h-y+s*.42,s*.93),v=>{
    const d=Math.sin(Math.PI*v)**2;
    return [0,d*s*.026*(a+a*.33*settle*Math.sin(8*t))];
  });
  c.save();c.translate(x+s*.20*phase(t,.4,4.7),y);c.rotate(-.45);
  c.globalCompositeOperation='screen';soft(c,0,0,s*.55,s*1.2,'#ffd290',.18);c.restore();
}
function footbath(c,im,t,w,h,[x,y,s],p,ratio){
  const a=phase(t,.45,2.62),quiet=1-phase(t,2.68,4.13);
  c.save();c.beginPath();c.ellipse(x,y,s*.77,s*ratio,0,0,TAU);c.clip();
  soft(c,x,y+s*.18*(1-a),s*.82,s*.38,'#7dc4ca',.31*a);
  if(t>.37&&t<2.67){
    c.save();c.globalAlpha=phase(t,.37,.75)*(1-phase(t,2.36,2.67))*.66;
    stroke(c,x-s*.15,y-s*.40,x-s*.04,y,'#bbd6cd',s*.019);c.restore();
  }
  for(let i=1;i<=5;i++){
    const q=(t*.84+i*.21)%1;
    c.strokeStyle=`rgba(224,247,242,${(.21*quiet+.045)*Math.sin(Math.PI*q)*a})`;
    c.lineWidth=1.45;c.beginPath();c.ellipse(x-s*.04,y+s*.02,Math.max(1,q*s*.78),Math.max(1,q*s*.30),0,0,TAU);c.stroke();
  }
  c.restore();
  wash(c,x,y-s*.08,s*.70,s*.44,'#efcdac',.11*(1-quiet));
  const dx=(p?.602:.566)*w,dy=(p?.413:.447)*h;
  if(a>.04){
    c.save();c.globalAlpha=phase(t,.66,1.1);
    c.font=`bold ${p?15:14}px monospace`;c.fillStyle='#cce9d9';c.textAlign='center';c.textBaseline='middle';
    const value=t<1.41?'35':t<2.26?'38':'40';c.fillText(value+'°',dx,dy,p?44:47);c.restore();
  }
}
function lamps(c,im,t,w,h,[x,y,s],p){
  const dim=phase(t,.71,.99),one=phase(t,1.18,1.80),two=phase(t,1.74,2.33);
  c.save();
  c.fillStyle=`rgba(25,19,27,${.34*dim})`;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='multiply';
  soft(c,x,y,s*.79,s*.34,'#52444e',.96*dim);
  c.restore();
  wash(c,w*(p?.23:.21),h*.56,w*.49,h*.58,'#ff9f55',one*.31);
  wash(c,w*(p?.73:.79),h*.52,w*.45,h*.54,'#e3a370',two*.24);
}
function balcony(c,im,t,w,h,[x,y,s],p){
  const a=phase(t,.45,1.2);
  const bw=Math.min(w-x+s*.46,s*.92),bh=Math.min(h-y+s*.55,s*1.52);
  softenRegion(c,im,Math.max(0,x-s*.46),Math.max(0,y-s*.55),bw,bh,v=>[s*.095*a*Math.sin(t*3.1+1.7*v)*Math.sin(Math.PI*v)**2,0]);
  softenRegion(c,im,.02*w,h*.16,w*.27,h*.72,v=>[w*.014*a*Math.sin(t*3+6*v)*Math.sin(Math.PI*v)**2,0]);
  wash(c,x+s*.11*Math.sin(t*3.1),y+s*.34,s*.36,s*.58,'#c1d9ff',.18*a);
}
function phone(c,im,t,w,h,[x,y,s],p){
  const lit=phase(t,.52,.9)*(1-phase(t,1.86,2.51));
  soft(c,x,y,s*.70,s*.50,'#87b3e3',.25*lit);
  if(lit>0.005){
    c.save();c.globalAlpha=lit;c.shadowColor='#c3e3fa';c.shadowBlur=s*.1;
    const r=s*.17;
    c.beginPath();c.arc(x,y,r,Math.PI*.21,Math.PI*1.56);
    c.quadraticCurveTo(x-r*.70,y+r*.59,x+r*.81,y+r*.58);
    c.fillStyle='#c9e6fc';c.fill();c.restore();
  }
  c.save();c.globalCompositeOperation='multiply';
  soft(c,x,y,s*.66,s*.49,'#556077',phase(t,1.9,2.65)*.54);c.restore();
}
const effects=[air,linen,bath,heater,clock,chaise,footbath,lamps,balcony,phone];
const travel=[
  [-.019,.001,.032], [.008,-.010,.039], [-.084,-.008,.118], [.005,-.009,.034], [.000,-.001,.075],
  [-.026,.007,.021], [.004,-.014,.070], [-.005,-.007,.009], [.022,-.009,.033], [-.009,.012,.060],
];
function paintScene(c,im,t,item,i,p,coords){
  const w=p?900:1600,h=p?1600:900,move=travel[i];
  const [nx,ny,ns,detail=.23]=coords;
  const e=phase(t,0,5), z=1+Math.max(.049,Math.abs(move[0])*1.12,Math.abs(move[1])*1.12)+move[2]*e;
  const x=nx*w,y=ny*h,s=ns*Math.min(w,h);
  c.save();
  try{
    c.resetTransform();
    c.save();
    try{
      c.translate(w/2+w*move[0]*(e-.5),h/2+h*move[1]*(e-.5));
      c.scale(z,z);
      c.translate(-w/2,-h/2);
      c.drawImage(im,0,0,w,h);
      effects[i](c,im,t,w,h,[x,y,s],p,detail);
    }finally{c.restore();}
    const a=phase(t,[2.66,2.65,2.94,2.6,2.7,2.44,2.86,2.55,2.6,2.74][i],3.66);
    if(a>0){
      const vignette=c.createLinearGradient(0,h*.70,0,h);
      vignette.addColorStop(0,'#09061000');vignette.addColorStop(1,'#090610e9');
      c.globalAlpha=a*.75;c.fillStyle=vignette;c.fillRect(0,h*.70,w,h*.30);
      c.globalAlpha=a;c.fillStyle='#fff3e0';c.shadowColor='#100d12';c.shadowBlur=7;c.shadowOffsetY=3;
      c.textAlign='center';c.textBaseline='middle';
      c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
      c.fillText(item.caption,w/2,h*(p?.87:.88)+(1-a)*7,w*.92);
    }
  }finally{c.restore();}
}
export const homeRest = shots.map(([id,title,caption,desktop,mobile],i)=>{
 const item={id,title,caption,seconds:5};
 for(const [layout,anchor] of Object.entries({desktop,mobile})){
    item[layout]={
      src:new URL(`../../../assets/private-time/${layout}/02-home-rest/${id.toLowerCase()}.webp`,import.meta.url).href,
      paint(c,im,t){paintScene(c,im,Math.max(0,Math.min(item.seconds,t)),item,i,layout==='mobile',anchor);}
    };
 }
 return item;
});
