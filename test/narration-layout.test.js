import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {narrationBreaks,preferredNarrationBreak} from '../web/narration-layout.js';
import {narrationDuration} from '../web/ordinary-progression.js';

const boundaries=[
 ['content/narration/transitions/weekday.json',3600],
 ['content/narration/transitions/holiday-morning.json',300],
 ['content/narration/transitions/holiday-afternoon.json',300],
 ['content/narration/transitions/holiday-evening.json',300],
 ['web/assets/zero-tg-day-lines.json',100],
 ['content/events-v1/P/P1/零事件旁白.json',300],
 ['content/events-v1/P/P4/零事件旁白.json',104],
];
const width=line=>[...line].length;
test('fit stays one line; a genuine wrap prefers the semantic pause',()=>{
 const left='講義上的空白不必都填滿，',right='留給草稿也好。',line=left+right;
 assert.equal(preferredNarrationBreak(line,width(line),width),0);
 assert.equal(preferredNarrationBreak(line,width(line)-1,width),left.length);
 assert.equal(preferredNarrationBreak(line,width(left)-1,width),0);
 assert.equal(preferredNarrationBreak(line,0,width),0);
});
test('multiple candidate pauses rank by balance; avoid a short tail and a split quotation',()=>{
 const sample='沿著窗邊慢慢走，聽見教室外的鐘聲；也好。';
 assert.deepEqual(narrationBreaks(sample),[sample.indexOf('，')+1]);
 assert.equal(narrationBreaks('沿著長廊看見花草樹木、黑板桌椅都排好了。').length,0);
 assert.equal(narrationBreaks('樓下有人說「別急著關門，走廊上還有人。」').length,0);
 assert.deepEqual(narrationBreaks('門口的牌子寫著「進來，」裡面的人抬起頭。').map(i=>'門口的牌子寫著「進來，」裡面的人抬起頭。'.slice(0,i).at(-1)),['」']);
 const ranked='講台留著兩盒彩色粉筆，講義還在抽屜裡；等值日生回教室就能拿到了。';
 assert.equal(narrationBreaks(ranked)[0],ranked.indexOf('；')+1);
});
test('all 5,004 lines retain every character, legal cut lengths and original timing',()=>{
 let total=0;
 for(const [file,n] of boundaries){
  const data=JSON.parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'));
  const lines=data.lines??data.pools.flatMap(x=>x.lines);
  assert.equal(lines.length,n,file);
  for(const line of lines){
   total++;assert.equal(line,line.trim());assert.doesNotMatch(line,/[\r\n]/);
   const cuts=narrationBreaks(line);
   for(const cut of cuts){
    const a=line.slice(0,cut),b=line.slice(cut);
    assert.equal(a+b,line);
    assert.ok((a.match(/[\p{L}\p{N}]/gu)??[]).length>=4);
    assert.ok((b.match(/[\p{L}\p{N}]/gu)??[]).length>=4);
   }
   for(const limit of [3,8,12,18,24,32,width(line)]){
    const cut=preferredNarrationBreak(line,limit,width);
    if(width(line)<=limit)assert.equal(cut,0);
    if(cut){
     assert.ok(cuts.includes(cut));
     assert.ok(width(line.slice(0,cut))<=limit);
     assert.ok(width(line.slice(cut))<=limit);
    }
   }
   if(data.lines)assert.ok([2000,2500,3000,3500].includes(narrationDuration(line)));
  }
 }
 assert.equal(total,5004);
});
