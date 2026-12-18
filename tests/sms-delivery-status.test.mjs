import test from 'node:test';
import assert from 'node:assert/strict';
import {receiveDeliveryStatus,smsDeliveryRoute} from '../dist/server/sms-delivery.js';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {readSmsDeliveryResponse} from '../dist/client/shahrak/admin/sms-delivery-response.js';
const env={SMS_DELIVERY_STATUS_API_URL:'https://console.melipayamak.com/api/receive/status/testonly'};

test('delivery UI distinguishes session, deployment, HTML and invalid JSON without showing raw responses',async()=>{
 for(const [response,pattern] of [
 [new Response('<html>private</html>',{status:401}),/نشست مدیریت/],
 [new Response('private',{status:403}),/دسترسی/],
 [new Response('private',{status:404}),/دیپلوی/],
 [new Response('<html>private</html>',{status:502,headers:{'content-type':'text/html'}}),/JSON.*502/],
 [new Response('{private',{headers:{'content-type':'application/json'}}),/ناقص یا نامعتبر/],
 [Response.json(null),/ساختار/],
 [Response.json({ok:true,data:{},configured:true}),/فهرست/]
 ])await assert.rejects(readSmsDeliveryResponse(response,{list:true}),e=>pattern.test(e.message)&&!e.message.includes('private'));
});

test('delivery UI explains configuration, schema and provider failures and accepts a valid empty list',async()=>{
 for(const [code,pattern] of [['delivery_not_configured',/SMS_DELIVERY_STATUS_API_URL/],['delivery_schema_required',/0022/],['delivery_storage_unavailable',/دیتابیس/],['delivery_unavailable',/ملی‌پیامک/],['invalid_receipt',/رسید/],['too_many_attempts',/زیاد/]])await assert.rejects(readSmsDeliveryResponse(Response.json({ok:false,error:code},{status:503})),pattern);
 const data={ok:true,data:[],configured:false};assert.deepEqual(await readSmsDeliveryResponse(Response.json(data),{list:true}),data);
 await assert.rejects(readSmsDeliveryResponse(Response.json({ok:true,data:[null],configured:true}),{list:true}),/فهرست/);
});

test('delivery list classifies missing migrations separately from storage outage without leaking database errors',async()=>{
 const url=new URL('https://example.test/api/fukatis/admin/sms-delivery');
 for(const [message,expected] of [['no such column: o.delivery_status private','delivery_schema_required'],['disk failure private','delivery_storage_unavailable']]){
 const response=await smsDeliveryRoute(new Request(url),{DB:{prepare(){throw Error(message);}}},url,{json:(d,status)=>Response.json(d,{status})});
 assert.equal(response.status,503);assert.deepEqual(await response.json(),{ok:false,error:expected});
 }
});

test('delivery POST distinguishes database write failure from provider failure and rate limit prevents lookup',async()=>{
 const url=new URL('https://example.test/api/fukatis/admin/sms-delivery');let calls=0;
 const h={json:(d,status=200)=>Response.json(d,{status}),bodyJson:r=>r.json(),consumeRateLimit:async()=>true,fetcher:async()=>{calls++;return Response.json({results:['ارسال شده'],resultsAsCode:[-1],status:''});}};
 const DB={prepare(query){return {bind(){return this;},first(){return {provider_reference:'123'};},run(){throw Error('private disk failure');}};}};
 const post=()=>new Request(url,{method:'POST',body:JSON.stringify({kind:'readiness',id:'1'})});
 const response=await smsDeliveryRoute(post(),{...env,DB},url,h);
 assert.equal(response.status,503);assert.deepEqual(await response.json(),{ok:false,error:'delivery_storage_unavailable'});assert.equal(calls,1);
 const blocked=await smsDeliveryRoute(post(),{...env,DB},url,{...h,consumeRateLimit:async()=>false});assert.equal(blocked.status,429);assert.equal(calls,1);
 const brokenRead=await smsDeliveryRoute(post(),{...env,DB:{prepare(){throw Error('no such column: provider_reference private');}}},url,h);
 assert.equal(brokenRead.status,503);assert.deepEqual(await brokenRead.json(),{ok:false,error:'delivery_schema_required'});assert.equal(calls,1);
});
test('delivery lookup sends stored receipt as recIds and preserves provider text/code without claiming handset delivery',async()=>{
 let request;const result=await receiveDeliveryStatus(env,'3741437414',{fetcher:async(url,options)=>{request=options;return Response.json({results:['ارسال شده'],resultsAsCode:[-1],status:''});}});assert.deepEqual(JSON.parse(request.body),{recIds:[3741437414]});assert.equal(request.method,'POST');assert.equal(request.redirect,'error');assert.deepEqual(result,{text:'ارسال شده',code:-1});
});
test('delivery lookup rejects invalid endpoints and unsafe receipt precision before contacting provider',async()=>{
 let calls=0;const options={fetcher:async()=>{calls++;}};await assert.rejects(receiveDeliveryStatus({},'123',options),/delivery_not_configured/);await assert.rejects(receiveDeliveryStatus({...env,SMS_DELIVERY_STATUS_API_URL:env.SMS_DELIVERY_STATUS_API_URL.replace('https:','http:')},'123',options),/delivery_not_configured/);await assert.rejects(receiveDeliveryStatus(env,'9007199254740993',options),/invalid_receipt/);assert.equal(calls,0);
});
test('delivery lookup rejects HTML, provider error and mismatched arrays without returning raw content',async()=>{
 for(const body of [new Response('<html>private</html>'),Response.json({status:'error',results:['x'],resultsAsCode:[200]}),Response.json({results:['x'],resultsAsCode:[]})])await assert.rejects(receiveDeliveryStatus(env,'123',{fetcher:async()=>body}),/delivery_unavailable/);
});

