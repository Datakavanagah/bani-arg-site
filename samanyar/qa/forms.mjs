import {chromium} from 'playwright-core';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {demo} from '../server/demo.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const {server,passwords}=demo(':memory:');
const sample=demo(':memory:',{sample:true}).server;
async function listen(s){
  s.listen(0,'127.0.0.1');
  await once(s,'listening');
  return 'http://127.0.0.1:'+s.address().port;
}
const errors=[];
let site,browser;
try{
  const target=await listen(server), fixture=await listen(sample);
  site=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:4538,strictPort:true,
    proxy:{'/api/sample':{target:fixture,rewrite:s=>s.replace('/api/sample','/api')},'/api':target}}});
  const base='http://127.0.0.1:4538';
  browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true});
  async function page(){
    const p=await browser.newPage({viewport:{width:768,height:940}});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push([p.url(),e.message]));
    return p;
  }
  const p=await page();
  const visit=async path=>p.goto(base+'/preview/'+path,{waitUntil:'domcontentloaded'});
  const form=p.locator('[role=dialog] form').first();
  const fill=async values=>{for(const [field,value] of Object.entries(values))await form.locator('[name='+field+']').fill(value)};
  const submit=async endpoint=>{
    const response=p.waitForResponse(r=>r.url().endsWith(endpoint)&&r.request().method()==='POST');
    await form.evaluate(el=>el.requestSubmit());
    assert.equal((await response).status(),201);
    await form.waitFor({state:'hidden'});
  };
  await visit('projects');
  await p.setViewportSize({width:360,height:800});
  await p.getByPlaceholder('نام، شناسه یا محل پروژه').fill('qa-no-result');
  await p.getByText('تعریف پروژه جدید',{exact:true}).first().click();
  assert.equal(await form.locator('[name=budget]').inputValue(),'');
  await fill({title:'QA پروژه',manager:'مدیر نمونه',location:'تهران',budget:'0'});
  assert.ok(await form.locator('[name=budget]').evaluate(e=>e.validity.rangeUnderflow));
  await fill({budget:'300'});
  await submit('/projects');
  await p.locator('main').getByText('QA پروژه',{exact:true}).first().waitFor();
  await p.setViewportSize({width:1550,height:940});
  await p.getByText('برد کانبان وظایف',{exact:true}).click();
  const task=p.locator('main [draggable=true]').first();
  const label=await task.locator('select').getAttribute('aria-label');
  const from=await task.locator('select').inputValue();
  const to=from==='در حال انجام'?'بازبینی':'در حال انجام';
  const column=s=>p.locator('section[aria-label="'+s+'"]');
  const moved=p.waitForResponse(r=>r.url().includes('/projects/')&&r.request().method()==='PATCH');
  await task.dragTo(column(to));
  assert.ok((await moved).ok());
  await column(to).getByLabel(label,{exact:true}).first().waitFor();
  await p.reload();
  await p.getByText('برد کانبان وظایف',{exact:true}).click();
  await column(to).getByLabel(label,{exact:true}).first().waitFor();
  console.log('project, filters and Kanban drag persisted');
  await p.setViewportSize({width:768,height:940});
  await visit('meetings');
  await p.getByText('ثبت جلسه',{exact:true}).first().click();
  await fill({title:'جلسه آزمون یکپارچگی',agenda:'هماهنگی',time:'09:30',place:'دفتر'});
  await form.locator('input[name=participants]').first().check();
  await submit('agenda/meetings');
  await p.reload();
  await p.getByText('جلسه آزمون یکپارچگی',{exact:true}).first().click();
  await p.locator('[role=dialog]').getByText('هماهنگی',{exact:true}).waitFor();
  console.log('meeting saved and reopened');
  await p.getByRole('button',{name:/ثبت مصوبه/}).click();
  await form.locator('select[name=assignee]').waitFor();
  await p.waitForFunction(()=>document.querySelectorAll('[role=dialog]').length===1);
  assert.equal(await p.evaluate(()=>document.body.style.overflow),'hidden');
  const resolution='مصوبه آزمون یکپارچگی';
  await fill({title:resolution,deadline:'2000-01-01'});
  assert.ok(await form.locator('[name=deadline]').evaluate(el=>el.validity.rangeUnderflow));
  const owner=form.locator('select[name=assignee]');
  assert.ok(await owner.evaluate(el=>el.validity.valueMissing));
  await owner.selectOption({index:1});
  await fill({deadline:'2035-11-30'});
  await submit('agenda/work');
  const article=p.locator('article').filter({hasText:resolution});
  const id=await article.getAttribute('id');
  await visit('meetings#'+id);
  await article.waitFor();
  const progress=article.locator('[name=progress]');
  for(const value of ['-1','101','0.5']){
    await progress.fill(value);
    assert.ok(await progress.evaluate(el=>!el.checkValidity()));
  }
  for(const value of ['0','55','100']){
    await progress.fill(value);
    await article.locator('[name=note]').fill('QA '+value);
    const saved=p.waitForResponse(r=>r.url().includes('/agenda/work/')&&r.request().method()==='POST');
    await article.getByRole('button',{name:'ثبت پیشرفت'}).click();
    assert.equal((await saved).status(),204);
    await article.locator('progress[value="'+value+'"]').waitFor();
  }
  await p.reload();
  await article.locator('summary').click();
  await article.getByText(/QA 55/).waitFor();
  await visit('meetings#new-task');
  await form.waitFor();
  await p.keyboard.press('Escape');
  await form.waitFor({state:'hidden'});
  await p.reload();
  await p.getByRole('button',{name:'واگذاری وظیفه'}).waitFor();
  assert.equal(await form.count(),0);
  console.log('resolution, deep link, progress and task dismissal passed');
  await visit('organization');
  const map=p.locator('.orbit-map');
  await map.waitFor();
  const units=map.locator('g[aria-label^="معاونت "][role=link]');
  assert.equal(await units.count(),5);
  for(const key of ['تمام‌صفحه','بزرگ‌نمایی','کوچک‌نمایی','بازنشانی','خروج از تمام‌صفحه'])
    await p.getByRole('button',{name:key,exact:true}).click();
  const destinations=new Set();
  for(let i=0;i<5;i++){
    await units.nth(i).press('Enter');
    await p.waitForURL(/deputies\/[^/]+\/dashboard/);
    destinations.add(p.url());
    await p.goBack();
    await map.waitFor();
  }
  assert.equal(destinations.size,5);
  console.log('organization chart, zoom, full screen and 5 dashboard links passed');
  await visit('deputies/legal/dashboard');
  await p.locator('main a[href$="contracts#new"]').first().click();
  await fill({title:'قرارداد آزمون یکپارچگی',ref:'QA-001',party:'آزمایشی',amount:'120',startDate:'2027-01-01',deadline:'2027-12-01'});
  const deadline=form.locator('[name=deadline]');
  await deadline.fill('2026-12-31');
  assert.ok(await deadline.evaluate(input=>input.validity.rangeUnderflow));
  await deadline.fill('2027-12-01');
  await submit('/operations');
  await p.reload();
  await p.getByText('قرارداد آزمون یکپارچگی',{exact:true}).first().click();
  await p.getByRole('button',{name:'بستن پنل'}).click();
  await p.locator('[role=dialog]').waitFor({state:'hidden'});
  await p.setViewportSize({width:360,height:800});
  const table=p.locator('table.responsive-records').first();
  assert.ok(await table.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const search=p.locator('main input[placeholder*="جست"]').last();
  await search.fill('no-such-item');
  await p.getByText('نتیجه‌ای برای این جست‌وجو پیدا نشد').waitFor();
  await p.getByRole('button',{name:'پاک کردن جست‌وجو'}).click();
  await p.getByLabel('مرتب‌سازی',{exact:true}).selectOption({index:1});
  await p.getByText('صعودی ↑',{exact:true}).click();
  await table.getByText('قرارداد آزمون یکپارچگی',{exact:true}).click();
  await p.locator('[role=dialog] .moduleDetail').waitFor();
  await p.keyboard.press('Shift+Tab');
  assert.ok(await p.evaluate(()=>!!document.activeElement.closest('[role=dialog]')));
  const download=p.waitForEvent('download');
  await p.getByText('دریافت خلاصه قرارداد',{exact:true}).click();
  assert.equal(await (await download).failure(),null);
  assert.deepEqual(errors,[]);
  console.log('contract saved, reopened and downloaded');
}finally{
  await browser?.close();
  await site?.close();
  server.close();sample.close();
}


