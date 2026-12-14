import {editAccountProfile} from '../dist/server/account-profile.js';
import {handleAdminAccounts} from '../dist/server/admin-accounts.js';
import {adminReporting} from '../dist/server/admin-reporting.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {handleZibalPayments,reconcilePayment,zibalConfiguration,ensureConsultationInvoice,consultationPaid} from '../dist/server/zibal-payments.js';
import {scoreWallet,leaderboard,sendReadinessSms,readinessSmsConfigured,participationSummary,DECLARATION_VERSION,DECLARATION_BODY} from '../dist/server/saman-participation.js';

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
  sql.prepare("INSERT INTO fukatis_registrations(id,tracking_code,full_name,phone,username,password_hash,national_id,license_number,property_type,property_label,status,document_review_status,verified_at,signed_at,consultation_required) VALUES(1,'test','Test','09120000000','test-user','unused','0000000000','TEST','A','A','completed','approved',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,?)").run(required);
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
  const f=await fixture(t);assert.equal((await f.route('payment/prepayment',{})).status,410);
  f.sql.exec("UPDATE fukatis_registrations SET status='approved',document_review_status='approved'");assert.equal((await f.route('admin/invoices',{username:'test-user',title:'Installment',amount_toman:'۱٬۰۰۰'})).status,409);
  await f.create();f.response(f.paid());await f.route('payment/callback?trackId=123456');
  assert.equal((await f.route('admin/invoices',{username:'test-user',title:'Installment',amount_toman:'۱٬۰۰۰'})).status,201);
  assert.equal(f.sql.prepare("SELECT amount_rial FROM payment_invoices WHERE kind='installment'").get().amount_rial,10000);
  assert.equal((await f.route('payment/prepayment',{amount:1})).status,410);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM payment_invoices WHERE kind='registration_prepayment'").get().n,0);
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

test('fractional wallet points use exact amount and holding time with no daily rounding loss',()=>{
  const now=2000000000;
  assert.equal(scoreWallet([{amount_rial:500000000,created_at_epoch:now-86400}],now).points,'1.000000');
  assert.equal(scoreWallet([{amount_rial:250000000,created_at_epoch:now-86400}],now).points,'0.500000');
  assert.equal(scoreWallet([{amount_rial:750000000,created_at_epoch:now-43200}],now).points,'0.750000');
  assert.equal(scoreWallet([{amount_rial:500000000,created_at_epoch:now+1}],now).points,'0.000000');
  const entries=[{amount_rial:500000000,created_at_epoch:now-172800},{amount_rial:250000000,created_at_epoch:now-86400}];assert.equal(scoreWallet(entries,now).points,'2.500000');
});

