import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
const sent=[];
const deliver=async data=>{sent.push(data);return {receipt:'test-'+sent.length}};
const bridge={email:deliver,sms:deliver,webhook:deliver,accounting:deliver,attendance:async()=>({rows:[{code:'QA1',start:'2026-03-01',entry:'08:00',exit:'17:00'}]})};
await fixture(4547,'/connect',async({login,base})=>{
 const w=await login('expertA'),a=await login('ceoA');
 const call=async(p,user,path,data,status=204)=>{
  const response=await p.request.post(base+'/api/'+path,{headers:{'X-Samanyar':'projects','X-Account':user},data});
  assert.equal(response.status(),status,path+' '+data.action);
  if(status!==204)return response.json();
 };
 const admin=(data,status)=>call(a,'ceoA','connect',data,status);
 await w.setViewportSize({width:360,height:800});
 await w.getByLabel('گیرنده',{exact:true}).selectOption('leadA');
 const message=w.getByPlaceholder('متن پیام یا پیش‌نویس');
 await message.fill('internal QA');
 await w.getByText('ارسال داخلی',{exact:true}).click();
 await w.getByText('internal QA',{exact:true}).first().waitFor();
 const lead=await login('leadA');
 await lead.getByText('internal QA',{exact:true}).first().waitFor();
 await lead.getByText('علامت خوانده‌شده',{exact:true}).first().click();
 await lead.getByText(/خوانده شد/).first().waitFor();
 await w.context().setOffline(true);
 await w.getByText('آفلاین',{exact:true}).waitFor();
 await w.getByRole('checkbox').first().check();
 await message.fill('offline QA');
 await w.getByText('ذخیره پیش‌نویس',{exact:true}).click();
 await w.getByText(/در انتظار اتصال · offline QA/).waitFor();
 await w.context().setOffline(false);
 await w.getByText('offline QA',{exact:true}).waitFor();
 await call(w,'expertA','organization',{action:'contact',phone:'02100000000',email:'qa@example.invalid'});
 for(const channel of ['sms','email','webhook','accounting']){
  const {id}=await admin({action:'queue',channel,recipient:'expertA',body:'test'},201);
  await admin({action:'dispatch',id});
 }
 assert.equal(sent.length,4);assert.equal(sent[3].demo,true);assert.equal(sent[3].body,undefined);
 await call(a,'ceoA','hr',{action:'profile',member:'expertA',start:'2026-01-01',version:0,shift:480,contract:'QA',code:'QA1'});
 assert.equal((await admin({action:'pull'},200)).added,1);
 assert.equal((await admin({action:'pull'},200)).added,0);
 await w.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await w.context().setOffline(true);
 const res=await w.reload({waitUntil:'domcontentloaded'});
 assert.ok(res.fromServiceWorker());
 await w.getByText('ارتباط با سازمان قطع است',{exact:true}).waitFor();
 await w.context().setOffline(false);
 await w.getByPlaceholder('متن پیام یا پیش‌نویس').waitFor();
 console.log('messaging, offline draft, mock delivery and attendance passed');
},{bridge});
