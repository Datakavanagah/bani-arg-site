import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {handleZibalPayments,reconcilePayment,zibalConfiguration,ensureConsultationInvoice,consultationPaid} from '../dist/server/zibal-payments.js';

const migrations=await Promise.all((await readdir(new URL('../drizzle/',import.meta.url))).filter(n=>/^\d+.*\.sql$/.test(n)).sort().map(n=>readFile(new URL('../drizzle/'+n,import.meta.url),'utf8')));
test('payment migration preserves existing accounts and payment history without retroactive consultation',()=>{
  const db=new DatabaseSync(':memory:');try{
    for(const migration of migrations.slice(0,-1))db.exec(migration.replaceAll('--> statement-breakpoint',''));
    db.exec("INSERT INTO fukatis_registrations(id,tracking_code,full_name,phone,username,password_hash,national_id,license_number,property_type,property_label,status) VALUES(10,'OLD','Legacy','09120000000','legacy','unused','0000000000','OLD','A','A','approved')");
    db.exec("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status,reference_id) VALUES(10,'manual',1230000,'legacy-authority','paid','legacy-ref')");
    db.exec(migrations.at(-1));assert.equal(db.prepare('SELECT consultation_required FROM fukatis_registrations WHERE id=10').get().consultation_required,0);
    assert.deepEqual({...db.prepare('SELECT amount_rial,reference_id,status FROM payment_transactions').get()},{amount_rial:1230000,reference_id:'legacy-ref',status:'paid'});
    assert.equal(db.prepare('SELECT COUNT(*) n FROM payment_invoices').get().n,0);
  }finally{db.close();}
});
async function fixture(t,{mode='live',required=1}={}){
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());sql.exec('PRAGMA foreign_keys=ON');for(const m of migrations)sql.exec(m.replaceAll('--> statement-breakpoint',''));
  function prepare(query){let args=[];const s={bind(...a){args=a;return s;},first(){return sql.prepare(query).get(...args)||null;},all(){return {results:sql.prepare(query).all(...args)};},run(){const r=sql.prepare(query).run(...args);return {meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};}};return s;}
  const DB={prepare,batch(statements){sql.exec('BEGIN IMMEDIATE');try{const results=statements.map(s=>s.run());sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
  sql.prepare("INSERT INTO fukatis_registrations(id,tracking_code,full_name,phone,username,password_hash,national_id,license_number,property_type,property_label,status,document_review_status,verified_at,signed_at,consultation_required) VALUES(1,'test','Test','09120000000','test-user','unused','0000000000','TEST','A','A','completed','pending',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,?)").run(required);
  const user=()=>sql.prepare('SELECT * FROM fukatis_registrations WHERE id=1').get();
  const env={DB,PAYMENT_PROVIDER:'zibal',PAYMENT_ENABLED:'true',PAYMENT_MODE:mode,ZIBAL_MERCHANT_ID:mode==='test'?'zibal':'test-only-merchant',PAYMENT_CALLBACK_URL:'https://example.test/api/fukatis/payment/callback',PAYMENT_MAX_AMOUNT_RIAL:'20000000',PAYMENT_REGISTRATION_PREPAY_TOMAN:'500000'};
  await ensureConsultationInvoice(DB,user());
  const calls=[];let fetcher=async(url,options)=>{calls.push({url,body:JSON.parse(options.body),options});return Response.json({result:100,trackId:123456});};
  const h={json:(d,status=200,headers={})=>Response.json(d,{status,headers}),bodyJson:r=>r.json(),currentFukatisUser:async()=>user(),consumeRateLimit:async()=>true,consumeNamedRateLimit:async()=>true,fetcher:(...a)=>fetcher(...a)};
  const route=async(path,body,options={})=>{const url=new URL('/api/fukatis/'+path,'https://example.test');const request=new Request(url,{method:body===undefined?'GET':'POST',...(body===undefined?{}:{body:JSON.stringify(body),headers:{'content-type':'application/json'}}),...options});return handleZibalPayments(request,env,url,h);};
  const invoice=()=>sql.prepare('SELECT * FROM payment_invoices LIMIT 1').get();
  const tx=()=>sql.prepare('SELECT * FROM payment_transactions ORDER BY id DESC LIMIT 1').get();
  const create=()=>route('payment/create',{invoice_id:invoice().id,amount:1,amount_rial:1});
  const paid=(overrides={})=>({result:100,status:1,amount:tx().amount_rial,orderId:tx().order_id,refNumber:987654,cardNumber:'never-store-this',...overrides});
  return {sql,DB,env,h,route,user,invoice,tx,create,calls,paid,setFetch(fn){fetcher=fn;},response(data){fetcher=async()=>Response.json(data);}};
}

test('Zibal fails closed for invalid mode, callback, merchant or ceiling',async t=>{
  const f=await fixture(t);assert.equal(zibalConfiguration(f.env).ready,true);
  for(const change of [{PAYMENT_ENABLED:'false'},{PAYMENT_MODE:''},{ZIBAL_MERCHANT_ID:'zibal'},{PAYMENT_MODE:'test'},{PAYMENT_CALLBACK_URL:'http://example.test/api/fukatis/payment/callback'},{PAYMENT_CALLBACK_URL:'https://example.test/api/fukatis/payment/callback?x=1'},{PAYMENT_MAX_AMOUNT_RIAL:'1.2'}])assert.equal(zibalConfiguration({...f.env,...change}).ready,false);
  f.env.PAYMENT_ENABLED='false';assert.equal((await f.create()).status,503);assert.equal(f.calls.length,0);
});
test('consultation is fixed-price, idempotent and only new signed registrations are billed',async t=>{
  const f=await fixture(t);await ensureConsultationInvoice(f.DB,f.user());assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM payment_invoices').get().n,1);assert.equal(f.invoice().amount_rial,10000000);
  assert.equal(await consultationPaid(f.DB,f.user()),false);
  f.sql.exec('UPDATE fukatis_registrations SET consultation_required=0; DELETE FROM payment_invoices');await ensureConsultationInvoice(f.DB,f.user());assert.equal(f.invoice(),undefined);assert.equal(await consultationPaid(f.DB,f.user()),true);
  f.sql.exec("UPDATE fukatis_registrations SET consultation_required=1,status='verified',signed_at=NULL");await ensureConsultationInvoice(f.DB,f.user());assert.equal(f.invoice(),undefined);
});
test('request uses stored Rial invoice, exact official endpoint and reuses an unresolved attempt',async t=>{
  const f=await fixture(t);assert.equal((await f.create()).status,201);const c=f.calls[0];assert.equal(c.url,'https://gateway.zibal.ir/v1/request');assert.deepEqual(c.body,{merchant:f.env.ZIBAL_MERCHANT_ID,amount:10000000,callbackUrl:f.env.PAYMENT_CALLBACK_URL,description:'خدمات مشاوره‌ای',orderId:f.tx().order_id});assert.equal(c.options.redirect,'error');
  const again=await (await f.create()).json();assert.equal(again.payment_url,'https://gateway.zibal.ir/start/123456');assert.equal(f.calls.length,1);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM payment_transactions').get().n,1);
  assert.ok(!JSON.stringify(f.tx()).includes(f.env.ZIBAL_MERCHANT_ID));
});
test('concurrent creates acquire one invoice lock and do not duplicate provider requests',async t=>{
  const f=await fixture(t);const responses=await Promise.all([f.create(),f.create()]);assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);assert.equal(f.calls.length,1);
});
test('invoice ownership, user auth and configured limit are enforced before sending',async t=>{
  const f=await fixture(t);assert.equal((await f.route('payment/create',{invoice_id:'another-user-invoice'})).status,404);f.env.PAYMENT_MAX_AMOUNT_RIAL='1000000';assert.equal((await f.create()).status,422);assert.equal(f.calls.length,0);
  f.env.PAYMENT_MAX_AMOUNT_RIAL='20000000';f.h.currentFukatisUser=async()=>({...f.user(),id:2});assert.equal((await f.create()).status,404);
  f.h.currentFukatisUser=async()=>null;assert.equal((await f.route('payment/summary')).status,401);
});
test('request failures never report success or settle an invoice',async t=>{
  for(const fn of [async()=>{throw Error('network');},async()=>new Response('bad json'),async()=>Response.json({result:102}),async()=>Response.json({result:100,trackId:0}),async()=>Response.json({result:100,trackId:123},{status:500})]){
    const f=await fixture(t);f.setFetch(fn);assert.equal((await f.create()).status,502);assert.equal(f.tx().status,'failed');assert.equal(f.invoice().status,'open');
  }
});
test('untrusted callback success flags cannot settle payment; amount and order must match',async t=>{
  const f=await fixture(t);await f.create();
  for(const data of [{result:202},f.paid({amount:1}),f.paid({orderId:'forged'}),f.paid({status:2}),f.paid({refNumber:0})]){
    f.response(data);await f.route('payment/callback?trackId=123456&success=1&orderId=forged');assert.equal(f.invoice().status,'open');assert.notEqual(f.tx().status,'paid');
  }
  f.response(f.paid());const result=await f.route('payment/callback?trackId=123456&success=0');assert.match(await result.text(),/با تأیید زیبال/);assert.equal(f.invoice().status,'paid');assert.equal(await consultationPaid(f.DB,f.user()),true);assert.ok(!JSON.stringify(f.tx()).includes('never-store-this'));
  f.setFetch(()=>{throw Error('must not fetch paid transaction');});await f.route('payment/callback?trackId=123456&success=0');assert.equal(f.tx().status,'paid');
});
test('result 201 uses inquiry, requires verified status and settles only once under concurrent callbacks',async t=>{
  const f=await fixture(t);await f.create();const endpoints=[];f.setFetch(async url=>{endpoints.push(url);return Response.json(url.endsWith('/verify')?{result:201}:f.paid());});
  await Promise.all([reconcilePayment(f.env,f.tx(),{fetcher:f.h.fetcher}),reconcilePayment(f.env,f.tx(),{fetcher:f.h.fetcher})]);assert.equal(f.invoice().paid_transaction_id,f.tx().id);assert.deepEqual(endpoints,['https://gateway.zibal.ir/v1/verify','https://gateway.zibal.ir/v1/inquiry']);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='payment_verified'").get().n,1);
});
test('test-mode paid transaction never settles real consultation invoice',async t=>{
  const f=await fixture(t,{mode:'test'});await f.create();f.response(f.paid());await f.route('payment/callback?trackId=123456');assert.equal(f.tx().status,'paid');assert.equal(f.invoice().status,'open');assert.equal(await consultationPaid(f.DB,f.user()),false);
  const summary=await (await f.route('payment/summary')).json();assert.equal(summary.transactions[0].is_test,true);assert.ok(!JSON.stringify(summary).includes('test-only-merchant'));
});
test('pending verification can recover; trusted terminal failure is not credited',async t=>{
  const f=await fixture(t);await f.create();f.response({result:202});await f.route('payment/callback?trackId=123456');assert.equal(f.tx().status,'redirected');
  f.setFetch(async url=>Response.json(url.endsWith('/verify')?{result:202}:f.paid({status:7})));await f.route('payment/callback?trackId=123456');assert.equal(f.tx().status,'failed');assert.equal(f.invoice().status,'open');
  f.response(f.paid());await f.route('payment/reconcile',{transaction_id:f.tx().id});assert.equal(f.invoice().status,'paid');
});
test('user reconcile rejects another registration transaction; admin can reconcile safely',async t=>{
  const f=await fixture(t);await f.create();f.h.currentFukatisUser=async()=>({...f.user(),id:2});assert.equal((await f.route('payment/reconcile',{transaction_id:f.tx().id})).status,404);
  f.response(f.paid());assert.equal((await f.route('admin/payments/'+f.tx().id+'/reconcile',{})).status,200);assert.equal(f.invoice().status,'paid');
});
test('installment and fixed prepayment require approval and real consultation settlement',async t=>{
  const f=await fixture(t);assert.equal((await f.route('payment/prepayment',{})).status,409);
  f.sql.exec("UPDATE fukatis_registrations SET status='approved',document_review_status='approved'");assert.equal((await f.route('admin/invoices',{username:'test-user',title:'Installment',amount_toman:'۱٬۰۰۰'})).status,409);
  await f.create();f.response(f.paid());await f.route('payment/callback?trackId=123456');
  assert.equal((await f.route('admin/invoices',{username:'test-user',title:'Installment',amount_toman:'۱٬۰۰۰'})).status,201);
  assert.equal(f.sql.prepare("SELECT amount_rial FROM payment_invoices WHERE kind='installment'").get().amount_rial,10000);
  await f.route('payment/prepayment',{amount:1});await f.route('payment/prepayment',{amount:2});assert.equal(f.sql.prepare("SELECT amount_rial FROM payment_invoices WHERE kind='registration_prepayment'").get().amount_rial,5000000);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM payment_invoices WHERE kind='registration_prepayment'").get().n,1);
});
test('consultation cannot be cancelled; installment without attempts can be cancelled',async t=>{
  const f=await fixture(t);assert.equal((await f.route('admin/invoices/'+f.invoice().id,{}, {method:'PATCH'})).status,409);
  f.sql.exec("UPDATE fukatis_registrations SET consultation_required=0,status='approved',document_review_status='approved'");const issued=await (await f.route('admin/invoices',{username:'test-user',title:'Installment',amount_toman:2000})).json();assert.equal((await f.route('admin/invoices/'+issued.id,{}, {method:'PATCH'})).status,200);
});

test('merchant changes, disabled new payments and rate limits cannot bypass reconciliation safeguards',async t=>{
  const f=await fixture(t);await f.create();const previous=f.env.ZIBAL_MERCHANT_ID;
  f.env.ZIBAL_MERCHANT_ID='different-merchant';f.setFetch(()=>{throw Error('wrong merchant must not be used');});await f.route('payment/callback?trackId=123456');assert.equal(f.tx().status,'redirected');
  f.env.ZIBAL_MERCHANT_ID=previous;f.env.PAYMENT_ENABLED='false';f.response(f.paid());await f.route('payment/callback?trackId=123456');assert.equal(f.invoice().status,'paid','disabling new requests must allow existing verification');
  f.h.consumeRateLimit=async()=>false;assert.match(await (await f.route('payment/callback?trackId=123456')).text(),/پیدا نشد/);
});
