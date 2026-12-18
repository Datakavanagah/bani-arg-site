import {prepareWalletPayment} from './payment-flow.js?v=20261212-direct-1';
import {formatAmountInput} from './form-helpers.js?v=20261212-ux-4';
(function(){
'use strict';
const host=document.querySelector('[data-saman-wallet]');if(!host)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:3});
const toman=n=>nf.format(Number(n)/10)+' تومان';
const date=s=>new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran'}).format(new Date((s.endsWith('Z')?s:s+'Z').replace(' ','T')));
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const heading=(iconName,title,sub,refresh=false)=>'<div class="dash-section-head"><span class="dash-icon">'+icon(iconName)+'</span><div><h2>'+title+'</h2><p>'+sub+'</p></div>'+(refresh?'<button class="wallet-refresh" type="button" data-action="refresh">تازه‌سازی</button>':'')+'</div>';
const errors={unpaid_invoice_restriction:"به دلیل صورتحساب پرداخت‌نشده یا محدودیت مالی، رتبه‌بندی تا رفع بدهی در دسترس نیست.",payment_documents_not_approved:'ابتدا مدارک باید توسط مدیریت تأیید شود.',payment_not_configured:'درگاه فعلاً فعال نیست؛ موجودی قبلی شما محفوظ است.',consultation_payment_required:'ابتدا خرید خدمات مشاوره‌ای را تکمیل کنید.',invalid_topup_amount:'مبلغ معتبر به تومان و در محدوده سقف درگاه وارد کنید.',request_amount_changed:'مبلغ درخواست قبلی تغییر کرده؛ صفحه را تازه کنید.',wallet_balance_limit:'سقف نگهداری کیف پول پر شده است؛ با پشتیبانی تماس بگیرید.',too_many_attempts:'کمی بعد دوباره تلاش کنید.'};
let requestAmount='';
let busy=false,requestId=crypto.randomUUID(),rankOffset=0,leaderboardPeak=0;
async function api(path,body){const r=await fetch('/api/fukatis/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok||!d.ok)throw Error(errors[d.error]||'دریافت اطلاعات ناموفق بود.');return d;}
function status(text){host.querySelectorAll('[data-wallet-status]').forEach(n=>n.textContent=text);}
function renderRanks(d,append=false){
  const list=host.querySelector('[data-wallet-ranks]');if(!append)list.replaceChildren();
  if(!append){leaderboardPeak=Math.max(0,...d.data.map(r=>Number(r.points)));}
  for(const r of d.data){
    const row=document.createElement('li');row.className='saman-rank-row'+(r.is_self?' self':'')+(r.rank<=3?' podium rank-'+r.rank:'');
    const width=leaderboardPeak>0?Math.max(0,Math.min(100,Number(r.points)/leaderboardPeak*100)):0;
    row.innerHTML='<span class="saman-rank-number">'+nf.format(r.rank)+'</span><div class="rank-person"><strong>'+esc(r.name)+(r.is_self?' <small class="rank-you">شما</small>':'')+'</strong><span class="saman-rank-track" aria-hidden="true"><i style="width:'+width+'%"></i></span></div><div class="rank-metric"><b>'+nf.format(Number(r.points))+'</b><small>امتیاز</small></div><div class="rank-amount"><b>'+toman(r.balance_rial)+'</b><small>موجودی تأییدشده</small></div>';
    list.append(row);
  }
  if(!d.total){const empty=document.createElement('li');empty.className='wallet-empty';empty.textContent='بعد از اولین واریز تأییدشده، نمودار مشارکت‌کنندگان در این بخش نمایش داده می‌شود.';list.append(empty);}
  rankOffset=d.offset+d.data.length;
  const more=host.querySelector('[data-action=more]');more.hidden=rankOffset>=d.total;more.textContent=rankOffset<=10?'مشاهده همه مشارکت‌کنندگان':'نمایش افراد بیشتر';
  host.querySelectorAll('[data-own-rank]').forEach(n=>n.textContent=d.own_rank?nf.format(d.own_rank):'—');
  host.querySelector('[data-rank-count]').textContent=nf.format(rankOffset)+' نفر از '+nf.format(d.total)+' مشارکت‌کننده';
  host.querySelector('[data-rank-date]').textContent='به‌روزرسانی: '+date(new Date(d.as_of*1000).toISOString());
  host.querySelector('[data-rank-error]').textContent='';
}
async function loadRanks(append=false){
  const d=await api('participation/leaderboard?offset='+(append?rankOffset:0)+'&limit='+(append?50:10));
  renderRanks(d,append);
}
async function load(){
  host.setAttribute('aria-busy','true');
  try{
    const d=await api('participation/summary');
    host.innerHTML='<section data-dashboard-view="overview"><div class="saman-wallet-stats"><article class="wallet-balance"><div class="wallet-stat-label">'+icon('wallet')+'موجودی کیف پول</div><strong>'+toman(d.wallet.balance_rial)+'</strong><small>فقط واریزهای بانکی تأییدشده</small></article><article><div class="wallet-stat-label">'+icon('chart')+'امتیاز مشارکت</div><strong>'+nf.format(Number(d.wallet.points))+'<em>امتیاز</em></strong><small>متناسب با مبلغ و زمان نگهداری</small></article><article><div class="wallet-stat-label">'+icon('overview')+'جایگاه شما</div><strong data-own-rank>—</strong><small>در میان مشارکت‌کنندگان دارای واریز</small></article></div><div class="wallet-overview-note">'+icon('chart')+'هر ۵۰ میلیون تومان در ۲۴ ساعت، یک امتیاز؛ مبلغ و زمان کمتر به نسبت محاسبه می‌شوند.</div></section>'+
    '<section data-dashboard-view="wallet" hidden><div class="wallet-page-grid"><article class="dash-card wallet-fund">'+heading('wallet','افزایش موجودی','شارژ کیف پول از درگاه بانکی',true)+'<div class="wallet-current"><span>موجودی تأییدشده شما</span><strong>'+toman(d.wallet.balance_rial)+'</strong></div><form class="saman-wallet-topup"><label for="wallet-amount">مبلغ واریز <small>تومان</small></label><div class="wallet-amount-input"><input id="wallet-amount" name="amount" inputmode="numeric" autocomplete="off" required placeholder="مثلاً ۵۰٬۰۰۰٬۰۰۰" /><span>تومان</span></div><small>حداقل ۱۰٬۰۰۰ تومان · سقف هر پرداخت: '+(d.payment.wallet_max_amount_rial?toman(d.payment.wallet_max_amount_rial):'تعیین نشده')+'</small><button type="submit" '+(!d.payment.ready||!d.wallet_eligible?'disabled':'')+'>ادامه در درگاه زیبال '+icon('arrow')+'</button></form>'+(!d.payment.ready?'<p class="saman-payment-notice">پرداخت اینترنتی فعلاً فعال نیست.</p>':!d.wallet_eligible?'<p class="saman-payment-notice">'+(d.documents_approved===false?'ابتدا مدارک باید توسط مدیریت تأیید شود.':'ابتدا ثبت فرم و خرید خدمات مشاوره‌ای را تکمیل کنید.')+'</p><button type="button" class="dash-text-button" data-open-view="'+(d.documents_approved===false?'document-review':'payments')+'">'+(d.documents_approved===false?'پیگیری مدارک':'رفتن به صورتحساب خدمات')+' '+icon('arrow')+'</button>':'')+(d.payment.mode==='test'?'<p class="saman-payment-notice">درگاه آزمایشی است؛ پرداخت آزمایشی موجودی یا امتیاز ایجاد نمی‌کند.</p>':'')+'<p data-wallet-status role="status" aria-live="polite"></p></article><aside class="dash-card wallet-how"><span class="dash-eyebrow">مبنای مشارکت</span><h2>هر روز نگهداری، سهمی از امتیاز.</h2><div class="wallet-formula"><b>۵۰ میلیون تومان</b><span>× ۲۴ ساعت</span><strong>۱ امتیاز</strong></div><p>امتیاز با مبلغ و مدت واقعی نگهداری محاسبه می‌شود؛ بخش اعشاری نیز در رتبه‌بندی اثر دارد.</p><p>خدمات مشاوره‌ای از کیف پول جداست. برداشت آنلاین فعال نیست و امتیاز به معنای سود نقدی یا تضمین تخصیص واحد نیست.</p></aside></div><article class="dash-card wallet-history">'+heading('receipt','گردش کیف پول','واریزی‌های تأییدشده و اصلاحات ثبت‌شدهٔ مدیریت')+'<div data-wallet-history></div></article></section>'+
    '<section data-dashboard-view="rankings" hidden class="dash-card rank-card">'+heading('chart','نمودار مشارکت‌کنندگان','مقایسه امتیاز و موجودی تأییدشده اعضا',true)+'<div class="rank-context"><span class="rank-live"><i></i>ترتیب بر اساس امتیاز</span><span data-rank-count>در حال دریافت…</span></div><div class="rank-columns" aria-hidden="true"><span>رتبه</span><span>نام و نمودار امتیاز</span><span>امتیاز</span><span>موجودی کیف پول</span></div><ol data-wallet-ranks aria-label="رتبه‌بندی مشارکت‌کنندگان بر اساس امتیاز"></ol><p data-rank-error role="status"></p><button class="rank-more" type="button" data-action="more" hidden>مشاهده همه مشارکت‌کنندگان</button><div class="rank-footnote"><span>طول میله‌ها نسبت به امتیاز نفر اول است؛ رتبه به مدت نگهداری هم وابسته است.</span><time data-rank-date></time></div><p class="rank-visibility">نام، امتیاز و موجودی تأییدشدهٔ اعضا در این فهرست برای اعضای واردشده نمایش داده می‌شود. شماره تماس و مدارک هویتی نمایش داده نمی‌شوند.</p></section>'+
    '<section data-dashboard-view="application" hidden class="dash-card">'+heading('folder','فرم اعلام آمادگی','نسخه ثبت‌شده و وضعیت پیامک پیگیری')+'<div class="readiness-state"><span class="dash-icon">'+icon('bell')+'</span><p data-sms-state></p><button type="button" data-action="sms">پیگیری ارسال کد</button></div><p data-wallet-status role="status" aria-live="polite"></p><details class="saman-readiness-details"><summary>مشاهده متن فرم ثبت‌شده</summary><p data-readiness-text></p></details><div class="wallet-privacy-note">نمایش رتبه‌بندی در نسخه جاری: نام، امتیاز و موجودی تأییدشدهٔ کیف پول برای اعضای واردشده قابل مشاهده است. متن فرم امضاشدهٔ قبلی بدون تغییر در سابقه شما نگهداری می‌شود.</div></section>';
    const history=host.querySelector('[data-wallet-history]');
    for(const e of d.wallet.history){const row=document.createElement('div');row.className='wallet-credit';row.innerHTML='<span class="credit-icon">'+icon('wallet')+'</span><div><strong>'+(e.kind==='adjustment'?'اصلاح کاهشی توسط مدیریت':'واریز تأییدشده')+'</strong><small>'+esc(date(e.created_at))+(e.reason?' · '+esc(e.reason):'')+'</small></div><b>'+(e.amount_rial<0?'− ':'+ ')+toman(Math.abs(e.amount_rial))+'</b>';history.append(row);}
    if(!d.wallet.history.length)history.innerHTML='<div class="wallet-empty">'+icon('receipt')+'<strong>هنوز واریزی ثبت نشده است</strong><span>واریز شما پس از تأیید بانکی اینجا نمایش داده می‌شود.</span></div>';
    host.querySelector('[data-readiness-text]').textContent=d.declaration?d.declaration.body+'\nنسخه: '+d.declaration.version+'\nتاریخ ثبت: '+date(d.declaration.accepted_at):'پرونده قدیمی شما محفوظ است؛ فرم اعلام آمادگی جدیدی ثبت نشده است.';
    host.querySelector('[data-sms-state]').textContent=({sent:'پیامک برای ارسال پذیرفته شده است.',pending:d.readiness_sms_configured?'کد پیگیری در صف ارسال است؛ دکمهٔ ارسال پیامک را بزنید.':'ارسال پیامک اطلاع‌رسانی در تنظیمات سرور فعال یا کامل نشده است.',failed:'سرویس پیامک درخواست را نپذیرفت؛ ثبت فرم محفوظ است.',unknown:'نتیجه ارسال نامشخص است؛ پشتیبانی باید بررسی کند.',sending:'پیامک در حال ارسال است.'})[d.sms?.state]||'پیامک جدیدی برای این پرونده ثبت نشده است.';
    host.querySelector('[data-action=sms]').hidden=!d.sms||['sent','unknown','sending'].includes(d.sms.state);
    document.dispatchEvent(new Event('saman-wallet-ready'));
    try{await loadRanks();}catch(e){host.querySelector('[data-rank-error]').textContent=e.message;host.querySelector('[data-rank-count]').textContent='دریافت رتبه‌بندی ناموفق بود';}
  }catch(e){host.innerHTML='<section class="dash-card"><p role="status">'+esc(e.message)+'</p><button type="button" data-action="refresh">تلاش دوباره</button></section>';}
  finally{host.setAttribute('aria-busy','false');}
}
host.addEventListener('input',e=>{if(e.target.matches('[name=amount]')&&!e.isComposing)formatAmountInput(e.target);});
host.addEventListener('compositionend',e=>{if(e.target.matches('[name=amount]'))formatAmountInput(e.target);});
host.addEventListener('submit',async e=>{
  const form=e.target;if(!form.matches('.saman-wallet-topup'))return;e.preventDefault();if(busy||form.dataset.prepared==='1')return;
  const amount=new FormData(form).get('amount'),canonical=String(amount).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[,٬\s]/g,'');
  if(canonical!==requestAmount){requestAmount=canonical;requestId=crypto.randomUUID();}
  busy=true;const button=form.querySelector('button');button.disabled=true;form.setAttribute('aria-busy','true');status('در حال اتصال به درگاه زیبال…');
  try{
    const payment=await prepareWalletPayment(api,{amount,requestId});form.dataset.prepared='1';form.querySelector('input').disabled=true;
    status('در حال انتقال به درگاه…');window.location.assign(payment.payment_url);
  }catch(error){delete form.dataset.prepared;form.querySelector('input').disabled=false;status(error.message);}
  finally{if(form.dataset.prepared!=='1'){busy=false;button.disabled=false;form.removeAttribute('aria-busy');}}
});
host.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-action]');if(!b||busy)return;busy=true;b.disabled=true;
  try{if(b.dataset.action==='refresh')await load();if(b.dataset.action==='more')await loadRanks(true);if(b.dataset.action==='sms'){await api('participation/sms',{});await load();}}
  catch(error){if(b.dataset.action==='more')host.querySelector('[data-rank-error]').textContent=error.message;else status(error.message);}
  finally{busy=false;b.disabled=false;}
});
load();
})();
