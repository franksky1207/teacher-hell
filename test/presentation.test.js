import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePanelValues,displayPanelValue,periodLabel,visiblePanelChanges} from '../web/presentation.js';
import {calendarDay} from '../src/calendar/calendar.js';

test('panel display rounds only text without altering the source',()=>{
 const source=[83.9953857421875,47.5110107421875,78.87083333333334,60.83333333333333];
 assert.deepEqual(source.map(displayPanelValue),['84','48','79','61']);assert.equal(source[0],83.9953857421875);
});
test('camp, semester and vacation labels use actual calendar boundaries',()=>{
 for(const [date,expected] of [['2026-07-20','暑輔第 1 週'],['2026-08-10','暑輔第 4 週'],['2026-09-04','上學期・第 2 週'],['2027-01-25','寒輔第 1 週'],['2027-02-01','長假']])assert.equal(periodLabel(date,calendarDay(date,1)),expected,date);
});
test('calendar keeps dual-week assembly and dated overrides',()=>{
 assert.equal(calendarDay('2026-09-04',1).slots.find(s=>s.id==='p6').kind,'assembly');
 assert.equal(calendarDay('2026-09-11',1).slots.find(s=>s.id==='p6').kind,'period');
 assert.equal(calendarDay('2026-10-01',1).slots.find(s=>s.id==='p6').kind,'activity');
 assert.equal(calendarDay('2026-10-05',1).exam,true);
});

test('19-E presents net changes at display precision without leaking hidden fields',()=>{
 const before=Object.freeze({教學能力:42.34,班級經營:71,精神:0.1,情緒:98.9, hidden:40});
 const after=Object.freeze({教學能力:42.46,班級經營:71.02,精神:0.4,情緒:97.49, hidden:60});
 assert.deepEqual(visiblePanelChanges(before,after),[
  {name:'教學能力',start:'42.3',end:'42.5',delta:'+0.2'},
  {name:'情緒',start:'99',end:'97',delta:'-2'}
 ]);
 assert.deepEqual(comparePanelValues('教學能力',42.46,42.34),{start:'42.5',end:'42.3',delta:'-0.2',changed:true});
 assert.equal(displayPanelValue(0.4,'精神'),'0');
 assert.equal(after.精神,0.4);
 assert.equal(displayPanelValue(71,'班級經營'),'71.0');
 assert.equal(displayPanelValue(null,'教學能力'),'—');
});
