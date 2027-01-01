(() => {
  const messages = {
    guard_failed:'کد تصویر اشتباه است یا منقضی شده. دوباره تلاش کنید.',
    guard_cancelled:'بررسی امنیتی لغو شد. اطلاعات فرم باقی مانده است.',
    guard_unavailable:'تصویر امنیتی بارگذاری نشد. دوباره تلاش کنید.',
    otp_throttled:'بین دو پیامک یک دقیقه فاصله لازم است. سقف هر شماره ۵ پیامک در ساعت است.',
    too_many_attempts:'تعداد درخواست‌ها زیاد است. چند دقیقه بعد دوباره تلاش کنید.'
  };
  async function token(action) {
    const dialog = document.createElement('dialog');
    dialog.dir='rtl';
    dialog.setAttribute('aria-labelledby','human-title');
    dialog.style.cssText='margin:auto;width:min(340px,92vw);padding:24px;border:1px solid #d4e0ee;border-radius:22px;background:white;color:#103758;font:inherit;text-align:center;box-shadow:0 20px 80px #09244455';
    dialog.innerHTML = `<form style="display:grid;gap:14px">
      <strong id="human-title">بررسی امنیتی</strong>
      <label for="human-answer">۵ رقم تصویر را از چپ به راست وارد کنید</label>
      <div style="display:flex;align-items:center;justify-content:center;gap:8px">
        <img width="178" height="56" alt="کد امنیتی">
        <button type="button" aria-label="تصویر جدید" style="font-size:24px;width:40px;height:44px;border:0;border-radius:10px;background:#eaf3ff;color:#155996;cursor:pointer">↻</button>
      </div>
      <input id="human-answer" dir="ltr" inputmode="numeric" autocomplete="off" maxlength="5" required style="font:inherit;font-size:21px;letter-spacing:7px;text-align:center;border:1px solid #a9bed5;border-radius:12px;padding:10px;width:100%;box-sizing:border-box">
      <small role="status"></small>
      <button type="submit" style="font:inherit;border:0;cursor:pointer;border-radius:12px;color:white;background:#1468cb;padding:11px">تأیید و ادامه</button>
      <button type="button" style="font:inherit;border:0;background:transparent;color:#37536e;cursor:pointer;padding:6px">بازگشت به فرم</button>
    </form>`;
    document.body.append(dialog);
    const [refresh,submit,cancel]=dialog.querySelectorAll('button');
    const input=dialog.querySelector('input'), status=dialog.querySelector('small');
    let id, result;
    async function load() {
      submit.disabled=refresh.disabled=true;
      id=null;input.value='';status.textContent='در حال دریافت تصویر…';
      dialog.querySelector('img').removeAttribute('src');
      try {
        const response=await fetch('/api/fukatis/human-check?action='+action,{cache:'no-store',signal:AbortSignal.timeout(10000)});
        if(!response.ok)throw new Error(response.status===429?'too_many_attempts':'guard_unavailable');
        const data=await response.json();
        dialog.querySelector('img').src=data.image;
        id=data.id;status.textContent='اعتبار تصویر ۳ دقیقه است.';
        submit.disabled=false;input.focus();
      } catch(error) {status.textContent=messages[error.message]||messages.guard_unavailable;}
      finally {refresh.disabled=false;}
    }
    refresh.onclick=load;
    cancel.onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const code=input.value.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15));
      if(!id||!/^\d{5}$/.test(code)){status.textContent='هر پنج رقم را وارد کنید.';return;}
      result=id+':'+code;dialog.close();
    };
    return new Promise((resolve,reject)=>{
      dialog.onclose=()=>{dialog.remove();if(result)resolve(result);else reject(new Error('guard_cancelled'));};
      dialog.showModal();load();
    });
  }
  window.samanHuman={token,message:code=>messages[code]};
})();
