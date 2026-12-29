import {fixture} from './fixture.mjs'
import assert from 'node:assert/strict'
await fixture(4578,'/settings',async({login,base})=>{
 const w=await login('expertA'),a=await login('ceoA')
 for(const [p,width] of [[a,1380],[w,375]]){
  await p.setViewportSize({width,height:820})
  await p.getByText('وب‌اپ سامان‌یار',{exact:true}).waitFor()
  assert.equal(await p.getByLabel('راهنمای سریع این صفحه').count(),0)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(process.env.UI_CAPTURE)await p.screenshot({path:process.env.UI_CAPTURE+'/settings'+width+'.png'})
 }
 await w.getByRole('button',{name:'راهنمای نصب',exact:true}).click()
 await w.getByRole('button',{name:'آیفون و آیپد'}).click()
 await w.getByText(/Add to Home Screen/).waitFor()
 await w.evaluate(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{};e.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(e)})
 await w.getByRole('button',{name:'نصب سامان‌یار'}).click()
 await w.getByText('درخواست نصب پذیرفته شد.').waitFor()
 for(const body of ['آزمون نشست','آزمون خرید']){
 const r=await a.request.post(base+'/api/notices',{headers:{'X-Samanyar':'projects','X-Account':'ceoA'},data:{action:'publish',node:'',days:1,body}})
 assert.ok(r.ok())
 }
 const open=async()=>{await w.reload();await w.getByRole('button',{name:'مرکز اعلان‌ها'}).click()}
 await open()
 const panel=w.getByRole('dialog',{name:'مرکز اعلان‌ها'})
 await panel.getByText('آزمون خرید').waitFor()
 if(process.env.UI_CAPTURE)await w.screenshot({path:process.env.UI_CAPTURE+'/feed.png'})
 await panel.getByPlaceholder('جست‌وجو در اعلان‌ها').fill('نشست')
 assert.equal(await panel.getByText('آزمون خرید').count(),0)
 await panel.getByText('خوانده شد',{exact:true}).click()
 await panel.getByText('جدید',{exact:true}).waitFor({state:'hidden'})
 await open()
 await panel.getByLabel('فقط خوانده‌نشده‌ها').check()
 assert.equal(await panel.getByText('آزمون نشست').count(),0)
 await panel.getByText('خواندن همه').click()
 await panel.getByText('همه پیام‌ها خوانده شده‌اند.').waitFor()
 await w.keyboard.press('Escape')
 await panel.waitFor({state:'hidden'})
 console.log('settings, installation UI, notification filters and persistence OK')
})
