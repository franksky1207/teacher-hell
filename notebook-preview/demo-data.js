/** Display-only examples. This module has no world, save, storage, or progression API. */
import {ABILITY_NAMES,STATE_NAMES} from "../preview/src/player/panel.js";
import {RELATION_LABELS} from './web/phase20-people.js';
const labels=['高一上','高一下','高二上','高二下','高三上','高三下'];
const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const dates=['2027-01-22','2027-06-30','2028-01-21','2028-06-30','2029-01-19','2029-06-29'];
const subjects=['國文','英文','數學','歷史','地理','公民','物理','化學','生物'];
const surnames=['林','陳','葉','張','江','李','郭','周','吳','許'];
const names=['予禾','書丞','采蓁','明哲','子安','思妤','承謙','奕晴','品寧','景文','宜澄','昕芸','以晨','芊羽','宥辰','婉晴','彦廷','語彤','予森','明綾','彥翔','采穎','珮甯','澄安','嘉容','子甯','心禾','語庭','亦傑','柏恩','承毓','芷安','品穎','祐澄','秉叡','穎文','滋涵','冠宇','昭妤','依柔'];
const students=names.map((name,i)=>({id:'sample-'+(i+1),name:surnames[i%surnames.length]+name,seatNo:i+1}));
const chartDates=['2027-08-30','2027-09-06','2027-09-13','2027-09-20','2027-09-27','2027-10-04','2027-10-11','2027-10-18','2027-10-25'];
const board=['交回校慶分工單','值日交接','班會討論','段考前聯絡','午間自習約定','社團成果整理','確認校外教學名單','家長日座位安排'];
const note=['把同學認領的工作逐項記下，留到下次班會再核對。','已交換公開聯絡訊息；後續安排仍待確認。','當日已依原定班級流程處理，沒有另外記錄其他結果。','與同學一同確認時間和地點，並把提醒寫在黑板上。'];
const demoJournal=Array.from({length:96},(_,i)=>{
 const d=String(1+Math.floor(i/4)).padStart(2,'0');
 return {title:board[i%board.length],date:'2027-10-'+d,term:'高二上學期',
  people:[students[i%40],students[(i+7)%40]].map(({id,name})=>({id,name})),choice:'確認當天可公開的資訊，再和班上說明下一步。',result:note[i%4],
  changes:i%3===0?[{name:'班級經營',delta:'+1'}]:[]};
}).reverse();
const mapNames=(names,f)=>Object.fromEntries(names.map((k,i)=>[k,f(i,k)]));
export function sampleViews(kind){
 const empty=kind==='empty',review=kind==='review',date=review?'2029-06-29':empty?'2026-07-20':'2027-10-26';
 const open={...mapNames(ABILITY_NAMES,i=>57+i*3),...mapNames(STATE_NAMES,i=>86-i*3)};
 const current={...mapNames(ABILITY_NAMES,i=>open[ABILITY_NAMES[i]]+(i*3+13)%15),...mapNames(STATE_NAMES,i=>[74,83,67,88][i])};
 const daily=empty?[]:chartDates.map((d,i)=>({date:d,values:mapNames([...ABILITY_NAMES,...STATE_NAMES],(j,k)=>Math.round(open[k]+(current[k]-open[k])*i/9+Math.sin(i+j)*2))}));
 const reports=empty?[]:dates.slice(0,review?6:2).map((date,i)=>({date,phase:terms[i],values:current,states:current}));
 const teacher={date,subject:'數學',name:'林予書',tenure:11,difficulty:'普通',className:'智班',year:review?3:empty?1:2,
  semester:review?terms[5]:empty?terms[0]:terms[2],current:empty?open:current,opening:open,openingDate:'2026-07-20',
  hasOpeningStates:true,daily,reports,extrema:mapNames([...ABILITY_NAMES,...STATE_NAMES],(_,k)=>({
   min:empty?null:{date:'2027-08-30',value:Math.min(...daily.map(x=>x.values[k]))},max:empty?null:{date:'2027-10-25',value:Math.max(...daily.map(x=>x.values[k]))}
  }))};
 const groups=students.map((p,i)=>({...p,seat:p.seatNo,kind:'student',art:'student-'+String(p.seatNo).padStart(3,'0'),status:review?'已結屆':'在籍',
  joined:'2026-07-20',ended:review?date:null,family:i===0?['sample-family']:[],recentKnown:empty?[]:demoJournal.filter(e=>e.people.some(j=>j.id===p.id)).slice(0,3).map(e=>({date:e.date,description:e.result})),
  values:mapNames(Object.keys(RELATION_LABELS),(j)=>({initial:45+(i+j*3)%25,current:42+(i*3+j*5)%42})),
  history:mapNames(Object.keys(RELATION_LABELS),(j)=>empty?[]:chartDates.map((date,m)=>({date,value:42+(i*3+j*5+m)%42})))}));
 const people={className:'智班',season:'summer',vacancies:[],people:[...groups,
  {id:'sample-family',name:'林同學的照顧者',art:null,kind:'caregiver',status:'照顧者',primary:true,family:['sample-1'],recentKnown:[]},
  {id:'sample-office',name:'學務處聯絡人',art:null,kind:'other',status:'已知相關人物',family:[],recentKnown:[]},
  {id:'sample-former',name:'程宜文',seat:41,art:'student-041',kind:'student',status:'已轉出',joined:'2026-07-20',ended:'2027-01-16',family:[],recentKnown:[]}
 ]};
 const rows=(t,r)=>students.map((p,i)=>({...p,marks:mapNames(subjects,j=>49+(i*7+j*13+t*5+r*3)%49),
  average:52.25+(i*19+t*13+r*11)%42,classRank:1+(i*13+r)%40,gradeRank:1+(i*17+r*3)%399}));
 const exams=terms.flatMap((termId,t)=>[1,2,3,'semester'].map((round,i)=>{
  const published=!empty&&(review||t<2||t===2&&round===1);
  return {key:termId+'-'+round,termId,round,examLabel:typeof round==='number'?'第 '+round+' 次段考':'學期成績',
   date:t<2?dates[t]:'2027-10-12',published,subjects,rows:published?rows(t,i):[]};
 })).concat([{key:'gsat',published:false,subjects:[],rows:[]},{key:'ast',published:false,subjects:[],rows:[]}]);
 const classSummary={exams,students,admissions:[]};
 const rankFor=(id,term)=>exams.filter(e=>e.published&&Number.isInteger(e.round)).map(e=>{
  const row=e.rows.find(s=>s.id===id);
  return row?{key:e.key,date:e.date,label:e.examLabel,termId:e.termId,marks:row.marks,classRank:row.classRank,gradeRank:row.gradeRank,classPopulation:40,gradePopulation:400}:null;
 }).filter(Boolean);
 function academic(selectedId,requested){
  const used=terms.indexOf(requested)>=0?requested:terms[empty?0:review?5:2],ranks=rankFor(selectedId,used);
  const marks=exams.find(x=>x.termId===used&&x.published)?.rows.find(s=>s.id===selectedId)?.marks??{};
  const closed=!empty&&(review||terms.indexOf(used)<2);
  const courses=subjects.map(subject=>({subject,mark:closed?marks[subject]:null,credits:2,earned:closed?2:null}));
  return {students,selectedId,selectedTerm:used,terms:terms.map((id,i)=>({id,label:labels[i]+'學期',closed:!empty&&(review||i<2)})),
   transcript:selectedId?{closed,studyComplete:closed,weights:[40,20,20,20],planned:courses,courses,assessments:ranks.filter(r=>r.termId===used).slice(0,3).map((r,i)=>({round:i+1,marks:r.marks}))}:null,
   pendingPublication:empty,qualification:null,entrance:null,publicSummary:null,
   published:{individual:ranks,exams:exams.filter(e=>e.published).map(e=>({key:e.key,subjects:mapNames(subjects,(_,k)=>({classAverage:e.rows.reduce((s,r)=>s+r.marks[k],0)/40}))}))}};
 }
 const stages=labels.map((name,i)=>{
  const status=review||(!empty&&i<2)?'已完成':i===(empty?0:2)?'進行中':'未開始';
  return {title:name+'學期',status,date:status==='已完成'?dates[i]:null,
   ...(status==='已完成'?{summary:'介面展示摘要：回顧這段期間的校務與班級活動，再展開查看原始比較版型。',
    abilities:mapNames(ABILITY_NAMES,(_,k)=>({start:open[k],end:current[k]})),states:mapNames(STATE_NAMES,(_,k)=>({start:open[k],end:current[k]})),
    events:['展示紀錄｜班會工作分配','展示紀錄｜核對班級活動安排'],classGrades:40,arrivals:i===1?1:0,departures:i===1?1:0}:{})};
 });
 const career={stages,markers:[{date:'2026-07-20',title:'展示｜導師生涯開始'}],date,season:'summer',
  album:review?groups.map(s=>({id:s.id,name:s.name,seat:s.seat,art:s.art,graduate:'展示人物卡',admissions:'無正式錄取資料'})):null,
  terminal:review?{date,status:'pending',score:null,grade:null,breakdown:null,ending:'此為展示版型，沒有正式評分或通關收據。'}:null,
  stage:review?{status:'展示情境・完成槽唯讀',readOnly:true}:null};
 return {date,teacher,people,events:{entries:empty?[]:demoJournal,today:date},classSummary,academic,career,readonly:review};
}
