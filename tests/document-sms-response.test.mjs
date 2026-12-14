import test from 'node:test';
import assert from 'node:assert/strict';
import {readDocumentSmsResponse} from '../dist/client/shahrak/admin/document-sms-response.js';
import {documentSmsIssues} from '../dist/server/document-sms.js';
test('document SMS panel rejects HTML gateway pages without exposing their content',async()=>{
 await assert.rejects(readDocumentSmsResponse(new Response('<!DOCTYPE html>private proxy response',{status:502,headers:{'content-type':'text/html'}})),e=>e.message.includes('HTTP 502')&&!e.message.includes('private proxy'));
 await assert.rejects(readDocumentSmsResponse(new Response('<!DOCTYPE html>',{headers:{'content-type':'text/html'}})),/JSON/);
});
test('document SMS panel handles expired access and malformed JSON explicitly',async()=>{
 await assert.rejects(readDocumentSmsResponse(new Response('<!DOCTYPE html>',{status:401,headers:{'content-type':'text/html'}})),/نشست مدیریت/);
 await assert.rejects(readDocumentSmsResponse(new Response('{',{headers:{'content-type':'application/json'}})),/ناقص یا نامعتبر/);
 await assert.rejects(readDocumentSmsResponse(Response.json([])),/ساختار/);
});
test('document SMS panel accepts a valid API reply and reports throttling safely',async()=>{
 const payload={ok:true,data:[],configured:{approved:true,rejected:true}};assert.deepEqual(await readDocumentSmsResponse(Response.json(payload)),payload);
 await assert.rejects(readDocumentSmsResponse(Response.json({ok:false,error:'too_many_attempts'},{status:429})),/درخواست‌ها زیاد/);
});
test('SMS configuration diagnostics identify missing settings without leaking shared credentials',()=>{
 assert.deepEqual(documentSmsIssues({}),['disabled','shared_service_missing']);
 const env={SMS_DOCUMENTS_ENABLED:'true',SMS_DOCUMENTS_API_URL:'https://console.melipayamak.com/api/send/shared/privateToken'};
 assert.deepEqual(documentSmsIssues(env),[]);assert.deepEqual(documentSmsIssues({...env,SMS_DOCUMENTS_REJECTED_TEMPLATE_ID:'invalid'}),['rejected_template_invalid']);assert.ok(!JSON.stringify(documentSmsIssues(env)).includes('privateToken'));
});
