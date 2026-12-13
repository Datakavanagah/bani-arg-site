(function(){
  'use strict';
  const pane=document.querySelector('.aiinv-step-pane[data-step="4"]');
  let host=document.querySelector('[data-saman-payments]');
  if(!host&&pane){host=document.createElement('section');host.className='saman-payments';host.dataset.samanPayments='';pane.append(host);}
  if(!host)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toman=v=>new Intl.NumberFormat('fa-IR').format(v/10)+' تومان';
  const labels={open:'در انتظار پرداخت',paid:'پرداخت تأییدشده',cancelled:'لغوشده',created:'در انتظار بررسی',redirected:'در انتظار تأیید',failed:'ناموفق'};
  const errors={payment_documents_not_approved:'پرداخت پس از تأیید مدارک توسط مدیریت فعال می‌شود.',payment_wallet_amount_out_of_range:'واریز کیف پول باید بین ۱۰ هزار و ۴۰۰ میلیون تومان باشد؛ صورتحساب جدید ایجاد کنید.',payment_not_configured:'درگاه هنوز فعال نشده است؛ بعداً از پنل خود ادامه دهید.',payment_account_not_approved:'برای این پرداخت، بررسی پرونده و مدارک باید تکمیل شود.',payment_needs_review:'تراکنش قبلی نیاز به بررسی پشتیبانی دارد؛ دوباره پرداخت نکنید.',payment_in_progress:'پرداخت در حال پردازش است؛ کمی بعد وضعیت را تازه کنید.',payment_amount_exceeds_limit:'مبلغ از سقف درگاه بیشتر است؛ با پشتیبانی تماس بگیرید.',too_many_attempts:'درخواست‌های زیادی ارسال شده؛ کمی بعد تلاش کنید.',authentication_required:'برای مشاهده پرداخت‌ها وارد حساب خود شوید.'};
  const date=v=>{const d=new Date(String(v).replace(' ','T')+(String(v).includes('Z')?'':'Z'));return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short'}).format(d);};
  const heading='<div class="payment-heading"><div><span class="payment-eyebrow">حساب مالی شما</span><h3>صورتحساب‌ها و پرداخت‌ها</h3><p>مبلغ، وضعیت و نتیجهٔ پرداخت‌ها در یک نگاه</p></div><span class="payment-symbol" aria-hidden="true">↗</span></div>';
  let loaded=false,busy=false;
  async function api(path,body){const r=await fetch('/api/fukatis/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok||!d.ok)throw Error(errors[d.error]||'انجام درخواست ناموفق بود؛ وضعیت را دوباره بررسی کنید.');return d;}
  async function load(){
    host.innerHTML=heading+'<p role="status">در حال دریافت وضعیت…</p>';
    try{
      const d=await api('payment/summary');
      host.innerHTML=heading+(d.documents_approved===false?'<p class="saman-payment-notice">پرداخت پس از تأیید مدارک توسط مدیریت فعال می‌شود. وضعیت را از بخش بررسی و اصلاح مدارک پیگیری کنید.</p>':'')+(!d.payment.ready?'<p class="saman-payment-notice">پرداخت اینترنتی هنوز فعال نشده است. پرونده محفوظ است؛ خرید خدمات را پس از فعال‌شدن درگاه از همین بخش ادامه دهید.</p>':'')+(d.payment.mode==='test'?'<p class="saman-payment-notice">درگاه آزمایشی است؛ پرداخت آزمایشی خرید خدمات را تکمیل نمی‌کند.</p>':'')+(d.consultation_required?'<p>خدمات مشاوره‌ای: '+(d.consultation_paid?'خرید تکمیل شده است.':'خرید الزامی پس از تأیید مدارک؛ مستقل از موجودی کیف پول.')+'</p>':'')+'<p role="status" aria-live="polite"></p><button type="button" data-action="refresh">↻ تازه‌سازی وضعیت</button>';
      const open=d.invoices.filter(i=>i.status==='open'),paid=d.invoices.filter(i=>i.status==='paid');
      host.insertAdjacentHTML('beforeend','<div class="payment-overview"><div><span>جمع صورتحساب‌های باز · فهرست نمایش‌داده‌شده</span><strong>'+toman(open.reduce((n,i)=>n+Number(i.amount_rial),0))+'</strong></div><div><span>در انتظار پرداخت</span><strong>'+new Intl.NumberFormat('fa-IR').format(open.length)+' <small>صورتحساب</small></strong></div><div><span>تسویه‌شده</span><strong>'+new Intl.NumberFormat('fa-IR').format(paid.length)+' <small>صورتحساب</small></strong></div></div><h4 class="payment-section-title">فهرست صورتحساب‌ها</h4>');
      for(const i of d.invoices){
        const row=document.createElement('div');row.className='saman-payment-row payment-invoice';
        row.innerHTML='<div><strong>'+esc(i.title)+'</strong><small class="payment-date">'+esc(date(i.created_at))+'</small><span class="payment-amount">'+toman(i.amount_rial)+'</span><span class="saman-payment-badge '+(i.status==='paid'?'paid':'')+'">'+esc(labels[i.status]||i.status)+'</span></div>'+(i.status==='open'&&(i.kind==='consultation'&&d.consultation_eligible||i.purpose==='wallet_topup'&&d.wallet_eligible||d.eligible)&&d.payment.ready?'<button type="button" data-action="pay" data-id="'+esc(i.id)+'">پرداخت در زیبال ←</button>':'');host.append(row);
      }
      if(!d.invoices.length)host.insertAdjacentHTML('beforeend','<div class="payment-empty"><strong>صورتحسابی ندارید</strong><p>صورتحساب‌های جدید و نتیجهٔ پرداخت‌ها اینجا نمایش داده می‌شوند.</p></div>');
      if(d.transactions.length){
        const history=document.createElement('details');history.innerHTML='<summary>سوابق تراکنش‌ها <span class="payment-count">'+new Intl.NumberFormat('fa-IR').format(d.transactions.length)+'</span></summary>';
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
