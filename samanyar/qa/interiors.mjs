import {fixture} from './fixture.mjs'
import assert from 'node:assert/strict'
await fixture(4584,'/projects',async({login,base})=>{
 const w=await login('ceoA')
 for(const route of 'projects meetings supply hr organization users password documents reports connect profile settings guide'.split(' ')){
 await w.setViewportSize({width:1400,height:910})
 await w.goto(base+'/'+route)
 const main=w.locator('main[data-workspace]')
 await main.waitFor()
 await w.waitForTimeout(330)
 console.log(route,await main.evaluate(m=>[...m.querySelectorAll('h1,h2,h3,summary,button')].filter(e=>e.offsetWidth).slice(0,14).map(e=>e.textContent.trim().slice(0,24)).join('|')))
 if(process.env.UI_CAPTURE)await w.screenshot({path:process.env.UI_CAPTURE+'/'+route+'.png'})
 await w.setViewportSize({width:375,height:790})
 await w.waitForTimeout(100)
 assert.ok(await w.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route)
 if(['projects','documents','meetings','supply'].includes(route)){
   const action=main.locator('.work-empty button').first()
   await action.click()
   if(route==='supply')await main.locator('.inside-tabs button[aria-pressed=true]').filter({hasText:'اطلاعات پایه'}).waitFor()
   else await w.getByText(({projects:'تعریف پروژه جدید سازمانی',documents:'بارگذاری سند جدید در مخزن',meetings:'جلسه جدید'})[route],{exact:true}).first().waitFor()
   await w.goto(base+'/'+route)
   await main.waitFor()
 }
 if(route==='projects'){
   await main.getByPlaceholder('نام، شناسه یا محل پروژه').fill('آزمون فیلتر')
   await main.getByText('پاک کردن',{exact:true}).first().click()
   assert.equal(await main.getByPlaceholder('نام، شناسه یا محل پروژه').inputValue(),'')
 }
 const metric=async name=>main.locator('.metric-item').filter({hasText:name}).first().click()
 const selected=async label=>main.locator('.inside-tabs button[aria-pressed=true]').filter({hasText:label}).first().waitFor()
 if(route==='meetings'){await metric('جلسات امروز');await selected('امروز')}
 if(route==='supply'){await metric('موجودی مصرفی');await selected('موجودی');await metric('ارزش دفتری');await selected('اموال')}
 if(route==='hr'){await metric('سوابق کارکرد');await selected('سوابق')}
 if(route==='users'){await main.getByLabel('وضعیت حساب').selectOption('inactive');assert.equal(await main.locator('.member-state').filter({hasText:/^فعال$/}).count(),0)}
 if(route==='documents'){await metric('در انتظار امضای شما');await selected('منتظر امضای من')}
 if(route==='connect'){await metric('خوانده‌نشده');assert.ok(await main.getByLabel('فقط پیام‌های خوانده‌نشده').isChecked())}
 if(route==='guide'){await main.getByLabel('جست‌وجو در راهنمای بخش‌ها').fill('پروژه');assert.ok(await main.locator('article').count()>0)}
 
 }
})