async function topup(f,amount=1000000,key=crypto.randomUUID()){
  const r=await f.route('payment/wallet-topup',{amount_toman:amount,request_id:key});return {response:r,body:await r.json(),key};
}
test('wallet funding requires completed participation and paid consultation, validates amounts and idempotency',async t=>{
  const f=await fixture(t);assert.equal((await topup(f)).response.status,409);
  f.sql.exec('UPDATE fukatis_registrations SET consultation_required=0');
  const first=await topup(f,'۱٬۰۰۰٬۰۰۰');assert.equal(first.response.status,201);
  const same=await topup(f,'۱٬۰۰۰٬۰۰۰',first.key);assert.equal(same.body.id,first.body.id);
  assert.equal((await topup(f,2000000,first.key)).response.status,409);
  for(const amount of [1,9999,-1,1.5,'1e6',9000000000000])assert.equal((await topup(f,amount)).response.status,422);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM payment_invoices WHERE purpose='wallet_topup'").get().n,1);
});
test('only authoritative live payment credits wallet exactly once; failed/test/consultation do not credit it',async t=>{
  for(const mode of ['live','test']){
    const f=await fixture(t,{mode,required:0});const invoice=await topup(f);assert.equal(invoice.response.status,201);
    assert.equal((await f.route('payment/create',{invoice_id:invoice.body.id,amount:1})).status,201);assert.equal(f.tx().amount_rial,10000000);
    f.response(f.paid({amount:1}));await f.route('payment/callback?trackId=123456');assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,0);
    f.response(f.paid());await Promise.all([f.route('payment/callback?trackId=123456'),f.route('payment/callback?trackId=123456')]);await f.route('payment/callback?trackId=123456');
    assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,mode==='live'?1:0);
    if(mode==='live')assert.equal(f.sql.prepare('SELECT amount_rial FROM wallet_ledger').get().amount_rial,10000000);
  }
  const consultation=await fixture(t);await consultation.create();consultation.response(consultation.paid());await consultation.route('payment/callback?trackId=123456');assert.equal(consultation.sql.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,0);
});
test('wallet ledger rejects unverified credit and any mutation or deletion',async t=>{
  const f=await fixture(t,{required:0});const invoice=await topup(f);await f.route('payment/create',{invoice_id:invoice.body.id});
  assert.throws(()=>f.sql.prepare('INSERT INTO wallet_ledger(registration_id,invoice_id,payment_transaction_id,amount_rial) VALUES(1,?,?,?)').run(invoice.body.id,f.tx().id,10000000),/wallet_payment_not_verified/);
  f.response(f.paid());await f.route('payment/callback?trackId=123456');assert.throws(()=>f.sql.exec('UPDATE wallet_ledger SET amount_rial=1'),/wallet_immutable/);assert.throws(()=>f.sql.exec('DELETE FROM wallet_ledger'),/wallet_immutable/);
});
test('member leaderboard exposes requested confirmed balance without identity, contact or ledger details',async t=>{
  const f=await fixture(t,{required:0});const invoice=await topup(f);await f.route('payment/create',{invoice_id:invoice.body.id});f.response(f.paid());await f.route('payment/callback?trackId=123456');
  const now=Math.floor(Date.now()/1000)+86400;const list=await leaderboard(f.DB,f.user(),{now});assert.equal(list.data.length,1);assert.equal(list.data[0].is_self,true);assert.equal(list.own_rank,1);assert.equal(list.data[0].points,'0.020000');
  assert.equal(list.data[0].balance_rial,10000000);
  assert.deepEqual(Object.keys(list.data[0]).sort(),['balance_rial','is_self','name','points','rank']);assert.equal((await leaderboard(f.DB,f.user(),{offset:1,now})).data.length,0);
});
async function smsFixture(t){const f=await fixture(t);f.sql.prepare('INSERT INTO participation_declarations(registration_id,version,body,signature_object_key) VALUES(1,?,?,?)').run(DECLARATION_VERSION,DECLARATION_BODY,'private/test-signature.png');f.sql.exec('INSERT INTO readiness_sms_outbox(registration_id) VALUES(1)');return f;}
test('readiness SMS persists pending without approved config and never calls OTP endpoint',async t=>{
  const f=await smsFixture(t);let calls=0;assert.equal(await sendReadinessSms(f.env,f.user(),{fetcher:()=>{calls++;}}),'pending');assert.equal(calls,0);
  assert.equal(readinessSmsConfigured({...f.env,SMS_READINESS_ENABLED:'true',SMS_READINESS_API_URL:'https://console.melipayamak.com/api/send/otp/test',SMS_READINESS_TEMPLATE_ID:'1'}),false);
});
test('readiness SMS sends the tracking parameter once under concurrent finalize/retry and persists its receipt',async t=>{
  const f=await smsFixture(t);const env={...f.env,SMS_READINESS_ENABLED:'true',SMS_READINESS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly',SMS_READINESS_TEMPLATE_ID:'123'};let calls=0;
  const fetcher=async(url,o)=>{calls++;assert.equal(url,env.SMS_READINESS_API_URL);assert.deepEqual(JSON.parse(o.body),{to:f.user().phone,bodyId:123,args:[f.user().tracking_code]});return Response.json({recId:'89545112',status:null});};
  await Promise.all([sendReadinessSms(env,f.user(),{fetcher}),sendReadinessSms(env,f.user(),{fetcher})]);assert.equal(calls,1);assert.equal(await sendReadinessSms(env,f.user(),{fetcher}),'sent');assert.equal(calls,1);assert.equal(f.sql.prepare('SELECT state FROM readiness_sms_outbox').get().state,'sent');
});
test('SMS rejection can retry; uncertain delivery is not blindly resent; declaration is immutable',async t=>{
  const f=await smsFixture(t);const env={...f.env,SMS_READINESS_ENABLED:'true',SMS_READINESS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly',SMS_READINESS_TEMPLATE_ID:'123'};
  assert.equal(await sendReadinessSms(env,f.user(),{fetcher:async()=>Response.json({status:'rejected'},{status:400})}),'failed');
  assert.equal(await sendReadinessSms(env,f.user(),{fetcher:async()=>{throw Error('timeout');}}),'unknown');let calls=0;assert.equal(await sendReadinessSms(env,f.user(),{fetcher:()=>{calls++;}}),'unknown');assert.equal(calls,0);
  assert.throws(()=>f.sql.exec("UPDATE participation_declarations SET body='changed'"),/declaration_immutable/);
});

test('concurrent wallet quotes with the same request key cannot silently change the amount',async t=>{
  const f=await fixture(t,{required:0}),key=crypto.randomUUID();const results=await Promise.all([topup(f,1000000,key),topup(f,2000000,key)]);
  assert.deepEqual(results.map(r=>r.response.status).sort(),[201,409]);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM payment_invoices WHERE purpose='wallet_topup'").get().n,1);
});
test('open wallet quotes reserve the balance ceiling atomically until cancellation',async t=>{
  const f=await fixture(t,{required:0});
  const a=await topup(f),b=await topup(f);assert.equal(a.response.status,201);assert.equal(b.response.status,201);
  f.sql.exec("UPDATE payment_invoices SET amount_rial=50000000000000 WHERE purpose='wallet_topup'");
  assert.equal((await topup(f)).response.status,422);
  assert.equal((await f.route('admin/invoices/'+a.body.id,{}, {method:'PATCH'})).status,200);assert.equal((await topup(f)).response.status,201);
});

test('wallet funding enforces ten thousand to four hundred million Toman at both invoice and gateway creation',async t=>{
  const f=await fixture(t,{required:0});f.env.PAYMENT_MAX_AMOUNT_RIAL='10000000000';
  assert.equal((await topup(f,9999)).response.status,422);
  const minimum=await topup(f,'۱۰٬۰۰۰');assert.equal(minimum.response.status,201);
  const maximum=await topup(f,400000000);assert.equal(maximum.response.status,201);
  assert.equal((await topup(f,400000001)).response.status,422);
  f.sql.prepare('UPDATE payment_invoices SET amount_rial=4000000010 WHERE id=?').run(maximum.body.id);
  assert.equal((await f.route('payment/create',{invoice_id:maximum.body.id})).status,422);assert.equal(f.calls.length,0);
  f.sql.prepare('UPDATE payment_invoices SET amount_rial=99990 WHERE id=?').run(maximum.body.id);
  assert.equal((await f.route('payment/create',{invoice_id:maximum.body.id})).status,422);assert.equal(f.calls.length,0);
});
test('interrupted SMS sender becomes unknown rather than sending the same notification again',async t=>{
  const f=await smsFixture(t);f.sql.exec("UPDATE readiness_sms_outbox SET state='sending',lock_until=1,lock_token='old-process'");
  assert.equal((await participationSummary(f.DB,f.user())).sms.state,'unknown');
  const env={...f.env,SMS_READINESS_ENABLED:'true',SMS_READINESS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly',SMS_READINESS_TEMPLATE_ID:'123'};let calls=0;
  assert.equal(await sendReadinessSms(env,f.user(),{fetcher:()=>{calls++;}}),'unknown');assert.equal(calls,0);
});

test('management totals cover all records and exclude manual, failed and test payments from real gateway receipts',async t=>{
 const f=await fixture(t);await f.create();f.response(f.paid());await reconcilePayment(f.env,f.tx(),{fetcher:f.h.fetcher});
 for(let i=0;i<110;i++)f.sql.prepare("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status,is_test) VALUES(1,'manual',5000,?,'paid',0)").run('manual-'+i);
 f.sql.prepare("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status,is_test) VALUES(1,'zibal',7000,'sandbox','paid',1)").run();
 f.sql.prepare("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status,is_test) VALUES(1,'zibal',8000,'failed','failed',0)").run();
 const r=await adminReporting(f.DB);assert.equal(r.accounts.total,1);assert.equal(r.accounts.pending_documents,0);assert.equal(r.finance.verified_rial,10000000);assert.equal(r.finance.failed,1);assert.equal(r.wallet.balance_rial,0);assert.equal(r.audit[0].action,'payment_verified');assert.ok(!JSON.stringify(r).includes('never-store-this'));
});

async function adminAccount(f,action,body,id=1){const url=new URL('/api/fukatis/admin/accounts/'+id+(action?'/'+action:''),'https://example.test');return handleAdminAccounts(new Request(url,{method:body?'POST':'GET',...(body?{body:JSON.stringify(body)}:{})}),f.env,url,{...f.h,actor:async()=>'test-admin'});}
async function funded(t){const f=await fixture(t,{required:0});const invoice=await topup(f);await f.route('payment/create',{invoice_id:invoice.body.id});f.response(f.paid());await f.route('payment/callback?trackId=123456');return f;}
const adjustment=(overrides={})=>({target_toman:0,expected_balance_rial:10000000,reason:'اصلاح مانده با درخواست مالک',confirm_username:'test-user',request_key:crypto.randomUUID(),...overrides});
test('admin wallet reset is immutable, audited, idempotent and preserves previous gateway payment',async t=>{
 const f=await funded(t),input=adjustment();const before=await (await adminAccount(f)).json();assert.equal(before.wallet.balance_rial,10000000);
 assert.equal((await adminAccount(f,'wallet',input)).status,200);assert.equal((await adminAccount(f,'wallet',input)).status,200);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM wallet_adjustments').get().n,1);
 assert.equal(f.tx().status,'paid');assert.equal(f.tx().amount_rial,10000000);assert.equal(f.sql.prepare('SELECT amount_rial FROM wallet_ledger').get().amount_rial,10000000);
 assert.throws(()=>f.sql.exec('DELETE FROM wallet_adjustments'),/adjustment_immutable/);assert.throws(()=>f.sql.exec('UPDATE wallet_adjustments SET amount_rial=-1'),/adjustment_immutable/);
 const summary=await participationSummary(f.DB,f.user());assert.equal(summary.wallet.balance_rial,0);assert.equal(summary.wallet.history.find(e=>e.kind==='adjustment').reason,input.reason);
 assert.equal((await adminReporting(f.DB)).wallet.balance_rial,0);assert.equal((await adminReporting(f.DB)).finance.verified_rial,10000000);
 await f.route('payment/callback?trackId=123456');assert.equal((await participationSummary(f.DB,f.user())).wallet.balance_rial,0);
 const entry=f.sql.prepare("SELECT * FROM audit_events WHERE action='wallet_adjustment'").get();assert.equal(entry.actor_id,'test-admin');
});
test('wallet reset rejects stale balances, pending gateway attempts, invalid confirmation and credits',async t=>{
 const f=await funded(t);
 for(const input of [adjustment({reason:'x'}),adjustment({confirm_username:'wrong'}),adjustment({target_toman:''}),adjustment({target_toman:2000000}),adjustment({target_toman:-1})])assert.equal((await adminAccount(f,'wallet',input)).status,422);
 assert.equal((await adminAccount(f,'wallet',adjustment({expected_balance_rial:9000000}))).status,409);
 f.sql.prepare("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status) VALUES(1,'zibal',10000000,'pending','redirected')").run();
 assert.equal((await adminAccount(f,'wallet',adjustment())).status,409);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM wallet_adjustments').get().n,0);
 f.sql.exec("UPDATE payment_transactions SET status='failed' WHERE authority='pending'");const input=adjustment({target_toman:500000});
 const results=await Promise.all([adminAccount(f,'wallet',input),adminAccount(f,'wallet',adjustment({target_toman:500000}))]);assert.equal(results.filter(r=>r.status===200).length,1);assert.equal((await participationSummary(f.DB,f.user())).wallet.balance_rial,5000000);
 assert.equal((await adminAccount(f,'wallet',{...input,target_toman:0})).status,409);
});
test('archive requires zero balance and resolved payments; restore preserves account and advances session version',async t=>{
 const f=await funded(t),payload={reason:'حذف آزمایشی به درخواست مالک',confirm_username:'test-user'};
 assert.equal((await adminAccount(f,'archive',payload)).status,409);await adminAccount(f,'wallet',adjustment());const version=f.user().session_version;
 assert.equal((await adminAccount(f,'archive',payload)).status,200);assert.ok(f.user().archived_at);assert.equal(f.user().session_version,version+1);
 assert.equal((await leaderboard(f.DB,f.user())).data.length,0);assert.equal((await adminAccount(f,'restore',payload)).status,200);assert.equal(f.user().archived_at,null);assert.equal(f.user().session_version,version+2);
 const d=await (await adminAccount(f)).json();assert.equal(d.account_history.length,2);assert.equal(d.account_history[0].actor,'test-admin');assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,1);
 assert.throws(()=>f.sql.exec('DELETE FROM account_admin_events'),/account_event_immutable/);
});
test('reset stops future point accrual without erasing already earned points',()=>{const now=200000;const entries=[{amount_rial:500000000,created_at_epoch:now-86400},{amount_rial:-500000000,created_at_epoch:now}];assert.equal(scoreWallet(entries,now).points,'1.000000');assert.equal(scoreWallet(entries,now+86400).points,'1.000000');assert.equal(scoreWallet(entries,now).balance_rial,0);});

test('account archive cannot race an in-flight payment claim and stale user snapshots cannot start new gateway requests',async t=>{
 const f=await fixture(t,{required:0}),i=await topup(f),oldUser=f.user();
 f.sql.prepare('UPDATE payment_invoices SET request_lock_until=? WHERE id=?').run(Math.floor(Date.now()/1000)+90,i.body.id);
 const body={reason:'آزمون همزمانی حذف حساب',confirm_username:'test-user'};
 assert.equal((await adminAccount(f,'archive',body)).status,409);
 f.sql.exec('UPDATE payment_invoices SET request_lock_until=0');assert.equal((await adminAccount(f,'archive',body)).status,200);
 f.h.currentFukatisUser=async()=>oldUser;
 assert.equal((await f.route('payment/create',{invoice_id:i.body.id})).status,409);assert.equal(f.calls.length,0);
 const quote=await topup(f);assert.notEqual(quote.response.status,201);
});

test('ten-thousand Toman wallet charge reaches gateway as one hundred thousand Rial',async t=>{const f=await fixture(t,{required:0});const q=await topup(f,10000);assert.equal(q.response.status,201);await f.route('payment/create',{invoice_id:q.body.id});assert.equal(f.calls[0].body.amount,100000);assert.equal(f.tx().amount_rial,100000);});

const profileInput=(overrides={})=>({full_name:'Updated test user',phone:'09120000000',national_id:'1234567890',license_number:'TEST',bank_loan:1,profile_version:1,request_key:crypto.randomUUID(),reason:'Test correction using matching documents',confirm_username:'test-user',...overrides});
async function profileEdit(f,body,suffix='',extra={}){const url=new URL('https://example.test/api/fukatis/admin/accounts/1/profile'+suffix);return editAccountProfile(new Request(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),f.env,url,{...f.h,actor:async()=>'test-admin',smsConfigured:async()=>true,issueChallenge:async()=>{},consumeChallenge:async()=>true,...extra});}
test('profile correction preserves funded wallet and payment while invalidating sessions and document approval',async t=>{
 const f=await funded(t),before=f.user(),amount=(await participationSummary(f.DB,before)).wallet.balance_rial;
 assert.equal((await profileEdit(f,profileInput())).status,200);const after=f.user();assert.equal(after.profile_version,2);assert.equal(after.session_version,before.session_version+1);assert.equal(after.document_review_status,'rejected');assert.equal(after.document_version,before.document_version+1);assert.equal((await participationSummary(f.DB,after)).wallet.balance_rial,amount);assert.equal(f.tx().status,'paid');assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM account_profile_events').get().n,1);
});
test('concurrent profile corrections cannot overwrite each other',async t=>{
 const f=await funded(t);const results=await Promise.all([profileEdit(f,profileInput()),profileEdit(f,profileInput({full_name:'Another manager edit'}))]);assert.equal(results.filter(r=>r.status===200).length,1);assert.equal(results.filter(r=>r.status===409).length,1);assert.equal(f.user().profile_version,2);
});
test('profile correction is blocked during gateway request locks and pending bank outcomes',async t=>{
 const f=await funded(t);f.sql.prepare("INSERT INTO payment_invoices(id,registration_id,title,amount_rial,request_lock_until) VALUES('profile-lock',1,'Test',10000000,unixepoch()+60)").run();assert.equal((await profileEdit(f,profileInput())).status,409);assert.equal(f.user().profile_version,1);f.sql.exec("UPDATE payment_invoices SET request_lock_until=0 WHERE id='profile-lock'");f.sql.prepare("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status) VALUES(1,'zibal',10000000,'profile-pending','redirected')").run();assert.equal((await profileEdit(f,profileInput())).status,409);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM account_profile_events').get().n,0);
});
test('phone update fails closed when SMS is unavailable or OTP verification fails',async t=>{
 const f=await funded(t);const body=profileInput({phone:'09120000009'});assert.equal((await profileEdit(f,body,'/phone-code',{smsConfigured:async()=>false})).status,503);assert.equal((await profileEdit(f,body,'/phone-code',{issueChallenge:async()=>{throw Error('provider');}})).status,503);assert.equal((await profileEdit(f,{...body,phone_code:'1234567890'},'',{consumeChallenge:async()=>false})).status,422);assert.equal(f.user().phone,'09120000000');
});
test('bank-loan preference change alone does not reset document review',async t=>{
 const f=await funded(t);const before=f.user();assert.equal((await profileEdit(f,profileInput({full_name:before.full_name,national_id:before.national_id,bank_loan:before.bank_loan?0:1}))).status,200);assert.equal(f.user().document_version,before.document_version);assert.equal(f.user().document_review_status,before.document_review_status);
});
test('manual phone correction requires explicit manager acknowledgement and records its verification method',async t=>{
 const f=await funded(t);let verified=0,sent=0;const h={smsConfigured:async()=>false,consumeChallenge:async()=>{verified++;return false;},issueChallenge:async()=>{sent++;}};
 const input=profileInput({phone:'09120000009',skip_phone_verification:true});
 assert.equal((await profileEdit(f,input,'',h)).status,422);assert.equal(f.user().phone,'09120000000');
 assert.equal((await profileEdit(f,{...input,skip_phone_verification:'true',confirm_phone_override:true},'',h)).status,422);
 assert.equal((await profileEdit(f,{...input,confirm_phone_override:true},'',h)).status,200);
 assert.equal(sent,0);assert.equal(verified,0);assert.equal(f.user().phone,input.phone);
 const audit=f.sql.prepare('SELECT phone_verification,actor,reason FROM account_profile_events').get();assert.equal(audit.phone_verification,'admin_override');assert.equal(audit.actor,'test-admin');assert.equal(audit.reason,input.reason);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fukatis_notifications WHERE title='شماره همراه توسط مدیر تغییر کرد'").get().n,1);
 assert.equal((await profileEdit(f,{...input,confirm_phone_override:true},'',h)).status,200);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM account_profile_events').get().n,1);
});
test('ordinary verified phone correction is distinguishable from manager override in audit history',async t=>{
 const f=await funded(t);assert.equal((await profileEdit(f,profileInput({phone:'09120000009',phone_code:'1234567890'}))).status,200);assert.equal(f.sql.prepare('SELECT phone_verification FROM account_profile_events').get().phone_verification,'otp');
});
import {reviewDocuments} from '../dist/server/document-review.js';
import {sendDocumentReviewSms,documentSmsConfigured} from '../dist/server/document-sms.js';
async function reviewedFixture(t,decision='approved'){
 const f=await fixture(t);f.sql.exec("UPDATE fukatis_registrations SET document_review_status='pending'");const outcome=await reviewDocuments(f.DB,1,{document_version:1,document_review_status:decision,rejection_reason:'Private detailed rejection reason'},'test-admin');assert.ok(outcome.ok);return {...f,eventId:outcome.event_id};
}
const docSmsEnv=f=>({...f.env,SMS_DOCUMENTS_ENABLED:'true',SMS_DOCUMENTS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly',SMS_DOCUMENTS_APPROVED_TEMPLATE_ID:'101',SMS_DOCUMENTS_REJECTED_TEMPLATE_ID:'102'});
test('all new payment attempts require approved documents, including consultation and wallet quotes',async t=>{
 const f=await fixture(t);for(const state of ['pending','rejected']){f.sql.prepare('UPDATE fukatis_registrations SET document_review_status=?').run(state);assert.equal((await f.create()).status,409);assert.equal((await topup(f)).response.status,409);const summary=await (await f.route('payment/summary')).json();assert.equal(summary.consultation_eligible,false);assert.equal(summary.wallet_eligible,false);assert.equal(summary.documents_approved,false);}assert.equal(f.calls.length,0);f.sql.exec("UPDATE fukatis_registrations SET document_review_status='approved'");assert.equal((await f.create()).status,201);
});
test('database claim rechecks approved documents even when caller user snapshot is stale',async t=>{
 const f=await fixture(t),snapshot=f.user();f.h.currentFukatisUser=async()=>snapshot;f.sql.exec("UPDATE fukatis_registrations SET document_review_status='rejected'");assert.equal((await f.create()).status,409);assert.equal(f.calls.length,0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM payment_transactions').get().n,0);
});
test('document decision queues SMS atomically but never sends while templates are unconfigured',async t=>{
 const f=await reviewedFixture(t);let calls=0;assert.equal(await sendDocumentReviewSms(f.env,f.eventId,{fetcher:()=>{calls++;}}),'pending');assert.equal(calls,0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM document_sms_outbox').get().n,1);assert.equal(f.user().document_review_status,'approved');assert.equal((await reviewDocuments(f.DB,1,{document_version:1,document_review_status:'approved'},'test-admin')).status,409);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM document_sms_outbox').get().n,1);
});
test('approved and rejected document SMS use separate templates and one tracking parameter without rejection details',async t=>{
 for(const decision of ['approved','rejected']){const f=await reviewedFixture(t,decision),calls=[];const fetcher=async(url,options)=>{calls.push(JSON.parse(options.body));return Response.json({recId:'1234'});};await Promise.all([sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher}),sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher})]);assert.equal(calls.length,1);assert.equal(calls[0].bodyId,decision==='approved'?101:102);assert.deepEqual(calls[0].args,['test']);assert.equal(JSON.stringify(calls).includes('Private detailed rejection'),false);assert.equal(await sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher}),'sent');assert.equal(calls.length,1);}
});
test('superseded document reviews cancel their pending SMS rather than sending an outdated result',async t=>{
 const f=await reviewedFixture(t,'rejected');f.sql.exec("UPDATE fukatis_registrations SET document_version=2,document_review_status='pending'");let calls=0;assert.equal(await sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher:()=>{calls++;}}),'cancelled');assert.equal(calls,0);
});
test('uncertain document SMS result does not roll back approval or blindly send again',async t=>{
 const f=await reviewedFixture(t);let calls=0;const fetcher=async()=>{calls++;throw Error('timeout');};assert.equal(await sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher}),'unknown');assert.equal(await sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher}),'unknown');assert.equal(calls,1);assert.equal(f.user().document_review_status,'approved');
});
test('rejected document SMS can be retried after provider correction without duplicating document decisions',async t=>{
 const f=await reviewedFixture(t),env=docSmsEnv(f);assert.equal(await sendDocumentReviewSms(env,f.eventId,{fetcher:async()=>Response.json({error:'template invalid'},{status:400})}),'failed');assert.equal(await sendDocumentReviewSms(env,f.eventId,{fetcher:async()=>Response.json({recId:'5678'})}),'sent');assert.equal(f.sql.prepare('SELECT attempts FROM document_sms_outbox').get().attempts,2);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM document_review_events').get().n,1);
});
test('expired document SMS send lock becomes unknown and never causes an automatic duplicate',async t=>{
 const f=await reviewedFixture(t);f.sql.exec("UPDATE document_sms_outbox SET state='sending',lock_until=1,lock_token='interrupted'");let calls=0;assert.equal(await sendDocumentReviewSms(docSmsEnv(f),f.eventId,{fetcher:()=>{calls++;}}),'unknown');assert.equal(calls,0);
});