test('delivery route uses saved receipt, persists status only, and keeps previous result on provider failure',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec("CREATE TABLE readiness_sms_outbox(registration_id INTEGER,state TEXT,provider_reference TEXT,created_at TEXT); CREATE TABLE document_sms_outbox(review_event_id TEXT,registration_id INTEGER,state TEXT,provider_reference TEXT,created_at TEXT); CREATE TABLE fukatis_registrations(id INTEGER,username TEXT); INSERT INTO fukatis_registrations VALUES(1,'sample'); INSERT INTO readiness_sms_outbox VALUES(1,'sent','3741437414',CURRENT_TIMESTAMP);");
 sql.exec(await readFile(new URL('../drizzle/0022_sms_delivery_status.sql',import.meta.url),'utf8'));
 const DB={prepare(query){let args=[];return {bind(...values){args=values;return this;},first(){return sql.prepare(query).get(...args);},all(){return {results:sql.prepare(query).all(...args)};},run(){return sql.prepare(query).run(...args);}};}};
 let calls=0,fail=false;
 const h={json:(data,status=200)=>Response.json(data,{status}),bodyJson:r=>r.json(),consumeRateLimit:async()=>true,fetcher:async(url,options)=>{calls++;assert.deepEqual(JSON.parse(options.body),{recIds:[3741437414]});return fail?new Response('<html>private error</html>'):Response.json({results:['ارسال شده'],resultsAsCode:[-1],status:''});}};
 const url=new URL('https://example.test/api/fukatis/admin/sms-delivery');
 const post=body=>smsDeliveryRoute(new Request(url,{method:'POST',body:JSON.stringify(body)}),{...env,DB},url,h);
 assert.equal((await post({kind:'readiness',id:'1',recIds:[999]})).status,200);
 const saved=sql.prepare('SELECT * FROM readiness_sms_outbox').get();assert.equal(saved.delivery_status,'ارسال شده');assert.equal(saved.delivery_code,-1);assert.equal(saved.state,'sent');assert.ok(saved.delivery_checked_at);
 fail=true;assert.equal((await post({kind:'readiness',id:'1'})).status,503);assert.deepEqual(sql.prepare('SELECT * FROM readiness_sms_outbox').get(),saved);
 assert.equal((await post({kind:'readiness',id:'2'})).status,409);assert.equal((await post(null)).status,422);assert.equal((await post({kind:'arbitrary_table',id:'1'})).status,422);assert.equal(calls,2);
 const list=await (await smsDeliveryRoute(new Request(url),{...env,DB},url,h)).json();assert.equal(list.data.length,1);assert.equal(list.configured,true);assert.equal(list.data[0].username,'sample');assert.ok(!JSON.stringify(list).includes('testonly'));
 }finally{sql.close();}
});
