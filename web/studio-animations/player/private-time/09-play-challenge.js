// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-09-01", "夾娃娃的最後一秒", "這次居然沒鬆手。", [[0.501, 0.624, 0.175, 0.144], 0.26, 0.21, 0.56, 0.813], [[0.495, 0.53, 0.204, 0.164], 0.28, 0.21, 0.287, 0.836]],
  ["P23-09-02", "扭蛋的未知色", "偏偏是最想要的那款。", [[[0, 0.42, 0.184], [0.18, 0.54, 0.265], [0.34, 0.44, 0.358], [0.49, 0.525, 0.451], [0.67, 0.456, 0.53], [0.82, 0.47, 0.647], [1, 0.441, 0.77]], 0.031, 0.454, 0.753], [[[0, 0.656, 0.148], [0.15, 0.729, 0.238], [0.34, 0.426, 0.321], [0.53, 0.69, 0.402], [0.7, 0.469, 0.493], [0.85, 0.566, 0.567], [1, 0.525, 0.705]], 0.044, 0.56, 0.708]],
  ["P23-09-03", "保齡球全倒", "今天這球，漂亮。", [0.366, 0.642, 0.499, 0.466, 0.102], [0.312, 0.568, 0.546, 0.413, 0.108]],
  ["P23-09-04", "飛鏢正中紅心", "終於不是差一點。", [0.682, 0.402, 0.231, 0.24, 0.65], [0.598, 0.345, 0.215, 0.19, 0.76]],
  ["P23-09-05", "撞球擦袋而入", "這角度也進得去。", [0.4196, 0.7614, 0.6262, 0.5782, 0.825, 0.471, 0.028], [0.2343, 0.6071, 0.626, 0.4143, 0.871, 0.356, 0.044]],
  ["P23-09-06", "彈珠檯最後一球", "還以為沒救了。", [[[0, 0.72, 0.89], [0.12, 0.72, 0.55], [0.27, 0.41, 0.33], [0.41, 0.54, 0.49], [0.55, 0.34, 0.56], [0.67, 0.52, 0.638], [0.81, 0.7, 0.516], [1, 0.56, 0.255]], 0.015, 0.408, 0.181], [[[0, 0.78, 0.778], [0.12, 0.812, 0.528], [0.27, 0.42, 0.31], [0.41, 0.61, 0.45], [0.55, 0.33, 0.498], [0.67, 0.51, 0.595], [0.81, 0.72, 0.476], [1, 0.56, 0.27]], 0.024, 0.571, 0.155]],
  ["P23-09-07", "籃球機壓秒", "最後一球，算數！", [0.504, 0.285, 0.062, 0.76, 0.875], [0.5, 0.276, 0.068, 0.72, 0.84]],
  ["P23-09-08", "遊樂園的急墜", "心臟差點留在上面。", [0.466, 0.597], [0.511, 0.588]],
  ["P23-09-09", "密室的最後機關", "原來答案就在這裡。", [0.674, 0.461, 0.236, 0.66, 0.669], [0.639, 0.484, 0.25, 0.621, 0.693]],
  ["P23-09-10", "投環剛好套中", "這也能中？",
    [.485,.462,.602,.068,.86,1.16,[[.468,.462],[.498,.461],[.506,.475],[.502,.493],[.505,.543],[.513,.573],[.521,.595],[.523,.781],[.517,.790],[.460,.794],[.450,.777],[.450,.621],[.455,.593],[.467,.567],[.470,.499],[.467,.481]]],
    [.532,.442,.538,.074,.115,1.16,[[.506,.442],[.558,.440],[.567,.454],[.564,.475],[.573,.508],[.591,.529],[.607,.551],[.603,.686],[.591,.699],[.481,.705],[.465,.691],[.464,.551],[.480,.532],[.499,.514],[.510,.477],[.503,.461]]]],
];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const step=(t,a,b)=>smooth((t-a)/(b-a));
const mix=(a,b,k)=>a+(b-a)*k;
const tau=Math.PI*2;
function ellipse(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau)}
function light(c,x,y,rx,ry,ink,alpha=1){
 if(alpha<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);c.globalCompositeOperation='screen';c.globalAlpha*=alpha;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(.22,ink);g.addColorStop(1,'transparent');
 c.fillStyle=g;ellipse(c,0,0,1,1);c.fill();c.restore();
}
function stroke(c,x,y,x2,y2,thickness,color){
 c.strokeStyle=color;c.lineWidth=thickness;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
}
function moveArt(c,img,w,h,spec,x,y,z=1,rot=0,alpha=1){
 const [u,v,rx,ry]=spec,a=Math.min(w,h)*rx,b=Math.min(w,h)*ry;
 c.save();c.translate(x*w,y*h);c.rotate(rot);c.scale(z,z);c.globalAlpha*=alpha;
 ellipse(c,0,0,a,b);c.clip();c.drawImage(img,u*w-a,v*h-b,a*2,b*2,-a,-b,a*2,b*2);c.restore();
}
let maskCanvas;
function sampleCover(c,img,w,h,u,v,rx,ry,dx,dy,alpha){
 if(alpha<=0)return;const a=Math.ceil(rx*Math.min(w,h)),b=Math.ceil(ry*Math.min(w,h));
 maskCanvas??=typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas'); maskCanvas.width=a*2;maskCanvas.height=b*2;
 const m=maskCanvas.getContext('2d');
 m.drawImage(img,(u+dx)*w-a,(v+dy)*h-b,a*2,b*2,0,0,a*2,b*2);
 m.globalCompositeOperation='destination-in';
 m.save();m.translate(a,b);m.scale(a,b);const g=m.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#000');g.addColorStop(.77,'#000');g.addColorStop(1,'transparent');m.fillStyle=g;m.fillRect(-1,-1,2,2);m.restore();
 c.save();c.globalAlpha=alpha;c.drawImage(maskCanvas,u*w-a,v*h-b);c.restore();
}
function ball(c,x,y,r,colors){
 const g=c.createRadialGradient(x-r*.29,y-r*.43,r*.03,x,y,r);
 for(const [i,color] of colors.entries())g.addColorStop([0,.28,.69,1][i],color);
 c.fillStyle=g;ellipse(c,x,y,r,r);c.fill();
 const shade=c.createRadialGradient(x+r*.28,y+r*.54,r*.04,x,y,r);
 shade.addColorStop(0,'transparent');shade.addColorStop(1,'#291a241f');ellipse(c,x,y,r,r);c.fillStyle=shade;c.fill();
}
function path(t,points){
 if(t<=points[0][0])return [points[0][1],points[0][2]];
 for(let i=1;i<points.length;i++)if(t<=points[i][0]){
  const [a,x,y]=points[i-1],[b,X,Y]=points[i],k=(t-a)/(b-a);
  return [mix(x,X,k),mix(y,Y,k)];
 }
 return points.at(-1).slice(1);
}
function arcadeRing(c,x,y,s,alpha,ink='#ffbc75'){
 if(alpha<=0)return;
 for(let j=0;j<14;j++){
  const phi=j/14*tau;light(c,x+Math.cos(phi)*s,y+Math.sin(phi)*s,8,7,ink,Math.min(.8,alpha));
 }
}
// Each prism has its own measured pickup, guide rail and real prize opening.
// Coordinates are native image pixels, before the shot's shared camera transform.
const clawGeometry=Object.freeze({
 desktop:{home:812,rail:39,pick:[806,542],restY:590,hang:88,high:250,land:[1168,666],fit:1,prizeSize:.56,
  star:[805,420,830,431,866,473,943,495,959,515,953,536,906,587,921,619,923,641,908,656,882,652,806,620,728,652,700,655,687,640,688,617,702,582,660,539,651,521,655,506,677,491,746,474,782,429],
  mouth:[[1043,545],[1260,545],[1279,735],[1072,735]],floor:731,windowBottom:545,
  head:[789,121,48,88]},
 mobile:{home:464,rail:147,pick:[459,811],hang:142,high:293,land:[261,1324],fit:.88,
  star:[460,663,482,673,514,745,604,761,639,778,644,803,622,827,574,863,591,914,597,941,587,952,556,951,460,912,355,951,331,953,324,939,330,912,345,860,291,822,275,802,277,779,304,762,400,744,437,677],
  mouth:[[108,1205],[412,1205],[417,1465],[106,1465]],floor:1453,windowBottom:970,
  head:[426,191,74,119]},
});
function clawOutline(c,points){
 c.beginPath();
 const end=points.length;
 const midpoint=(i,j)=>[(points[i]+points[j])*.5,(points[i+1]+points[j+1])*.5];
 c.moveTo(...midpoint(end-2,0));
 for(let i=0;i<end;i+=2)c.quadraticCurveTo(points[i],points[i+1],...midpoint(i,(i+2)%end));
 c.closePath();
}
function clawPillow(c,img,g,x,y,scale,angle=0,compression=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,compression);
 c.translate(-g.pick[0],-g.pick[1]);clawOutline(c,g.star);c.clip();
 // Clip only the prize silhouette: do not transport glass, bed or other cushions.
 c.drawImage(img,0,0);c.restore();
}
function clawSteel(c,x,y,unit,grip,front){
 const spoke=(a,b,edge,finger)=>{
  c.beginPath();c.moveTo(a,y+unit*.22);
  c.bezierCurveTo(a+b*.53,y+unit*.24,x+b,y+unit*.53,x+finger,y+unit*.82);
  c.lineCap='round';c.lineJoin='round';
  c.lineWidth=unit*.077;c.strokeStyle='#33263b';c.stroke();
  c.lineWidth=unit*.056;c.strokeStyle='#6b687a';c.stroke();
  c.lineWidth=unit*.021;c.strokeStyle=edge;c.stroke();
 };
 if(!front){
  // The far finger sits behind the prize when the claw is carrying it.
  spoke(x,unit*.13,'#afa5a4',unit*mix(.10,.032,grip));return;
 }
 const width=unit*mix(.50,.35,grip);
 for(const side of [-1,1])spoke(x+side*unit*.16,side*width,
  side<0?'#fcdeab':'#ffeccf',side*unit*mix(.46,.307,grip));
}
function claw(c,img,t,w,h,_unused,plate){
 if(!plate?.complete||!plate.naturalWidth)return; // Intact original, not a duplicate-prize fallback.
 const g=clawGeometry[w<h?'mobile':'desktop'], mobile=w<h, unit=mobile?212:185;
 const [u,sourceY]=g.pick,v=g.restY??sourceY,[chute,ground]=g.land;
 const pickup=step(t,.15,.75),lower=step(t,.74,1.63),grip=step(t,1.65,2.01);
 const hoist=step(t,2.08,2.62),reach=step(t,2.61,3.34);
 const released=t>=3.49, drop=clamp((t-3.49)/(mobile?.72:.42));
 const recover=step(t,3.61,4.4);
 const wx=mix(mix(g.home,u,pickup),chute,reach);
 const wy=mix(mix(g.high,v-g.hang,lower),g.high,hoist)-11*reach-18*recover;
 const releaseY=g.high+g.hang-11;
 const bx=released?chute:mix(u,wx,hoist),by=released?mix(releaseY,ground,drop*drop):(hoist>0?wy+g.hang:v);
 const squish=drop===1?Math.sin(Math.PI*step(t,mobile?4.21:3.91,mobile?4.39:4.11))*.085:0;
 const rock=reach>0&&!released?Math.sin((t-2.61)*Math.PI*3.1)*Math.sin(reach*Math.PI)*.089:0;
 // Desktop has a smaller prize from its first frame, so it clears both
 // sides of the opening at the exact same scale throughout the shot.
 // The existing portrait carry retains its perspective turn.
 const scale=mix(1,g.fit,step(t,2.85,3.30));
 const size=g.prizeSize??1;
 const gripAt=grip*(1-step(t,3.39,3.58));
 c.drawImage(plate,0,0,w,h);

 c.save();stroke(c,wx,g.rail,wx,wy-unit*.31,unit*.047,'#282132');
 stroke(c,wx-1.7,g.rail,wx-1.7,wy-unit*.31,1.25,'#eee1ca');
 // Keep the mounting hardware on the guide rail, not attached to the moving load.
 const wheel=c.createLinearGradient(wx-unit*.13,g.rail-12,wx+unit*.1,g.rail+12);
 wheel.addColorStop(0,'#5b4a44');wheel.addColorStop(.56,'#dcc59d');wheel.addColorStop(1,'#6d4d42');
 c.fillStyle=wheel;c.beginPath();c.roundRect(wx-unit*.16,g.rail-8,unit*.32,16,5);c.fill();
 const [hx,hy,hw,hh]=g.head;
 c.save();c.translate(wx,wy-unit*.05);c.beginPath();
 c.roundRect(-hw*.5,-hh*.81,hw,hh,hw*.23);c.clip();
 // Harvest the original metal motor, cropped inside its casing rather than the open glass.
 c.drawImage(img,hx,hy,hw,hh,-hw*.5,-hh*.81,hw,hh);c.restore();
 stroke(c,wx,wy+unit*.055,wx,wy+unit*.235,unit*.083,'#544957');
 stroke(c,wx-unit*.014,wy+unit*.07,wx-unit*.014,wy+unit*.255,unit*.020,'#e2cbb9');
 clawSteel(c,wx,wy,unit,gripAt,false);

 // The retrieval shelf is in front of the upper glass. A falling prize can be
 // visible in the upper cabinet or inside the real opening, not through metal.
 c.save();
 if(released){
  c.beginPath();
  c.rect(0,0,w,g.windowBottom);
  for(const [i,[x,y]] of g.mouth.entries()) i?c.lineTo(x,y):c.moveTo(x,y);
  c.closePath();c.clip();
 }
 if(drop>.85){
  c.save();c.fillStyle='#35203277';ellipse(c,chute,g.floor-4,unit*.45,unit*.056);c.fill();c.restore();
 }
 clawPillow(c,img,g,bx,by+unit*squish*.46,size*scale,rock,size*(1-squish));
 c.restore();
 clawSteel(c,wx,wy,unit,gripAt,true);
 c.restore();
}
function capsule(c,img,t,w,h,[pts,r,u,v],plate){
 const k=step(t,.1,2.03),[x,y]=path(k,pts),s=r*Math.min(w,h);
 c.save();c.translate(x*w,y*h);c.rotate(k*17);c.globalAlpha=step(t,.2,.45)*(1-step(t,1.94,2.23));
 ball(c,0,0,s,['#fff8f3','#f98ee6','#b037c5','#492372']);
 c.beginPath();c.ellipse(0,0,s,s*.19,0,0,tau);c.strokeStyle='#674575bb';c.lineWidth=s*.095;c.stroke();
 c.restore();
 const b=step(t,2.31,4.04);
 if(plate?.complete&&plate.naturalWidth){
  const p=step(t,1.98,2.38);c.save();c.globalAlpha=p;
  c.drawImage(plate,0,0,w,h);c.restore();
 }
 light(c,u*w,v*h,s*2.8,s*1.5,'#8ae3ff',Math.sin(Math.PI*b)*.84);
 for(let i=0;i<6;i++){
  const f=2.58+i*.108,z=step(t,f,f+.43),a=i*.91;
  light(c,u*w+Math.cos(a)*s*(1+z),v*h+Math.sin(a)*s*(1+z),11,10,'#f4bbf0',Math.sin(Math.PI*z)*.72);
 }
}
function bowling(c,img,t,w,h,[x0,y0,x1,y1,r],plate){
 const k=step(t,.30,2.40),s=r*Math.min(w,h),X=mix(x0,x1,k)*w,Y=mix(y0,y1,k)*h;
 const ok=plate?.complete&&plate.naturalWidth;
 if(ok){
  c.save();c.globalAlpha=step(t,2.27,2.63);c.drawImage(plate,0,0,w,h);c.restore();
  if(k<1){
   const R=s*(1-k*.77);
   sampleCover(c,img,w,h,x0,y0,r*1.20,r*1.14,-.072,.082,step(k,.019,.16));
   c.save();c.fillStyle='#0b101755';ellipse(c,X,Y+R*.84,R*1.22,R*.28);c.fill();c.restore();
   moveArt(c,img,w,h,[x0,y0,r*.84,r*.82],X/w,Y/h,1-k*.77,k*5.25,step(k,.017,.18));
  }
 }else if(k<1){
  const R=s*(1-k*.77);c.save();c.globalAlpha=step(t,.32,.55);
  c.fillStyle='#0b101755';ellipse(c,X,Y+R*.87,R*1.41,R*.34);c.fill();
  ball(c,X,Y,R,['#f6acd9','#bc307f','#451a60','#191023']);c.restore();
 }
 const j=step(t,2.30,2.93);
 light(c,x1*w,y1*h,s*3.7,s*1.5,'#ffe0ad',Math.sin(Math.PI*j)*.72);
}
function dart(c,img,t,w,h,[u,v,r,fromX,fromY]){
 const X=u*w,Y=v*h,s=r*Math.min(w,h),j=step(t,1.21,1.74),flash=step(t,1.70,2.10);
 const x=mix(fromX*w,X,j),y=mix(fromY*h,Y,j);
 const dx=(fromX-u)*w,dy=(fromY-v)*h,a=Math.atan2(dy,dx);
 if(t>1.12){
  c.save();c.translate(x,y);c.rotate(a+Math.sin((t-1.70)*37)*.11*(1-step(t,1.70,2.16)));
  stroke(c,0,0,s*.93,0,s*.036,'#f4ddb2');
  stroke(c,s*.17,s*.013,s*.50,s*.013,s*.069,'#44374f');
  c.beginPath();c.moveTo(s*.64,0);c.lineTo(s*.86,-s*.109);c.lineTo(s*1.05,0);c.lineTo(s*.78,s*.11);c.closePath();c.fillStyle='#bb4d63';c.fill();c.restore();
 }
 const ring=step(t,1.77,2.87);
 arcadeRing(c,X,Y,s*.91,Math.min(.61,ring)*(.68+.22*Math.sin(t*5)**2),'#eda07d');
 light(c,X,Y,s*.24,s*.24,'#ffd29d',Math.sin(Math.PI*flash)*.78);
}
// Original plate positions, measured independently for each composition.
// The correction plates are generated once from surrounding felt (no extra assets).
const poolGeometry={
  desktop:{cue:[673,694,38],red:[1007.5,535,31.5],pocket:[1150,443],openingY:454,
    cloth:[[0,591],[1094,442],[1149,455],[1196,453],[1508,900],[0,900]],
    repairs:[[620,649,735,755],[956,495,1066,584]],donors:[[-154,19],[-125,24]]},
  mobile:{cue:[214,986,43],red:[569.5,684,35],pocket:[763,610],openingY:625,
    cloth:[[0,531],[711,608],[753,625],[772,622],[375,1559],[0,1482]],
    repairs:[[159,935,273,1059],[520,639,623,735]],donors:[[145,40],[-150,27]]},
};
const poolSurfaces=new WeakMap;
function poolCanvas(w,h){
 const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
 c.width=w;c.height=h;return c;
}
function poolFelt(img,w,h,geometry){
 let clean=poolSurfaces.get(img);
 if(clean?.width===w&&clean.height===h)return clean;
 clean=poolCanvas(w,h);
 const c=clean.getContext('2d',{willReadFrequently:true});
 c.drawImage(img,0,0,w,h);
 for(let n=0;n<2;n++){
  const [x,y,rx,ry]=geometry.repairs[n],pw=rx-x,ph=ry-y;
  const [dx,dy]=geometry.donors[n];
  const patch=c.getImageData(x,y,pw,ph),p=patch.data,old=p.slice();
  const tex=c.getImageData(x+dx-3,y+dy-3,pw+6,ph+6).data;
  const ii=(j,k,ch)=>(k*pw+j)*4+ch;
  const tx=(j,k,ch)=>((k+3)*(pw+6)+j+3)*4+ch;
  for(let row=1;row<ph-1;row++)for(let col=1;col<pw-1;col++){
   const u=col/(pw-1),v=row/(ph-1);
   const alpha=smooth(Math.min(col,row,pw-1-col,ph-1-row)/7);
   for(let ch=0;ch<3;ch++){
    // Coons interpolation follows both light gradients, then restores the
    // fine felt detail taken from a nearby unoccupied part of this same table.
    const horizontal=mix(old[ii(0,row,ch)],old[ii(pw-1,row,ch)],u);
    const vertical=mix(old[ii(col,0,ch)],old[ii(col,ph-1,ch)],v);
    const corners=mix(mix(old[ii(0,0,ch)],old[ii(pw-1,0,ch)],u),
      mix(old[ii(0,ph-1,ch)],old[ii(pw-1,ph-1,ch)],u),v),i=tx(col,row,ch);
    const lo=(tex[tx(col-2,row,ch)]+tex[tx(col+2,row,ch)]+
      tex[tx(col,row-2,ch)]+tex[tx(col,row+2,ch)])/4;
    p[ii(col,row,ch)]=mix(old[ii(col,row,ch)],horizontal+vertical-corners+(tex[i]-lo)*.86,alpha);
   }
  }
  c.putImageData(patch,x,y);
 }
 poolSurfaces.set(img,clean);
 return clean;
}
function poolClothPath(c,points){
 c.beginPath();
 points.forEach(([x,y],i)=>{if(i)c.lineTo(x,y);else c.moveTo(x,y)});
 c.closePath();
}
function poolShadow(c,x,y,r,cloth){
 const X=x+2,Y=y+r*.96;
 c.save();poolClothPath(c,cloth);c.clip();
 c.translate(X,Y);c.scale(r*1.22,r*.37);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,'#071421cc');g.addColorStop(.57,'#0714219c');g.addColorStop(1,'transparent');
 ellipse(c,0,0,1,1);c.fillStyle=g;c.fill();c.restore();
}
function poolSprite(c,img,[ox,oy,sr],x,y,r,band=1){
 c.save();ellipse(c,x,y,r,r);c.clip();
 if(band<1){
  c.beginPath();c.rect(x-r-1,y-r-1,r*2+2,(r*2+1)*band);c.clip();
 }
 // Light stays in room coordinates; do not rotate the photographed highlight.
 c.drawImage(img,ox-sr,oy-sr,sr*2,sr*2,x-r,y-r,r*2,r*2);
 c.restore();
}
function pool(c,img,t,w,h){
 const G=poolGeometry[w<h?'mobile':'desktop'],{cue,red,pocket,openingY,cloth}=G;
 const [rx,ry,r0]=red,[px,py]=pocket;
 const mag=Math.hypot(px-rx,py-ry),nx=(px-rx)/mag,ny=(py-ry)/mag;
 // One common center-to-center normal controls contact, impulse, and target path.
 // At the contact instant the rim-to-rim distance is the sum of the radii.
 const hitR=mix(cue[2],r0,.75),distance=hitR+r0;
 const ix=rx-nx*distance,iy=ry-ny*distance;
 const dx=ix-cue[0],dy=iy-cue[1],vel=Math.hypot(dx,dy);
 const along=(dx*nx+dy*ny)/vel;
 const tangX=dx/vel-along*nx,tangY=dy/vel-along*ny;
 const start=.52,hit=1.60,lip=2.62,fallEnd=2.92;
 c.drawImage(poolFelt(img,w,h,G),0,0,w,h);
 const cueT=clamp((t-start)/(hit-start));
 const approach=1-(1-cueT)*(1-cueT*.43);
 const drift=1-Math.pow(1-clamp((t-hit)/.79),2);
 const cueX=mix(cue[0],ix,approach)+tangX*122*drift,cueY=mix(cue[1],iy,approach)+tangY*122*drift;
 const cueR=mix(cue[2],hitR,approach);
 const travel=clamp((t-hit)/(lip-hit));
 const redT=travel*(1.44-.44*travel);
 const depth=Math.pow(clamp((t-lip)/(fallEnd-lip)),2);
 const redX=mix(rx,px,redT)+nx*depth*8;
 const redR=mix(r0,r0*.89,redT);
 const redY=mix(ry,py,redT)+depth*(redR*2.04+Math.max(0,openingY-py));
 poolShadow(c,cueX,cueY,cueR,cloth);
 if(t<lip)poolShadow(c,redX,redY,redR,cloth);
 poolSprite(c,img,cue,cueX,cueY,cueR);
 if(t<fallEnd){
  // Upon crossing the mouth the ball drops at constant apparent size.
  // The near lip, not an opacity or scale transition, hides it.
  const exposed=1-clamp((redY+redR-openingY)/(2*redR))*step(t,lip,lip+.070);
  if(exposed>0)poolSprite(c,img,red,redX,redY,redR,exposed);
 }
}
function pinball(c,img,t,w,h,[pts,r,u,v]){
 const k=step(t,.36,3.21),[x,y]=path(k,pts),R=r*Math.min(w,h);
 if(k<1){c.save();c.globalAlpha=step(t,.28,.51);ball(c,x*w,y*h,R,['#fff3de','#d4f4ff','#718a9d','#303b56']);c.restore()}
 pts.slice(1,-1).forEach(([p,X,Y])=>{const a=clamp(1-Math.abs(k-p)*14);light(c,X*w,Y*h,R*6,R*4.4,'#fba1dd',a)});
 const a=step(t,3.18,3.61);
 light(c,u*w,v*h,w*.11,h*.07,'#ffca86',a*.70);
}
function basket(c,img,t,w,h,[u,v,r,sx,sy]){
 const k=step(t,.53,2.34),R=r*Math.min(w,h);
 const px=(w<h?.503:.437)*w,py=(w<h?.128:.141)*h;
 const seconds=t<2.32?'01':'00';
 c.save();c.globalAlpha=step(t,.15,.51);c.font=(w<h?'700 37px':'700 32px')+' monospace';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle='#180d18';c.fillRect(px-w*.032,py-h*.022,w*.064,h*.044);c.fillStyle=t<2.32?'#ffc076':'#d4f1a6';c.shadowColor=c.fillStyle;c.shadowBlur=5;c.fillText(seconds,px,py,h*.061);c.restore();
 const x=mix(sx,u,k)*w,y=(mix(sy,v,k)-Math.sin(Math.PI*k)*.24)*h;
 if(k<1){
  c.save();c.globalAlpha=step(t,.49,.74);
  ball(c,x,y,R,['#ffdeaa','#df8d40','#a55c27','#512d26']);
  c.translate(x,y);c.rotate(t*4.7);c.beginPath();c.ellipse(0,0,R*.4,R*.98,0,0,tau);c.strokeStyle='#482b24';c.lineWidth=R*.07;c.stroke();
  stroke(c,-R*.9,0,R*.9,0,R*.062,'#482b24');c.restore();
 }
 light(c,u*w,v*h,R*3,R*2.2,'#c4f1a9',Math.sin(Math.PI*step(t,2.19,3.25))*.90);
}
function downhill(c,img,t,w,h,[u,v]){
 const k=step(t,1.21,2.75);
 if(k>0&&k<1){
  c.save();c.globalAlpha=Math.sin(k*Math.PI)*.34;
  for(let i=0;i<11;i++){
   const phi=(i*.654+t*.025)%tau,x=Math.cos(phi)*w,y=Math.sin(phi)*h;
   stroke(c,u*w+x*.25,v*h+y*.25,u*w+x*(.29+k*.11),v*h+y*(.29+k*.11),1.25,'#ffe1b8');}
  c.restore();
 }
}
function lock(c,img,t,w,h,[u,v,r,ix,iy],plate){
 const R=r*Math.min(w,h),a=step(t,.43,2.76);
 if(plate?.complete&&plate.naturalWidth){
  const p=step(t,2.58,3.06);c.save();c.globalAlpha=p;c.drawImage(plate,0,0,w,h);c.restore();
 }
 for(let i=0;i<3;i++){
  const rt=step(t,.49+i*.39,1.68+i*.43), rr=R*(.47+i*.22);
  c.save();c.globalAlpha=step(t,.32,.64)*(.55-rt*.15)*(1-step(t,2.58,3.05));
  for(let n=0;n<9;n++){
   const theta=n*tau/9+rt*(i%2?-1.08:1.27)+i;
   const x=u*w+rr*Math.cos(theta),y=v*h+rr*Math.sin(theta);
   stroke(c,x,y,x+R*.05*Math.cos(theta),y+R*.05*Math.sin(theta),R*.023,'#e9b272');
  }
  c.restore();
 }
 light(c,ix*w,iy*h,R*.84,R*.63,'#a7e5ad',step(t,2.78,3.32)*(.55+.13*Math.sin(t*4)));
 light(c,u*w,v*h,R*1.4,R*1.17,'#e7aa55',Math.sin(Math.PI*a)*.40);
}
function toss(c,img,t,w,h,[cx,rim,shoulder,r,fx,fy,outline]){
 // One thrown ring. The back half sits behind the traced glass, never
 // painted across it; the front half remains visible on the shoulder.
 if(t<.38)return;
 const impact=2.12, flight=clamp((t-.38)/(impact-.38)), dt=Math.max(0,t-impact);
 let x=mix(fx,cx,1-(1-flight)**2.6)*w;
 const loft=(fy+shoulder)/2-rim+.115;
 let y=(mix(fy,shoulder,flight)-loft*4*flight*(1-flight))*h;
 let skew=(1-flight)*-.44+.10*Math.sin(flight*2*tau)*(1-flight);
 let tilt=.28+.28*Math.sin(Math.PI*flight)**2;
 const radius=r*Math.min(w,h)*(1+.38*(1-flight));
 if(dt>0){
  // Successive contact arcs start and end at zero height, with an abrupt
  // change in vertical velocity only at an actual bounce.
  const bounce=(a,b,height)=>dt>a&&dt<b?height*4*((dt-a)/(b-a))*(1-(dt-a)/(b-a)):0;
  y=shoulder*h-bounce(0,.25,radius*.28)-bounce(.25,.405,radius*.09);
  skew=.105*Math.sin(Math.PI*dt/.20)*(1-step(dt,0,.53));
  tilt=.28+.095*Math.sin(Math.PI*dt/.20)*(1-step(dt,0,.53));
  x+=(radius*.048)*Math.sin(dt*17)*(1-step(dt,0,.53));
 }
 const bottle=new Path2D();
 outline.forEach(([X,Y],i)=>i?bottle.lineTo(X*w,Y*h):bottle.moveTo(X*w,Y*h));bottle.closePath();
 const outside=new Path2D();
 outside.rect(-w,-h,w*3,h*3);outside.addPath(bottle);
 if(dt>0){
  c.save();c.clip(bottle);
  const shade=(1-step(Math.abs(y-shoulder*h),0,radius*.55))*.36;
  c.fillStyle='#190e21';c.globalAlpha=shade;
  ellipse(c,x+radius*.10,y+radius*.14,radius*.70,radius*.13);c.fill();
  c.restore();
 }
 function arc(from,to){
  c.save();c.translate(x,y);c.rotate(skew);
  const draw=(width,ink,shift=0)=>{
   c.beginPath();c.ellipse(0,shift,radius,radius*tilt,0,from,to);
   c.lineCap='butt';c.lineWidth=radius*width;c.strokeStyle=ink;c.stroke();
  };
  const lacquer=c.createLinearGradient(-radius,-radius*tilt,radius,radius*tilt);
  lacquer.addColorStop(0,'#fda957');lacquer.addColorStop(.28,'#df741e');
  lacquer.addColorStop(.77,'#a34519');lacquer.addColorStop(1,'#e98a35');
  draw(.193,'#743515',radius*.028);draw(.170,lacquer);
  const shine=c.createLinearGradient(-radius,0,radius,0);
  shine.addColorStop(0,'#fff1b1');shine.addColorStop(.52,'#ffba57');shine.addColorStop(1,'#d56b25');
  draw(.041,shine,-radius*.041);c.restore();
 }
 c.save();c.clip(outside,'evenodd');
 arc(Math.PI-.022,tau+.022);c.restore();
 arc(-.015,Math.PI+.015);
}
const effects=[claw,capsule,bowling,dart,pool,pinball,basket,downhill,lock,toss];
const startCaption=[3.71,3.69,3.53,3.53,3.51,3.59,3.49,3.71,3.58,3.66];
function frame(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,k=step(t,0,5);
 const dive=i===7?step(t,1.16,3.06):0, z=1.045+.055*k+.38*dive;
 const dx=((i%3)-1)*w*.019*(k-.5),dy=h*(.008*k-(dive*.12));
 c.save();
 try{
  c.resetTransform();c.save();
  try{c.translate(w/2+dx,h/2+dy);c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,plate);}
  finally{c.restore()}
  const b=step(t,startCaption[i],4.18);
  if(b>0){
   const band=p&&i===0?.852:.70;
   const grad=c.createLinearGradient(0,h*band,0,h);grad.addColorStop(0,'transparent');grad.addColorStop(1,'#0d071be5');
   c.fillStyle=grad;c.globalAlpha=b*.85;c.fillRect(0,h*band,w,h*(p&&i===0?.148:.30));
   c.globalAlpha=b;c.fillStyle='#fff0da';c.shadowColor='#160822';c.shadowBlur=8;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*(p&&i===0?.947:.880)+7*(1-b),w*.93);
  }
 }finally{c.restore()}
}
export const playChallenge=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  let plate=null;
  const asset=({0:'claw-clean',1:'capsule-reward',2:'strike-end',8:'lock-open'})[i]??null;
  const ensure=()=>{
   if(asset&&typeof Image!=='undefined'&&!plate){
     plate=new Image;plate.src=new URL(`../../../assets/private-time/${l}/09-play-challenge/layers/${asset}.webp`,import.meta.url).href;
   }
   return plate;
  };
  item[l]={prepare:async()=>{await ensure()?.decode()},src:new URL(`../../../assets/private-time/${l}/09-play-challenge/${id.toLowerCase()}.webp`,import.meta.url).href,
  paint(c,img,t){frame(c,img,clamp(t,0,5),item,i,l==='mobile',a,ensure())}};
 }
 return [item];
});
