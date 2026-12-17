// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-06-01", "海面月光", "今晚的海很亮。", [0.535, 0.515, 0.39, []], [0.499, 0.481, 0.42, []]],
  ["P23-06-02", "流星劃過山稜", "剛才那一道，看見了。", [0.759, 0.18, 0.21, [0.391, 0.448]], [0.781, 0.154, 0.28, [0.233, 0.525]]],
  ["P23-06-03", "遠方閃電", "遠遠看就好。", [0.644, 0.226, 0.29, [0.578, 0.538]], [0.637, 0.26, 0.32, [0.525, 0.549]]],
  ["P23-06-04", "螢火蟲的河谷", "黑暗裡也有光。", [0.49, 0.66, 0.31, []], [0.55, 0.662, 0.37, []]],
  ["P23-06-05", "山間雲瀑", "山好像正在呼吸。", [0.642, 0.624, 0.34, []], [0.508, 0.514, 0.42, []]],
  ["P23-06-06", "潮間帶藍光", "海把星星沖上岸。", [0.689, 0.605, 0.34, [0.27]], [0.496, 0.574, 0.41, [0.29]]],
  ["P23-06-07", "月食片刻", "難得抬頭一次。", [0.747, 0.174, 0.061, []], [0.672, 0.164, 0.063, []]],
  ["P23-06-08", "雨後葉尖", "一滴水，也能等很久。", [0.504, 0.526, 0.26, [0.521, 0.703, 0.6, 0.553]], [0.501, 0.459, 0.317, [0.523, 0.668, 0.62, 0.471]]],
  ["P23-06-09", "森林夜霧", "今晚的山林很靜。", [0.598, 0.599, 0.32, [0.696, 0.344]], [0.646, 0.589, 0.37, [0.751, 0.228]]],
  ["P23-06-10", "海上晨光前奏", "天邊已經有光了。", [0.528, 0.626, 0.31, []], [0.559, 0.612, 0.34, []]],
];
const twopi=2*Math.PI;
const gate=v=>Math.max(0,Math.min(1,v));
const e=v=>gate(v)**2*(3-2*gate(v));
const step=(t,a,b)=>e((t-a)/(b-a));
const rnd=i=>{const z=Math.sin(i*41.771+6.17)*18971.701;return z-Math.floor(z)};
function oval(c,x,y,a,b,color){
 if(a<=0||b<=0)return;
 c.beginPath();c.ellipse(x,y,a,b,0,0,twopi);
 if(color){c.fillStyle=color;c.fill();}
}
function trail(c,xy,color,w){
 if(xy.length<2)return;
 c.beginPath();c.moveTo(...xy[0]);for(const v of xy.slice(1))c.lineTo(...v);
 c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.stroke();
}
function bloom(c,x,y,a,b,color,alpha=1,mode='screen'){
 if(alpha<=0||a<=0||b<=0)return;
 c.save();c.translate(x,y);c.scale(a,b);c.globalAlpha*=alpha;c.globalCompositeOperation=mode;
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,color);g.addColorStop(.25,color);g.addColorStop(1,'transparent');
 oval(c,0,0,1,1,g);c.restore();
}
function water(c,im,t,w,h,[x,y,r]){
 c.save();
 for(let i=0;i<38;i++){
   const top=y+(h-y)*i/38,hh=(h-y)/38+1,p=i/37;
   const dx=(1.2+4.5*p)*Math.sin(t*2.75+i*.51);
   c.globalAlpha=.72*Math.sin(p*Math.PI);
   c.drawImage(im,8,top,w-16,Math.min(hh,h-top),8+dx,top,w-16,Math.min(hh,h-top));
 }
 c.restore();
 const arc=step(t,.19,2.76);
 c.save();c.globalCompositeOperation='screen';
 for(let j=0;j<90;j++){
   const p=rnd(j+15),q=rnd(j*3),u=(t*.40+p*6)%1;
   const X=x+(q-.5)*r*(.35+1.7*p)+Math.sin(rnd(j+950)*t*2+j)*r*.08;
   const Y=y+(h-y)*p*.84+Math.sin(t*1.8+j)*r*.019;
   const s=arc*.40*Math.sin(Math.PI*u)*(.25+q*.65),size=(.006+.081*p)*r;
   trail(c,[[X-size,Y],[X,Y-.005*r],[X+size,Y+Math.sin(j)*r*.006]],`rgba(200,222,247,${s})`,1.7+2.1*p);
 }
 c.restore();
}
function meteor(c,im,t,w,h,[x,y,r,d]){
 const k=step(t,1.09,2.37),a=step(t,.97,1.26)*(1-step(t,2.03,2.67)),[ex,ey]=d;
 const X=x+(ex*w-x)*k,Y=y+(ey*h-y)*k;
 const dx=ex*w-x,dy=ey*h-y;
 c.save();c.globalAlpha=a;
 const gx=X-dx*.32,gy=Y-dy*.32,g=c.createLinearGradient(gx,gy,X,Y);
 g.addColorStop(0,'transparent');g.addColorStop(.66,'#9fc9f49b');g.addColorStop(1,'#ffefd9');
 trail(c,[[gx,gy],[X,Y]],g,Math.max(2,r*.018));
 bloom(c,X,Y,r*.27,r*.19,'#c9eafd',.54);
 oval(c,X,Y,r*.015,r*.015,'#ffffec');c.restore();
}
function lightning(c,im,t,w,h,[x,y,r,d]){
 const a=step(t,1.35,1.55)*(1-step(t,1.58,2.23));
 const b=step(t,2.29,2.39)*(1-step(t,2.47,3.14));
 const brightness=Math.max(a*.78,b*.48);
 if(brightness<=0)return;
 bloom(c,x,y,r*2.65,r*1.16,'#92abff',brightness*.63);
 const [tx,ty]=d,dx=tx*w-x,dy=ty*h-y,pts=[];
 for(let i=0;i<=18;i++)pts.push([x+dx*i/18+Math.sin(i*5.3)*r*.11*(i===18?0:1),y+dy*(i/18)]);
 c.save();c.globalAlpha=brightness*.78;c.globalCompositeOperation='screen';
 trail(c,pts,'#839ff9',Math.max(2,r*.023));trail(c,pts,'#d9e7ff',Math.max(1,r*.007));
 for(let j=5;j<=13;j+=4){const [a,b]=pts[j];trail(c,[[a,b],[a+r*(rnd(j)-.3),b+r*.25],[a+r*(rnd(j)-.19),b+r*.45]],'#b3c8f98c',r*.009);}
 c.restore();
}
function fireflies(c,im,t,w,h,[x,y,r]){
 for(let j=0;j<58;j++){
  const l=(t*.31+rnd(j+181))%1,a=Math.sin(Math.PI*l)**7;
  const reach=(j<18?.36:.85),q=step(t,j<18?.17:1.06,j<18?1.09:3.45);
  const X=x+(rnd(j*3)-.5)*r*reach*4.4+Math.sin(t*(.8+rnd(j))+j)*r*.09;
  const Y=y+(rnd(j*8)-.35)*r*1.64+Math.cos(t*.83+j)*r*.12;
  const R=(.015+randScale(j)*.22)*r;
  bloom(c,X,Y,R,R*1.07,'#c1d98b',a*q*.65);
  oval(c,X,Y,R*.102,R*.104,`rgba(251,236,150,${a*q*.85})`);
 }
}
function randScale(j){return rnd(j*81)**2;}
function cloud(c,im,t,w,h,[x,y,r]){
 const a=step(t,.20,4.70);
 for(let i=0;i<24;i++){
  const u=(rnd(193+i)+t*(.032+rnd(i)*.033))%1;
  const X=x+(u-.46)*r*3.1,Y=y+r*(.04+i*.007+.24*Math.sin(u*3+i*.35))-u*r*.65;
  bloom(c,X,Y,r*(.52+.42*rnd(i+11)),r*(.11+.14*rnd(i+60)),'#b4c8dd',.08*Math.sin(u*Math.PI)*(.22+.78*a));
 }
}
function tide(c,im,t,w,h,[x,y,r,d]){
 const [slope=.12]=d??[];
 c.save();c.globalCompositeOperation='screen';
 for(let wave=0;wave<3;wave++){
   const a=(t*.42+wave*.33)%1,A=Math.sin(a*Math.PI)**1.7;
   const pts=Array.from({length:72},(_,j)=>{const q=j/71;return [x+(q-.5)*r*3.1,y+r*((q-.5)*slope+a*.70)+r*.053*Math.sin(q*37+t*4+wave)]});
   trail(c,pts,`rgba(55,144,254,${A*.35})`,r*.027);
   trail(c,pts,`rgba(156,223,248,${A*.52})`,r*.008);
   for(let j=0;j<25;j++){
    const [X,Y]=pts[Math.floor(rnd(j+108*wave)*72)],p=rnd(j+6);
    bloom(c,X+(p-.5)*r*.13,Y+p*r*.20,r*(.035+.078*p),r*.07,'#138af5',A*.32);
   }
 }
 c.restore();
}
function eclipse(c,im,t,w,h,[x,y,r]){
 const a=step(t,.58,3.20),b=step(t,1.76,4.07);
 c.save();
 oval(c,x,y,r,r);c.clip();
 c.globalCompositeOperation='multiply';
 const g=c.createRadialGradient(x+r*(1.7-a*1.81),y-r*.21,r*.23,x+r*(1.7-a*1.81),y-r*.21,r*1.37);
 g.addColorStop(0,'#b0472b');g.addColorStop(.61,'#884534');g.addColorStop(1,'transparent');
 oval(c,x,y,r,r,g);
 c.globalCompositeOperation='screen';c.globalAlpha=.37*b;
 const g2=c.createLinearGradient(x-r,y-r,x+r,y+r);
 g2.addColorStop(0,'#2e1319');g2.addColorStop(1,'#cc502b');
 oval(c,x,y,r,r,g2);c.restore();
 bloom(c,x,y,r*2.2,r*2.2,'#957779',.19*b);
}
const patchCanvases=new WeakMap();
function droplet(c,im,t,w,h){
 const p=w<h;
 const [x,y,rX,rY,X,Y,rx,ry]=p?[451,752,47,57,452,1105,405,128]:[812,484,39,44,820,639,553,93];
 const dropStart=1.75, impactAt=2.22, phase=gate((t-dropStart)/(impactAt-dropStart)), fall=phase**2;
 // Clear the photographed concentric rings before the drop arrives, using
 // neighboring water at matching distances from the camera.
 const cache=patchCanvases.get(im)??{};
 function patch(key,dx,dy,pw,ph,sx,sy,f=.74,sourceHeight=ph){
   let mask=cache[key];
   if(!mask){
     mask=typeof OffscreenCanvas==='function'?new OffscreenCanvas(pw,ph):c.canvas.ownerDocument.createElement('canvas');
     mask.width=pw;mask.height=ph;
     const g=mask.getContext('2d');
     g.drawImage(im,sx,sy,pw,sourceHeight,0,0,pw,ph);
     g.globalCompositeOperation='destination-in';
     g.translate(pw/2,ph/2);g.scale(pw/2,ph/2);
     const alpha=g.createRadialGradient(0,0,f,0,0,1);
     alpha.addColorStop(0,'#000');alpha.addColorStop(1,'transparent');
     g.fillStyle=alpha;g.fillRect(-1,-1,2,2);
     cache[key]=mask;patchCanvases.set(im,cache);
   }
   c.drawImage(mask,dx,dy);
 }
 patch('water',X-rx,Y-ry,2*rx,2*ry,X-rx,p?928:559,.72,p?87:44);
 if(t<dropStart)return;
 // Replace the baked drop only below its point of contact, leaving the leaf anchored.
 c.save();c.beginPath();c.moveTo(x-19,y-(p?58:45));c.bezierCurveTo(x-10,y-1,x-39,y+7,x-52,y+43);
 c.lineTo(x-52,y+rY+13);c.lineTo(x+60,y+rY+13);c.lineTo(x+58,y+4);
 c.quadraticCurveTo(x+24,y-38,x+17,y-(p?57:43));c.closePath();c.clip();
 patch('release',x-rX-19,y-rY-20,rX*2+38,rY*2+40,x+rX+12,y-rY-20,.87);
 c.restore();
 if(phase<1){
   const k=1-.46*Math.min(1,phase*2);
   c.save();c.translate(x+(X-x)*fall,y+(Y-y-rY*k*.75)*fall);
   c.scale(k*(1+.17*Math.sin(Math.PI*phase)),k*(1-.15*Math.sin(Math.PI*phase)));
   c.beginPath();c.moveTo(0,-rY*.68);
   c.bezierCurveTo(-rX*.46,-rY*.36,-rX*.92,rY*.27,-rX*.46,rY*.64);
   c.bezierCurveTo(-rX*.13,rY*.99,rX*.56,rY*.93,rX*.81,rY*.40);
   c.bezierCurveTo(rX*.99,-rY*.10,rX*.31,-rY*.56,0,-rY*.68);c.clip();
   c.drawImage(im,x-rX,y-rY,rX*2,rY*2,-rX,-rY,rX*2,rY*2);
   c.restore();
 }else{
   const age=t-impactAt;
   for(let j=0;j<4;j++){
     const q=gate((age-j*.14)/1.62);
     if(q===0||q===1)continue;
     const radius=3+(p?228:260)*(1-(1-q)**1.45);
     oval(c,X,Y,radius,radius*(p?.20:.16));
     c.lineWidth=1.8*(1-q)+.8;
     c.strokeStyle=`rgba(215,238,231,${.62*(1-q)*Math.min(1,q/.05)})`;c.stroke();
   }
 }
}
function forest(c,im,t,w,h,[x,y,r,d]){
 const a=step(t,.2,3.8);
 for(let j=0;j<23;j++){
  const q=(t*(.044+rnd(j+94)*.035)+rnd(j+34))%1;
  const X=x+(q-.52)*r*4.25,Y=y+(.3+rnd(j*15))*r*.91+Math.sin(q*3+j)*r*.086;
  bloom(c,X,Y,r*(.68+.87*rnd(j)),r*(.14+.13*rnd(j*7)),'#bac5d7',a*.102*Math.sin(q*Math.PI));
 }
 const [ex,ey]=d;const X=ex*w,Y=ey*h;
 c.save();c.translate(X,Y);c.rotate(.53);
 bloom(c,0,0,r*.91,r*2.13,'#95afd4',.23*a);c.restore();
}
function horizon(c,im,t,w,h,[x,y,r]){
 const a=step(t,.51,4.71);
 bloom(c,x,y,r*3.21,r*.83,'#e59165',a*.34);
 bloom(c,x,y-r*.13,r*2.43,r*.16,'#ffd2a2',a*.53);
 water(c,im,t,w,h,[x,y+r*.14,r*.86]);
 bloom(c,x,y-r*.13,r*2.43,r*.16,'#ffd2a2',a*.18);
}
const effects=[water,meteor,lightning,fireflies,cloud,tide,eclipse,droplet,forest,horizon];
const camera=[[.006,-.006,.045],[-.016,-.002,.025],[.013,-.010,.040],[.017,.004,.048],[-.019,-.017,.032],[0,.012,.063],[.005,-.005,.056],[.010,.010,.065],[-.022,.003,.044],[.005,-.011,.040]];
function film(c,im,t,item,i,p,point){
 const w=p?900:1600,h=p?1600:900,[ax,ay,r,d]=point,[dx,dy,sz]=camera[i];
 const q=step(t,0,5),z=1.049+sz*q;
 c.save();
 try{
  c.resetTransform();c.save();
  try{
   c.translate(w/2+w*dx*(q-.5),h/2+h*dy*(q-.5));c.scale(z,z);c.translate(-w/2,-h/2);
   c.drawImage(im,0,0,w,h);effects[i](c,im,t,w,h,[ax*w,ay*h,r*Math.min(w,h),d]);
  }finally{c.restore();}
  const a=step(t,[2.46,2.73,2.85,2.51,2.48,2.87,2.82,2.79,2.60,2.66][i],3.78);
  if(a>0){
   const g=c.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#090818df');
   c.globalAlpha=a*.81;c.fillStyle=g;c.fillRect(0,h*.72,w,h*.28);
   c.globalAlpha=a;c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillStyle='#fdf3e4';c.textAlign='center';c.textBaseline='middle';c.shadowColor='#070411';c.shadowBlur=8;c.shadowOffsetY=2;
   c.fillText(item.caption,w/2,h*.88+7*(1-a),w*.93);
  }
 }finally{c.restore();}
}
export const naturalWonders=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const[l,a] of Object.entries({desktop,mobile})){
  item[l]={src:new URL(`../../../assets/private-time/${l}/06-natural-wonders/${id.toLowerCase()}.webp`,import.meta.url).href,paint(c,im,t){film(c,im,Math.max(0,Math.min(5,t)),item,i,l==='mobile',a)}}
 }
 return [item];
});
