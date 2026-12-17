// 待接線：由宿主註冊情境，按版型預載 src，將解碼圖與秒數傳給 paint。
// 不啟動計時器。座標為原型的 [水平位置（千分比）, 高度比例, 特效半徑]。
export const foodDrink = [
  {
    id: "P23-01-01",
    title: "雨夜宵夜",
    caption: "忙了一整天，總算能好好吃點東西。",
    seconds: 5,
    desktop: [549, 0.62, 174],
    mobile: [506, 0.53, 305],
  },
  {
    id: "P23-01-02",
    title: "煎餃出鍋",
    caption: "今晚就吃點脆的。",
    seconds: 5,
    desktop: [510, 0.55, 274],
    mobile: [480, 0.48, 385],
  },
  {
    id: "P23-01-03",
    title: "冰啤酒的第一泡",
    caption: "今天到此為止。",
    seconds: 5,
    desktop: [510, 0.385, 72],
    mobile: [479, 0.286, 167],
  },
  {
    id: "P23-01-04",
    title: "炙燒鮭魚",
    caption: "這一口，值得等。",
    seconds: 5,
    desktop: [484, 0.58, 164],
    mobile: [491, 0.51, 319],
  },
  {
    id: "P23-01-05",
    title: "手沖咖啡",
    caption: "不趕時間，慢慢沖。",
    seconds: 5,
    desktop: [632, 0.325, 112],
    mobile: [485, 0.38, 194],
  },
  {
    id: "P23-01-06",
    title: "夜市地瓜球",
    caption: "熱的才好吃。",
    seconds: 5,
    desktop: [807, 0.419, 126],
    mobile: [488, 0.13, 353],
  },
  {
    id: "P23-01-07",
    title: "深夜關東煮",
    caption: "選自己喜歡的就好。",
    seconds: 5,
    desktop: [615, 0.646, 265],
    mobile: [517, 0.544, 337],
  },
  {
    id: "P23-01-08",
    title: "剛烤好的吐司",
    caption: "明天的早餐，今晚先吃。",
    seconds: 5,
    desktop: [660, 0.51, 155],
    mobile: [509, 0.478, 242],
  },
  {
    id: "P23-01-09",
    title: "夏夜剉冰",
    caption: "總算涼快了。",
    seconds: 5,
    desktop: [548, 0.36, 205],
    mobile: [491, 0.307, 294],
  },
  {
    id: "P23-01-10",
    title: "火鍋最後一片肉",
    caption: "這鍋不用分給誰。",
    seconds: 5,
    desktop: [534, 0.535, 274],
    mobile: [493, 0.497, 405],
  },
].map((item, index) => {
  for (const layout of ["desktop", "mobile"]) {
    const anchor = item[layout];
    item[layout] = {
      src: new URL(
        "../../../assets/private-time/" +
          layout +
          "/01-food-drink/" +
          item.id.toLowerCase() +
          ".webp",
        import.meta.url,
      ).href,
      paint(ctx, image, seconds) {
        paintFrame(
          ctx,
          image,
          Math.max(0, Math.min(item.seconds, seconds)),
          item,
          index + 1,
          layout === "mobile",
          anchor,
        );
      },
    };
  }
  return item;
});
const butterPhotos=new WeakMap();
function paintFoodDetail(c, im, t, n, portrait) {
  const P=portrait, tau=2*Math.PI;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const oval=(x,y,rx,ry,fill)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fillStyle=fill;c.fill();};
  if(n===2){
    const [x,y,rx,ry]=P?[445,700,421,375]:[820,466,407,146];
    const lift=smooth((t-.19)/.89), take=smooth((t-.77)/1.22);
    if(take<1){
      c.save();
      c.translate(x-take*(x+rx+70),y-lift*(P?230:140)-take*(P?520:390));
      c.rotate(-.18*lift-.42*take);
      c.scale(1,1-.67*lift);
      const steel=c.createLinearGradient(-rx,-ry,rx,ry);
      [[0,'#302e2a'],[.22,'#77624f'],[.38,'#bfa184'],[.48,'#e6c9a6'],[.51,'#a48a73'],[.73,'#4b3f36'],[1,'#231d1a']].forEach(([p,v])=>steel.addColorStop(p,v));
      oval(0,12,rx,ry,'#241c19');
      oval(0,5,rx,ry,'#ba9d83');
      oval(0,0,rx*.989,ry*.978,steel);
      c.beginPath();c.ellipse(0,0,rx*.95,ry*.87,0,3.32,5.7);
      c.strokeStyle='#eed2af72';c.lineWidth=4;c.stroke();
      const handle=c.createLinearGradient(0,-55,0,15);
      handle.addColorStop(0,'#89705b');handle.addColorStop(.42,'#42352c');handle.addColorStop(1,'#1d1815');
      oval(0,4,55,23,'#211914ad');oval(0,-18,42,26,handle);
      c.restore();
    }
    // Vapor starts at the exposed dumplings and drifts upward after the lid clears.
    for(let i=0;i<12;i++){
      const age=((Math.max(0,t-.54)*.88+i*.157)%1);
      const u=x+(i%6-2.5)*(P?69:87)+24*Math.sin(i+age*2);
      const v=y+(P?90:38)-age*(P?302:190);
      const g=c.createRadialGradient(u,v,0,u,v,29+age*45);
      g.addColorStop(0,`rgba(255,230,199,${.16*lift*Math.sin(Math.PI*age)})`);
      g.addColorStop(1,'transparent');oval(u,v,29+age*45,29+age*45,g);
    }
  }else if(n===3){
    // Contract the existing photographic head inside the glass, retaining the one
    // photographed lip and the same beer/foam interface throughout the motion.
    const [left,right,lip,base,limit]=P?[268,586,574,711,790]:[730,899,305,362,421];
    const shift=(P?28:19)*smooth((t-.35)/3.3);
    c.save();
    c.beginPath();
    if(P){
      c.moveTo(271,533);c.bezierCurveTo(268,607,315,623,433,623);
      c.bezierCurveTo(545,622,574,581,588,531);c.lineTo(561,794);
      c.lineTo(300,793);c.closePath();
    }else{
      c.moveTo(730,306);c.lineTo(900,305);c.lineTo(891,423);c.lineTo(738,423);c.closePath();
    }
    c.clip();
    c.drawImage(im,left,lip,right-left,base-lip,left,lip,right-left,base-lip-shift);
    c.drawImage(im,left,base,right-left,limit-base,left,base-shift,right-left,limit-base+shift);
    c.restore();
    const [cx,cy,ww,hh]=P?[426,810,226,214]:[815,470,137,145];
    c.save();c.beginPath();c.rect(cx-ww/2,cy-hh/2,ww,hh);c.clip();
    for(let i=0;i<30;i++){
      const p=(t*(.29+(i%6)*.044)+i*.377)%1;
      const a=cx+((Math.sin(i*58.71)+1)/2-.5)*ww;
      const b=cy+hh*.5-p*hh;
      oval(a+.9*Math.sin(p*7+i),b,1.1+(i%4)*.34,1.6,`rgba(255,228,170,${.63*Math.sin(Math.PI*p)})`);
    }
    c.restore();
  }else if(n===5){
    // Highlights travel down the photographed water column from its real spout.
    const [sx,sy,mx,my,tx,ty]=P?[611,331,515,419,460,641]:[1099,142,1019,165,978,306];
    const point=q=>[(1-q)**2*sx+2*(1-q)*q*mx+q*q*tx,(1-q)**2*sy+2*(1-q)*q*my+q*q*ty];
    for(let i=0;i<8;i++){
      const q=(t*1.38+i*.133)%1,a=point(q),b=point(Math.min(1,q+.093));
      c.beginPath();c.moveTo(...a);c.lineTo(...b);
      c.strokeStyle=`rgba(255,246,217,${.7*Math.sin(Math.PI*q)})`;c.lineWidth=i%3===0?3.3:1.8;
      c.lineCap='round';c.stroke();
    }
    for(let i=0;i<4;i++){
      const q=(t*.92+i*.25)%1;
      c.beginPath();c.ellipse(tx-1,ty,4+q*(P?45:25),2+q*(P?14:8),-.09,Math.PI*.14,Math.PI*1.12);
      c.strokeStyle=`rgba(251,192,124,${.3*Math.sin(Math.PI*q)*(1-q)})`;c.lineWidth=2.1;c.stroke();
    }
  }else{
    // Refraction stays in the hot air just above the fixed toast and oven rack.
    const [x,y,w,h]=P?[274,570,390,206]:[822,346,390,131];
    c.save();
    c.beginPath();c.ellipse(x+w/2,y+h/2,w*.50,h*.51,0,0,tau);c.clip();
    for(let j=0;j<h;j+=2){
      const v=j/h,d=Math.sin(Math.PI*v)**2*(1+Math.sin(t*7+j*.16))*2.3;
      c.globalAlpha=.46*Math.sin(Math.PI*v);
      c.drawImage(im,x,y+j,w,2,x+d*Math.sin(t*8+j*.31),y+j,w,2.15);
    }
    c.restore();
    const [bx,by,bw,bh,sx,sy]=P?[363,687,183,151,358,846]:[915,412,143,77,824,431];
    const q=smooth((t-.48)/3.82);
    const meltBase=by+bh*(P?.94:.80);
    if(q>0){
      const cache=butterPhotos.get(im)??{};
      if(!cache.patch){
        const cv=(w,h)=>{const a=c.canvas.ownerDocument?.createElement('canvas')??new OffscreenCanvas(w,h);a.width=w;a.height=h;return a;};
        cache.patch=cv(bw+26,bh+28);
        const g=cache.patch.getContext('2d');
        g.drawImage(im,sx,sy,bw,bh*.62,0,0,bw+26,bh+28);
        g.globalCompositeOperation='destination-in';
        g.translate((bw+26)/2,(bh+28)/2);g.scale((bw+26)/2,(bh+28)/2);
        const f=g.createRadialGradient(0,0,.67,0,0,1);
        f.addColorStop(0,'#000');f.addColorStop(1,'transparent');
        g.fillStyle=f;g.fillRect(-1,-1,2,2);
        butterPhotos.set(im,cache);
      }
      // Restore only the newly exposed top fringe as the pat visibly slumps.
      const outline=P?[[455,690],[475,699],[533,739],[548,762],[538,783],[463,836],[441,838],[374,800],[367,779],[377,751],[438,699]]:
        [[926,432],[951,421],[996,412],[1022,420],[1047,429],[1045,455],[1029,467],[976,484],[920,472],[913,460],[918,439]];
      const path=()=>{c.beginPath();outline.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();};
      c.save();path();c.clip();
      c.drawImage(cache.patch,bx-13,by-14);
      c.restore();
      c.save();
      c.translate(0,meltBase);c.scale(1,1-.35*q);c.translate(0,-meltBase);
      path();c.clip();
      c.drawImage(im,bx-13,by-14,bw+26,bh+28,bx-13,by-14,bw+26,bh+28);
      c.restore();
      const [gx,gy]=P?[455,840]:[985,474];
      const g=c.createRadialGradient(gx,gy,1,gx,gy,(P?78:58)+q*22);
      g.addColorStop(0,`rgba(255,196,69,${.28*q})`);g.addColorStop(.65,`rgba(255,198,77,${.19*q})`);g.addColorStop(1,'transparent');
      oval(gx,gy,(P?102:83)+q*41,(P?18:9)+q*(P?37:18),g);
    }
  }
}
// Food surfaces are calibrated in image-pixel coordinates, independent of each crop.
function paintFoodFinish(c,im,t,n,p){
 const tau=2*Math.PI, cap=x=>Math.max(0,Math.min(1,x));
 const e=x=>cap(x)**2*(3-2*cap(x));
 const r=i=>{const x=Math.sin(91.43*i+7.1)*37872.8;return x-Math.floor(x);};
 const poly=vertices=>{c.beginPath();vertices.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();};
 const ellipse=(x,y,w,h)=>{c.beginPath();c.ellipse(x,y,w,h,0,0,tau);};
 const puff=(x,y,a,b,color)=>{c.save();c.translate(x,y);c.scale(a,b);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ellipse(0,0,1,1);c.fillStyle=g;c.fill();c.restore();};
 function plume(x,y,height,width,wind,strength){
   // A plume lifts from the hot surface, expands, and bends with the room air.
   for(let i=0;i<19;i++){
     const q=(i/19+t*.32)%1, dx=Math.sin(i*2.45+q*6.2-t*1.1)*width*(.18+.43*q);
     puff(x+dx+wind*q*q,y-height*q,width*(.22+.62*q),height*(.064+.12*q),
       `rgba(246,225,202,${strength*Math.sin(Math.PI*q)*(1-.56*q)})`);
   }
 }
 function stirSteam(x,y,w,h){
   // Slightly soften only contrast within the extant vapor, preserving hard edges of the window.
   c.save();ellipse(x+w/2,y+h/2,w/2,h/2);c.clip();
   for(let j=0;j<h;j+=3){
     const q=j/h, weight=Math.sin(Math.PI*q);
     c.globalAlpha=.40*weight;
     c.drawImage(im,x,y+j,w,3,x+weight*(4+5*Math.sin(t*2.7+j*.039)),y+j,w,3.4);
   }
   c.restore();
 }
 function bubbles(x,y,rx,ry,count,mask){
   c.save();poly(mask);c.clip();
   for(let i=0;i<count;i++){
     const q=(r(i+67)+t*(.39+r(i+92)*.41))%1,a=r(i+1)*tau,d=Math.sqrt(r(i+78));
     const u=x+rx*d*Math.cos(a),v=y+ry*d*Math.sin(a),rr=(3+r(i+114)*8)*Math.sin(Math.PI*Math.min(1,q/.9)*.52);
     if(q<.08||q>.93)continue;
     c.globalAlpha=Math.sin(Math.PI*q)*.72;
     c.strokeStyle='#ffdfae';c.lineWidth=1.2+rr*.1;
     c.beginPath();c.ellipse(u+.85*Math.sin(q*7+i),v-9*q,rr,rr*.52,0,Math.PI*.64,Math.PI*1.83);c.stroke();
     if(q>.69){
       c.globalAlpha=(.93-q)*1.8;
       for(let j=0;j<3;j++){
         const zz=(q-.69)*77, d=-2.6+j*.7;
         ellipse(u+Math.cos(d)*zz,v-7+Math.sin(d)*zz,1.2,1.2);c.fillStyle='#fff2d5';c.fill();
       }
     }
   }
   c.restore();
 }
 if(n===1){
   // Background rain continues only on the window panes, behind the bowl and lamp.
   const pane=p?[[556,204],[899,204],[899,391],[802,393],[673,345],[566,315]]:
     [[672,10],[1306,10],[1307,515],[661,497],[675,205]];
   c.save();poly(pane);c.clip();
   const [wa,wb,wy,wh]=p?[553,920,205,245]:[662,1325,3,506];
   for(let i=0;i<52;i++){
     const q=(r(i+400)+t*(.54+.61*r(i+573)))%1, x=wa+(wb-wa)*r(i+544)-q*34,y=wy+q*wh;
     c.strokeStyle=`rgba(174,215,243,${.28*Math.sin(Math.PI*q)})`;c.lineWidth=1.2;
     c.beginPath();c.moveTo(x,y);c.lineTo(x-3,y+13+r(i+888)*11);c.stroke();
   }c.restore();
   const [x,y,hh,ww]=p?[466,677,401,100]:[806,553,263,149];
   stirSteam(x-ww*.73,y-hh*.95,ww*1.46,hh*.86);
   plume(x,y,hh,ww,p?34:41,.083);
   plume(x+(p?55:74),y+5,hh*.7,ww*.6,p?70:49,.048);
 }
 if(n===4){
   // A cropped metal lance enters first; only then does its fixed bore ignite.
   const [sx0,sy0,ex,ey]=p?[222,564,523,733]:[385,354,815,478];
   const tool=e((t-.18)/.36)*(1-e((t-2.61)/.39));
   const k=e((t-.56)/.17)*(1-e((t-2.04)/.54));
   const angle=Math.atan2(ey-sy0,ex-sx0), length=p?266:215;
   const sx=sx0-(1-tool)*length,sy=sy0-(1-tool)*length*Math.tan(angle);
   if(tool>0){
     c.save();c.translate(sx,sy);c.rotate(angle);
     c.beginPath();c.moveTo(-length,-10);c.lineTo(-24,-9);c.lineTo(-14,-6.5);c.lineTo(0,-5);
     c.lineTo(0,5);c.lineTo(-14,6.5);c.lineTo(-24,9);c.lineTo(-length,10);c.closePath();
     const metal=c.createLinearGradient(0,-10,0,10);
     [[0,'#624a39'],[.18,'#c8b490'],[.36,'#e2ceb2'],[.52,'#7c6b5a'],[.72,'#554238'],[1,'#211c1b']].forEach(([z,v])=>metal.addColorStop(z,v));
     c.fillStyle=metal;c.fill();ellipse(-.4,0,2.6,5);c.fillStyle='#190f10';c.fill();c.restore();
   }
   if(k>0){
     const sway=Math.sin(t*5.3)*33, tip=[ex+sway,ey+9*Math.sin(t*6.2)];
     const vx=tip[0]-sx,vy=tip[1]-sy;
     c.save();
     // Blue core and separate warmed exhaust; both narrow before flame cuts off.
     for(let i=0;i<3;i++){
       const q=(t*9+i*.33)%1,power=.79+.21*Math.sin(t*34+i);
       const u=sx+vx*(.59+.38*q)*k,v=sy+vy*(.59+.38*q)*k;
       const g=c.createLinearGradient(sx,sy,u,v);
       g.addColorStop(0,'rgba(130,184,255,0)');g.addColorStop(.22,`rgba(122,173,255,${.70*k*power})`);
       g.addColorStop(.58,`rgba(255,222,161,${.67*k*power})`);g.addColorStop(.89,`rgba(255,153,62,${.28*k*power})`);g.addColorStop(1,'rgba(255,111,35,0)');
       c.beginPath();c.moveTo(sx,sy);
       c.quadraticCurveTo(sx+vx*.33,sy+vy*.25-(4+3*i)*k,u,v-5*q);
       c.quadraticCurveTo(sx+vx*.32,sy+vy*.38+(7+i*3)*k,sx,sy);c.fillStyle=g;c.fill();
     }
     // The light originates where the plume reaches the salmon.
     puff(tip[0],tip[1]-1,45,32,`rgba(255,189,106,${.19*k})`);c.restore();
   }
 }
 if(n===6){
   const mask=p?[[14,262],[692,208],[883,418],[731,522],[585,511],[420,457],[322,494],[120,547],[9,457]]:
     [[920,340],[1258,331],[1377,417],[1336,449],[980,435]];
   bubbles(...(p?[422,385,395,136,32]:[1148,395,185,44,23]),mask);
   plume(p?490:1167,p?479:429,p?225:188,p?112:80,41,.055);
 }
 if(n===7){
   const mask=p?[[193,524],[691,520],[735,1000],[597,1060],[110,1114]]:
     [[446,425],[1087,418],[1190,494],[1016,635],[565,551]];
   c.save();poly(mask);c.clip();
   c.beginPath();
   const occlusions=p?[[346,781,143,133],[573,914,149,121],[559,667,140,134]]:
     [[838,539,104,41],[1039,527,81,43],[938,628,107,57]];
   c.rect(0,0,im.width,im.height);
   for(const [x,y,a,b] of occlusions){c.moveTo(x+a,y);c.ellipse(x,y,a,b,0,0,tau);}
   c.clip('evenodd');
   bubbles(...(p?[448,821,292,283,34]:[816,517,341,79,23]),mask);c.restore();
   const [x,y,hh,ww]=p?[474,827,498,110]:[865,538,246,175];
   stirSteam(x-ww*.65,y-hh*.80,ww*1.3,hh*.67);
   plume(x,y,hh,ww,p?-15:59,.084);
 }
 if(n===9){
   const mask=p?[[269,591],[353,537],[516,515],[667,652],[717,822],[609,954],[236,933],[197,761]]:
     [[573,566],[682,438],[754,344],[824,302],[908,345],[987,445],[1086,571],[991,611],[603,604]];
   const routes=p?[
     [[451,591],[417,669],[401,719],[460,762],[426,844],[392,880]],
     [[455,651],[510,695],[521,741],[554,794],[542,825]],
     [[413,677],[347,717],[325,807],[304,823]]]:
     [[[805,347],[809,396],[853,438],[839,490],[853,555],[832,582]],
      [[813,410],[886,443],[918,490],[945,536]],
      [[807,410],[760,446],[738,481],[689,538]]];
   c.save();poly(mask);c.clip();
   routes.forEach((pts,i)=>{
     const a=e((t-.42-i*.22)/(i?2.1:2.6));
     if(!a)return;
     const count=pts.length-1, n=a*count, m=Math.min(count-1,Math.floor(n)), u=n-m;
     const tip=[pts[m][0]+(pts[m+1][0]-pts[m][0])*u,pts[m][1]+(pts[m+1][1]-pts[m][1])*u];
     const path=()=>{c.beginPath();c.moveTo(...pts[0]);for(let j=1;j<=m;j++)c.lineTo(...pts[j]);c.lineTo(...tip);};
     c.lineCap='round';c.lineJoin='round';path();c.strokeStyle=i?'rgba(191,93,15,.35)':'rgba(176,80,13,.49)';c.lineWidth=i?4:7;c.stroke();
     path();c.strokeStyle='rgba(255,199,102,.49)';c.lineWidth=i?1.6:2.7;c.stroke();
     const bead=1-e((a-.79)/.21);if(bead>.01){ellipse(...tip,(i?3:4.2)*bead,(i?3.5:5.3)*bead);c.fillStyle='#ffc076cf';c.fill();}
   });c.restore();
 }
 if(n===10){
   const regions=p?[
     [[260,677],[327,642],[405,669],[463,732],[422,773],[365,810],[279,798],[239,746]],
     [[528,644],[588,659],[640,699],[674,756],[644,801],[579,827],[508,801],[465,747],[488,698]],
     [[275,876],[354,859],[403,817],[459,795],[505,812],[546,790],[582,815],[647,812],[687,864],[702,912],[649,963],[570,998],[450,1000],[364,966],[289,969],[246,934]]]:
     [[[669,440],[755,417],[813,428],[828,453],[807,481],[750,488],[685,485],[647,467]],
      [[830,428],[889,414],[946,441],[986,479],[962,499],[901,511],[838,493],[812,465]],
      [[657,509],[731,488],[804,490],[847,511],[908,513],[890,535],[841,550],[740,561],[677,550]]];
   regions.forEach((v,i)=>{
     const a=e((t-.65-i*.27)/2.9);
     c.save();poly(v);c.clip();c.globalCompositeOperation='color';
     const ys=v.map(pt=>pt[1]),y0=Math.min(...ys),y1=Math.max(...ys), g=c.createLinearGradient(0,y0,0,Math.max(y1,y0+1));
     g.addColorStop(0,`rgba(183,130,86,${a*.92})`);g.addColorStop(.67,`rgba(184,135,104,${a*.88})`);g.addColorStop(1,`rgba(179,141,116,${a*.70})`);
     c.fillStyle=g;c.fillRect(0,y0,im.width,y1-y0);c.restore();
   });
   plume(...(p?[527,780,454,123,9,.064]:[948,472,291,129,46,.069]));
 }
}
function paintFrame(c, im, t, item, n, P, anchor) {
  const W=P?900:1600,H=P?1600:900;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const ease=v=>clamp(v)**2*(3-2*clamp(v));

  // 保留完整原型視窗，額外邊幅沿用圖檔中的模糊延展。
  c.save();
  try {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(im, 0, 0, W, H);
    if ([2,3,5,8].includes(n)) {
      c.save();
      const z=1+0.033*ease(t/5);
      c.translate(W/2,H/2);c.scale(z,z);c.translate(-W/2,-H/2);
      c.drawImage(im,0,0,W,H);
      paintFoodDetail(c,im,t,n,P);
      c.restore();
    } else {
      c.save();
      // Keep each B shot's existing crop and camera center. The sweet-potato
      // shot alone loses its extra whole-frame jump, not its regular push-in.
      const scale=P?.9:1.2, sx=P?0:200, sy=P?200:0, sw=P?900:1200, sh=P?1200:900;
      const ax=sx+scale*anchor[0], ay=sy+sh*anchor[1];
      const q=ease(t/4.9), z=1.012+[0,.105,0,0,.12,0,.14,.075,0,.145,.09][n]*(n===7?1-q:q);
      c.beginPath();c.rect(sx,sy,sw,sh);c.clip();
      c.translate(ax,ay);c.scale(z,z);c.translate(-ax,-ay);
      c.drawImage(im,0,0,W,H);
      paintFoodFinish(c,im,t,n,P);
      c.restore();
    }
    const shade = c.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "#100a0933");
    shade.addColorStop(0.18, "transparent");
    shade.addColorStop(0.66, "transparent");
    shade.addColorStop(1, "#080810dc");
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);
    const opacity = ease((t - 2.55 - (n % 3) * 0.21) / 0.8);
    c.globalAlpha = opacity;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff6e3";
    c.shadowColor = "#000";
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    c.font = (P ? 42 : 38) + 'px "Songti TC","Noto Serif CJK TC",serif';
    c.fillText(item.caption, W / 2, H * 0.88 + (1 - opacity) * 10, W * 0.94);
  } finally {
    c.restore();
  }
}
