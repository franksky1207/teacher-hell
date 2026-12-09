import test from 'node:test';
import assert from 'node:assert/strict';
import {lineChart,radarChart} from '../web/phase20-charts.js';
test('20-G chart distinguishes absent, genuine zero, and gaps',()=>{
 assert.match(lineChart({title:'歷程',points:[{value:null}]}),/尚無/);
 const s=lineChart({title:'歷程',points:[{label:'A',value:0},{label:'B',value:null},{label:'C',value:100}],precision:2});
 assert.match(s,/A：0\.00/);
 assert.match(s,/B：—/);
 assert.match(s,/C：100\.00/);
 assert.match(s,/d="M28\.00,146\.00M372\.00,16\.00"/);
});
test('20-G ranking charts show first place above lower ranks',()=>{
 const s=lineChart({title:'排名',points:[{label:'A',value:1},{label:'B',value:41}],lo:1,hi:41,reverse:true});
 assert.match(s,/M28\.00,16\.00L372\.00,146\.00/);
});
test('20-G radar uses fixed geometry, escapes labels, and omits missing polygon',()=>{
 const s=radarChart({title:'<&',axes:['<甲>','乙','丙'],series:[{label:'目前',values:[0,50,100]},{label:'開局',values:[60,null,70]}],precision:2});
 assert.match(s,/&lt;&amp;/);assert.match(s,/&lt;甲&gt; 0\.00/);
 assert.match(s,/乙 —/);assert.doesNotMatch(s,/chart-series--compare/);
});
