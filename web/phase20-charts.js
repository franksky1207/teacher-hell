/** Read-only SVGs from disclosed data; null or invalid values are never treated as zero. */
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fixed=(n,p)=>Number.isFinite(n)?n.toFixed(p):'—';
const valid=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const point=(x,y)=>[x,y].map(v=>v.toFixed(2)).join(',');
const details=rows=>'<details><summary>查看圖表精確數值</summary><ul>'+rows.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ul></details>';
const empty=title=>'<figure class="phase20-chart"><figcaption>'+esc(title)+'</figcaption><p>尚無可查閱資料。</p></figure>';
const figure=(title,svg,rows,box='0 0 400 175')=>'<figure class="phase20-chart"><figcaption>'+esc(title)+'</figcaption><svg viewBox="'+box+'" aria-hidden="true">'+svg+'</svg><output class="phase20-chart__point" aria-live="polite" hidden></output>'+details(rows)+'</figure>';

export function lineChart({title,points,lo=0,hi=100,precision=0,reverse=false}) {
 if (!(hi>lo)||!points.some(p=>valid(p.value,lo,hi))) return empty(title);
 const svg=[], x=i=>28+344*i/Math.max(1,points.length-1);
 const y=v=>16+130*(reverse?(v-lo)/(hi-lo):(hi-v)/(hi-lo));
 for(let i=0;i<=4;i++){
  const v=lo+(hi-lo)*i/4;
  svg.push('<path class="chart-grid" fill="none" stroke="currentColor" d="M28 '+y(v)+'H376"/>');
  if(i%2===0)svg.push('<text class="chart-guide" fill="currentColor" x="0" y="'+(y(v)+4)+'">'+esc(fixed(v,0))+'</text>');
 }
 const circles=[];let d='',previous=false;
 points.forEach(({value,label},i)=>{
  if(!valid(value,lo,hi)){previous=false;return;}
  d+=(previous?'L':'M')+point(x(i),y(value));previous=true;
  const labelText=esc(label)+'：'+fixed(value,precision);
  circles.push('<circle class="chart-series" fill="currentColor" cx="'+x(i)+'" cy="'+y(value)+'" r="'+(points.length>150?1.5:3)+'"/>');
  circles.push('<circle fill="transparent" cx="'+x(i)+'" cy="'+y(value)+'" r="7" data-chart-point="'+labelText+'"><title>'+labelText+'</title></circle>');
 });
 svg.push('<path class="chart-series" fill="none" stroke="currentColor" stroke-width="2" d="'+d+'"/>',...circles);
 const indices=[0,Math.round((points.length-1)/2),points.length-1];
 for(const i of new Set(indices)){
  const anchors=i===0?'start':i===points.length-1?'end':'middle';
  svg.push('<text class="chart-guide" text-anchor="'+anchors+'" fill="currentColor" x="'+x(i)+'" y="170">'+esc(points[i].label)+'</text>');
 }
 return figure(title,svg.join(''),points.map(p=>p.label+'：'+(valid(p.value,lo,hi)?fixed(p.value,precision):'—')));
}

export function radarChart({title,axes,series,precision=0}) {
 if(axes.length<3||!series.some(s=>axes.every((_,i)=>valid(s.values[i],0,100))))return empty(title);
 const pos=(i,scale)=>{const a=2*Math.PI*i/axes.length-Math.PI/2;return [200+scale*Math.cos(a),125+scale*Math.sin(a)];};
 const polygon=(points,classes)=>'<polygon class="'+classes+'" points="'+points.join(' ')+'" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="1.5"/>';
 const grids=[25,50,75,100].map(scale=>polygon(axes.map((_,i)=>point(...pos(i,scale*.9))),'chart-grid'));
 const labels=axes.map((label,i)=>{const [x,y]=pos(i,109);return '<text class="chart-guide" x="'+x+'" y="'+(y+4)+'" fill="currentColor" text-anchor="middle">'+esc(label)+'</text>';});
 const traces=series.flatMap((s,j)=>axes.every((_,i)=>valid(s.values[i],0,100))?
  [polygon(axes.map((_,i)=>point(...pos(i,s.values[i]*.9))),j?'chart-series chart-series--compare':'chart-series')]:[]);
 return figure(title,grids.concat(traces,labels).join(''),series.map(s=>s.label+'：'+axes.map((axis,i)=>axis+' '+(valid(s.values[i],0,100)?fixed(s.values[i],precision):'—')).join('、')),'0 0 400 250');
}
