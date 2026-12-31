import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {demo} from './demo.mjs';

test('personal drafts, ordered report, attachments, scribe and absent signatures',async t=>{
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
 const draft={kind:'report',rev:0,data:{title:'طرح',body:'گزارش'}};
 await send(a,'papers/draft',draft);
 await send(a,'papers/draft',draft,409);
 assert.equal((await send(b,'papers')).drafts.report,undefined);
 assert.deepEqual((await send(a,'papers')).drafts.report.data,draft.data);
 const report={...draft.data,header:'شرکت',footer:'امور',days:3,required:true,sequential:true,members:[b,c],filename:'1.txt',content:'YQ==',extra:[{filename:'2.txt',content:'Yg=='}],draftRev:1};
 await send(a,'papers',{...report,draftRev:0},409);
 await send(a,'papers',{...report,extra:Array(5).fill(report.extra[0])},400);
 const {id}=await send(a,'papers',report,201),path='papers/'+id;
 assert.equal((await send(a,'papers')).drafts.report,undefined);
 const sign=actor=>({action:'sign',reviewed:true,password:passwords[actor]});
 const notice=async actor=>(await send(actor,'notices')).items.some(n=>n.paper===id&&n.body.includes('امضای'));
 assert.ok(await notice(a));assert.ok(!await notice(b));
 await send(b,path,sign(b),409);
 for(const actor of [a,b,c]){
  assert.ok(await notice(actor));
  assert.equal((await send(actor,'papers/queue')).items[0].id,id);
  const detail=await send(actor,path,{action:'open'});
  assert.equal(detail.next,actor);assert.ok(detail.due>detail.at);
  assert.equal(await send(actor,path,{action:'file'}),'a');
  await send(actor,path,sign(actor),412);
  assert.equal(await send(actor,path,{action:'file',index:1}),'b');
  await send(actor,path,sign(actor),204);
  assert.ok(!await notice(actor));
 }
 await send(a,'documents',{title:'آزمون',filename:'1.txt',content:'YQ==',description:'',classification:'عادی',folder:'آیین‌نامه‌ها',managed:true,members:[b]},204);
 assert.equal((await send(b,'papers/queue')).documents.length,1);
 assert.equal((await send(c,'papers/queue')).documents.length,0);
 const {id:meeting}=await send(a,'agenda/meetings',{title:'گزارش',place:'دفتر',agenda:'هماهنگی',day:'2030-02-01',time:'10:00',participants:[b,c]},201);
 const minutes={meeting,absent:[c],...draft.data,header:'سازمان',footer:'واحد'};
 await send(b,'papers',minutes,403);
 await send(b,'papers/writer',{meeting,member:b},403);
 await send(a,'papers/writer',{meeting,member:b},204);
 assert.ok((await send(b,'papers')).meetings.some(m=>m.id===meeting));
 const item=await send(b,'papers',minutes,201);
 assert.ok((await send(c,'notices')).items.some(n=>n.paper===item.id&&n.body.includes('غیبت')));
 await send(a,'papers/writer',{meeting,member:''},204);
 await send(b,'papers',minutes,403);
});
