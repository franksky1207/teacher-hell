import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCareerEnding} from '../src/runtime/career.js';
import {STATE_NAMES,ASSESSMENT_NAMES,ABILITY_NAMES} from '../src/player/panel.js';
import {restoreSave,createSave,encodeSave} from '../src/storage/format.js';
import {experiencedOpening} from './support/calendar.js';

test('current ending reacts to low 掌控 even when 精神 is above the threshold',()=>{
 const abilities=Object.fromEntries(ABILITY_NAMES.map(name=>[name,50]));
 const start={id:'start',abilities};
 const end={id:'finish',abilities,states:{精神:60,熱忱:60,情緒:60,掌控:29,聲望:60,抗壓:60}};
 const build=(states)=>composeCareerEnding({rating:{grade:'B'},start,end:{...end,states}});
 assert.ok(build(end.states).fragments.some(f=>f.layer==='objective'&&f.text.includes('掌控與精神')&&f.refs.includes('finish')));
 assert.doesNotMatch(build({...end.states,掌控:30}).text,/掌控與精神/);
 assert.match(build({...end.states,精神:34,掌控:60}).text,/掌控與精神/);
 assert.deepEqual(STATE_NAMES,['精神','熱忱','情緒','掌控']);
 assert.deepEqual([...ASSESSMENT_NAMES].sort(),[...STATE_NAMES,'抗壓','聲望'].sort());
});

test('current three-year save and its checkpoint round-trip without legacy transformation',()=>{
 const opening=experiencedOpening('hard');
 const value=createSave(opening,opening),bytes=encodeSave(value);
 assert.deepEqual(restoreSave(bytes),value);
 assert.equal(encodeSave(restoreSave(bytes)),bytes);
 assert.throws(()=>restoreSave({...value,version:1}),{code:'VERSION'});
 assert.equal(encodeSave(value),bytes);
});
