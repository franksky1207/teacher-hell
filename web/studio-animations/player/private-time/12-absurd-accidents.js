// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-12-01", "紙巾抽出整串", "我只需要一張。", [0.573, 0.526, 0.128, 0.179, 0.352], [0.585, 0.411, 0.174, 0.1, 0.423]],
  ["P23-12-02", "自動販賣機卡住", "現在是怎樣？", [0.602, 0.637, 0.029, 0.028, 0.638, 0.84], [0.506, 0.583, 0.04, 0.023, 0.57, 0.774]],
  ["P23-12-03", "泡沫失控", "好像太多了。", [0.53, 0.678, 0.26, 0.21, 0.822], [0.533, 0.538, 0.223, 0.235, 0.81]],
  ["P23-12-04", "雨傘翻面", "風比我有意見。", [0.527, 0.357, 0.247, 0.228], [0.506, 0.376, 0.318, 0.188]],
  ["P23-12-05", "桌腳一高一低", "到底是哪一腳？", [0.44, 0.42, 0.307, 0.132, 0.401, 0.836], [0.514, 0.441, 0.284, 0.1, 0.441, 0.749]],
  ["P23-12-06", "隔壁的鑽牆聲", "晚上也要施工？", [[0.765, 0.18, 0.113, 0.12], [0.729, 0.62, 0.067]], [[0.654, 0.216, 0.144, 0.118], [0.603, 0.6, 0.077]]],
  ["P23-12-07", "膠帶找不到頭", "它是不是故意的。", [0.486, 0.464, 0.31, 0.279], [0.43, 0.445, 0.245, 0.283]],
  ["P23-12-08", "充電線太短", "就差那一公分。", [0.56, 0.668, 0.913, 0.497, 0.835, 0.589], [0.637, 0.668, 0.173, 0.493, 0.258, 0.551]],
  ["P23-12-09", "遙控器電池沒電", "偏偏是現在。", [0.717, 0.247, 0.293, 0.205, 0.731, 0.349], [0.597, 0.223, 0.485, 0.163, 0.628, 0.381]],
  ["P23-12-10", "風扇吹飛收據", "連帳單都想逃。", [0.59, 0.742, 0.035, 0.016, 0.812, 0.387, 0.327], [0.486, 0.503, 0.054, 0.027, 0.625, 0.339, 0.303]],
];
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=unit(x);return x*x*(3-2*x)};
const t2=(t,a,b)=>smooth((t-a)/(b-a));
const mix=(x,y,a)=>x+(y-x)*a, tau=Math.PI*2;
function r(i){const a=Math.sin(i*13.932+.435)*43210.996;return a-Math.floor(a)}
function oval(c,x,y,a,b){c.beginPath();c.ellipse(x,y,a,b,0,0,tau)}
function glow(c,x,y,a,b,ink,alpha){
 if(alpha<.002)return;c.save();c.translate(x,y);c.scale(a,b);c.globalAlpha*=alpha;c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(.20,ink);g.addColorStop(1,'transparent');
 oval(c,0,0,1,1);c.fillStyle=g;c.fill();c.restore();
}
function stroke(c,x,y,ex,ey,s,color){
 c.strokeStyle=color;c.lineWidth=s;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();
}
function card(c,w,h,u,v,rx,ry,img,x,y,angle,alpha=1){
 if(alpha<=0)return;
 const a=rx*Math.min(w,h),b=ry*Math.min(w,h);
 c.save();c.translate(x*w,y*h);c.rotate(angle);c.globalAlpha*=alpha;
 c.beginPath();c.roundRect(-a,-b,a*2,b*2,Math.min(a,b)*.11);c.clip();
 c.drawImage(img,u*w-a,v*h-b,a*2,b*2,-a,-b,a*2,b*2);c.restore()
}
function tissue(c,img,t,w,h){
 const p=w<h,S=Math.min(w,h),k=t2(t,.44,2.12);
 if(k<.003)return;
 const sag=t2(t,1.59,3.18),x=(p?.654:.636)*w,y=(p?.334:.425)*h;
 // Every quadrilateral uses the exact previous cross-section as its leading edge.
 const node=(u,side)=>{
  const a=t*u, x0=x+(p?.146:.195)*w*u, y0=y+h*(-.20*Math.sin(u*1.69)*u+sag*.47*u*u);
  const wave=Math.sin(a*8.2-u*13.7)*S*.010*u*(1-.63*sag);
  const half=S*(p?.054:.056)*(.56+.44*Math.sin((u*5.0+.5)*Math.PI)**2);
  return [x0+side*half*(.90-.32*sag*u),y0+wave+side*half*(-.51+.35*u)];
 };
 const last=Math.min(6,Math.ceil(k*6));
 c.save();
 for(let i=0;i<last;i++){
  const a=i/6,b=Math.min(k,(i+1)/6); if(b<=a)continue;
  const l=node(a,-1),r=node(a,1),lb=node(b,-1),rb=node(b,1);
  const G=c.createLinearGradient(...l,...r);G.addColorStop(0,'#d5bb9e');G.addColorStop(.35,'#fff1d6');G.addColorStop(.62,'#f0dcc1');G.addColorStop(1,'#bfa38a');
  c.fillStyle=G;c.beginPath();c.moveTo(...l);c.lineTo(...r);c.quadraticCurveTo(...node((a+b)*.5,1),...rb);c.lineTo(...lb);c.quadraticCurveTo(...node((a+b)*.5,-1),...l);c.closePath();c.fill();
  if(i>0)stroke(c,...l,...r,1,'#af8c727a');
 }
 c.restore();
}
function machine(c,img,t,w,h){
 const p=w<h, X=(p?.530:.604)*w,Y=(p?.587:.634)*h,S=Math.min(w,h);
 // Native plate coordinates for the protruding cyan can; all crops follow the can contour.
 const coast=p?[[.481,.566],[.489,.554],[.518,.554],[.549,.572],[.570,.584],[.580,.596],[.578,.607],[.559,.617],[.532,.616],[.510,.605],[.496,.588],[.482,.577]]:[[.583,.630],[.592,.618],[.605,.599],[.613,.594],[.625,.600],[.628,.612],[.626,.623],[.617,.642],[.608,.658],[.601,.668],[.591,.669],[.583,.661],[.580,.647]];
 const repair=p?[[.467,.542],[.537,.543],[.591,.578],[.594,.618],[.575,.640],[.521,.635],[.484,.604],[.467,.580]]:[[.573,.623],[.597,.592],[.630,.589],[.637,.615],[.630,.649],[.623,.679],[.582,.680],[.572,.662]];
 function outline(shape=coast){c.beginPath();for(const [i,[x,y]] of shape.entries())i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h);c.closePath();}
 if(t<.73)return;
 // Rebuild the full casting shadow and the overlapping sill from untouched rows in the same recess.
 c.save();outline(repair);c.clip();
 const sx=(p?.410:.637)*w, sw=(p?.040:.015)*w, dx=(p?.459:.566)*w;
 c.drawImage(img,sx,0,sw,h,dx,0,(p?.141:.081)*w,h);
 c.restore();
 for(let i=0;i<2;i++){
  const start=.73+.80*i;if(t<start)continue;
  const q=unit((t-start)/(.66+.02*i)), b=unit((t-start-.66-.02*i)/.27);
  const ground=(p?.776:.834)*h, X2=X+(i===0?-.072:.091)*w;
  const x=mix(X,X2,q)+i*.018*w*Math.sin(Math.PI*b), y=Y+(ground-Y)*q*q-S*.025*Math.sin(Math.PI*b);
  const roll=(i===0?-1:1)*(q*1.58+b*.42);
  if(q>.62){c.save();oval(c,x+S*.009,ground+S*.016,S*.025,S*.005);c.fillStyle='rgba(25,17,33,.5)';c.fill();c.restore();}
  c.save();c.translate(x,y);c.rotate(roll);c.translate(-X,-Y);
  if(i){
   const a=S*.019,b=S*.010;
   c.save();c.translate(X,Y);c.rotate(.59);
   const g=c.createLinearGradient(0,-b,0,b);g.addColorStop(0,'#312b3b');g.addColorStop(.39,'#b49475');g.addColorStop(.57,'#b79c70');g.addColorStop(1,'#554738');
   c.fillStyle=g;c.beginPath();c.roundRect(-a,-b,2*a,2*b,b*.52);c.fill();oval(c,a*.84,0,b*.31,b);c.fillStyle='#cbb9a0';c.fill();
   c.restore();
  } else {outline();c.clip();c.drawImage(img,0,0,w,h);}
  c.restore();
 }
}
function bubbles(c,img,t,w,h){
 const p=w<h,S=Math.min(w,h),k=t2(t,.31,3.36);
 if(k<.007)return;
 const center=(p?.557:.522)*w,lip=(p?.593:.720)*h;
 const R=S*(p?.099:.13);
 const rows=p?4:5;
 for(let level=0;level<rows;level++){
  const n=9-level, step=Math.min(S*.033,w*.060), reach=t2(t,.32+level*.30,1.75+level*.35);
  for(let i=0;i<n;i++){
   const j=level*20+i,X=center+(i-(n-1)/2)*step+r(j+1)*S*.009-S*.004;
   const Y=lip-level*S*.026-(level===0?0:Math.sin(j+t*2.3)*S*.0030);
   const ramp=t2(t,.32+level*.30+r(j+17)*1.10,1.40+level*.41+r(j+17)*1.10);
   const F=S*(.022+.008*r(j+42))*Math.min(reach,ramp);
   if(F<1)continue;
   c.save();const g=c.createRadialGradient(X-F*.22,Y-F*.38,F*.02,X,Y,F);
   g.addColorStop(0,'#fff4e2ae');g.addColorStop(.69,'#d9bd9a70');g.addColorStop(1,'#fff0be9e');
   oval(c,X,Y,F,F*.86);c.fillStyle=g;c.fill();oval(c,X-F*.31,Y-F*.32,F*.14,F*.070);c.fillStyle='#fffdf4a2';c.fill();c.restore();
  }
 }
 // A few bubbles break off from the foam crest, never from below the basin.
 for(let i=0;i<5;i++){
  const a=1.83+i*.36,q=unit((t-a)/1.06);if(q<=0||q>=1)continue;
  const X=center+(r(i+91)-.5)*R*.67+(r(i+19)-.5)*R*q,Y=lip-(rows-1)*S*.026-R*(.15+q*.47),f=R*(.081+r(i+64)*.07);
  c.save();c.globalAlpha=Math.sin(q*Math.PI)*.61;oval(c,X,Y,f,f*.94);c.strokeStyle='#f9ddc0';c.lineWidth=1.1;c.stroke();c.restore();
 }
}

