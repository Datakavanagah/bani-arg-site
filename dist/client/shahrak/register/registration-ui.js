(() => {
  'use strict';
  const states = new Map();
  const number = value => new Intl.NumberFormat('fa-IR').format(value);
  function status(id, phase, message, value) {
    const item = states.get(id); if (!item) return;
    item.panel.dataset.state = phase;
    item.message.textContent = message;
    item.progress.hidden = !['uploading','processing','success','error'].includes(phase);
    if (value == null) item.progress.removeAttribute('value'); else item.progress.value = value;
  }
  function fileError(input) {
    const file = input.files[0];
    if (!file) return 'فایلی انتخاب نشده است.';
    if (!file.size) return 'فایل خالی است؛ فایل دیگری انتخاب کنید.';
    if (file.size > 5 * 1024 * 1024) return 'حجم فایل بیشتر از ۵ مگابایت است.';
    const signature = input.id === 'aiinv_sig_upload';
    if (!(signature ? /\.(jpe?g|png)$/i : /\.(jpe?g|png|pdf)$/i).test(file.name)) return signature ? 'فقط تصویر JPG یا PNG برای امضا مجاز است.' : 'فرمت فایل مجاز نیست؛ JPG، PNG یا PDF انتخاب کنید.';
    if (file.type && !(signature ? ['image/jpeg','image/png'] : ['image/jpeg','image/png','application/pdf']).includes(file.type)) return 'نوع فایل با فرمت‌های مجاز مطابقت ندارد.';
    return '';
  }
  function validate(ids) {
    let valid = true;
    ids.forEach(id => {
      const item = states.get(id); if (!item) return;
      const error = fileError(item.input);
      item.input.setAttribute('aria-invalid', String(Boolean(error)));
      if (error) { valid = false; status(id,'error',`! ${error}`,0); }
      else status(id,'ready',`${item.input.files[0].name} — آماده ارسال؛ هنوز آپلود نشده است.`,0);
    });
    return valid;
  }
  document.querySelectorAll('.aiinv-file').forEach(input => {
    const panel = document.createElement('div'); panel.className = 'saman-upload-feedback'; panel.dataset.state = 'idle';
    const message = document.createElement('p'); message.id = `${input.id}-feedback`; message.setAttribute('role','status'); message.setAttribute('aria-live','polite'); message.textContent = 'فایل را انتخاب کنید؛ ارسال هنگام ادامه این مرحله انجام می‌شود.';
    const progress = document.createElement('progress'); progress.max = 100; progress.value = 0; progress.hidden = true; progress.setAttribute('aria-label','پیشرفت ارسال بسته فایل‌ها');
    panel.append(message,progress); input.closest('.aiinv-drop').append(panel);
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'),message.id].filter(Boolean).join(' '));
    states.set(input.id,{input,panel,message,progress}); input.addEventListener('change',()=>validate([input.id]));
  });
  function fail(ids, message) { ids.forEach(id=>status(id,'error',`! ${message}`,0)); }
  function send(url, data, ids) {
    return new Promise((resolve,reject) => {
      const xhr = new XMLHttpRequest();
      ids.forEach(id=>{ const item=states.get(id); if(item)item.input.disabled=true; status(id,'uploading','در حال ارسال بسته فایل‌ها…',0); });
      xhr.open('POST',url); xhr.timeout = 120000;
      xhr.upload.onprogress = event => {
        const percent = event.lengthComputable ? Math.min(100,Math.round(event.loaded/event.total*100)) : null;
        ids.forEach(id=>status(id,'uploading',percent == null ? 'در حال ارسال بسته فایل‌ها…' : `ارسال بسته فایل‌ها: ${number(percent)}٪`,percent));
      };
      xhr.upload.onload = () => ids.forEach(id=>status(id,'processing','ارسال انجام شد؛ در انتظار تأیید سرور…',100));
      xhr.onload = () => {
        if(xhr.status < 200 || xhr.status > 599) return reject(new Error('request_failed'));
        resolve(new Response(xhr.responseText,{status:xhr.status,headers:{'content-type':'application/json'}}));
      };
      xhr.onerror = () => reject(new Error('request_failed'));
      xhr.ontimeout = () => reject(new Error('upload_timeout'));
      xhr.onabort = () => reject(new Error('upload_aborted'));
      xhr.onloadend = () => ids.forEach(id=>{const item=states.get(id);if(item)item.input.disabled=false;});
      try { xhr.send(data); } catch (_) {
        ids.forEach(id=>{const item=states.get(id);if(item)item.input.disabled=false;});
        reject(new Error('request_failed'));
      }
    });
  }
  function success(ids) { ids.forEach(id=>status(id,'success','✓ فایل ارسال شد و سرور ثبت آن را تأیید کرد.',100)); }
  document.querySelector('#aiinv_sig_clear')?.addEventListener('click',()=>status('aiinv_sig_upload','idle','فایل را انتخاب کنید؛ ارسال هنگام ادامه این مرحله انجام می‌شود.',0));
  function properties(items) {
    const select = document.querySelector('#aiinv_property_type');
    if (!select) return;
    const previous = select.value;
    select.replaceChildren(new Option('نوع ملک را انتخاب کنید',''));
    const group = document.createElement('fieldset'); group.className='saman-property-options';
    const legend = document.createElement('legend'); legend.textContent='نوع ملک و ظرفیت قابل درخواست'; group.append(legend);
    items.forEach(item=>{
      const available=Number(item.available)||0;
      const option=new Option(`${item.label} | پیش‌پرداخت ${number(item.deposit_toman)} تومان | ظرفیت ${number(available)}`,item.code);
      option.dataset.available=String(available);option.disabled=available<1;select.append(option);
      const label=document.createElement('label');label.className='saman-property-choice';
      const radio=document.createElement('input');radio.type='radio';radio.name='saman-property-choice';radio.value=item.code;radio.disabled=available<1;
      const detail=document.createElement('span'),title=document.createElement('strong'),price=document.createElement('span'),stock=document.createElement('span');
      title.textContent=item.label;price.className='saman-property-price';price.textContent=`پیش‌پرداخت ${number(item.deposit_toman)} تومان`;stock.className='saman-property-stock';stock.textContent=available>0?`${number(available)} موقعیت قابل درخواست`:'ظرفیت تکمیل';
      detail.append(title,price,stock);label.append(radio,detail);group.append(label);
      radio.addEventListener('change',()=>{select.value=radio.value;select.dispatchEvent(new Event('change',{bubbles:true}));});
    });
    const old = select.parentElement.querySelector('.saman-property-options');if(old)old.remove();
    select.after(group);select.value=previous;
    select.addEventListener('change',()=>group.querySelectorAll('input').forEach(radio=>{radio.checked=radio.value===select.value;}));
    group.querySelectorAll('input').forEach(radio=>{radio.checked=radio.value===select.value;});
    select.hidden=true;
    const caption=select.parentElement.querySelector('.aiinv-label');if(caption)caption.hidden=true;
  }
  window.SamanRegistrationUI={validate,send,fail,success,properties};
})();
