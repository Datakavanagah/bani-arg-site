import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../dist/server/index.js',import.meta.url),'utf8');
const sendSmsSource=source.slice(source.indexOf('async function sendSms('),source.indexOf('async function issueChallenge('));
function setup(config,payload,status=200){
  const rows=[];const requests=[];
  const env={DB:{prepare:()=>({bind:(...args)=>({run:async()=>{rows.push(args);}})})}};
  const send=vm.runInNewContext(sendSmsSource+';sendSms',{smsConfiguration:async()=>config,fetch:async(url,options)=>{requests.push({url,options});return new Response(JSON.stringify(payload),{status,headers:{'content-type':'application/json'}});},cleanText:value=>String(value)});
  return{rows,requests,send:()=>send(env,'09120000000','test','registration','123456')};
}
test('MeliPayamak provider OTP is returned for challenge creation but never stored in delivery log',async()=>{
  const state=setup({apiUrl:'https://example.invalid/otp/test',provider:'melipayamak',melipayamak:true},{code:'3741437414'});
  const result=await state.send();assert.equal(result.verificationCode,'3741437414');assert.equal(state.rows[0][4],'');assert.equal(state.rows[0][3],'sent');assert.equal(JSON.stringify(state.rows).includes('3741437414'),false);assert.equal(JSON.parse(state.requests[0].options.body).to,'09120000000');
});
test('rejected provider response stays failed without logging an OTP',async()=>{
  const state=setup({apiUrl:'https://example.invalid/otp/test',provider:'melipayamak',melipayamak:true},{code:'3741437414'},403);
  await assert.rejects(state.send(),{message:'sms_delivery_failed'});assert.equal(state.rows[0][3],'failed');assert.equal(state.rows[0][4],'');
});
test('sms.ir delivery references remain available without storing verification code',async()=>{
  const state=setup({apiUrl:'https://example.invalid/verify',provider:'sms.ir',smsIr:true,apiKey:'test-only',sender:'100000',parameterName:'CODE'},{status:1,data:{messageId:987654}});
  const result=await state.send();assert.equal(result.verificationCode,'123456');assert.equal(state.rows[0][4],'987654');assert.equal(JSON.stringify(state.rows).includes('123456'),false);
});
