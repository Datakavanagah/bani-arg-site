// Standard IPG only. No refunds, transfers, card storage or automatic allocations.
import {walletEligible,WALLET_LIMIT_RIAL} from './saman-participation.js';
const GATEWAY='https://gateway.zibal.ir';
const CALLBACK='/api/fukatis/payment/callback';
const NO_STORE={'cache-control':'no-store, max-age=0','x-content-type-options':'nosniff'};
const digits=value=>String(value??'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const integer=value=>/^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
const money=value=>integer(digits(value).replace(/[,٬\s]/g,''));
const eligible=user=>!user?.archived_at && user?.status==='approved' && user?.document_review_status==='approved' && Boolean(user?.signed_at);
export const CONSULTATION_PRODUCT=Object.freeze({title:'خدمات مشاوره‌ای',amount_rial:10000000});
export const WALLET_TOPUP_MIN_RIAL=100000;
export const WALLET_TOPUP_MAX_RIAL=4000000000;
const consultationEligible=user=>Boolean(user?.signed_at && user?.verified_at) && ['completed','reviewing','approved'].includes(user.status);
export async function consultationPaid(db,user){
  if(!user?.consultation_required)return true;
  return Boolean(await db.prepare("SELECT i.id FROM payment_invoices i JOIN payment_transactions t ON t.id=i.paid_transaction_id WHERE i.registration_id=? AND i.kind='consultation' AND i.status='paid' AND i.amount_rial=? AND t.status='paid' AND t.is_test=0 AND t.provider='zibal' AND t.registration_id=i.registration_id AND t.invoice_id=i.id AND t.amount_rial=i.amount_rial").bind(user.id,CONSULTATION_PRODUCT.amount_rial).first());
}
export async function ensureConsultationInvoice(db,user){
  if(!user?.consultation_required || !consultationEligible(user))return;
  await db.prepare("INSERT INTO payment_invoices(id,registration_id,kind,title,amount_rial) VALUES(?,?,'consultation',?,?) ON CONFLICT DO NOTHING").bind(crypto.randomUUID(),user.id,CONSULTATION_PRODUCT.title,CONSULTATION_PRODUCT.amount_rial).run();
}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function zibalConfiguration(env) {
  const mode=String(env.PAYMENT_MODE||'');
  const merchant=String(env.ZIBAL_MERCHANT_ID||'').trim();
  const maxAmount=integer(env.PAYMENT_MAX_AMOUNT_RIAL);
  const prepayToman=money(env.PAYMENT_REGISTRATION_PREPAY_TOMAN||'');
  let callback='';
  try {const url=new URL(env.PAYMENT_CALLBACK_URL);if(url.protocol==='https:' && url.pathname===CALLBACK && !url.search && !url.hash && !url.username && !url.password)callback=url.href;}catch{}
  const configured=env.PAYMENT_PROVIDER==='zibal' && ['test','live'].includes(mode) && Boolean(callback) && Boolean(maxAmount>1000) &&
    (mode==='test'?merchant==='zibal':merchant.length>=6 && merchant!=='zibal');
  return {mode,merchant,callback,maxAmount,prepayRial:prepayToman && Number.isSafeInteger(prepayToman*10)?prepayToman*10:null,
    configured,ready:configured && env.PAYMENT_ENABLED==='true'};
}
export function publicPaymentConfig(env) {
  const c=zibalConfiguration(env);
  return {provider:'zibal',ready:Boolean(c.ready),configured:Boolean(c.configured),mode:['test','live'].includes(c.mode)?c.mode:'disabled',
    max_amount_rial:c.maxAmount,wallet_min_amount_rial:WALLET_TOPUP_MIN_RIAL,wallet_max_amount_rial:Math.min(c.maxAmount||WALLET_TOPUP_MAX_RIAL,WALLET_TOPUP_MAX_RIAL),prepayment_amount_rial:null,
    prepayment_available:false};
}
async function fingerprint(secret){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)))).map(b=>b.toString(16).padStart(2,'0')).join('');}
const safeTransaction=tx=>({id:tx.id,invoice_id:tx.invoice_id,provider:tx.provider,amount_rial:tx.amount_rial,status:tx.status,
  reference_id:tx.reference_id,is_test:Boolean(tx.is_test),error_code:tx.error_code,verified_at:tx.verified_at,created_at:tx.created_at});

