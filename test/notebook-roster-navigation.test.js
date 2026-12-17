import {renderPhase20Journal} from '../web/phase20-journal.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterPeople, renderPersonNavigation, renderPhase20People, renderRosterLists, isRosterCategory, knownPersonDestination} from '../web/phase20-people.js';

const entry=(id,name,seat,status='在籍',ended=null,kind='student')=>({id,name,seat,status,ended,kind,family:[],art:'student-001'});
const data={className:'高一智班',people:[
 entry('actor-out','葉同名',3,'已轉出','2027-07-20'),
 entry('actor-z','葉同名',9),entry('actor-a','林小安',1),
 entry('parent','林家長',null,'母親',null,'caregiver'),
 entry('guest','葉同名',null,'已知相關人物',null,'other'),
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

test('P-24 offers two separately named controls and normalizes old other state without changing its source data',()=>{
 const original=structuredClone(data);
 const html=renderPhase20People(data,{category:'other',selectedId:'guest',search:'不適用'});
 assert.match(html,/role="group" aria-labelledby="notebook-category-label"[\s\S]*?>人物分類</);
 assert.match(html,/role="group" aria-labelledby="notebook-mode-label"[\s\S]*?>名冊顯示方式</);
 assert.deepEqual([...html.matchAll(/notebook-person-category:(\w+)" aria-pressed="(\w+)"/g)].map(([,id,pressed])=>[id,pressed]),[['student','true'],['caregiver','false']]);
 assert.deepEqual([...html.matchAll(/notebook-roster-mode:(\w+)" aria-pressed="(\w+)"/g)].map(([,id,pressed])=>[id,pressed]),[['cards','true'],['list','false']]);
 assert.ok(!html.includes('notebook-person:guest'));
 assert.equal(isRosterCategory('other'),false);
 assert.deepEqual(data,original);
});
test('P-24 text and portrait lists have the same filtered Actor IDs and selection; text does not mount roster art',()=>{
 const opts={selectedId:'actor-z',search:'葉'};
 const photos=renderRosterLists(data,{...opts,mode:'cards'});
 const text=renderRosterLists(data,{...opts,mode:'list'});
 const ids=html=>[...html.matchAll(/data-action="notebook-person:([^"]+)" aria-pressed="([^"]+)"/g)].map(([,id,pressed])=>[id,pressed]);
 assert.deepEqual(ids(photos),[['actor-z','true'],['actor-out','false']]);
 assert.deepEqual(ids(text),ids(photos));
 assert.match(photos,/data-phase20-lazy-portrait/);
 assert.doesNotMatch(text,/<canvas|data-story-portrait/);
});

test('P-24 journal routes non-roster people to their published entries by Actor ID, not by name',()=>{
 const guest=knownPersonDestination(data,'guest');
 assert.deepEqual(guest,{tab:'events',id:'guest'});
 assert.deepEqual(knownPersonDestination(data,'actor-z'),{tab:'people',id:'actor-z',category:'student'});
 assert.deepEqual(knownPersonDestination(data,'parent'),{tab:'people',id:'parent',category:'caregiver'});
 assert.equal(knownPersonDestination(data,'not-disclosed'),null);
 const date='2026-07-20';
 const entry=(id,title)=>({term:'第一學期',title,date,result:'已公開結果',changes:[],people:[{id,name:'葉同名'}]});
 const html=renderPhase20Journal({today:date,entries:[entry('guest','訪客事蹟'),entry('actor-z','學生事蹟')]},{personId:guest.id});
 assert.match(html,/訪客事蹟/);
 assert.match(html,/notebook-known-person:guest/);
 assert.match(html,/value="guest" selected/);
 assert.doesNotMatch(html,/學生事蹟/);
});
