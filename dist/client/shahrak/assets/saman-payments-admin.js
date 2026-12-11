(function(){
  'use strict';const host=document.querySelector('[data-saman-invoices]');if(!host)return;
  const form=host.querySelector('form'),status=host.querySelector('[role=status]'),list=host.querySelector('[data-invoice-list]');let busy=false;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>new Intl.NumberFormat('fa-IR').format(n/10)+' تومان';
  async function api(path,method='GET',body){const r=await fetch('/api/fukatis/admin/'+path,{method,credentials:'same-origin',cache:'no-store',...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok||!d.ok)throw Error(({payment_account_not_approved:'پرونده، مدارک و خرید مشاوره‌ای کاربر باید تأیید شده باشند.',invoice_cannot_cancel:'صورتحساب مشاوره‌ای یا دارای تلاش پرداخت قابل لغو نیست.',invalid_invoice:'عنوان و مبلغ صحیح به تومان وارد کنید.',user_not_found:'کاربر پیدا نشد.',authentication_required:'ابتدا وارد حساب مدیر شوید.'})[d.error]||'انجام درخواست ناموفق بود.');return d;}
  async function load(){const d=await api('invoices');list.innerHTML='<p class="saman-payment-notice">وضعیت درگاه: '+(d.payment.ready?(d.payment.mode==='test'?'آزمایشی؛ بدون تسویه واقعی':'فعال'):'غیرفعال؛ تنظیمات محیط سرور لازم است')+'</p>';
    for(const i of d.data){const row=document.createElement('div');row.className='saman-payment-row';row.innerHTML='<div><strong>'+esc(i.title)+'</strong><small>'+esc(i.username)+' · '+money(i.amount_rial)+'</small><small>'+esc(({open:'در انتظار پرداخت',paid:'تأییدشده',cancelled:'لغوشده'})[i.status])+' · '+esc(i.created_at)+'</small></div>'+(i.status==='open'&&i.kind!=='consultation'?'<button type="button" data-action="cancel" data-id="'+esc(i.id)+'">لغو صورتحساب</button>':'');list.append(row);}
    if(!d.data.length)list.insertAdjacentHTML('beforeend','<p>صورتحسابی ثبت نشده است.</p>');
    const history=document.createElement('details');history.innerHTML='<summary>۱۰۰ تراکنش اخیر زیبال و بررسی مجدد</summary>';
    for(const t of d.transactions){const row=document.createElement('div');row.className='saman-payment-row';row.innerHTML='<div><strong>'+esc(t.username)+' · '+money(t.amount_rial)+'</strong><small>'+esc(t.status)+(t.is_test?' · آزمایشی':'')+' · '+esc(t.reference_id||'بدون مرجع')+'</small><small>'+esc(t.error_code||'')+'</small></div>'+(t.status!=='paid'?'<button type="button" data-action="reconcile" data-id="'+t.id+'">استعلام نتیجه</button>':'');history.append(row);}list.append(history);
  }
  async function run(task){if(busy)return;busy=true;host.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='در حال پردازش…';try{await task();await load();status.textContent='وضعیت به‌روز شد.';}catch(e){status.textContent=e.message;}finally{busy=false;host.querySelectorAll('button').forEach(b=>b.disabled=false);}}
  form.addEventListener('submit',e=>{e.preventDefault();run(async()=>{await api('invoices','POST',Object.fromEntries(new FormData(form)));form.reset();});});
  host.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(!b)return;run(async()=>{if(b.dataset.action==='cancel')await api('invoices/'+b.dataset.id,'PATCH',{});if(b.dataset.action==='reconcile')await api('payments/'+b.dataset.id+'/reconcile','POST',{});});});
  run(async()=>{});
})();
