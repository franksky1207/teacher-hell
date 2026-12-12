const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'), assert=require('node:assert/strict');
(async()=>{
const shell=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const url=process.env.LOCAL_PREVIEW_URL??'http://127.0.0.1:18764/';
assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname),'Smoke test only writes isolated local browser saves');
const b=await chromium.launch({executablePath:shell?await shell.executablePath():process.env.CHROMIUM_BIN,headless:true,args:shell?.args});
try{
 for(const [width,height] of [[1366,768],[844,650],[393,852],[320,568]]){
  const p=await b.newPage({viewport:{width,height}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',async d=>{console.log('dialog',d.message());await d.dismiss();});
  await p.goto(url);
  await p.locator('[data-action=slots]').click();
  await p.locator('[data-action="new:1"]').click();
  await p.locator('input[name=teacher-surname]').fill('林');
  await p.locator('input[name=teacher-given-name]').fill('之恆');
  await p.locator('[data-action=teacher]').click();
  await p.locator('[data-action=subjects]').click();
  await p.locator('[data-action="subject:數學"]').click();
  await p.locator('[data-action=review]').click();
  await p.locator('[data-action=create]').click();
  await p.locator('[data-phase21d-narration]').waitFor({timeout:35000});
  for(let i=0;i<10;i++){
   if(!await p.locator('[data-phase21d-narration]').count())break;
   const selector='[data-phase21d-narration] :is([data-story-action="next"],[data-story-action="finish"]):enabled';
   const before=await p.locator('.story-page-number').textContent();
   const next=p.locator(selector).first();
   await next.click();
   await p.waitForFunction(before=>!document.querySelector('[data-phase21d-narration]')||document.querySelector('.story-page-number')?.textContent!==before,before);
  }
  while(await p.locator('[data-action=opening-next]').count())await p.locator('[data-action=opening-next]').click({timeout:10000});
  await p.locator('[data-action=notebook]').click({timeout:20000});
  await p.getByRole('tab',{name:/班級總表/}).click();
  await p.getByRole('button',{name:'高三下',exact:true}).click();
  const sheet=p.getByRole('tabpanel');
  assert.equal(await sheet.getByRole('group',{name:'選擇考試'}).getByRole('button').count(),2);
  assert.equal(await sheet.getByRole('button',{name:'畢業考',exact:true}).count(),1);
  assert.match(await sheet.innerText(),/尚未公布/);
  assert.equal(await p.getByRole('tab').count(),6);
  if(width<761)assert.equal(await p.locator('.phase20-notebook__tabs').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3);
  await sheet.getByRole('button',{name:'升學總表',exact:true}).click();
  assert.equal(await sheet.locator('tbody tr').count(),40);
  assert.equal(await sheet.locator('.phase20-notebook__content').count(),0);
  assert.equal(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await sheet.locator('tbody button').first().click();
  await p.getByRole('tabpanel').getByText('累積學分及修業狀態').waitFor();
  assert.equal(await p.getByRole('tab',{selected:true}).innerText().then(s=>s.split('\n')[0]),'學業成績');
  assert.deepEqual(errors,[]);
  console.log(await b.version(),width+'×'+height,'real preview: six tabs, grade 3 exam choices, no early publication, 40 pupils, person link');
  await p.close();
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
