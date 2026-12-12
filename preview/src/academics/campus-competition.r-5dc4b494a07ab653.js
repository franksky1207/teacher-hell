import {FICTIONAL_UNIVERSITIES} from "./fictional-programmes.r-5dc4b494a07ab653.js";
import {CATALOGUE_DATA} from "./fictional-programme-data.r-5dc4b494a07ab653.js";

export const EIGHT_CAMPUS_POLICY='campus-eight-competition-v1';
export const COMPETITION_LEVELS=Object.freeze(['D','C','B','B+','A','A+','S','S+']);
const designs={
 U01:['S+','學科最完整的綜合旗艦'],U02:['S','理工與生醫研究'],U03:['S','人文、商學及跨域治理'],U04:['S','理工兼廣泛跨域'],U05:['A+','海洋、地球及工程重點'],
 U06:['A+','多學門結合社會治理與工程'],U07:['A+','理工密集且學門完整'],U08:['A','人文、心理與傳播'],U09:['B+','工程與海事就業導向'],U10:['A','生科、農業與環境'],
 U11:['B','規模較小的基礎學門'],U12:['A','人文外語與公共治理'],U13:['A','工程及公共事務的跨域校'],U14:['A+','航太與光電集中'],U15:['B+','農生、地科與環境'],
 U16:['A+','社科外交與管理'],U17:['B','師培與外語為主的區域校'],U18:['A','數理、工程與海事'],U19:['B+','區域綜合、兼有工藝專業'],U20:['A','小型藝術專業校，並非一般國立同級'],
 U21:['B+','私立綜合商管具規模'],U22:['B+','私立人文及公共事務'],U23:['B+','私立理工科研集中'],U24:['B+','私立醫生與理工特色'],U25:['B+','私立工程、生醫及商學'],
 U26:['B','教育與體育特色，規模較窄'],U27:['B+','社科法律及商學的私立前段'],U28:['B+','綜合兼藝術領域突出'],U29:['B','區域海事與工程特色'],U30:['B+','生命科學與工商應用'],
 U31:['B','多學門，主要提供區域升學'],U32:['B','綜合與商社方向'],U33:['C','海事農工、區域應用'],U34:['C','文教傳播為主，區域取向'],U35:['D','小型教育理學，一般可近性'],
 U36:['C','開系廣、地方綜合'],U37:['C','農生林業及應用'],U38:['B','社商與公共事務特色'],U39:['C','區域綜合與應用設計'],U40:['C','工程應用及製造'],
 U41:['B','海洋航運與工程有專業聚落'],U42:['C','小型區域藝術多元選擇'],U43:['D','地區文教、生科可近性'],U44:['C','人文傳播與文教服務'],U45:['D','商務服務與餐旅區域選擇'],
 U46:['S','產業工程旗艦科大'],U47:['A+','設備、電子與產業工程'],U48:['A','農工、木材與資源特色'],U49:['A','商旅實務與財經技專'],U50:['B+','規模完整的綜合產業技專'],
 U51:['B+','私立工業科技有完整系群'],U52:['B','應用商旅與產業合作'],U53:['C','區域農工與實務'],U54:['B','工業光電及製造實務'],U55:['C','區域商旅和材料技術'],
 U56:['B+','互動、商業與媒體設計集中'],U57:['B','照護與健康技專集中'],U58:['C','餐飲旅運專門、區域實作'],U59:['C','商業應用與服務實務'],U60:['D','區域工業技術與一般升學'],
};
// School-specific, not a vocabulary-triggered automatic boost.
const accents={
 U01:[['工程科學及海洋工程學系',1],['哲學系',-1]],
 U02:[['生物醫學工程學系',1]],U03:[['企業管理學系',1]],U04:[['光電工程學系',1]],
 U06:[['公共行政學系',1]],U08:[['廣播電視學系',1]],U10:[['生物科技學系',1]],U14:[['航空太空工程學系',1]],
 U16:[['外交學系',1]],U17:[['幼兒教育學系',1]],U19:[['工藝設計學系',1]],U20:[['宗教學系',-1]],
 U22:[['新聞學系',1]],U23:[['光電科學與工程學系',1]],U27:[['法律學系',1]],
 U29:[['海洋科學系',1]],U33:[['航運管理學系',1]],U35:[['教育心理與輔導學系',1]],
 U38:[['公共行政學系',1]],U41:[['航運管理學系',1]],U42:[['動畫學系',1]],U44:[['廣播電視學系',1]],
 U46:[['電機工程系',1]],U47:[['電子工程系',1]],U48:[['木材科學與設計系',1]],U49:[['中餐廚藝系',1]],
 U50:[['資訊工程系',1]],U53:[['生物科技系',1]],U56:[['數位媒體設計系',1]],U58:[['旅館管理系',1]],
};
export const competitionIndex=level=>COMPETITION_LEVELS.indexOf(level);
const sourceProfile=new Map(CATALOGUE_DATA.universities.map(s=>[s.id,s.profile]));
const campuses=FICTIONAL_UNIVERSITIES.map(s=>{
 const [level,reason]=designs[s.id]??[];
 if(competitionIndex(level)<0)throw new Error('Missing formal eight-grade school: '+s.id);
 return Object.freeze({id:s.id,name:s.name,level,reason,ownership:s.name.startsWith('國立')?'國立':'私立',
  schoolType:s.tier.startsWith('tech')?'科技大學':'普通大學',historicalType:s.tier,profile:sourceProfile.get(s.id)});
});
const schoolIndex=new Map(campuses.map(s=>[s.id,s]));
const degrees=new Map();
for(const s of FICTIONAL_UNIVERSITIES){
 const school=schoolIndex.get(s.id);
 const cap=school.ownership==='私立'?competitionIndex('A'):7;
 const authored=new Map(accents[s.id]??[]);
 for(const d of s.departments){
  const delta=authored.get(d.name)??0;
  const level=COMPETITION_LEVELS[Math.max(0,Math.min(cap,competitionIndex(school.level)+delta))];
  degrees.set(s.id+'/'+d.id,Object.freeze({school,departmentId:d.id,department:d.name,level,index:competitionIndex(level),
   reason:level===school.level?'沿用該校本次核定競爭定位':delta>0?'校本重點：'+school.reason:'具名非核心領域，低於該校主力競爭'}));
 }
}
export const eightCampuses=()=>campuses;
export const campusCompetition=id=>degrees.get(id);
export const competitionForBinding=b=>b?campusCompetition(b.universityId+'/'+b.departmentId):undefined;
export const competitionLabel=b=>{
 const c=competitionForBinding(b);
 return c?c.school.name+'・'+c.department+'（校 '+c.school.level+'／系 '+c.level+'）':null;
};
const rows=[
 [2,45,2,30,5],[3,49,3,35,5],[4,53,4,40,4],[5,57,5,45,4],
 [6,61,6,50,4],[7,65,7,55,3],[8,69,8,60,3],[9,73,9,65,3],
];
export function eightCompetitionRules(level){
 const [screenFloor,meritFloor,starsSecondFloor,distributionFloor,screenFactor]=rows[competitionIndex(level)];
 return {screenFloor,meritFloor,starsSecondFloor,distributionFloor,screenFactor};
}
export function eightTarget(score,{percentile}={}){
 const strong=[37,46,55,64,73,82,91].filter(n=>score>=n).length;
 const ceiling=Number.isFinite(percentile)?percentile<=8?7:percentile<=15?6:percentile<=25?5:percentile<=38?4:3:7;
 return Math.min(strong,ceiling);
}
export const eightFitDistance=(index,target)=>2*Math.abs(index-target)+Number(index>target);