async function gatewayCall(path,payload,fetcher){
  let response;
  try {response=await fetcher(`${GATEWAY}/v1/${path}`,{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},
    redirect:'error',signal:AbortSignal.timeout(15000),body:JSON.stringify(payload)});}catch{throw new Error('gateway_unavailable');}
  if(!response.ok)throw new Error('gateway_unavailable');
  const text=await response.text();if(text.length>64000)throw new Error('gateway_invalid_response');
  let data;try{data=JSON.parse(text);}catch{throw new Error('gateway_invalid_response');}
  if(!data || typeof data!=='object' || !Number.isInteger(data.result))throw new Error('gateway_invalid_response');
  return data;
}
const transactionById=(db,id)=>db.prepare('SELECT * FROM payment_transactions WHERE id=?').bind(id).first();

// Every caller (callback, user retry, admin retry) shares this conditional lock.
export async function reconcilePayment(env,tx,{fetcher=fetch}={}){
  if(tx.status==='paid')return tx;
  const db=env.DB,c=zibalConfiguration(env),now=Math.floor(Date.now()/1000),lock=crypto.randomUUID();
  if(!c.configured || tx.provider!=='zibal' || !integer(tx.authority) || Boolean(tx.is_test)!==(c.mode==='test') || tx.merchant_fingerprint!==await fingerprint(c.merchant))return tx;
  const claim=await db.prepare("UPDATE payment_transactions SET verification_lock_token=?,verification_lock_until=? WHERE id=? AND status<>'paid' AND verification_lock_until<?")
    .bind(lock,now+90,tx.id,now).run();
  if(!Number(claim.meta?.changes))return await transactionById(db,tx.id);
  const note=async code=>db.prepare("UPDATE payment_transactions SET error_code=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status<>'paid' AND verification_lock_token=?").bind(code,tx.id,lock).run();
  try{
    let data=await gatewayCall('verify',{merchant:c.merchant,trackId:Number(tx.authority)},fetcher);
    if(data.result===201 || data.result===202){
      data=await gatewayCall('inquiry',{merchant:c.merchant,trackId:Number(tx.authority)},fetcher);
    }
    if(data.result!==100){await note(`provider_${data.result}`);return await transactionById(db,tx.id);}
    if(integer(data.amount)!==tx.amount_rial || String(data.orderId||'')!==tx.order_id){await note('payment_mismatch_review');return await transactionById(db,tx.id);}
    if(data.status!==1){
      if(Number.isInteger(data.status) && data.status>=3 && data.status<=13){
        await db.prepare("UPDATE payment_transactions SET status='failed',error_code='provider_not_paid',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status<>'paid' AND verification_lock_token=?").bind(tx.id,lock).run();
      }else await note('verification_pending');
      return await transactionById(db,tx.id);
    }
    const ref=String(data.refNumber??'');
    if(!/^[1-9]\d{0,63}$/.test(ref) || (typeof data.refNumber==='number' && !Number.isSafeInteger(data.refNumber))){await note('reference_invalid_review');return await transactionById(db,tx.id);}
    await db.batch([
      db.prepare("INSERT INTO audit_events(actor_type,action,target_type,target_id) SELECT 'system','payment_verified','payment_transaction',CAST(id AS TEXT) FROM payment_transactions WHERE id=? AND status<>'paid' AND verification_lock_token=?").bind(tx.id,lock),
      db.prepare("UPDATE payment_transactions SET status='paid',reference_id=?,error_code='',verified_at=COALESCE(verified_at,CURRENT_TIMESTAMP),updated_at=CURRENT_TIMESTAMP WHERE id=? AND status<>'paid' AND verification_lock_token=?").bind(ref,tx.id,lock),
      db.prepare("UPDATE payment_invoices SET status='paid',paid_transaction_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='open' AND EXISTS(SELECT 1 FROM payment_transactions WHERE id=? AND status='paid' AND is_test=0 AND invoice_id=payment_invoices.id AND registration_id=payment_invoices.registration_id AND amount_rial=payment_invoices.amount_rial)").bind(tx.id,tx.invoice_id,tx.id),
      db.prepare("INSERT OR IGNORE INTO wallet_ledger(registration_id,invoice_id,payment_transaction_id,amount_rial) SELECT i.registration_id,i.id,t.id,t.amount_rial FROM payment_invoices i JOIN payment_transactions t ON t.id=i.paid_transaction_id WHERE i.id=? AND t.id=? AND i.purpose='wallet_topup' AND i.status='paid' AND t.status='paid' AND t.is_test=0 AND t.registration_id=i.registration_id AND t.amount_rial=i.amount_rial").bind(tx.invoice_id,tx.id)
    ]);
    if(!tx.is_test){
      const invoice=await db.prepare('SELECT paid_transaction_id FROM payment_invoices WHERE id=?').bind(tx.invoice_id).first();
      if(Number(invoice?.paid_transaction_id)!==Number(tx.id))await db.prepare("UPDATE payment_transactions SET error_code='duplicate_or_cancelled_invoice_review' WHERE id=? AND status='paid'").bind(tx.id).run();
    }
    return await transactionById(db,tx.id);
  }catch{await note('verification_pending');return await transactionById(db,tx.id);}
  finally{await db.prepare("UPDATE payment_transactions SET verification_lock_token='',verification_lock_until=0 WHERE id=? AND verification_lock_token=?").bind(tx.id,lock).run();}
}

