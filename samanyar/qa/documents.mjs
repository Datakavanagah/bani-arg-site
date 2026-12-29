import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';

await fixture(4543,'/documents',async({login,errors,base})=>{
  const p=await login('ceoA');
  await p.setViewportSize({width:360,height:800});
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  for(const [kind,title] of [['＋ پوشه','QA-folder'],['＋ زیرپوشه','QA-child']]){
    await button(kind).click();
    await p.getByPlaceholder('نام پوشه').fill(title);
    await button('ذخیره پوشه').click();
    await button(title).click();
  }
  await button('ویرایش و انتقال').click();
  assert.equal(await p.getByLabel('پوشه مادر').locator('option').count(),2);
  await p.locator('form:has([name=parent])').getByText('انصراف').click();
  for(let i=0;i<3;i++){
    const title='QA-file-'+i;
    await button('بارگذاری سند').click();
    const f=p.locator('[role=dialog] form');
    await f.getByText(/QA-child/).waitFor();
    await f.getByLabel('عنوان سند').fill(title);
    await f.locator('select').last().selectOption({index:i});
    const upload=buffer=>f.locator('input[type=file]').setInputFiles({name:title+'.txt',mimeType:'text/plain',buffer});
    if(i===0){
      await upload(Buffer.alloc(0));
      await button('ثبت سند').click();
      await f.getByRole('alert').waitFor();
    }
    await upload(Buffer.from('متن آزمون '+i));
    if(i===2)await f.locator('[name=managed]').check();
    const posted=p.waitForResponse(r=>r.url().endsWith('/documents')&&r.request().method()==='POST');
    await button('ثبت سند').click();
    assert.equal((await posted).status(),204);
    await f.waitFor({state:'hidden'});
    await p.getByRole('heading',{name:title,exact:true}).waitFor();
  }
  await p.reload();
  await button('QA-child').click();
  await p.getByRole('heading',{name:'QA-file-0'}).waitFor();
  assert.equal(await p.locator('main h3').filter({hasText:'QA-file-'}).count(),3);
  const office=await (await p.request.get(base+'/api/office')).json();
  const id=office.folders.find(f=>f.name==='QA-child').id;
  assert.equal(office.documents.filter(d=>d.archive===id).length,3);
  await button('پیش‌نمایش و نسخه‌ها').click();
  await p.getByRole('dialog').waitFor();
  await p.keyboard.press('Escape');
  await p.getByRole('dialog').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('folder hierarchy, 3 classifications, draft, empty file, persistence and preview passed');
});
