import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';

await fixture(4542,'/hr',async({login,errors,base})=>{
  const admin=await login('ceoA');
  const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
  const field=(f,k)=>f.locator('[name='+k+']');
  async function submit(f,endpoint){
    assert.deepEqual(await f.evaluate(el=>[...el.querySelectorAll(':invalid')].map(e=>[e.name,e.validationMessage])),[]);
    const done=f.page().waitForResponse(r=>r.url().endsWith('/'+endpoint)&&r.request().method()==='POST');
    await f.evaluate(el=>el.requestSubmit());
    assert.equal((await done).status(),204,endpoint);
  }
  async function fill(f,values){
    for(const [k,v] of Object.entries(values))await field(f,k).fill(v);
  }
  await admin.setViewportSize({width:360,height:800});
  await admin.getByLabel('انتخاب پرسنل',{exact:true}).selectOption('expertA');
  const profile=admin.locator('form:has([name=contract])');
  await fill(profile,{code:'کد نمونه',start:'2025-01-01',contract:'QA'});
  assert.ok(await field(profile,'code').evaluate(el=>el.validity.patternMismatch));
  await field(profile,'code').fill('QA-01');
  await submit(profile,'hr');
  await button(admin,'قراردادها و احکام').click();
  await admin.getByText('ثبت سند پرسنلی',{exact:true}).click();
  const doc=admin.locator('form:has([name=serial])');
  for(const [kind,keys] of Object.entries({
    order:'start base',service:'ref wage days yearDays paid',eid:'ref wage days yearDays paid minimum',
    exit:'ref end wage days yearDays paid leave debt',travel:'ref mission daily transport hotel advance',contract:'start end base'
  })){
    await admin.getByLabel('نوع سند پرسنلی').selectOption(kind);
    assert.deepEqual(await doc.evaluate(f=>Array.from(f.elements,e=>e.name).filter(Boolean).sort()),['serial','note',...keys.split(' ')].sort());
    if(keys.includes('yearDays')){
      await field(doc,'yearDays').fill('364');
      assert.ok(await field(doc,'yearDays').evaluate(el=>el.validity.rangeUnderflow));
    }
  }
  await fill(doc,{serial:'QA-C',start:'2025-02-01',end:'2025-01-31',base:'1000000',note:'QA'});
  assert.ok(await field(doc,'end').evaluate(el=>el.validity.rangeUnderflow));
  await field(doc,'end').fill('2027-01-01');
  await submit(doc,'employment');
  console.log('profile, six employment forms and contract passed');
  await button(admin,'رشد و عملکرد').click();
  await admin.locator('summary').filter({hasText:'عملکرد، پاداش'}).click();
  const talent=admin.locator('form:has([name=ref]):has([name=title])');
  for(const label of ['ارزیابی عملکرد','آموزش','استخدام']){
    await button(admin,label).click();
    await admin.getByText('ثبت '+label,{exact:true}).click();
    await fill(talent,{title:'QA '+label,ref:'1405/01'});
    if(label==='ارزیابی عملکرد'){
      await talent.getByText('＋ شاخص').click();
      await fill(talent,{label0:'QA',weight0:'40',target0:'10',actual0:'9',label1:'QA2',weight1:'61',target1:'5',actual1:'3',cap:'1000'});
      assert.ok(await talent.getByText('ثبت',{exact:true}).isDisabled());
      await field(talent,'weight1').fill('60');
      assert.ok(await talent.getByText('ثبت',{exact:true}).isEnabled());
      await talent.getByText('＋ شاخص').click();
      await field(talent,'weight2').fill('1');
      await talent.getByText('حذف آخرین').click();
      assert.ok(await talent.getByText('ثبت',{exact:true}).isEnabled());
    }else if(label==='آموزش'){
      await fill(talent,{provider:'QA',hours:'1001'});
      assert.ok(await field(talent,'hours').evaluate(el=>el.validity.rangeOverflow));
      await field(talent,'hours').fill('10');
    }else await field(talent,'candidate').fill('QA');
    if(label!=='استخدام')assert.equal(await field(talent,'member').inputValue(),'expertA');
    await submit(talent,'talent');
    await admin.waitForFunction(()=>!document.querySelector('form [name=title]')?.value);
  }
  console.log('review, training, recruitment passed');
  await admin.close();
  const worker=await login('expertA');
  await button(worker,'ثبت کارکرد و درخواست').click();
  const request=worker.locator('form:visible:has([name=start])');
  for(const kind of ['1','2','3','4','0']){
    await worker.getByLabel('نوع کارکرد').selectOption(kind);
    await field(request,'start').fill('2025-03-01');
    if(['1','2','3'].includes(kind)){
      await field(request,'end').fill('2025-02-28');
      assert.ok(await field(request,'end').evaluate(el=>el.validity.rangeUnderflow));
    }else{
      assert.equal(await field(request,'end').count(),0);
      await fill(request,{entry:'08:00',exit:'16:00',note:'QA'});
    }
  }
  await submit(request,'hr');
  assert.deepEqual(errors,[]);
  console.log('employee attendance, leaves and mission fields passed');
});