test('approved readiness template 615349 is the default while explicit template settings and send opt-in remain enforced',()=>{
 const configured={SMS_READINESS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly',SMS_READINESS_ENABLED:'true'};
 assert.equal(readinessSmsConfigured(configured),true);assert.equal(readinessSmsConfigured({...configured,SMS_READINESS_TEMPLATE_ID:'invalid'}),false);assert.equal(readinessSmsConfigured({...configured,SMS_READINESS_ENABLED:'false'}),false);
});

test('approved document template defaults map approval to 617485 and correction to 617486 in real request payloads',async t=>{
 for(const decision of ['approved','rejected']){
  const f=await reviewedFixture(t,decision),env={...f.env,SMS_DOCUMENTS_ENABLED:'true',SMS_DOCUMENTS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly'};const calls=[];
  assert.equal(await sendDocumentReviewSms(env,f.eventId,{fetcher:async(url,options)=>{calls.push(JSON.parse(options.body));return Response.json({recId:'10001'});}}),'sent');
  assert.equal(calls[0].bodyId,decision==='approved'?617485:617486);assert.deepEqual(calls[0].args,['test']);
 }
});
test('approved document defaults do not bypass explicit disabled, missing service or invalid template settings',()=>{
 const env={SMS_DOCUMENTS_ENABLED:'true',SMS_DOCUMENTS_API_URL:'https://console.melipayamak.com/api/send/shared/testonly'};
 assert.equal(documentSmsConfigured(env,'approved'),true);assert.equal(documentSmsConfigured(env,'rejected'),true);assert.equal(documentSmsConfigured(env,'unknown'),false);
 assert.equal(documentSmsConfigured({...env,SMS_DOCUMENTS_ENABLED:'false'},'approved'),false);assert.equal(documentSmsConfigured({...env,SMS_DOCUMENTS_API_URL:''},'approved'),false);assert.equal(documentSmsConfigured({...env,SMS_DOCUMENTS_APPROVED_TEMPLATE_ID:'invalid'},'approved'),false);assert.equal(documentSmsConfigured({...env,SMS_DOCUMENTS_REJECTED_TEMPLATE_ID:'0'},'rejected'),false);
});

test('moving a finalized account to reviewing reopens approved or rejected documents without deleting review history',async t=>{
 for(const state of ['approved','rejected']){const f=await fixture(t);f.sql.prepare('UPDATE fukatis_registrations SET document_review_status=?').run(state);f.sql.exec("UPDATE fukatis_registrations SET status='reviewing' WHERE id=1");assert.equal(f.user().document_review_status,'pending');assert.equal(f.user().document_version,2);f.sql.exec("UPDATE fukatis_registrations SET status='reviewing' WHERE id=1");assert.equal(f.user().document_version,2);const outcome=await reviewDocuments(f.DB,1,{document_version:2,document_review_status:'approved'},'test-admin');assert.ok(outcome.ok);assert.equal(f.user().document_review_status,'approved');}
});
