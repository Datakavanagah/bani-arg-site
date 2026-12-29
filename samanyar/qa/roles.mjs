import {randomUUID} from 'node:crypto';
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
  site=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:4539,strictPort:true,
    proxy:{'/api/sample':{target:fixture,rewrite:s=>s.replace('/api/sample','/api')},'/api':target}}});
  const base='http://127.0.0.1:4539';
  browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true});
  async function page(){
    const p=await browser.newPage({viewport:{width:768,height:940}});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push([p.url(),e.message]));
    return p;
  }
  let boundaryChecks=0,routeCount=0,forms=0,submitted=0;
  const results=[], actions={};
  const additions=[
    ['qaTech','معاونت فنی','project_manager'],
    ['qaLegal','معاونت حقوقی','expert'],
    ['qaIT','معاونت فناوری','unit_manager'],
    ['qaSales','معاونت بازرگانی','expert'],
    ['qaFinance','معاونت اداری و مالی','unit_manager'],
    ['qaRead','معاونت حقوقی','viewer']
  ];
  for(const name of ['ceoA','leadA','expertA','managerA','viewerA','managerB',...additions.map(a=>a[0])]){
    const p=await page();
    await p.goto(base+'/login');
    await p.locator('[name=username]').fill(name);
    await p.locator('[name=password]').fill(passwords[name]);
    await p.locator('[name=password]').press('Enter');
    await p.locator('aside').first().waitFor({state:'attached'});
    const user=await (await p.request.get(base+'/api/session')).json();
    assert.equal(user.id,name);
    await p.goto(base+'/guide');
    await p.locator('main article').first().waitFor();
    const urls=[...new Set(await p.locator('main article a').evaluateAll(as=>as.map(a=>a.href)))];
    let writes=0;
    for(const url of urls){
      const path=new URL(url).pathname;
      try{
        await p.goto(url,{waitUntil:'domcontentloaded'});
        await p.locator('aside').first().waitFor({state:'attached'});
        await p.getByText('در حال بارگذاری بخش…',{exact:true}).waitFor({state:'hidden'});
        await p.waitForTimeout(120);
        const main=p.locator('main').first();
        const text=await main.innerText();
        if(text.includes('برای حساب شما در دسترس نیست'))throw Error('wrong route');
        const visible=await main.locator('form:visible').count();
        forms+=visible;routeCount++;
        const result={role:user.role,path,visible};
        results.push(result);
        if(path==='/users'&&name==='ceoA'){
          await main.getByText('ایجاد حساب',{exact:true}).first().click();
          const account=main.locator('form:has(input[name=id])');
          for(const [id,unit,role] of additions){
            passwords[id]=randomUUID();
            for(const [key,value] of Object.entries({id,unit,value:passwords[id]}))
              await account.locator('[name='+key+']').fill(value);
            await account.locator('select[name=role]').selectOption(role);
            const response=p.waitForResponse(r=>r.url().endsWith('/users')&&r.request().method()==='POST');
            await account.getByRole('button',{name:'ایجاد حساب'}).click();
            assert.equal((await response).status(),201);
            await p.waitForFunction(()=>!document.querySelector('input[name=id]')?.value);
            submitted++;writes++;
          }
        }
        if(path==='/meetings'){
          const assign=main.getByRole('button',{name:'واگذاری وظیفه',exact:true});
          const allowed=user.rights.includes('meetings.create')&&['ceo','unit_manager','project_manager'].includes(user.role);
          assert.equal(await assign.count(),Number(allowed));
          if(allowed){
            await assign.click();
            const f=p.locator('[role=dialog] form');
            await f.locator('[name=title]').fill('   ');
            assert.ok(await f.locator('[name=title]').evaluate(el=>el.validity.patternMismatch));
            await f.locator('[name=title]').fill('QA '+name);
            await f.locator('[name=assignee]').selectOption(name);
            await f.locator('[name=deadline]').fill('2029-01-01');
            const saved=p.waitForResponse(r=>r.url().endsWith('/agenda/work')&&r.request().method()==='POST');
            await f.getByText('ثبت',{exact:true}).click();
            assert.equal((await saved).status(),201);
            await main.locator('article').filter({hasText:'QA '+name}).waitFor();
            actions.task=(actions.task||0)+1;
          }
        }
        if(path==='/profile'){
          const f=main.locator('form').first();
          await f.locator('[name=email]').fill(name+'@example.invalid');
          await f.locator('[name=phone]').fill('02100000000');
          const saved=p.waitForResponse(r=>r.url().endsWith('/organization')&&r.request().method()==='POST');
          await f.locator('button').first().click();
          assert.equal((await saved).status(),204);
          await p.reload();
          assert.equal(await p.locator('main [name=email]').first().inputValue(),name+'@example.invalid');
          submitted++;writes++;result.saved=true;
        }
        const [,area,unit,kind]=path.split('/');
        if(area!=='deputies'||['dashboard','reports','accounting','payroll'].includes(kind))continue;
        const create=main.getByRole('button',{name:/^ثبت (جدید|قرارداد جدید)$/}).first();
        const enabled=user.role!=='viewer'&&user.rights.includes(unit+'.create')&&(!['hr','personnel'].includes(kind)||user.rights.includes('payroll.create'));
        if(!await create.count()){
          if(enabled&&kind!=='site')throw Error('missing create');
          result.readOnly=true;continue;
        }
        assert.ok(enabled);
        await create.click();
        const form=p.locator('[role=dialog] form:has(.moduleFields)').first();
        await form.waitFor();
        boundaryChecks+=await form.evaluate(f=>{
          let checks=0;
          for(const input of f.querySelectorAll('input:not(:disabled),select:not(:disabled)')){
            if(!input.willValidate)continue;
            const value=input.value;
            function verify(v,reason){
              input.value=v;
              if(!input.validity[reason])throw Error(input.name+' '+reason);
              checks++;
            }
            try{
              if(input.required)verify('','valueMissing');
              if(input.pattern)verify('   ','patternMismatch');
              if(input.type==='number'){
                if(input.min)verify(String(+input.min-1),'rangeUnderflow');
                if(input.max)verify(String(+input.max+1),'rangeOverflow');
                if(input.step==='1')verify('1.5','stepMismatch');
              }
              if(input.type==='date'){
                if(input.min)verify('1900-01-01','rangeUnderflow');
                if(input.max)verify('2099-12-31','rangeOverflow');
              }
            }finally{input.value=value}
          }
          return checks;
        });
        const title='QA '+kind+' '+name;
        for(const input of await form.locator('input:visible,select:visible,textarea:visible').all()){
          const key=await input.getAttribute('name');
          if(!key)continue;
          if(await input.evaluate(el=>el.tagName==='SELECT')){
            if(await input.evaluate(el=>el.required&&!el.value))await input.selectOption({index:1});
            continue;
          }
          const type=await input.getAttribute('type');
          if(type==='date'){if(!await input.inputValue())await input.fill(key==='startDate'?'2028-01-01':'2028-12-01');continue}
          await input.fill(type==='number'?'5':key==='title'?title:key==='counter'?'حقوق پرداختنی':'QA '+key);
        }
        assert.ok(await form.evaluate(f=>f.checkValidity()));
        const resp=p.waitForResponse(r=>r.url().endsWith('/operations')&&r.request().method()==='POST');
        await form.evaluate(f=>f.requestSubmit());
        assert.equal((await resp).status(),201);
        await form.waitFor({state:'hidden'});
        await main.getByText(title,{exact:true}).first().click();
        await p.locator('[role=dialog] .moduleDetail').first().waitFor();
        const dialog=p.locator('[role=dialog]:has(.moduleDetail),[role=dialog]:has(form .moduleFields)');
        const button=label=>dialog.getByRole('button',{name:label,exact:true});
        async function change(action,trigger){
          const response=p.waitForResponse(r=>/\/operations\/[^/]+$/.test(r.url())&&r.request().method()==='POST');
          await trigger.click();
          assert.equal((await response).status(),204,action);
          await dialog.locator('.moduleDetail > fieldset:not(:disabled)').waitFor();
          actions[action]=(actions[action]||0)+1;
        }
        if(await button('ویرایش').isVisible()){
          await button('ویرایش').click();
          const input=dialog.locator('input[name=title]');
          await input.fill('');
          assert.ok(await input.evaluate(el=>el.validity.valueMissing));
          await input.fill(title+' edited');
          await dialog.locator('[name=note]').fill('QA edit');
          await change('edit',button('ذخیره اصلاحات'));
          await p.getByRole('dialog',{name:title+' edited'}).waitFor();
          const note=dialog.locator('fieldset textarea').last();
          await note.fill('   ');
          assert.ok(await button('ثبت یادداشت').isDisabled());
          await note.fill('QA note');
          await change('note',button('ثبت یادداشت'));
          await dialog.locator('p').filter({hasText:/^QA note$/}).first().waitFor();
          const next=dialog.getByRole('button',{name:/^مرحله بعد/});
          if(await next.isVisible()){
            await change('advance',next);
            await button('ویرایش').waitFor({state:'hidden'});
            if(await button('بازگشت به مرحله قبل').isVisible()){
              assert.ok(['unit_manager','ceo'].includes(user.role));
              assert.ok(await button('بازگشت به مرحله قبل').isDisabled());
              await note.fill('QA return');
              await change('return',button('بازگشت به مرحله قبل'));
              await button('ویرایش').waitFor();
              if(await button('لغو پرونده').isVisible()){
                assert.ok(await button('لغو پرونده').isDisabled());
                await note.fill('QA cancel');
                await change('cancel',button('لغو پرونده'));
                await button('ویرایش').waitFor({state:'hidden'});
              }
            }
          }
        }
        await p.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
        assert.notEqual(await p.evaluate(()=>document.body.style.overflow),'hidden');
        submitted++;writes++;result.saved=true;
      }catch(e){const failure=[name,path,e.message.slice(0,300)];errors.push(failure);console.log('FAIL',...failure)}
    }
    await p.goto(base+'/password');
    await p.locator('input[name=old]').fill(passwords[name]);
    await p.locator('input[name=value]').fill(randomUUID());
    await p.getByText('ذخیره رمز و خروج',{exact:true}).click();
    await p.locator('input[name=username]').waitFor();
    submitted++;writes++;
    console.log(name,urls.length,writes);
    await p.close();
  }
  console.log({actions,boundaryChecks,routeCount,forms,submitted,errors:errors.length});
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await site?.close();
  server.close();sample.close();
}