export function resultPage(tx,{preview=false}={}){
  const pending=tx && tx.status!=='paid' && tx.status!=='failed';
  const state=!tx?'missing':tx.is_test?'test':tx.status==='paid'?'success':pending?'pending':'failed';
  const title=!tx?'تراکنش پیدا نشد':tx.status==='paid'?(tx.is_test?'پرداخت آزمایشی تأیید شد':'پرداخت با تأیید زیبال ثبت شد'):pending?'نتیجه پرداخت در انتظار بررسی است':'پرداخت تأیید نشد';
  const detail=tx?.is_test?'این تراکنش آزمایشی است؛ وجه واقعی و تسویهٔ صورتحساب ثبت نشده است.':pending?'اگر وجه از حساب کسر شده، دوباره پرداخت نکنید. برای بررسی مجدد نتیجه، وارد بخش پرداخت‌های پنل خود شوید.':tx?.status==='paid'?'نتیجهٔ پرداخت از درگاه دریافت و در سامانه ثبت شد. رسید و جزئیات را در پنل شخصی خود مشاهده کنید.':tx?'پرداخت موفقی برای این تراکنش ثبت نشده است. وضعیت و راهنمای پیگیری در پنل شخصی شما در دسترس است.':'لینک پرداخت معتبر نیست یا تراکنش آن در سامانه وجود ندارد. برای بررسی سوابق، به پنل خود بروید.';
  const icon=state==='success'?'M6 12l4 4 8-8':state==='pending'?'M12 7v5l3 2':state==='test'?'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3':state==='missing'?'M9 9a3 3 0 116 0c0 2-3 2-3 5m0 3v1':'M8 8l8 8M16 8l-8 8';
  // Public callback intentionally contains no amount, user name or bank reference.
  return new Response(`<!doctype html><html lang="fa" dir="rtl"><head><link rel="icon" href="/assets/favicon-small.png?v=20261213" type="image/png"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="origin"><title>نتیجه پرداخت | مجتمع سامان</title><link rel="stylesheet" href="/shahrak/font/style.css"><link rel="stylesheet" href="/shahrak/assets/payment-result.css?v=20261212-2"></head><body data-state="${state}"><main class="payment-shell"><header><a href="/shahrak/" class="brand"><span class="brand-mark" aria-hidden="true">▥</span><span>مجتمع صنفی سامان<small>سامانهٔ مشارکت و سرمایه‌گذاری</small></span></a><span class="secure">نتیجهٔ پرداخت</span></header>${preview?'<aside class="preview">پیش‌نمایش طراحی · داده‌های نمایشی · پرداخت واقعی انجام نشده است</aside>':''}<section class="receipt" aria-labelledby="result-title"><div class="receipt-top"><span>پیگیری پرداخت</span><span>زیبال / سامان</span></div><div class="status-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="${icon}"/></svg></div><span class="status-label">${({success:'تأیید نهایی',pending:'نیازمند پیگیری',failed:'پرداخت ناموفق',test:'محیط آزمایشی',missing:'لینک نامعتبر'})[state]}</span><h1 id="result-title">${escape(title)}</h1><p class="description">${escape(detail)}</p><div class="privacy"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="M8 12l3 3 5-6"/></svg><div><strong>جزئیات پرداخت در حساب شما محفوظ است</strong><p>مبلغ، شناسهٔ پرداخت و رسید، پس از ورود به حساب پرداخت‌کننده نمایش داده می‌شود.</p></div></div><div class="actions"><a class="primary" href="/shahrak/profile/">ورود به پنل و مشاهدهٔ رسید <span aria-hidden="true">←</span></a><a class="secondary" href="/shahrak/">بازگشت به صفحهٔ شهرک</a></div><footer>برای پیگیری، از سوابق پرداخت در پنل خود استفاده کنید.</footer></section><p class="page-note">مجتمع صنفی سامان · همراه شما در مسیر مشارکت</p></main></body></html>`,{status:tx?200:404,headers:{...NO_STORE,'content-type':'text/html; charset=utf-8','referrer-policy':'origin','x-robots-tag':'noindex,nofollow','content-security-policy':"default-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
}

export async function handleZibalPayments(request,env,url,h){
  const db=env.DB,c=zibalConfiguration(env),json=h.json;
  const fail=(error,status=422)=>json({ok:false,error},status,NO_STORE);
  const isAdmin=url.pathname.startsWith('/api/fukatis/admin/'); // main router already enforces admin auth
  if(url.pathname===CALLBACK && request.method==='GET'){
    const track=integer(url.searchParams.get('trackId'));
    if(!track || !await h.consumeRateLimit(env,request,'zibal-callback',40,900))return resultPage(null);
    let tx=await db.prepare("SELECT * FROM payment_transactions WHERE provider='zibal' AND authority=?").bind(String(track)).first();
    if(tx && await h.consumeNamedRateLimit(env,'zibal-verify-track',tx.id,10,900))tx=await reconcilePayment(env,tx,{fetcher:h.fetcher||fetch});
    return resultPage(tx);
  }
  if(isAdmin && url.pathname==='/api/fukatis/admin/invoices' && request.method==='GET'){
    const rows=await db.prepare('SELECT i.id,i.registration_id,i.kind,i.purpose,i.title,i.amount_rial,i.status,i.paid_transaction_id,i.created_at,r.username,r.full_name FROM payment_invoices i JOIN fukatis_registrations r ON r.id=i.registration_id ORDER BY i.created_at DESC LIMIT 100').all();
    const tx=await db.prepare("SELECT p.*,r.username FROM payment_transactions p JOIN fukatis_registrations r ON r.id=p.registration_id WHERE p.provider='zibal' ORDER BY p.id DESC LIMIT 100").all();
    return json({ok:true,data:rows.results||[],transactions:(tx.results||[]).map(t=>({...safeTransaction(t),username:t.username})),payment:publicPaymentConfig(env)},200,NO_STORE);
  }
  if(isAdmin && url.pathname==='/api/fukatis/admin/invoices' && request.method==='POST'){
    const input=await h.bodyJson(request),amountToman=money(input.amount_toman),title=String(input.title||'').trim().slice(0,160);
    if(!Number.isSafeInteger(amountToman*10)||amountToman<101||!title)return fail('invalid_invoice');
    const user=await db.prepare('SELECT * FROM fukatis_registrations WHERE username=?').bind(String(input.username||'').trim()).first();
    if(!user)return fail('user_not_found',404);
    if(!eligible(user) || !await consultationPaid(db,user))return fail('payment_account_not_approved',409);
    const id=crypto.randomUUID();
    await db.batch([
      db.prepare("INSERT INTO payment_invoices(id,registration_id,title,amount_rial) VALUES(?,?,?,?)").bind(id,user.id,title,amountToman*10),
      db.prepare("INSERT INTO audit_events(actor_type,action,target_type,target_id) VALUES('admin','invoice_created','payment_invoice',?)").bind(id)
    ]);
    return json({ok:true,id},201,NO_STORE);
  }
  const cancel=url.pathname.match(/^\/api\/fukatis\/admin\/invoices\/([a-f0-9-]{36})$/);
  if(cancel && request.method==='PATCH'){
    const result=await db.prepare("UPDATE payment_invoices SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind<>'consultation' AND status='open' AND request_lock_until<? AND NOT EXISTS(SELECT 1 FROM payment_transactions WHERE invoice_id=payment_invoices.id)").bind(cancel[1],Math.floor(Date.now()/1000)).run();
    return Number(result.meta?.changes)?json({ok:true},200,NO_STORE):fail('invoice_cannot_cancel',409);
  }
  const adminRetry=url.pathname.match(/^\/api\/fukatis\/admin\/payments\/(\d+)\/reconcile$/);
  if(adminRetry && request.method==='POST'){
    if(!await h.consumeRateLimit(env,request,'zibal-admin-reconcile',15,900))return fail('too_many_attempts',429);
    const tx=await transactionById(db,Number(adminRetry[1]));
    if(!tx || tx.provider!=='zibal')return fail('payment_not_found',404);
    return json({ok:true,transaction:safeTransaction(await reconcilePayment(env,tx,{fetcher:h.fetcher||fetch}))},200,NO_STORE);
  }
  if(!url.pathname.startsWith('/api/fukatis/payment/'))return null;
  const user=await h.currentFukatisUser(request,env);
  if(!user)return fail('authentication_required',401);
  if(url.pathname==='/api/fukatis/payment/summary' && request.method==='GET'){
    await ensureConsultationInvoice(db,user);
    const invoices=await db.prepare('SELECT id,kind,purpose,title,amount_rial,status,paid_transaction_id,created_at FROM payment_invoices WHERE registration_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
    const transactions=await db.prepare('SELECT * FROM payment_transactions WHERE registration_id=? ORDER BY created_at DESC,id DESC LIMIT 100').bind(user.id).all();
    return json({ok:true,payment:publicPaymentConfig(env),documents_approved:user.document_review_status==='approved',consultation_eligible:consultationEligible(user)&&user.document_review_status==='approved',eligible:eligible(user) && await consultationPaid(db,user),wallet_eligible:walletEligible(user)&&await consultationPaid(db,user),consultation_required:Boolean(user.consultation_required),consultation_paid:await consultationPaid(db,user),invoices:invoices.results||[],transactions:(transactions.results||[]).map(safeTransaction)},200,NO_STORE);
  }
  if(url.pathname==='/api/fukatis/payment/reconcile' && request.method==='POST'){
    const input=await h.bodyJson(request);
    const tx=await transactionById(db,integer(input.transaction_id)||0);
    if(!tx || tx.registration_id!==user.id || tx.provider!=='zibal')return fail('payment_not_found',404);
    if(!await h.consumeNamedRateLimit(env,'zibal-user-reconcile',user.id,8,900))return fail('too_many_attempts',429);
    return json({ok:true,transaction:safeTransaction(await reconcilePayment(env,tx,{fetcher:h.fetcher||fetch}))},200,NO_STORE);
  }
  if(url.pathname==='/api/fukatis/payment/prepayment' && request.method==='POST'){
    return fail('prepayment_retired',410);
  }
  if(url.pathname==='/api/fukatis/payment/wallet-topup'&&request.method==='POST'){
    if(user.document_review_status!=='approved')return fail('payment_documents_not_approved',409);
    if(!walletEligible(user)||!await consultationPaid(db,user))return fail('consultation_payment_required',409);
    if(!c.ready)return fail('payment_not_configured',503);
    if(!await h.consumeNamedRateLimit(env,'wallet-invoice',user.id,8,900))return fail('too_many_attempts',429);
    const input=await h.bodyJson(request),amount=money(input.amount_toman),key=String(input.request_id||'');
    if(!/^[a-f0-9-]{36}$/.test(key)||!amount||!Number.isSafeInteger(amount*10)||amount*10<WALLET_TOPUP_MIN_RIAL||amount*10>Math.min(c.maxAmount,WALLET_TOPUP_MAX_RIAL))return fail('invalid_topup_amount');
    const old=await db.prepare('SELECT id,amount_rial,purpose FROM payment_invoices WHERE registration_id=? AND request_key=?').bind(user.id,key).first();
    if(old)return old.amount_rial===amount*10&&old.purpose==='wallet_topup'?json({ok:true,id:old.id},200,NO_STORE):fail('request_amount_changed',409);
    const balance=await db.prepare('SELECT COALESCE(SUM(amount_rial),0) total FROM wallet_entries WHERE registration_id=?').bind(user.id).first();
    if(Number(balance.total)+amount*10>WALLET_LIMIT_RIAL)return fail('wallet_balance_limit',422);
    const id=crypto.randomUUID();
    await db.prepare("INSERT INTO payment_invoices(id,registration_id,title,amount_rial,purpose,request_key) SELECT ?,?,'افزایش موجودی کیف پول مشارکت',?,'wallet_topup',? WHERE EXISTS(SELECT 1 FROM fukatis_registrations WHERE id=? AND archived_at IS NULL AND document_review_status='approved') AND COALESCE((SELECT SUM(amount_rial) FROM wallet_entries WHERE registration_id=?),0)+COALESCE((SELECT SUM(amount_rial) FROM payment_invoices WHERE registration_id=? AND purpose='wallet_topup' AND status='open'),0)+?<=? ON CONFLICT DO NOTHING").bind(id,user.id,amount*10,key,user.id,user.id,user.id,amount*10,WALLET_LIMIT_RIAL).run();
    const row=await db.prepare('SELECT id,amount_rial FROM payment_invoices WHERE registration_id=? AND request_key=?').bind(user.id,key).first();
    if(!row)return fail('wallet_balance_limit',422);
    if(row.amount_rial!==amount*10)return fail('request_amount_changed',409);
    return json({ok:true,id:row.id},201,NO_STORE);
  }
  if(url.pathname==='/api/fukatis/payment/create' && request.method==='POST'){
    if(!c.ready)return fail('payment_not_configured',503);
    if(!await h.consumeRateLimit(env,request,'payment-create',8,900) || !await h.consumeNamedRateLimit(env,'payment-create-user',user.id,6,900))return fail('too_many_attempts',429);
    const input=await h.bodyJson(request),invoice=await db.prepare('SELECT * FROM payment_invoices WHERE id=? AND registration_id=?').bind(String(input.invoice_id||''),user.id).first();
    if(!invoice)return fail('invoice_not_found',404);
    if(user.document_review_status!=='approved')return fail('payment_documents_not_approved',409);
    if(invoice.kind==='consultation' ? !user.consultation_required || !consultationEligible(user) || invoice.amount_rial!==CONSULTATION_PRODUCT.amount_rial : invoice.purpose==='wallet_topup' ? !walletEligible(user)||!await consultationPaid(db,user) : !eligible(user) || !await consultationPaid(db,user))return fail('payment_account_not_approved',409);
    if(invoice.status!=='open')return fail('invoice_not_open',409);
    if(invoice.amount_rial>c.maxAmount)return fail('payment_amount_exceeds_limit',422);
    if(invoice.purpose==='wallet_topup'&&(invoice.amount_rial<WALLET_TOPUP_MIN_RIAL||invoice.amount_rial>WALLET_TOPUP_MAX_RIAL))return fail('payment_wallet_amount_out_of_range',422);
    const now=Math.floor(Date.now()/1000),lock=crypto.randomUUID();
    const claimed=await db.prepare("UPDATE payment_invoices SET request_lock_token=?,request_lock_until=? WHERE id=? AND status='open' AND request_lock_until<? AND EXISTS(SELECT 1 FROM fukatis_registrations r WHERE r.id=payment_invoices.registration_id AND r.archived_at IS NULL AND r.document_review_status='approved')").bind(lock,now+90,invoice.id,now).run();
    if(!Number(claimed.meta?.changes))return fail('payment_in_progress',409);
    try{
      const existing=await db.prepare("SELECT * FROM payment_transactions WHERE invoice_id=? AND provider='zibal' AND status IN ('created','redirected') ORDER BY id DESC LIMIT 1").bind(invoice.id).first();
      const merchantHash=await fingerprint(c.merchant);
      if(existing){
        if(integer(existing.authority) && existing.merchant_fingerprint===merchantHash && Boolean(existing.is_test)===(c.mode==='test'))return json({ok:true,payment_url:`${GATEWAY}/start/${existing.authority}`,transaction_id:existing.id,is_test:Boolean(existing.is_test)},200,NO_STORE);
        return fail('payment_needs_review',409);
      }
      const order=crypto.randomUUID();
      const inserted=await db.prepare("INSERT INTO payment_transactions(registration_id,provider,amount_rial,authority,status,invoice_id,order_id,is_test,merchant_fingerprint) VALUES(?,'zibal',?,?,'created',?,?,?,?)").bind(user.id,invoice.amount_rial,`pending-${order}`,invoice.id,order,c.mode==='test'?1:0,merchantHash).run();
      let txId=Number(inserted.meta?.last_row_id||0);
      if(!txId)txId=(await db.prepare('SELECT id FROM payment_transactions WHERE order_id=?').bind(order).first()).id;
      let data;
      try{data=await gatewayCall('request',{merchant:c.merchant,amount:invoice.amount_rial,callbackUrl:c.callback,description:invoice.title,orderId:order},h.fetcher||fetch);}
      catch{await db.prepare("UPDATE payment_transactions SET status='failed',error_code='request_unavailable' WHERE id=? AND status='created'").bind(txId).run();return fail('payment_gateway_unavailable',502);}
      if(data.result!==100 || !integer(data.trackId)){
        await db.prepare("UPDATE payment_transactions SET status='failed',error_code=? WHERE id=? AND status='created'").bind(`request_${data.result}`,txId).run();return fail('payment_gateway_error',502);
      }
      const track=String(Number(data.trackId));
      await db.prepare("UPDATE payment_transactions SET authority=?,status='redirected',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='created'").bind(track,txId).run();
      return json({ok:true,payment_url:`${GATEWAY}/start/${track}`,transaction_id:txId,is_test:c.mode==='test'},201,NO_STORE);
    }finally{await db.prepare("UPDATE payment_invoices SET request_lock_token='',request_lock_until=0 WHERE id=? AND request_lock_token=?").bind(invoice.id,lock).run();}
  }
  return fail('not_found',404);
}
