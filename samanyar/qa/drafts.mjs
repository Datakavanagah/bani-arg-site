import {fixture} from './fixture.mjs'
import assert from 'node:assert/strict'
import {unzipSync,strFromU8} from 'fflate'
import {readFile} from 'node:fs/promises'
await fixture(4568,'/password',async({login})=>{
 const w=await login('ceoA')
 await w.setViewportSize({width:1400,height:950})
 await w.getByText('دستیار هوشمند',{exact:true}).filter({visible:true}).first().click()
 const input=w.getByPlaceholder(/سؤال مدیریتی/)
 const send=async q=>{await input.fill(q);await input.press('Enter')}
 await send('سلام ده تا سند برام بساز')
 assert.equal(await w.getByLabel('تعداد پیش‌نویس').inputValue(),'10')
 await w.getByLabel('نوع سند').selectOption('گزارش')
 await w.getByPlaceholder('موضوع سند').fill('کارگاه')
 await w.getByText('ویرایش پیش‌نویس‌ها').click()
 await w.getByLabel('انتخاب نسخه').selectOption('9')
 await w.getByLabel('متن پیش‌نویس').fill('نسخه آخر')
 const download=w.waitForEvent('download')
 await w.getByText('دانلود همه در ZIP').click()
 const files=unzipSync(await readFile(await (await download).path()))
 assert.equal(Object.keys(files).length,10)
 assert.match(strFromU8(files['draft-10.txt']),/نسخه آخر/)
 await send('نامه رسمی برام درست کن میخوام برای شرکت داده کاوان آگاه')
 assert.equal(await w.getByPlaceholder('گیرنده یا مخاطب').inputValue(),'شرکت داده کاوان آگاه')
 await w.getByText(/مدیریت محترم شرکت داده کاوان آگاه/).waitFor()
 assert.equal(await w.getByText(/موردی پیدا نشد/).count(),0)
 console.log('drafts OK')
})