// Opaque local reprojection: scene points are each drawn from one plate, with fixed box boundaries.
// Narrow columns keep the variable vertical motion continuous to subpixel accuracy.
function reprojection(c,img,w,h,[l,t,r,b],map,cols=52,rows=10){
 const L=l*w,T=t*h,R=r*w,B=b*h, row=(B-T)/rows;
 for(let i=0;i<cols;i++){
  const x0=Math.round(L+(R-L)*i/cols),x1=Math.round(L+(R-L)*(i+1)/cols),u=((x0+x1)/2)/w;
  if(x1<=x0)continue;
  for(let j=0;j<rows;j++){
   const y0=T+j*row,y1=y0+row,A=y0+map(u,y0/h),B1=y1+map(u,y1/h);
   if(B1>A)c.drawImage(img,x0,y0,x1-x0,y1-y0,x0,A,x1-x0,B1-A);
  }
 }
}
function umbrella(c,img,t,w,h,[u,v,rx,ry],plate){
 const p=w<h, q=t2(t,.55,1.17),settle=t2(t,1.17,1.72);
 const midpoint=1.17,flipped=t>=midpoint&&plate?.complete&&plate.naturalWidth;
 const box=p?[.227,.23,.813,.502]:[.283,.142,.750,.557];
 const tilt=(flipped?1-settle:q)*.66;
 if(tilt>0||flipped){
  const art=flipped?plate:img,L=box[0],R=box[2],Top=box[1],Bottom=box[3];
  const H=p?.447:.518;
  reprojection(c,art,w,h,box,(x,y)=>{
   const side=t2(x,L,L+.045)*(1-t2(x,R-.045,R));
   const edge=t2(y,Top,Top+.052)*(1-t2(y,Bottom-.033,Bottom));
   return (H-y)*h*tilt*side*edge;
  });
 }
 for(let i=0;i<35;i++){
  const a=t2(t,.52,1.29)*(1-t2(t,2.02,2.62)); if(a<=0)continue;
  const X=((r(i*5+3)+t*(.37+r(i)*.25))%1)*w,Y=(.10+r(i*7+4)*.64)*h;
  c.save();c.globalAlpha=a*.27;stroke(c,X,Y,X+w*.038,Y-h*.017,1.65,'#cbdcd6');c.restore();
 }
}
const sq=Math.sin;
function table(c,img,t,w,h){
 const p=w<h,S=Math.min(w,h);
 const foot1=p?[.503,.727]:[.420,.814],foot2=p?[.779,.650]:[.701,.672];
 const wobble1=t2(t,.33,.57)*(1-t2(t,1.29,1.64))*.017*sq((t-.33)*21);
 const wobble2=t2(t,2.39,2.60)*(1-t2(t,3.12,3.54))*.012*sq((t-2.39)*19);
 if(Math.abs(wobble1)+Math.abs(wobble2)>.0001){
  const box=p?[0,.240,1,.825]:[.126,.190,.766,.852];
  reprojection(c,img,w,h,box,(x,y)=>{
   const side=t2(x,box[0],box[0]+.065)*(1-t2(x,box[2]-.043,box[2]));
   const up=t2(y,box[1],box[1]+.09);
   const pin1=t2(foot1[1]-y,-.003,.055),pin2=t2(foot2[1]-y,-.003,.059);
   return w*side*up*(wobble1*(x-foot1[0])*pin1+wobble2*(x-foot2[0])*pin2);
  },20,9);
 }
 const k=t2(t,1.48,2.16), [u,v]=foot1;
 if(!k)return;
 const slide=S*.088*(1-k), X=u*w-slide, Y=v*h+S*.005+slide*.28;
 c.save();c.translate(X,Y);c.rotate(-.045);
 c.fillStyle='#473122ad';oval(c,0,0,S*.024,S*.0045);c.fill();
 c.fillStyle='#d3b48c';c.beginPath();c.moveTo(-S*.019,-S*.006);c.lineTo(S*.028,-S*.006);c.lineTo(S*.019,S*.004);c.lineTo(-S*.023,S*.006);c.closePath();c.fill();c.restore();
 // Retain the front foot in front of the paper, with the contact edge pinned.
 c.save();c.beginPath();c.moveTo(u*w-S*.014,v*h-S*.020);c.lineTo(u*w+S*.014,v*h-S*.023);c.lineTo(u*w+S*.011,v*h-S*.001);c.lineTo(u*w-S*.011,v*h);c.closePath();c.clip();c.drawImage(img,0,0,w,h);c.restore();
}
function drills(c,img,t,w,h){
 const p=w<h,duration=t>=3.07?1.14:1.48,start=t>=3.07?3.07:.56,q=t-start;
 if(q<0||q>=duration)return;
 const force=t2(q,0,.12)*(1-t2(q,duration-.26,duration)),osc=sq(q*47)*force,S=Math.min(w,h);
 const box=p?[.46,.031,.955,.290]:[.625,.005,.888,.354];
 if(force>0)reprojection(c,img,w,h,box,(x,y)=>{
  const core=t2(x,box[0],box[0]+.063)*(1-t2(x,box[2]-.065,box[2])),edge=t2(y,box[1],box[1]+.040)*(1-t2(y,box[3]-.045,box[3]));
  return S*.009*osc*core*edge*(.33+(x-box[0])/(box[2]-box[0]));
 },22,9);
 const X=(p?.602:.732)*w,Y=(p?.443:.520)*h,R=S*(p?.082:.033);
 c.save();oval(c,X,Y,R*.91,R*.18);c.clip();
 for(let i=0;i<7;i++){
  const age=q-i*.15-.045;if(age<=0||age>=.54)continue;
  const z=age/.54, radius=R*(.10+.89*z),alpha=Math.sin(z*Math.PI)*.49*(1-t2(q,duration-.27,duration));
  oval(c,X,Y,radius,radius*.185+.1);c.strokeStyle='rgba(214,255,242,'+alpha+')';c.lineWidth=1.25;c.stroke();
 }
 c.restore();
}
function tape(c,img,t,w,h){
 const p=w<h,x=(p?.477:.484)*w,y=(p?.434:.450)*h,a=(p?.281:.150)*w,b=(p?.166:.258)*h;
 const rx=p?.72:.704,ry=p?.774:.742;
 const angle=t2(t,.49,1.22)*.72-t2(t,1.35,1.96)*.53+t2(t,2.08,2.66)*.48;
 c.save();c.translate(x,y);
 // Both boundaries stay fixed in scene space. The window through the reel is never painted.
 c.beginPath();c.ellipse(0,0,a,b,0,0,tau);c.ellipse(0,b*.058,a*rx,b*ry,0,0,tau);c.clip('evenodd');
 const g=c.createLinearGradient(-a,-b,a,b);
 g.addColorStop(0,'#ffdd9550');g.addColorStop(.44,'#f6d27212');g.addColorStop(1,'#69442824');
 c.fillStyle=g;c.fillRect(-a,-b,2*a,2*b);
 for(let i=0;i<12;i++){
  const k=i*tau/12+angle;
  const w=.020+.045*r(i+30),R=.953-.029*r(i+24);
  c.beginPath();c.ellipse(0,0,a*R,b*R,0,k-w,k+w);
  c.strokeStyle=i%3===0?'#ffe1a588':'#8c622c58';c.lineWidth=1.1+r(i+109)*1.8;c.stroke();
 }
 c.restore();
 // The existing loose end on the right is the anchor. Only the free continuation unfolds.
 const k=t2(t,2.24,3.12),X=(p?.893:.679)*w,Y=(p?.521:.498)*h,S=Math.min(w,h);
 if(k<=0)return;
 const sag=k*(p?.094:.051)*S+Math.sin(Math.PI*k)*S*.034, l=k*S*(p?.047:.132);
 const tail=c.createLinearGradient(X,Y,X+l,Y+sag+S*.013);tail.addColorStop(0,'#deb57820');tail.addColorStop(.54,'#b99560bf');tail.addColorStop(1,'#f2dca8a2');
 c.save();c.beginPath();c.moveTo(X,Y-S*.012);c.quadraticCurveTo(X+l*.43,Y-sag,X+l,Y+sag+S*.008);c.lineTo(X+l,Y+sag+S*.021);c.quadraticCurveTo(X+l*.52,Y-sag+S*.016,X,Y+S*.005);c.closePath();c.fillStyle=tail;c.fill();c.lineWidth=1.2;c.strokeStyle='#e3c28c68';c.stroke();c.restore();
}
function cable(c,img,t,w,h){
 const p=w<h,S=Math.min(w,h);
 const pin=p?[.618,.708]:[.612,.708];
 const start=p?[.133,.612]:[.810,.651];
 const near=p?[.126,.502]:[.894,.467]; // The adapter never reaches the actual socket.
 const end=p?[.203,.615]:[.807,.663];
 const pull=t2(t,.62,1.82), relax=t2(t,2.17,2.46), slide=t2(t,2.46,2.72);
 const x=(mix(mix(start[0],near[0],pull),end[0],relax)+(p?.009:-.008)*slide)*w;
 const y=mix(mix(start[1],near[1],pull),end[1],relax)*h;
 const A=pin[0]*w,B=pin[1]*h;
 const angle=p?-2.94+pull*.83-relax*.52:-.38-pull*.38+relax*.55;
 const X=x-Math.cos(angle)*S*.020,Y=y-Math.sin(angle)*S*.020;
 const dx=X-A,dy=Y-B,D=Math.hypot(dx,dy),dir=Math.sign(dx)||1, nx=-dy*dir/D,ny=dx*dir/D;
 const length=Math.hypot((near[0]-pin[0])*w,(near[1]-pin[1])*h)+S*.017;
 const points=bend=>[A+dx*.22+nx*bend,B+dy*.22+ny*bend,A+dx*.74-nx*bend*.70,B+dy*.74-ny*bend*.70];
 const measured=bend=>{
  const [vx,vy,wx,wy]=points(bend);
  let lx=A,ly=B,acc=0;
  for(let j=1;j<=24;j++){
   const u=j/24,r=1-u,px=r*r*r*A+3*r*r*u*vx+3*r*u*u*wx+u*u*u*X,py=r*r*r*B+3*r*r*u*vy+3*r*u*u*wy+u*u*u*Y;
   acc+=Math.hypot(px-lx,py-ly);lx=px;ly=py;
  }
  return acc;
 };
 // Vary the bend rather than the cord length as the adapter is pulled and dropped.
 let lo=0,hi=S*.95;
 for(let n=0;n<14;n++){const mid=(lo+hi)/2;if(measured(mid)<length)lo=mid;else hi=mid;}
 c.save();c.beginPath();c.moveTo(A,B);
 c.bezierCurveTo(...points((lo+hi)/2),X,Y);
 c.lineWidth=S*.008;c.strokeStyle='#4f3528b0';c.lineCap='round';c.stroke();
 c.lineWidth=S*.0052;c.strokeStyle='#eed3ad';c.stroke();c.lineWidth=S*.0014;c.strokeStyle='#fff1d2ed';c.stroke();
 c.translate(x,y);c.rotate(angle);c.lineWidth=1.7;
 c.strokeStyle='#685a51';c.beginPath();c.moveTo(S*.015,-S*.006);c.lineTo(S*.031,-S*.006);c.moveTo(S*.015,S*.005);c.lineTo(S*.031,S*.005);c.stroke();
 const grad=c.createLinearGradient(0,-S*.012,0,S*.012);grad.addColorStop(0,'#efdbbb');grad.addColorStop(.52,'#bea58b');grad.addColorStop(1,'#8b735c');
 c.fillStyle=grad;c.beginPath();c.roundRect(-S*.021,-S*.012,S*.039,S*.024,S*.0038);c.fill();c.restore();
}
function remote(c,img,t,w,h,[u,v,rx,ry,ledX,ledY]){
 const k=t2(t,.52,1.1),j=t2(t,2.14,2.95);
 const x=u*w,y=v*h,s=Math.min(w,h);
 c.save();
 c.font=`600 ${s*.026}px "Noto Sans CJK TC",sans-serif`;c.textAlign='center';c.textBaseline='middle';
 c.globalAlpha=k*.88;c.fillStyle='#151e33cc';c.fillRect(x-rx*w*.49,y-ry*h*.4,rx*w*.98,ry*h*.85);
 c.fillStyle='#d2d9da';c.fillText('音量  07',x,y,rx*w*.82);
 c.restore();
 glow(c,ledX*w,ledY*h,s*.073,s*.054,'#e7685f',(Math.sin(t*17)**4)*j*(1-t2(t,3.12,3.41))*.90);
}
function fan(c,img,t,w,h){
 const p=w<h,S=Math.min(w,h),start=p?[.393,.630]:[.551,.728];
 const lift=unit((t-.35)/.65),flight=unit((t-1)/2.04);
 const top=(p?.508:.61)*h,from=start[0]*w;
 const x=from-((p?.68:.70)*w)*flight*flight, y=mix(start[1]*h,top,lift)-Math.sin(Math.PI*flight)*h*.125+flight*flight*h*.045;
 const angle=(p?-.22:.05)-.61*lift+Math.sin(flight*11)*1.1*flight;
 const wave=lift*S*.021,J=22,L=S*(p?.26:.22),W=S*.040;
 const spine=(u,side)=>{
  const Q=1-u,dx=(u-.5)*L,dy=Math.sin(u*7.5-flight*22)*wave*(.34+.66*Q);
  return [dx+side*W*.17*Math.sin(u*Math.PI),dy+side*W*(.46+.14*Math.cos(u*6-flight*16))];
 };
 if(x+L<0)return;
 if(lift<1){
  oval(c,from,start[1]*h+S*.012,L*.51,W*.24);c.fillStyle='rgba(48,26,22,'+(.25*(1-lift))+')';c.fill();
 }
 c.save();c.translate(x,y);c.rotate(angle);
 // Curl the sheet in contiguous cross-sections; the paper remains one object.
 for(let j=0;j<J;j++){
  const u=j/J,v=(j+1.075)/J;
  const ink=[.27,.43,.26].map((a,i)=>[225,209,184][i]+Math.cos(u*9-flight*24)*a*(12+lift*38));
  c.fillStyle='rgb('+ink.join(',')+')';
  c.beginPath();c.moveTo(...spine(u,-1));c.lineTo(...spine(v,-1));c.lineTo(...spine(v,1));c.lineTo(...spine(u,1));c.closePath();c.fill();
  if(j%2===1&&j>2&&j<18){
   const [lx,ly]=spine((u+v)*.5,-.71),[rx,ry]=spine((u+v)*.5,j%4===1?.24:.69);
   stroke(c,lx,ly,rx,ry,.75,'#847963a5');
  }
 }
 c.restore();
}
const effects=[tissue,machine,bubbles,umbrella,table,drills,tape,cable,remote,fan];
function draw(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,k=t2(t,0,5),z=1.043+.041*k;
 c.save();try{
  c.resetTransform();c.save();
  try{
   const j=i===3?.009*Math.sin(t*11)*Math.sin(Math.PI*t2(t,.41,2.35)):0;
   c.translate(w/2+w*((i%3-1)*.013*k+j),h/2+h*j);c.scale(z,z);c.translate(-w/2,-h/2);
   c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,plate)
  }finally{c.restore()}
  const A=t2(t,3.36,4.15);
  if(A>0){
   const g=c.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#171127ef');
   c.globalAlpha=A*.84;c.fillStyle=g;c.fillRect(0,h*.72,w,h*.28);
   c.globalAlpha=A;c.fillStyle='#fff0d8';c.shadowColor='#170c17';c.shadowBlur=7;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*.878+7*(1-A),w*.94);
  }
 }finally{c.restore()}
}
export const absurdAccidents=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  let photo=null;
  const ensure=()=>{
   if(i===3&&typeof Image!=='undefined'&&!photo){
     photo=new Image;photo.src=new URL(`../../../assets/private-time/${l}/12-absurd-accidents/layers/inverted-umbrella.webp`,import.meta.url).href;
   }
   return photo;
  };
  item[l]={
   src:new URL(`../../../assets/private-time/${l}/12-absurd-accidents/${id.toLowerCase()}.webp`,import.meta.url).href,
   prepare:async()=>{await ensure()?.decode()},
   paint(c,img,t){draw(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,ensure())}
  };
 }
 return [item];
});
