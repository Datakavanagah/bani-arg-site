(function(){
  'use strict';
  const pane=document.querySelector('.aiinv-step-pane[data-step="4"]');
  let host=document.querySelector('[data-saman-payments]');
  if(!host&&pane){host=document.createElement('section');host.className='saman-payments';host.dataset.samanPayments='';pane.append(host);}
  if(!host)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toman=v=>new Intl.NumberFormat('fa-IR').format(v/10)+' تومان';
  const labels={open:'در انتظار پرداخت',paid:'پرداخت تأییدشده',cancelled:'لغوشده',created:'در انتظار بررسی',redirected:'در انتظار تأیید',failed:'ناموفق'};
  const errors={payment_not_configured:'درگاه هنوز فعال نشده است؛ بعداً از پنل خود ادامه دهید.',payment_account_not_approved:'برای این پرداخت، بررسی پرونده و مدارک باید تکمیل شود.',payment_needs_review:'تراکنش قبلی نیاز به بررسی پشتیبانی دارد؛ دوباره پرداخت نکنید.',payment_in_progress:'پرداخت در حال پردازش است؛ کمی بعد وضعیت را تازه کنید.',payment_amount_exceeds_limit:'مبلغ از سقف درگاه بیشتر است؛ با پشتیبانی تماس بگیرید.',too_many_attempts:'درخواست‌های زیادی ارسال شده؛ کمی بعد تلاش کنید.',authentication_required:'برای مشاهده پرداخت‌ها وارد حساب خود شوید.'};
  let loaded=false,busy=false;
  async function api(path,body){const r=await fetch('/api/fukatis/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok||!d.ok)throw Error(errors[d.error]||'انجام درخواست ناموفق بود؛ وضعیت را دوباره بررسی کنید.');return d;}
  async function load(){
    host.innerHTML='<h3>صورتحساب‌ها و پرداخت‌ها</h3><p role="status">در حال دریافت وضعیت…</p>';
    try{
      const d=await api('payment/summary');
      host.innerHTML='<h3>صورتحساب‌ها و پرداخت‌ها</h3>'+(!d.payment.ready?'<p class="saman-payment-notice">پرداخت اینترنتی هنوز فعال نشده است. پرونده محفوظ است؛ خرید خدمات را پس از فعال‌شدن درگاه از همین بخش ادامه دهید.</p>':'')+(d.payment.mode==='test'?'<p class="saman-payment-notice">درگاه آزمایشی است؛ پرداخت آزمایشی خرید خدمات را تکمیل نمی‌کند.</p>':'')+(d.consultation_required?'<p>خدمات مشاوره‌ای: '+(d.consultation_paid?'خرید تکمیل شده است.':'خرید الزامی برای تکمیل فرایند ثبت‌نام؛ مستقل از مبلغ ملک.')+'</p>':'')+'<p role="status" aria-live="polite"></p><button type="button" data-action="refresh">↻ تازه‌سازی وضعیت</button>';
      for(const i of d.invoices){
        const row=document.createElement('div');row.className='saman-payment-row';
        row.innerHTML='<div><strong>'+esc(i.title)+'</strong><small>'+toman(i.amount_rial)+'</small><span class="saman-payment-badge '+(i.status==='paid'?'paid':'')+'">'+esc(labels[i.status]||i.status)+'</span></div>'+(i.status==='open'&&(i.kind==='consultation'||d.eligible)&&d.payment.ready?'<button type="button" data-action="pay" data-id="'+esc(i.id)+'">آماده‌سازی پرداخت امن ←</button>':'');host.append(row);
      }
      if(!d.invoices.length)host.insertAdjacentHTML('beforeend','<p>صورتحسابی برای شما صادر نشده است.</p>');
      if(d.eligible&&d.payment.prepayment_available&&!d.invoices.some(i=>i.kind==='registration_prepayment'))host.insertAdjacentHTML('beforeend','<button type="button" data-action="prepayment">صدور پیش‌پرداخت ثابت: '+toman(d.payment.prepayment_amount_rial)+'</button>');
      if(d.transactions.length){
        const history=document.createElement('details');history.innerHTML='<summary>سوابق تراکنش‌ها</summary>';
        for(const t of d.transactions){const row=document.createElement('div');row.className='saman-payment-row';row.innerHTML='<div><strong>'+toman(t.amount_rial)+'</strong><small>'+esc(labels[t.status]||t.status)+(t.is_test?' · آزمایشی؛ بدون تسویه':'')+'</small><small>'+esc(t.created_at)+(t.reference_id?' · شماره مرجع: '+esc(t.reference_id):'')+'</small>'+(t.error_code?'<small>نیازمند بررسی نتیجه؛ اگر وجه کسر شده دوباره پرداخت نکنید.</small>':'')+'</div>'+(t.provider==='zibal'&&t.status!=='paid'?'<button type="button" data-action="reconcile" data-id="'+t.id+'">بررسی مجدد نتیجه</button>':'');history.append(row);}host.append(history);
      }
    }catch(e){host.querySelector('[role=status]').textContent=e.message;loaded=false;}
  }
  host.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-action]');if(!b||busy)return;
    busy=true;b.disabled=true;const message=host.querySelector('[role=status]');message.textContent='در حال پردازش…';
    try{
      if(b.dataset.action==='refresh')await load();
      else if(b.dataset.action==='prepayment'){await api('payment/prepayment',{});await load();}
      else if(b.dataset.action==='reconcile'){await api('payment/reconcile',{transaction_id:Number(b.dataset.id)});await load();}
      else {
        const d=await api('payment/create',{invoice_id:b.dataset.id});
        if(!/^https:\/\/gateway\.zibal\.ir\/start\/[1-9]\d*$/.test(d.payment_url))throw Error('آدرس درگاه معتبر نیست.');
        const a=document.createElement('a');a.className='saman-bank-link';a.href=d.payment_url;a.referrerPolicy='origin';a.textContent=(d.is_test?'ورود به درگاه آزمایشی':'ورود به درگاه زیبال')+' ←';b.replaceWith(a);message.textContent='برای ادامه روی لینک درگاه بزنید. نتیجه فقط پس از تأیید زیبال ثبت می‌شود.';
      }
    }catch(error){message.textContent=error.message;}finally{busy=false;b.disabled=false;}
  });
  function start(){if(!loaded&&(!pane||pane.style.display!=='none')){loaded=true;load();}}
  if(pane)new MutationObserver(start).observe(pane,{attributes:true,attributeFilter:['style']});start();
})();
