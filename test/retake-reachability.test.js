import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parse} from 'acorn';
import {createLearner,emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL} from '../src/academics/learning.js';
import {applyEntrance,GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY} from '../src/academics/admissions.js';
import {GSAT_JOURNAL_POLICY} from '../src/academics/gsat-journal.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';

// This is a source-reachability and admissions-boundary test only. It creates
// no world, date progression, terminal receipt, save envelope or player slot.
function learner(choice){
 return createLearner({uniform:(a,b)=>(a+b)/2,next:()=>.5,integer:()=>choice},2,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL);
}
function entranceFrom(learners){
 const s=emptyAcademics(2);s.paths=GENERAL_HIGH_SCHOOL_PATHS;s.students=learners;
 const people=Object.keys(learners);
 applyEntrance(s,{node:'init',policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  studentFlowPolicy:STUDENT_FLOW_POLICY,date:'2028-07-24',cohort:2026,
  people,continuousIds:people,seed:'retake-reachability-isolated'});
 return s.entrance;
}

test('all generated modern aspiration branches enter senior admissions without retake or forced work',()=>{
 const learners=Object.fromEntries([0,1,2].map(i=>['branch-'+i,learner(i)]));
 assert.deepEqual(Object.values(learners).map(l=>l.aspiration),['university','university','technical']);
 const result=entranceFrom(learners);
 assert.deepEqual(Object.values(result.students).map(p=>p.intent),['university','university','technical']);
 assert.ok(Object.values(result.students).every(p=>p.graduationFlow==='education'));
});

test('the existing model-level retake contract is retained, not silently reassigned by this coverage repair',()=>{
 const oldLearner=learner(0);oldLearner.aspiration='retake';
 const result=entranceFrom({compatibilitySample:oldLearner});
 assert.equal(result.students.compatibilitySample.intent,'retake');
 // This deliberately supplied model input is not evidence that ordinary UI
 // or progression can author that intention in a new formal career.
});

function files(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):e.name.endsWith('.js')?[join(dir,e.name)]:[]);}
function visit(node,fn){if(!node||typeof node!=='object')return;if(node.type)fn(node);for(const value of Object.values(node)){if(Array.isArray(value))value.forEach(x=>visit(x,fn));else if(value&&typeof value==='object')visit(value,fn);}}
function literalFields(node){return Object.fromEntries(node.properties.filter(p=>p.type==='Property'&&!p.computed&&p.value.type==='Literal').map(p=>[p.key.name??p.key.value,p.value.value]));}

test('current src/web direct operation producers do not emit direction changes or strategy decisions',t=>{
 const kinds=new Set(admissionCalendar(2026,SENIOR_CALENDAR_VERSION).map(n=>n.kind));
 assert.equal(kinds.has('decision'),false,'scheduled entrance nodes must not supply an unreviewed strategy');
 const root=new URL('../',import.meta.url).pathname,found=[];
 let parsed=0;
 for(const file of ['src','web'].flatMap(dir=>files(join(root,dir)))){
  const tree=parse(readFileSync(file,'utf8'),{ecmaVersion:'latest',sourceType:'module',locations:true});parsed++;
  visit(tree,node=>{
   if(node.type!=='ObjectExpression')return;
   const p=literalFields(node);
   if(p.type==='academic'&&p.action==='direction'||p.kind==='strategy'||p.type==='entrance-decision')
    found.push({file:file.slice(root.length),line:node.loc.start.line,fields:p});
  });
 }
 assert.ok(parsed>200,'the audit must inspect the real production module tree');
 t.diagnostic('Parsed production JS modules: '+parsed);
 assert.deepEqual(found,[], 'a new producer reopens H-04: add a legitimate short terminal-disposition test before using retake');
});
