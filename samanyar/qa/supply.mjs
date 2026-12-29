import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';

await fixture(4541,'/supply',async({login,errors,base})=>{
  const admin=await login('ceoA');
  const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
  const field=(f,k)=>f.locator('[name='+k+']');
  async function submit(f,status){
    assert.ok(await f.evaluate(el=>el.checkValidity()));
    const done=f.page().waitForResponse(r=>r.url().endsWith('/supply')&&r.request().method()==='POST');
    await f.locator('button').last().click();
    const res=await done;
    assert.equal(res.status(),status);
    if(status===201)return (await res.json()).id;
  }
  await admin.setViewportSize({width:360,height:800});
  await button(admin,'اطلاعات پایه').click();
  const f=admin.locator('form:has([name=code])');
  for(const kind of ['warehouse','vendor','asset','stock','warehouse']){
    await f.locator('select').selectOption(kind);
    const code=kind+await admin.locator('main article').count()+Date.now();
    await field(f,'code').fill(code);
    await field(f,'name').fill(code);
    assert.equal(await field(f,'life').count(),Number(kind==='asset'));
    assert.equal(await field(f,'minimum').count(),Number(kind==='stock'));
    if(kind==='asset'){
      await field(f,'life').fill('1201');
      assert.ok(await f.evaluate(el=>!el.checkValidity()));
      await field(f,'life').fill('12');
    }
    await submit(f,204);
    await admin.waitForFunction(()=>!document.querySelector('[name=code]')?.value);
  }
  console.log('catalog passed');
  const worker=await login('expertA');
  await worker.setViewportSize({width:360,height:800});
  const lead=await login('leadA');
  const send=async(p,user,path,data)=>{
    const response=await p.request.post(base+'/api/'+path,{headers:{'X-Samanyar':'projects','X-Account':user},data});
    assert.equal(response.status(),204);
  };
  const catalog=(await (await admin.request.get(base+'/api/supply')).json()).catalog;
  const product=kind=>catalog.find(c=>c.kind===kind).id;
  for(const kind of ['stock','asset']){
    await button(worker,'＋ درخواست جدید').click();
    const order=worker.locator('form:has([name=item])');
    await field(order,'item').selectOption(product('asset'));
    assert.ok(await field(order,'tag').evaluate(el=>el.validity.valueMissing));
    assert.equal(await field(order,'qty').inputValue(),'1');
    assert.ok(!await field(order,'qty').isEditable());
    await field(order,'price').fill('11');
    assert.ok(await field(order,'price').evaluate(el=>el.validity.rangeUnderflow));
    await field(order,'tag').fill('asset-001');
    await field(order,'price').fill('120');
    if(kind==='stock'){
      await field(order,'item').selectOption(product('stock'));
      assert.equal(await field(order,'tag').count(),0);
      await field(order,'qty').fill('8');
    }
    for(const k of ['warehouse','vendor'])await field(order,k).selectOption(product(k));
    await field(order,'note').fill('QA '+kind);
    const id=await submit(order,201);
    await order.waitFor({state:'hidden'});
    await send(lead,'leadA','flows/'+id,{action:'approve',version:1,note:'ok'});
    await send(admin,'ceoA','flows/'+id,{action:'approve',version:2,note:'ok'});
    await send(admin,'ceoA','supply',{action:'execute',request:id,receipt:'QA-'+kind});
  }
  console.log('purchase, two approvals and receipts passed');
  await admin.reload();
  await button(admin,'＋ درخواست جدید').click();
  const operation=admin.locator('form:has([name=lot])');
  for(const type of ['issue','move','assign','depreciate','retire']){
    await admin.getByLabel('نوع درخواست',{exact:true}).selectOption(type);
    await field(operation,'lot').selectOption({index:1});
    for(const [key,expected] of Object.entries({qty:'issue',to:'move',owner:'assign',ref:'depreciate'}))
      assert.equal(await field(operation,key).count(),Number(type===expected));
    if(type==='issue'){
      await field(operation,'qty').fill('9');
      assert.ok(await field(operation,'qty').evaluate(el=>el.validity.rangeOverflow));
      await field(operation,'qty').fill('8');
    }
    if(type==='move')assert.equal(await field(operation,'to').locator('option').count(),2);
    if(type==='depreciate'){
      await field(operation,'ref').fill('1405/13');
      assert.ok(await field(operation,'ref').evaluate(el=>el.validity.patternMismatch));
    }
  }
  assert.deepEqual(errors,[]);
  console.log('five stock and asset operation forms passed');
});
