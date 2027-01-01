import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {demo} from './demo.mjs';

test('cloud chat requires organization opt-in, explicit send, restricted context and quota',async t=>{
 const requests=[];
 const ai={account:'a'.repeat(32),token:'test',send:async(_,options)=>{
  requests.push(JSON.parse(options.body));
  return requests.length===3?new Response('',{status:403}):Response.json({result:{response:'پاسخ نمونه'}});
 }};
 const {server,passwords}=demo(':memory:',{ai});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>server.close());
 const cookies={};
 async function send(actor,path,body,code=200){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
   method:body?'POST':'GET',headers:{'x-account':actor,cookie:cookies[actor]||'','content-type':'application/json','x-samanyar':'projects'},body:JSON.stringify(body)});
  assert.equal(r.status,code,actor+' '+path);
  if(path==='login')cookies[actor]=r.headers.get('set-cookie').split(';')[0];
  return r.headers.get('content-type')?.includes('json')?r.json():r.text();
 }
 const a='ceoA',b='expertA',c='leadA';
 for(const username of [a,b,c])await send(username,'login',{username,password:passwords[username]},204);

 const call=(user,body,code)=>send(user,'copilot',body,code);
 const allow={action:'chat-policy',enabled:true};
 const ask={action:'chat',confirm:true,question:'نامه بنویس'};
 await call(a,{action:'policy',cap:3});
 await call(b,ask,403);
 await call(b,allow,403);
 assert.equal((await call(a,allow)).chatEnabled,true);
 await call(b,{...ask,confirm:false},403);
 await call(b,{...ask,question:' '},400);
 await call(b,{...ask,turns:[{role:'system',content:'bad'}]},400);
 assert.equal(requests.length,0);
 const first=await call(b,ask);
 assert.equal(first.reply,'پاسخ نمونه');
 const second=await call(b,{...ask,question:'کوتاه‌تر',turns:[{question:ask.question,reply:first.reply}]});
 assert.equal(second.used,2);
 assert.deepEqual(requests[1].messages.slice(1),[{role:'user',content:ask.question},{role:'assistant',content:first.reply},{role:'user',content:'کوتاه‌تر'}]);
 assert.deepEqual((await call(b)).history,[]);
 await call(b,ask,424);
 await call(b,ask,429);
 assert.equal(requests.length,3);
 await call(a,{...allow,enabled:false});
 await call(b,ask,403);
});
