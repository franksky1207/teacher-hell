import test from 'node:test';
import assert from 'node:assert/strict';
import {CAREER_GUIDE,renderCareerGuide,mountCareerGuide} from '../web/career-guide.js';
import {RELATION_LABELS} from '../web/phase20-people.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {assessmentPolicy,SENIOR_ASSESSMENT_POLICY} from '../src/academics/policy.js';
import {rulesFor,standard} from '../src/academics/rules.js';

test('20-G player guide has exactly twelve approved, unique chapters and one shared TOC',()=>{
 const expected=['生涯與難度','時間與校園生活','教師專業能力','教師身心狀態','學生與班級經營','家長與親師互動','學業與成績','高三升學與畢業','故事與選擇','生活與自我照顧','生涯危機與結局','操作工具與存檔'];
 assert.deepEqual(CAREER_GUIDE.map(([name])=>name),expected);
 for(const [i,name] of expected.entries()){
  const html=renderCareerGuide(i);
  assert.ok(html.includes('<h3 id="career-guide-heading">'+name+'</h3>'));
  const toc=html.match(/<nav [^>]+>.*?<\/nav>/g);
  assert.equal(toc.length,1);
  assert.deepEqual([...toc[0].matchAll(/data-action="career-guide-chapter:(\d+)"/g)].map(m=>Number(m[1])),[...Array(12).keys()]);
  assert.ok(toc[0].includes(`data-action="career-guide-chapter:${i}" aria-current="page"`));
  assert.equal((toc[0].match(/aria-current="page"/g)||[]).length,1);
  const footer=html.match(/<footer>.*?<\/footer>/)[0];
  const related=[...footer.matchAll(/data-action="career-guide-chapter:(\d+)"/g)].map(m=>Number(m[1]));
  assert.equal(related.length,2);
  assert.ok(related.every(j=>j!==i&&j>=0&&j<12));
  assert.doesNotMatch(html,/救命卡|補給機率|最佳選項|內部故事|抽選機率|開發測試中心/);
 }
 assert.equal(renderCareerGuide(-1),renderCareerGuide(0));
 assert.equal(renderCareerGuide(12),renderCareerGuide(0));
});

test('20-G guide discloses only public relationship fields, teacher names, and approved academic rules',()=>{
 const namesAt=i=>[...CAREER_GUIDE[i][1].matchAll(/<dt>(.*?)<\/dt>/g)].map(m=>m[1]);
 assert.deepEqual(namesAt(2),ABILITY_NAMES);
 assert.deepEqual(namesAt(3),STATE_NAMES);
 assert.deepEqual(namesAt(5),Object.values(RELATION_LABELS));
 assert.equal(namesAt(5).length,18);
 for(const w of [...assessmentPolicy().weights,...assessmentPolicy(SENIOR_ASSESSMENT_POLICY).weights])
  assert.ok(CAREER_GUIDE[6][1].includes(w*10+'%'));
 const v2=rulesFor(2026);
 for(const n of Object.values(standard(v2,'general',1)))assert.ok(CAREER_GUIDE[6][1].includes(n+' 分'));
 for(const f of ['graduationCredits','requiredMin','electiveMin','studyCredits','certificateCredits'])
  assert.ok(CAREER_GUIDE[7][1].includes(String(v2[f])));
 assert.doesNotMatch(CAREER_GUIDE[10][1],/\d+%|權重|門檻|倍率/);
});

test('20-G mount handles guide-only toggle and optional focus without dispatching a game action',()=>{
 let clicked,focusArg,expanded=false;
 const attributes={},properties={};
 const toggle={addEventListener(name,fn){assert.equal(name,'click');clicked=fn;},setAttribute(n,v){attributes[n]=v;}};
 const nav={querySelector:()=>toggle,toggleAttribute(name){assert.equal(name,'data-expanded');expanded=!expanded;return expanded;}};
 const frame={style:{setProperty(n,v){properties[n]=v;}},querySelector(sel){return sel==='.career-guide__navigation'?nav:{focus(o){focusArg=o;}};}};
 const host={firstElementChild:frame,ownerDocument:{baseURI:'https://example.invalid/teacher-hell/preview/'}};
 assert.equal(mountCareerGuide(host,6,{focus:true}),frame);
 assert.match(host.innerHTML,/學業與成績/);
 assert.match(properties['--guide-art-desktop'],/preview\/web\/assets\/backgrounds\/desktop\/school-gate-day\.webp/);
 clicked();
 assert.equal(attributes['aria-expanded'],'true');
 clicked();
 assert.equal(attributes['aria-expanded'],'false');
 assert.deepEqual(focusArg,{preventScroll:true});
});
