import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterPeople, renderPersonNavigation, renderPhase20People} from '../web/phase20-people.js';

const entry=(id,name,seat,status='在籍',ended=null,kind='student')=>({id,name,seat,status,ended,kind,family:[],art:'student-001'});
const data={className:'高一智班',people:[
 entry('actor-out','葉同名',3,'已轉出','2027-07-20'),
 entry('actor-z','葉同名',9),entry('actor-a','林小安',1),
 entry('parent','林家長',null,'母親',null,'caregiver'),
],vacancies:[2],season:'summer'};

test('roster order uses actual selectable IDs, valid former students and gaps',()=>{
 assert.deepEqual(rosterPeople(data).ordered.map(x=>x.id),['actor-a','actor-z','actor-out']);
 assert.deepEqual(rosterPeople(data,{search:'葉'}).ordered.map(x=>x.id),['actor-z','actor-out']);
 assert.deepEqual(rosterPeople(data,{category:'caregiver'}).ordered.map(x=>x.id),['parent']);
 assert.deepEqual(rosterPeople(data,{search:'2'}).ordered,[]);
});
test('navigation respects filtered endpoints and does not wrap or confuse same names',()=>{
 const a=renderPersonNavigation(data,{selectedId:'actor-a',open:true});
 assert.match(a,/data-person-step="prev" disabled/);
 assert.match(a,/data-person-step="next" data-action="notebook-person:actor-z"/);
 assert.match(a,/aria-expanded="true">收合名冊/);
 const z=renderPersonNavigation(data,{selectedId:'actor-z',search:'葉'});
 assert.match(z,/data-person-step="prev" disabled/);
 assert.match(z,/data-person-step="next" data-action="notebook-person:actor-out"/);
 const end=renderPersonNavigation(data,{selectedId:'actor-out'});
 assert.match(end,/data-person-step="prev" data-action="notebook-person:actor-z"/);
 assert.match(end,/data-person-step="next" disabled/);
});
test('cards exist in a single selectable roster beside an independently named detail region',()=>{
 const empty=renderPhase20People(data,{open:true});
 const selected=renderPhase20People(data,{selectedId:'actor-z'});
 for(const html of [empty,selected]){
  assert.equal((html.match(/id="notebook-roster-chooser"/g)??[]).length,1);
  assert.equal((html.match(/data-phase20-lazy-portrait/g)??[]).length,3);
  assert.match(html,/class="notebook-person-list" data-roster-category="student"/);
  assert.match(html,/class="notebook-person-details" tabindex="0"/);
 }
 assert.match(selected,/data-action="notebook-person:actor-z" aria-pressed="true"/);
 assert.match(selected,/data-action="notebook-events-from-person:actor-z"/);
});
