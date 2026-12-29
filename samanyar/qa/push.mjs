import {demo} from '../server/demo.mjs'
import assert from 'node:assert/strict'
import webpush from 'web-push'
import {once} from 'node:events'
const sent=[]
let expired=false
const {server,passwords,tickPush}=demo(':memory:',{empty:true,pushSender:async(sub,payload,opts)=>{
 const r=webpush.generateRequestDetails(sub,payload,opts)
 assert.equal(payload,null)
 assert.ok(r.headers.Authorization)
 sent.push(sub.endpoint)
 if(expired)throw Object.assign(Error(),{statusCode:410})
}})
server.listen(0,'127.0.0.1')
await once(server,'listening')
try{
 const base='http://127.0.0.1:'+server.address().port+'/api/'
 const user=async id=>{
  let cookie=''
  const post=async(path,data,status=204)=>{
   const res=await fetch(base+path,{method:'POST',headers:{cookie,'Content-Type':'application/json','X-Samanyar':'projects','X-Account':id},body:JSON.stringify(data)})
   assert.equal(res.status,status,path+' '+JSON.stringify(data.action))
   if(path==='login')cookie=res.headers.get('set-cookie').split(';')[0]
   if(status===200)return res.json()
  }
  await post('login',{username:id,password:passwords[id]})
  return post
 }
 const admin=await user('ceoA'),a=await user('expertA'),b=await user('ceoB')
 const ep='https://fcm.googleapis.com/fcm/send/'
 const device=(p,action,suffix,status)=>p('device-push',{action,endpoint:ep+suffix},status)
 const publish=()=>admin('notices',{action:'publish',node:'',days:1,body:'اعلان خصوصی آزمایشی'})
 await device(a,'on','a');await device(b,'on','b')
 await tickPush();assert.equal(sent.length,0)
 await publish();await tickPush();await tickPush()
 assert.deepEqual(sent,[ep+'a'])
 await device(a,'off','a');await publish();await tickPush();assert.equal(sent.length,1)
 await device(a,'on','a');await device(a,'test','a');assert.equal(sent.length,2)
 expired=true;await publish();await tickPush()
 assert.equal((await device(a,'status','a',200)).enabled,false)
 expired=false;await device(a,'on','a');await a('logout',{})
 await publish();await tickPush();assert.equal(sent.length,3)
 console.log('VAPID request, organization isolation, subscription, deduplication, unsubscribe, expiry and logout OK')
}finally{server.close();server.closeAllConnections()}
