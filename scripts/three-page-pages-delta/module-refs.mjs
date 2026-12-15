// Return source ranges of relative browser module references. Same-directory
// versioned siblings leave resource URLs, import.meta.url bases and CSS intact.
import {readFileSync} from 'node:fs';
import {parse} from 'acorn';
const files=JSON.parse(readFileSync(0,'utf8'));
const output={};
for(const file of files){
 const js=readFileSync(file,'utf8'), refs=new Map();
 const add=(n,stylesheet=false)=>{
  if(n?.type==='TemplateLiteral'&&!n.expressions.length)n={...n,type:'Literal',value:n.quasis[0].value.cooked};
  if(n?.type==='Literal'&&typeof n.value==='string'&&/^\.\.?\//.test(n.value)&&(n.value.endsWith('.js')||stylesheet&&n.value.endsWith('.css')))
   refs.set(n.start,[Buffer.byteLength(js.slice(0,n.start)),Buffer.byteLength(js.slice(0,n.end)),n.value]);
 };
 const walk=n=>{
  if(!n||typeof n!=='object')return;
  if(n.type==='ImportDeclaration'||n.type==='ExportNamedDeclaration'||n.type==='ExportAllDeclaration'||n.type==='ImportExpression')add(n.source);
  if(n.type==='NewExpression'&&n.callee.name==='URL'&&n.arguments[1]?.type==='MemberExpression'&&n.arguments[1].object.type==='MetaProperty')add(n.arguments[0],true);
  for(const v of Object.values(n))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);
 };
 walk(parse(js,{ecmaVersion:'latest',sourceType:'module'}));
 output[file]=[...refs.values()].sort((a,b)=>a[0]-b[0]);
}
console.log(JSON.stringify(output));
