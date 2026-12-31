import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {demo} from './demo.mjs';

test('follow-up only reaches the current stage without changing the workflow',async t=>{
 const {server,passwords}=demo(':memory:');
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>server.close());
 const cookies={};
 async function send(actor,path,body,code=200){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
   method:body?'POST':'GET',headers:{cookie:cookies[actor]||'','content-type':'application/json','x-samanyar':'projects'},body:JSON.stringify(body)});
  assert.equal(r.status,code,actor+' '+path);
  if(path==='login')cookies[actor]=r.headers.get('set-cookie').split(';')[0];
  return r.headers.get('content-type')?.includes('json')?r.json():r.text();
 }
 const a='ceoA',b='expertA',c='leadA';
 for(const username of [a,b,c])await send(username,'login',{username,password:passwords[username]},204);
 const step=(target,label)=>({target,label,days:1,min:0});
 await send(a,'flows/forms',{name:'تجهیزات',category:'درخواست',enabled:true,fields:[],steps:[step('own','واحد'),step('ceo','مدیرعامل')]},204);
 const form=(await send(b,'flows')).forms[0];
 const {id}=await send(b,'flows',{form:form.id,version:1,title:'خرید',body:'شرح',party:'عملیات',value:0,answers:[],priority:'عادی'},201);
 const path='flows/'+id,remind=path+'/remind';
 const item=async()=> (await send(b,'flows')).cases.find(r=>r.id===id);
 const notices=async actor=>(await send(actor,'notices')).items.filter(n=>n.letter===id&&n.id.startsWith('follow-'));
 const before=await item();
 await send(a,remind,{version:1},404);
 await send(b,remind,{version:1},204);
 await send(b,remind,{version:1},409);
 const after=await item();
 assert.equal(after.version,before.version);
 assert.equal(after.due,before.due);
 assert.equal(after.reminder.next-after.reminder.sent,86400000);
 assert.equal((await notices(a)).length,0);
 const [notification]=await notices(c);
 assert.ok(notification.body.includes(before.number));
 await send(c,'notices',{action:'read',id:notification.id},204);
 assert.equal((await notices(c))[0].read,true);
 await send(c,path,{version:1,action:'approve',note:'تایید'},204);
 assert.equal((await notices(c)).length,0);
 assert.equal((await item()).reminder,null);
 await send(b,remind,{version:1},409);
 await send(b,remind,{version:2},204);
 assert.equal((await notices(a)).length,1);
 await send(a,path,{version:2,action:'return',note:'اصلاح'},204);
 assert.equal((await notices(a)).length,0);
 await send(b,remind,{version:3},409);
 await send(b,path,{version:3,action:'resubmit',body:'اصلاح شد',note:'اصلاح'},204);
 assert.equal((await item()).reminder,null);
});
