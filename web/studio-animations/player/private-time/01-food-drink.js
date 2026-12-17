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
function paintFrame(c, im, t, item, n, P, anchor) {
  const W = P ? 900 : 1600,
    H = P ? 1600 : 900,
    h = P ? 1600 / 1.2 : 750;
  let [x, y, r] = anchor;
  y *= h;
  const clamp = (v) => Math.max(0, Math.min(1, v)),
    ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v)),
    { sin, cos, PI } = Math,
    R = (i) => Math.abs(sin(i * 345.23) * 632.7) % 1;
  function oval(a, b, w, d, col) {
    c.beginPath();
    c.ellipse(a, b, w, d, 0, 0, PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function glow(a, b, w, col) {
    let g = c.createRadialGradient(a, b, 0, a, b, w);
    g.addColorStop(0, col);
    g.addColorStop(1, "transparent");
    oval(a, b, w, w, g);
  }
  function line(a, b, u, v, w, col) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(u, v);
    c.stroke();
  }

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
    try {
      const scale = P ? 0.9 : 1.2;
      c.setTransform(scale, 0, 0, scale, P ? 0 : 200, P ? 200 : 0);
      c.beginPath();
      c.rect(0, 0, 1000, h);
      c.clip();
      const s = ease(t / 4.9),
        f = ease((t - 0.35) / 2.3),
        z =
          1.012 +
          [0, 0.105, 0.06, 0.095, 0.12, 0.07, 0.14, 0.075, 0.08, 0.145, 0.09][
            n
          ] *
            (n === 7 ? 1 - s : s);
      c.translate(x, y);
      c.scale(z, z);
      c.translate(-x, -y);
      if (n === 6) {
        c.translate(0, -65 * f);
        c.scale(1.1, 1.1);
      }
      if (n === 8) {
        c.scale(1.05, 1.05);
        c.translate(0, -27 * ease((t - 1) / 0.55));
      }
      c.drawImage(
        im,
        P ? 0 : 200,
        P ? 200 : 0,
        P ? 900 : 1200,
        P ? 1200 : 900,
        0,
        0,
        1000,
        h,
      );
      c.globalCompositeOperation = "screen";
      glow(
        190 + 140 * s,
        170,
        440,
        "rgba(255,160,65," + (0.09 + 0.035 * sin(t * 4)) + ")",
      );
      if (n === 1)
        for (let i = 1; i < 85; i++) {
          let b = (R(i) * 310 + t * (330 + R(i + 6) * 220)) % 310,
            a = (P ? 705 : 420) + R(i + 9) * (P ? 295 : 540) - b * 0.12;
          line(a, b, a - 4, b + 27, 1.4, "#bddcff66");
        }
      if ([1, 2, 5, 7, 10].includes(n)) {
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 36; i++) {
            let q = (i / 36 + t * 0.42 + j * 0.23) % 1,
              a =
                x + r * (j - 1.5) * 0.36 + 24 * sin(q * 7 - t * 2 + j) + q * 34;
            c.globalAlpha = 0.062 * sin(PI * q) * (n === 2 ? 2.5 - 2 * f : 1);
            glow(a, y - q * 330, 24 + q * 43, "#ffeeda");
          }
        c.globalAlpha = 1;
      }
      if (n === 2 && f < 1) {
        c.save();
        c.globalAlpha = 1 - f;
        c.translate(x, y - 540 * f);
        c.rotate(-f * 0.4);
        let g = c.createLinearGradient(-r, 0, r, 0);
        ["#393334", "#c4a88a", "#fff4dc", "#706054", "#302e31"].forEach(
          (a, i) => g.addColorStop(i / 4, a),
        );
        c.globalCompositeOperation = "source-over";
        oval(0, 0, r * 1.19, r * (P ? 0.96 : 0.44), g);
        oval(0, -r * 0.23, 62, 32, "#33201c");
        c.restore();
      }
      if (n === 3) {
        let bottom = h * (P ? 0.72 : 0.7),
          b = bottom - (bottom - y) * (0.22 + 0.78 * f);
        c.save();
        c.beginPath();
        c.moveTo(x - r, y);
        c.lineTo(x + r, y);
        c.lineTo(x + 0.75 * r, bottom);
        c.lineTo(x - 0.75 * r, bottom);
        c.clip();
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1 - ease((t - 2.1) / 0.6);
        c.fillStyle = "#301d16ce";
        c.fillRect(x - r, y - 5, r * 2, b - y + 6);
        oval(x, b, r * 0.96, r * 0.25, "#fff0c7");
        c.restore();
        for (let i = 1; i < 64; i++) {
          let q = (t * (0.4 + R(i)) + R(i + 3)) % 1;
          oval(
            x + (R(i + 8) - 0.5) * r * 1.36,
            bottom - q * (bottom - b),
            1 + R(i) * 2,
            3,
            "#fff7bb99",
          );
        }
      }
      if (n === 4) {
        let a = x + r * (2 * f - 1);
        c.globalAlpha = sin(PI * f);
        glow(a, y, 185, "#ff7800");
        for (let i = 0; i < 26; i++) {
          let u = a + i * 4 - 52,
            v = y + 12 * sin(i * 3);
          c.beginPath();
          c.moveTo(u - 16, v);
          c.quadraticCurveTo(
            u,
            v - 42,
            u + 45,
            v - 70 - 95 * R(i) * (0.7 + 0.3 * sin(17 * t + i)),
          );
          c.lineTo(u + 14, v);
          c.fillStyle = "#ff872548";
          c.fill();
        }
        c.globalAlpha = 1;
      }
      if (n === 5) {
        let a = x + cos(7 * t) * r * 0.46,
          b = y + sin(7 * t) * r * (P ? 0.21 : 0.06);
        c.globalAlpha = ease(t / 0.5) * (1 - ease((t - 2.45) / 0.5));
        line(a + 42, -10, a, b, 8, "#ffecd29e");
        line(a + 40, 0, a - 2, b, 2, "white");
        oval(a, b, 21, 6, "#ffc689ac");
        c.globalAlpha = 1;
        let q = (t * 3) % 1;
        oval(x, h * ((P ? 0.63 : 0.55) + 0.12 * q * q), 5, 9, "#ffc886");
      }
      if ([6, 7, 10].includes(n)) {
        for (let i = 1; i < 72; i++) {
          let q = (R(i) + t * (0.55 + R(i + 1))) % 1,
            a = x + (R(i + 9) - 0.5) * 2 * r,
            b = y + (R(i + 13) - 0.5) * r * (P ? 1.05 : 0.37);
          c.strokeStyle = "rgba(255,231,165," + 0.78 * sin(q * PI) + ")";
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(a, b, 12 * q, 7 * q, 0, 0, 5);
          c.stroke();
        }
      }
      if (n === 8) {
        glow(x, y, r * 1.55, "rgba(255,121,13," + 0.42 * sin(f * PI) + ")");
        oval(x, y + 12, 25 + f * 49, 10 + f * 20, "#ffc62d5c");
      }
      if (n === 9) {
        c.globalCompositeOperation = "source-over";
        for (let i = -1; i <= 1; i++) {
          let a = x + i * r * 0.21,
            b = y;
          for (let j = 1; j < 95 * f; j++) {
            let u = x + i * r * (0.21 + j * 0.004) + sin(j * 0.1 + i) * 9,
              v = y + j * r * 0.006;
            line(a, b, u, v, 8, "#ec87056b");
            a = u;
            b = v;
          }
          oval(a, b, 5, 8, "#ffbe39ce");
        }
        c.globalCompositeOperation = "screen";
      }
      if (n === 10) {
        c.save();
        c.globalCompositeOperation = "color";
        c.globalAlpha = 0.84 * ease((t - 0.6) / 3);
        oval(x, y, r * 0.55, r * (P ? 0.43 : 0.16), "#bf885c");
        c.restore();
      }
      if ([2, 4, 6, 8, 9].includes(n))
        for (let i = 0; i < 8; i++) {
          let a = x + (R(i + 3) - 0.5) * r * 1.4,
            b = y + (R(i + 1) - 0.5) * r * 0.45,
            k = 18 * Math.max(0, sin(4 * t + i * 13.7)) ** 12;
          glow(a, b, k + 1, "#ffeda6");
          line(a - k, b, a + k, b, 1.3, "white");
          line(a, b - k, a, b + k, 1.3, "white");
        }
      c.globalCompositeOperation = "source-over";
    } finally {
      c.restore();
    }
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
