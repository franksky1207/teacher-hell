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
// Warp an interior textile region while its seam, piping, and nearby furniture
// stay anchored. Adjacent tiles share the same destination vertices; each tile
// has a slight raster overlap to avoid hairline gaps at the mesh edges.
function textile(c,im,[x,y,w,h],outline,field){
 const cols=10,rows=10,dx=w/cols,dy=h/rows;
 c.save();c.beginPath();outline.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
 function v(j,i){
   const u=i/cols,n=j/rows,e=Math.sin(Math.PI*u)*Math.sin(Math.PI*n);
   const [vx,vy]=field(u,n);
   return [x+dx*i,y+dy*j,vx*e,vy*e];
 }
 function triangle(a,b,d){
   const X=a[0],Y=a[1];
   const ux=b[0]-X,uy=b[1]-Y,vx=d[0]-X,vy=d[1]-Y;
   const Ux=ux+b[2]-a[2],Uy=uy+b[3]-a[3],Vx=vx+d[2]-a[2],Vy=vy+d[3]-a[3];
   const z=ux*vy-uy*vx;
   const ax=(Ux*vy-Vx*uy)/z, bx=(Uy*vy-Vy*uy)/z, cx=(Vx*ux-Ux*vx)/z, ex=(Vy*ux-Uy*vx)/z;
   c.save();
   c.transform(ax,bx,cx,ex,X+a[2]-ax*X-cx*Y,Y+a[3]-bx*X-ex*Y);
   const mx=(a[0]+b[0]+d[0])/3,my=(a[1]+b[1]+d[1])/3;
   c.beginPath();[a,b,d].forEach(([x,y],i)=>{const k=.035; (i?c.lineTo:c.moveTo).call(c,x+(x-mx)*k,y+(y-my)*k);});c.closePath();c.clip();
   const l=Math.min(a[0],b[0],d[0])-2,k=Math.min(a[1],b[1],d[1])-2;
   c.drawImage(im,l,k,dx+4,dy+4,l,k,dx+4,dy+4);
   c.restore();
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const a=v(j,i),b=v(j,i+1),d=v(j+1,i),f=v(j+1,i+1);
   triangle(a,b,d);triangle(f,d,b);
 }
 c.restore();
}
function linen(c,im,t,w,h,[x,y,s],p){
 const settle=phase(t,.05,2.28), b=1-settle, lamp=phase(t,1.90,2.47);
 const box=p?[159,863,740,675]:[285,522,1311,368];
 const cloth=p?[[166,975],[348,906],[651,909],[895,928],[895,1533],[240,1513],[166,1280]]:
   [[297,607],[450,553],[676,549],[994,531],[1267,542],[1594,612],[1594,892],[375,886]];
 // A shallow settling wave travels away from the headboard; linen mesh and its
 // falloff never include the headboard, pillows, dark throw, or mattress edge.
 if(b>.001)textile(c,im,box,cloth,(u,v)=>{
   const wave=Math.exp(-24*(v-settle*.79-.13)**2);
   return [(p?4.5:5.8)*b*wave*Math.sin(u*8.9-v*3.3), (p?13:9)*b*wave*Math.sin(6.7*u-4.3*v)];
 });
 wash(c,w*(p?.54:.68),h*(p?.37:.30),s*1.55,s*1.27,'#ffb36d',.30*lamp);
}
function bath(c,im,t,w,h,[x,y,s],p){
 const on=phase(t,.29,1.61),b=phase(t,2.83,4.62);
 const pane=p?[[129,227],[445,226],[445,1119],[121,1119]]:[[397,21],[728,20],[728,717],[397,716]];
 const [sx,sy,sw,sh]=p?[130,227,310,873]:[398,20,328,691];
 c.save();c.beginPath();pane.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
 // Back of the glass: large, slowly diffusing vapor. Foreground beads ride
 // on this plane only and accelerate when they join a streak.
 for(let i=0;i<11;i++){
   const q=(rand(i+31)+t*.115)%1, X=sx+sw*(.2+.6*rand(i+88))+(q-.5)*42,Y=sy+sh*.96-q*sh*.88;
   soft(c,X,Y,sw*(.20+.30*q),sh*(.08+.12*q),'#e6e8dc',.18*on*Math.sin(Math.PI*q)*(1-b*.57));
 }
 for(let i=1;i<=(p?12:15);i++){
   const q=(rand(i+142)+t*(.053+.078*rand(i+304)))%1,q2=q*q;
   const X=sx+sw*(.10+.81*rand(i+72))+Math.sin(i+q*3)*1.9;
   const Y=sy+sh*(.1+.71*rand(i+143))+q2*sh*.20,r=.9+rand(i*3)*1.9;
   const vis=Math.sin(Math.PI*q)*on*(1-.48*b);
   stroke(c,X,Y-r*(1.7+q*4.6),X,Y,`rgba(222,232,228,${vis*.26})`,r*.58);
   oval(c,X,Y,r*.68,r*(.8+q*.49),`rgba(223,233,229,${vis*.63})`);
 }
 c.restore();
 wash(c,w*(p?.75:.86),h*(p?.55:.23),s*.88,s*.47,'#ffd88e',.27*b);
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
 const q=phase(t,.53,2.23), k=Math.exp(-Math.max(0,t-1.22)*3.8);
 const box=p?[225,877,387,125]:[598,550,526,116];
 // Only the visible green cushion face is compressible; the piping, oak
 // section, throw, and its tassels are deliberately out of the polygon.
 const mask=p?[[238,970],[244,929],[317,906],[430,885],[523,883],[608,881],[594,925],[574,991],[242,998]]:
   [[622,632],[632,596],[756,574],[919,557],[1115,558],[1085,602],[1063,659],[659,659]];
 const a=(p?9:8)*q*(1+.15*k*Math.sin(12*t));
 if(a>.01)textile(c,im,box,mask,(u,v)=>[.22*a*Math.sin(2*Math.PI*u),a*(1-.30*v)]);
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
 const a=phase(t,.39,1.31);
 const curtain=p?[[5,641],[25,766],[52,908],[94,1063],[139,1211],[193,1353],[220,1495],[171,1546],[82,1591],[5,1591]]:
   [[12,13],[229,10],[214,126],[198,237],[172,356],[139,476],[106,598],[82,712],[50,818],[8,849]];
 const box=p?[2,640,217,954]:[11,11,221,850];
 // Sway is greater in the hanging lower cloth; hook and pane remain stationary.
 if(a>.001)textile(c,im,box,curtain,(u,v)=>{
   const gust=Math.sin(3.3*t-3.7*v)+.23*Math.sin(7.6*t-4.3*v);
   return [(p?18:16)*a*v*gust,(p?3.5:2.2)*a*v*Math.sin(3.3*t-4*v)];
 });
 const leaves=p?[[270,445],[370,473],[441,515],[458,559],[429,631],[378,606],[336,552],[280,562]]:
   [[826,529],[925,514],[1027,549],[1050,610],[1000,637],[936,615],[869,596]];
 const leafBox=p?[266,442,196,194]:[825,513,228,127];
 if(a>.001)textile(c,im,leafBox,leaves,(u,v)=>[(p?7:9)*a*Math.sin(t*4.15-4*v),2*a*Math.sin(t*3.75+3*u)]);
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
