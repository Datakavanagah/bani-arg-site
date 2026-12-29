import {fixture} from './fixture.mjs';
import assert from 'node:assert/strict';
await fixture(4552,'/desk',async({login,base})=>{
 const w=await login('expertA'),a=await login('ceoA');
 await w.setViewportSize({width:360,height:800});
 const dock=w.getByRole('navigation',{name:'دسترسی موبایل'});
 await dock.getByText('دستگاه').click();
 await w.getByText('نصب روی گوشی').click();
 await w.getByRole('dialog',{name:'تنظیمات دستگاه'}).getByText('بستن').click();
 await w.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 const r=await a.request.post(base+'/api/notices',{headers:{'X-Samanyar':'projects','X-Account':'ceoA'},data:{action:'publish',node:'',days:1,body:'تست موبایل'}});
 assert.ok(r.ok());
 await w.getByText('اعلان تازه دارید',{exact:true}).waitFor({timeout:4500});
 await w.getByRole('button',{name:'مرکز اعلان‌ها'}).click();
 await w.getByText('تست موبایل').first().waitFor();
 await w.keyboard.press('Escape');
 for(const label of ['کارتابل','جلسات','ارتباطات','میز کار']){
  await dock.getByText(label).click();
  await w.waitForTimeout(330);
  assert.equal(await w.evaluate(()=>document.documentElement.scrollWidth),360,label);
 }
 await a.setViewportSize({width:360,height:800});
 for(const route of ['ceo','projects','organization','documents','users','password']){
  await a.goto(base+'/'+route,{waitUntil:'domcontentloaded'});
  await a.locator('.mobile-dock').waitFor();
  await a.waitForTimeout(280);
  assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth),360,route);
 }
 await w.context().setOffline(true);
 await w.getByText('تلاش مجدد',{exact:true}).waitFor();
 await w.goto(base+'/connect',{waitUntil:'domcontentloaded'});

 await w.getByText('ارتباط با سازمان قطع است').waitFor();
 await w.context().setOffline(false);
 await dock.waitFor();
 console.log('reconnected');
});
