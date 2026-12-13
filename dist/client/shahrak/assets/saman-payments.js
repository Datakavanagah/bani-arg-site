(function(){
  'use strict';
  const pane=document.querySelector('.aiinv-step-pane[data-step="4"]');
  let host=document.querySelector('[data-saman-payments]');
  if(!host&&pane){host=document.createElement('section');host.className='saman-payments';host.dataset.samanPayments='';pane.append(host);}
  if(!host)return;
  host.classList.add("payment-workspace");
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toman=v=>new Intl.NumberFormat('fa-IR').format(v/10)+' تومان';
  const labels={open:'در انتظار پرداخت',paid:'پرداخت تأییدشده',cancelled:'لغوشده',created:'در انتظار بررسی',redirected:'در انتظار تأیید',failed:'ناموفق'};
  const errors={payment_documents_not_approved:'پرداخت پس از تأیید مدارک توسط مدیریت فعال می‌شود.',payment_wallet_amount_out_of_range:'واریز کیف پول باید بین ۱۰ هزار و ۴۰۰ میلیون تومان باشد؛ صورتحساب جدید ایجاد کنید.',payment_not_configured:'درگاه هنوز فعال نشده است؛ بعداً از پنل خود ادامه دهید.',payment_account_not_approved:'برای این پرداخت، بررسی پرونده و مدارک باید تکمیل شود.',payment_needs_review:'تراکنش قبلی نیاز به بررسی پشتیبانی دارد؛ دوباره پرداخت نکنید.',payment_in_progress:'پرداخت در حال پردازش است؛ کمی بعد وضعیت را تازه کنید.',payment_amount_exceeds_limit:'مبلغ از سقف درگاه بیشتر است؛ با پشتیبانی تماس بگیرید.',too_many_attempts:'درخواست‌های زیادی ارسال شده؛ کمی بعد تلاش کنید.',authentication_required:'برای مشاهده پرداخت‌ها وارد حساب خود شوید.'};
  const date=v=>{const d=new Date(String(v).replace(' ','T')+(String(v).includes('Z')?'':'Z'));return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short'}).format(d);};
  const receipt='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 8h6 M9 12h6"/></svg>';
  const heading='<div class="payment-heading"><div class="payment-heading-copy"><span class="payment-symbol">'+receipt+'</span><div><span class="payment-eyebrow">مدیریت پرداخت‌های شما</span><h3>صورتحساب و سوابق</h3></div></div><button type="button" data-action="refresh" class="payment-refresh">↻ تازه‌سازی</button></div>';
  let loaded=false,busy=false;
  async function api(path,body){const r=await fetch('/api/fukatis/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok||!d.ok)throw Error(errors[d.error]||'انجام درخواست ناموفق بود؛ وضعیت را دوباره بررسی کنید.');return d;}
  async function load(){
    host.innerHTML=heading+'<p role="status">در حال دریافت وضعیت…</p>';
    try{
      const d=await api('payment/summary');
      const notices=[];
      if(d.documents_approved===false)notices.push('پرداخت پس از تأیید مدارک توسط مدیریت فعال می‌شود.');
      if(!d.payment.ready)notices.push('درگاه اینترنتی فعلاً فعال نیست؛ سوابق شما محفوظ است.');
      if(d.payment.mode==='test')notices.push('درگاه آزمایشی است؛ پرداخت آزمایشی تسویهٔ واقعی نیست.');
      host.innerHTML=heading+(notices.length?'<div class="payment-context">'+receipt+'<div><strong>وضعیت پرداخت</strong><p>'+notices.join(' ')+'</p></div></div>':'')+(d.consultation_required?'<p class="payment-consultation-note">خدمات مشاوره‌ای: '+(d.consultation_paid?'خرید تکمیل شده است.':'خرید الزامی پس از تأیید مدارک؛ مستقل از موجودی کیف پول.')+'</p>':'')+'<p role="status" aria-live="polite"></p>';
      const open=d.invoices.filter(i=>i.status==='open'),paid=d.invoices.filter(i=>i.status==='paid');
      host.insertAdjacentHTML('beforeend','<div class="payment-overview"><div><span>مبلغ صورتحساب‌های باز</span><strong>'+toman(open.reduce((n,i)=>n+Number(i.amount_rial),0))+'</strong></div><div><span>در انتظار پرداخت</span><strong>'+new Intl.NumberFormat('fa-IR').format(open.length)+' <small>صورتحساب</small></strong></div><div><span>تسویه‌شده</span><strong>'+new Intl.NumberFormat('fa-IR').format(paid.length)+' <small>صورتحساب</small></strong></div></div><div class="payment-list-title"><h4>صورتحساب‌های شما</h4><span>مبالغ به تومان</span></div>');
      for(const i of d.invoices){
        const row=document.createElement('div');row.className='saman-payment-row payment-invoice';
        row.innerHTML='<div class="invoice-description"><span class="invoice-icon">'+receipt+'</span><div><strong>'+esc(i.title)+'</strong><small class="payment-date">'+esc(date(i.created_at))+'</small><span class="saman-payment-badge '+(i.status==='paid'?'paid':'')+'">'+esc(labels[i.status]||i.status)+'</span></div></div><div class="invoice-checkout"><span class="payment-amount">'+toman(i.amount_rial)+'</span>'+(i.status==='open'&&(i.kind==='consultation'&&d.consultation_eligible||i.purpose==='wallet_topup'&&d.wallet_eligible||d.eligible)&&d.payment.ready?'<button type="button" data-action="pay" data-id="'+esc(i.id)+'">پرداخت در زیبال ←</button>':'')+'</div>';host.append(row);
      }
      if(!d.invoices.length)host.insertAdjacentHTML('beforeend','<div class="payment-empty"><strong>صورتحسابی ندارید</strong><p>صورتحساب‌های جدید و نتیجهٔ پرداخت‌ها اینجا نمایش داده می‌شوند.</p></div>');
      if(d.transactions.length){
        const history=document.createElement('details');history.className='payment-history';history.innerHTML='<summary>سوابق تراکنش‌ها <span class="payment-count">'+new Intl.NumberFormat('fa-IR').format(d.transactions.length)+'</span></summary>';
        for(const t of d.transactions){const row=document.createElement('div');row.className='saman-payment-row';row.innerHTML='<div><strong>'+toman(t.amount_rial)+'</strong><small>'+esc(labels[t.status]||t.status)+(t.is_test?' · آزمایشی؛ بدون تسویه':'')+'</small><small>'+esc(date(t.created_at))+(t.reference_id?' · شماره مرجع: '+esc(t.reference_id):'')+'</small>'+(t.error_code?'<small>نیازمند بررسی نتیجه؛ اگر وجه کسر شده دوباره پرداخت نکنید.</small>':'')+'</div>'+(t.provider==='zibal'&&t.status!=='paid'?'<button type="button" data-action="reconcile" data-id="'+t.id+'">بررسی مجدد نتیجه</button>':'');history.append(row);}host.append(history);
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
        message.textContent='در حال انتقال به درگاه زیبال…';b.dataset.redirecting='1';window.location.assign(d.payment_url);
      }
    }catch(error){delete b.dataset.redirecting;message.textContent=error.message;}finally{if(b.dataset.redirecting!=='1'){busy=false;b.disabled=false;}}
  });
  function start(){if(!loaded&&(!pane||pane.style.display!=='none')){loaded=true;load();}}
  if(pane)new MutationObserver(start).observe(pane,{attributes:true,attributeFilter:['style']});start();
})();
