import test from 'node:test';
import assert from 'node:assert/strict';
import {assessmentCalendar,CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {projectPublishedAssessments} from '../src/runtime/notebook-assessment.js';
import {renderAcademicClass,renderAcademicIndividual} from '../web/phase20-academics.js';

// Isolated projection fixture; full formal transactions are verified separately.
const termId='2026:autumn',grade=1;
const date=assessmentCalendar(termId,grade).examPublications[0].date;
const pupils=[{id:'student-a',name:'林同學',seatNo:1},{id:'student-b',name:'王同學',seatNo:2},{id:'student-absent',name:'缺考同學',seatNo:3}];
const performance=[{id:'student-a',classId:'our',marks:{國文:0},average:0},{id:'student-b',classId:'our',marks:{國文:80},average:80},{id:'anonymous-keep-private',classId:'other',marks:{國文:90},average:90}];
const academic={terms:{[termId]:{termId,grade,rows:[],assessments:[{round:1,marks:performance}]}}};
const world=d=>({position:{date:d},extensions:{'teacher-hell/world':{plan:{calendarVersion:CALENDAR_VERSION}}},numeric:{evolution:{world:{registry:{homeClassId:'our'}}}}});

test('20-G does not present marks or anonymity-derived grades before the formal publication',()=>{
 const d=projectPublishedAssessments(world(addDays(date,-1)),academic,pupils,'student-b');
 assert.deepEqual(d,{exams:[],individual:[]});
 assert.match(renderAcademicClass({published:d}),/尚無正式公布/);
});
test('20-G uses real marks and correct ranks, protects anonymous peer identities and separates zero from absent',()=>{
 const before=JSON.stringify(academic),d=projectPublishedAssessments(world(date),academic,pupils,'student-b');
 const scores=d.exams[0].subjects.國文;
 assert.equal(scores.classAverage,40);
 assert.equal(scores.gradeAverage,170/3);
 assert.equal(scores.gradeClassRank,2);
 assert.equal(d.individual[0].classRank,1);assert.equal(d.individual[0].gradeRank,2);
 const html=renderAcademicClass({published:projectPublishedAssessments(world(date),academic,pupils)},{subject:'國文'});
 assert.match(html,/<td class="academic-score-seat">1號<\/td><th scope="row" class="academic-score-name">/);
 assert.doesNotMatch(html,/01號/);
 assert.match(html,/林同學<\/button><\/th><td>0\.0<\/td><td>2<\/td>/);
 assert.match(html,/缺考同學<\/button><\/th><td>—<\/td><td>—<\/td>/);
 assert.match(renderAcademicIndividual({published:d,selectedTerm:termId}),/校排名（同年級） 2／3/);
 assert.doesNotMatch(JSON.stringify(d),/anonymous-keep-private/);
 assert.equal(JSON.stringify(academic),before);
});
