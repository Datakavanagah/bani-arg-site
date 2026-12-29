import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';

await fixture(4540,'/inbox',async({login,errors,base})=>{
  const admin=await login('ceoA');
  await admin.getByText('طراحی گردش کار',{exact:true}).click();
  const design=admin.locator('form:has([aria-label="انتخاب الگو"])');
  await design.getByPlaceholder(/نام گردش/).fill('آزمون مسیر شرطی');
  const save=design.getByText('ذخیره الگو',{exact:true});
  for (const [type,label] of [['select','نوع'],['number','تعداد'],['date','روز'],['text','شرح']]){
    await design.getByText('＋ فیلد فرم',{exact:true}).click();
    const question=design.getByPlaceholder('عنوان فیلد').last();
    await question.fill(label);
    const line=question.locator('..');
    await line.getByLabel('نوع پرسش',{exact:true}).selectOption(type);
    if(type==='select'){
      const options=line.locator('textarea');
      for(const invalid of ['الف','الف\nالف','الف\n ب']){
        await options.fill(invalid);
        assert.ok(await save.isDisabled());
      }
      await options.fill('الف\nب');
      assert.ok(await save.isEnabled());
    }
    if(type==='text')await line.locator('input[type=checkbox]').uncheck();
  }
  const condition=design.locator('select:has(option:text-is("بدون شرط پاسخ"))');
  await condition.first().selectOption('1');
  assert.ok(await save.isDisabled());
  await condition.first().selectOption('');
  for(const [op,index] of [['eq','0'],['gte','1'],['lt','1']]){
    await design.getByText('＋ مرحله',{exact:true}).click();
    await design.getByPlaceholder('نام مرحله').last().fill(op);
    await condition.last().selectOption(index);
    if(op==='eq')await design.locator('select:has(option:text-is("برابر با…"))').selectOption({label:'الف'});
    else{
      const selector=design.locator('select:has(option[value=gte])').last();
      await selector.selectOption(op);
      await selector.locator('..').locator('input').fill('10');
    }
  }
  await design.getByLabel('انتقال پرسش به بالا').nth(1).click();
  assert.deepEqual(await condition.evaluateAll(els=>els.map(el=>el.value)),['','1','0','0']);
  await admin.setViewportSize({width:360,height:800});
  const fits=async locator=>assert.ok(await locator.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'horizontal overflow '+await locator.evaluate(el=>[el.scrollWidth,el.clientWidth]));
  await fits(design);
  const posted=admin.waitForResponse(r=>r.url().endsWith('/flows/forms')&&r.request().method()==='POST');
  await save.click();
  assert.equal((await posted).status(),204);
  await design.waitFor({state:'hidden'});
  console.log('conditional template and question reordering passed');
  await admin.close();
  for(const name of ['expertA','managerA']){
    const p=await login(name);
    await p.setViewportSize({width:360,height:800});
    for(const [i,n] of [9,10,11].entries()){
      await p.getByText('＋ ثبت جدید',{exact:true}).click();
      const f=p.locator('form:has([name=answer0])');
      await f.locator('summary').click();
      await fits(f);
      const title='QA '+name+' '+n;
      for(const [key,value] of Object.entries({title,body:'QA body',party:'QA party',answer0:String(n),answer2:'2026-03-20'}))
        await f.locator('[name='+key+']').fill(value);
      assert.ok(await f.evaluate(el=>!el.checkValidity()));
      await f.locator('[name=answer1]').selectOption({index:i===1?2:1});
      for(const key of ['priority','classification'])await f.locator('[name='+key+']').selectOption({index:i});
      if(i===1)await f.locator('[name=answer3]').fill('شرح');
      assert.ok(await f.evaluate(el=>el.checkValidity()));
      const sent=p.waitForResponse(r=>r.url().endsWith('/flows')&&r.request().method()==='POST');
      await f.getByText('ثبت و ارسال',{exact:true}).click();
      assert.equal((await sent).status(),201);
      await f.waitFor({state:'hidden'});
      const data=await (await p.request.get(base+'/api/flows')).json();
      const record=data.cases.find(c=>c.title===title);
      assert.deepEqual(record.steps.slice(1).map(s=>s.label),[...(i===1?[]:['eq']),n<10?'lt':'gte']);
      assert.equal(record.registry.classification,['عادی','محرمانه','خیلی محرمانه'][i]);
    }
    console.log(name,'conditional routing passed');
    await p.close();
  }
  const lead=await login('leadA');
  const get=async p=>(await (await p.request.get(base+'/api/flows')).json()).cases;
  const task=(await get(lead)).find(t=>t.author==='expertA'&&t.delegates?.includes('managerA'));
  assert.ok(task);
  const delegated=await lead.request.post(base+'/api/flows/'+task.id,{headers:{'X-Samanyar':'projects','X-Account':'leadA'},data:{version:task.version,action:'delegate',person:'managerA',note:'QA'}});
  assert.equal(delegated.status(),204);
  const manager=await login('managerA');
  const next=(await get(manager)).find(t=>t.id===task.id);
  assert.ok(next.actionable);assert.equal(next.due,task.due);
  assert.equal(next.delegates.length,0);
  console.log('single stage delegation passed');
  const reader=await login('viewerA');
  await reader.locator('main').waitFor();
  assert.equal(await reader.getByText('＋ ثبت جدید',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
});
