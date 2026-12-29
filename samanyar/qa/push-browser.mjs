import {fixture} from './fixture.mjs'
import assert from 'node:assert/strict'
await fixture(4581,'/settings',async({login,base})=>{
 const w=await login('expertA'),ctx=w.context()
 await ctx.grantPermissions(['notifications'],{origin:base})
 await w.getByText('اعلان پس‌زمینه',{exact:true}).waitFor()
 await w.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 const monitor=w
 const tools=await ctx.newCDPSession(monitor)
 let id
 tools.on('ServiceWorker.workerRegistrationUpdated',({registrations})=>{
  for(const r of registrations)if(r.scopeURL===base+'/')id=r.registrationId
 })
 await tools.send('ServiceWorker.enable')
 await w.waitForTimeout(500)
 assert.ok(id)
 await w.goto('about:blank')
 assert.ok(ctx.pages().every(p=>!p.url().startsWith(base)))
 await tools.send('ServiceWorker.deliverPushMessage',{origin:base,registrationId:id,data:'test'})
 await monitor.waitForTimeout(900)
 await monitor.goto(base+'/settings')
 const list=await monitor.evaluate(async()=> (await (await navigator.serviceWorker.ready).getNotifications()).map(n=>n.title))
 assert.ok(list.includes('سامان‌یار'))
 console.log('Chrome service worker showed simulated push with all app tabs closed')
})
