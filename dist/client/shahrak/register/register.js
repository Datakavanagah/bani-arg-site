(function () {
  'use strict';
  var flow = document.querySelector('.aiinv-flow');
  var storageKey = 'bani-arg-registration-flow';
  var savedFlow = {};
  try { savedFlow = JSON.parse(sessionStorage.getItem(storageKey) || '{}'); } catch (_) { savedFlow = {}; }
  var token = typeof savedFlow.token === 'string' ? savedFlow.token : '';
  var signup = {};
  var canvas = document.querySelector('#aiinv_signature');
  var ctx = canvas && canvas.getContext('2d');
  var drawing = false;
  var signed = false;
  var uploadUI = window.SamanRegistrationUI;
  var declarationVersion='';
  document.querySelectorAll('.aiinv-field input,.aiinv-field select,.aiinv-drop input').forEach(function (control) { var box=control.closest('.aiinv-field,.aiinv-drop'); var label=box&&box.querySelector('.aiinv-label,b'); if(label&&!control.getAttribute('aria-label'))control.setAttribute('aria-label',label.textContent.trim()); });
  if(canvas){canvas.setAttribute('role','img');canvas.setAttribute('aria-label','کادر رسم امضای دیجیتال');canvas.setAttribute('tabindex','0');}

  function $(selector) { return document.querySelector(selector); }
  function digits(value) { return String(value || '').replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); }
  function toast(message, type) {
    var node = document.querySelector('.aiinv-toast');
    node.textContent = message;
    node.className = 'aiinv-toast show' + (type === 'error' ? ' error' : '');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { node.className = 'aiinv-toast'; }, type === 'error' ? 5200 : 3000);
  }
  function setLoading(button, loading, label) {
    if (!button) return;
    if (loading) { button.dataset.label = button.textContent; button.disabled = true; button.textContent = label || 'در حال پردازش...'; }
    else { button.disabled = false; button.textContent = button.dataset.label || button.textContent; }
  }
  function setStep(step) {
    flow.dataset.step = String(step);
    document.querySelectorAll('.aiinv-step-pane').forEach(function (pane) { pane.style.display = Number(pane.dataset.step) === step ? '' : 'none'; });
    document.querySelectorAll('.aiinv-step').forEach(function (item) { item.classList.toggle('active', Number(item.dataset.step) === step); });
    if (step === 3) setTimeout(resizeCanvas, 30);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function rememberFlow(step) {
    try { sessionStorage.setItem(storageKey, JSON.stringify({ token:token, step:step, expires_at:Date.now()+2*60*60*1000 })); } catch (_) {}
  }
  function clearFlow() { try { sessionStorage.removeItem(storageKey); } catch (_) {} }
  function showResult(body) {
    $('#aiinv_result_property').textContent=body.property_label;
    $('#aiinv_result_user').textContent=body.username;
    $('#aiinv_result_phone').textContent=body.phone;
    $('#aiinv_track').textContent=body.tracking_code;
    var status=document.querySelector('#saman-readiness-sms-result');
    if(!status){status=document.createElement('p');status.id='saman-readiness-sms-result';status.className='aiinv-note';$('#aiinv_track').parentElement?.after(status);}
    status.textContent=body.sms_state==='sent'?'پیامک کد پیگیری برای ارسال پذیرفته شد.':'فرم ثبت شده و کد پیگیری محفوظ است؛ وضعیت ارسال پیامک را از پنل پیگیری کنید.';
  }
  function errorText(code) {
    if(window.samanHuman.message(code))return window.samanHuman.message(code);
    var map = {
      invalid_registration_fields:'اطلاعات واردشده کامل یا معتبر نیست.', registration_exists:'این نام کاربری، شماره تماس یا کد ملی قبلاً ثبت شده است.', invalid_license_code:'شماره جواز در فهرست مجاز ثبت‌نام یافت نشد؛ شماره را بررسی کنید یا با پشتیبانی تماس بگیرید.', property_unavailable:'ظرفیت این نوع ملک تکمیل شده است.', invalid_document:'یکی از فایل‌ها خالی یا بیش از ۵ مگابایت است.', invalid_document_type:'فرمت مدرک مجاز نیست؛ فقط JPG، PNG یا PDF انتخاب کنید.', invalid_document_content:'محتوای یکی از مدارک معتبر یا کامل نیست؛ فایل را دوباره با فرمت JPG، PNG یا PDF ذخیره و بارگذاری کنید.', storage_unavailable:'فضای امن مدارک در دسترس نیست.', verification_failed:'کد پیامکی نامعتبر یا منقضی شده است.', sms_not_configured:'سامانه پیامکی هنوز فعال نشده است؛ با پشتیبانی تماس بگیرید.', sms_delivery_failed:'ارسال پیامک ناموفق بود؛ کمی بعد دوباره تلاش کنید.', auth_not_configured:'کلید امنیتی سامانه تنظیم نشده است؛ با پشتیبانی تماس بگیرید.', too_many_attempts:'تعداد تلاش‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.', invalid_registration_token:'مهلت ثبت‌نام تمام شده؛ لطفاً دوباره شروع کنید.', invalid_registration_state:'وضعیت این ثبت‌نام اجازه ادامه فرایند را نمی‌دهد؛ ثبت‌نام را از ابتدا شروع کنید.', registration_not_verified:'تأیید اطلاعات و قوانین کامل نشده است.', payload_too_large:'حجم مجموع فایل‌ها بیش از حد مجاز است.', internal_error:'در پردازش ثبت‌نام خطای موقت سرور رخ داد؛ کمی بعد دوباره تلاش کنید.', request_failed:'ارتباط با سرور ثبت‌نام برقرار نشد؛ اتصال اینترنت را بررسی کنید.'
    };
    map.upload_timeout='مهلت ارسال فایل تمام شد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.';
    map.declaration_acceptance_required='نسخهٔ فرم اعلام آمادگی تغییر کرده یا تأیید آن کامل نیست؛ صفحه را تازه و متن فرم را دوباره بررسی کنید.';
    map.upload_aborted='ارسال فایل متوقف شد؛ دوباره تلاش کنید.';
    return map[code] || 'ارتباط با سامانه ناموفق بود؛ دوباره تلاش کنید.';
  }
  async function jsonResponse(response) {
    var body = await response.json().catch(function () { return {}; });
    if (!response.ok || body.ok === false) throw new Error(body.error || 'request_failed');
    return body;
  }
  async function loadDeclaration(){try{var body=await jsonResponse(await fetch('/api/fukatis/participation/config',{cache:'no-store'}));declarationVersion=body.declaration_version;$('#saman-declaration-body').textContent=body.declaration_body;$('#saman-declaration-version').textContent='نسخه فرم: '+declarationVersion;}catch(_){$('#saman-declaration-body').textContent='دریافت متن فرم ناموفق بود؛ صفحه را تازه کنید.';}}

  document.querySelectorAll('[data-prev]').forEach(function (button) { button.addEventListener('click', function () { setStep(Number(button.dataset.prev)); }); });

  $('#aiinv_step1_submit').addEventListener('click', async function () {
    var button = this;
    if(window.SamanSignupUX&&!window.SamanSignupUX.validate())return;
    signup = {
      full_name: $('#aiinv_fullname').value.trim(), phone: digits($('#aiinv_phone').value).replace(/\D/g,''), username: $('#aiinv_username').value.trim() || ('user_' + Date.now()), password: $('#aiinv_password').value, national_id: digits($('#aiinv_nid').value).replace(/\D/g,''), license_number: digits($('#aiinv_license').value).trim()
    };
    if (!signup.full_name) return toast('نام و نام خانوادگی را وارد کنید','error');
    if (!/^09\d{9}$/.test(signup.phone)) return toast('شماره موبایل معتبر نیست','error');
    if (signup.password.length < 10 || !/[A-Za-z]/.test(signup.password) || !/\d/.test(signup.password)) return toast('رمز عبور باید حداقل ۱۰ کاراکتر و شامل حرف انگلیسی و عدد باشد','error');
    if (!/^\d{10}$/.test(signup.national_id)) return toast('کد ملی باید ۱۰ رقم باشد','error');
    if (!signup.license_number) return toast('شماره جواز کسب را وارد کنید','error');
    if (!$('#aiinv_consultation').checked) return toast('خرید خدمات مشاوره‌ای به مبلغ ۱٬۰۰۰٬۰۰۰ تومان را تأیید کنید.','error');
    if (!$('#aiinv_file_nid').files[0] || !$('#aiinv_file_license').files[0]) return toast('تصویر کارت ملی و جواز را انتخاب کنید','error');
    var fileIds = ['aiinv_file_nid','aiinv_file_license'];
    if (uploadUI && !uploadUI.validate(fileIds)) return toast('خطای فایل‌ها را زیر هر مدرک بررسی کنید.','error');
    var data = new FormData(); Object.keys(signup).forEach(function (key) { data.set(key, signup[key]); });
    if(!document.querySelector('#aiinv_terms').checked)return toast('پذیرش قوانین برای ثبت‌نام الزامی است','error');
    data.set('accept_terms','1');data.set('terms_version','saman-2026-12-13-v1');
    data.set('accept_consultation','1');
    data.set('bank_loan', $('#aiinv_bank_loan').checked ? '1' : '0'); data.set('identity_file', $('#aiinv_file_nid').files[0]); data.set('license_file', $('#aiinv_file_license').files[0]);
    setLoading(button,true,'در حال بارگذاری مدارک...');
    try { data.set('humanToken',await window.samanHuman.token('register')); var body = await jsonResponse(await (uploadUI ? uploadUI.send('/api/fukatis/register',data,fileIds) : fetch('/api/fukatis/register',{method:'POST',body:data}))); if(uploadUI)uploadUI.success(fileIds); token=body.token; rememberFlow(2); toast('اطلاعات ثبت شد؛ کد تایید را وارد کنید'); setStep(2); }
    catch(error){ if(uploadUI&&!error.message.startsWith('guard_'))uploadUI.fail(fileIds,errorText(error.message)); toast(errorText(error.message),'error'); }
    finally{ setLoading(button,false); }
  });

  $('#aiinv_step2_verify').addEventListener('click', async function () {
    var button=this, code=digits($('#aiinv_otp').value).replace(/\D/g,'');
    if(code.length!==6)return toast('کد ۶ رقمی پیامک‌شده را وارد کنید','error');
    setLoading(button,true);
    try { await jsonResponse(await fetch('/api/fukatis/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:token,code:code})})); rememberFlow(3); toast('احراز هویت اولیه موفق بود'); setStep(3); }
    catch(error){toast(errorText(error.message),'error');} finally{setLoading(button,false);}
  });

  $('#aiinv_otp_resend').addEventListener('click',async function(){
    var button=this;if(!token)return toast('ابتدا ثبت‌نام را شروع کنید','error');setLoading(button,true,'در حال ارسال...');
    try{await jsonResponse(await fetch('/api/fukatis/verify/resend',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:token,humanToken:await window.samanHuman.token('resend')})}));toast('کد تأیید جدید ارسال شد');}
    catch(error){toast(errorText(error.message),'error');}finally{setLoading(button,false);}
  });

  function resizeCanvas(){ if(!canvas)return; var rect=canvas.getBoundingClientRect(); var ratio=Math.max(1,window.devicePixelRatio||1); canvas.width=Math.max(300,Math.round(rect.width*ratio)); canvas.height=Math.max(150,Math.round(rect.height*ratio)); ctx=canvas.getContext('2d'); ctx.scale(ratio,ratio); ctx.strokeStyle='#153b67';ctx.lineWidth=2.4;ctx.lineCap='round';ctx.lineJoin='round'; signed=false; }
  function point(event){var rect=canvas.getBoundingClientRect();return{x:event.clientX-rect.left,y:event.clientY-rect.top};}
  if(canvas){canvas.addEventListener('pointerdown',function(event){drawing=true;signed=true;canvas.setPointerCapture(event.pointerId);var p=point(event);ctx.beginPath();ctx.moveTo(p.x,p.y);});canvas.addEventListener('pointermove',function(event){if(!drawing)return;var p=point(event);ctx.lineTo(p.x,p.y);ctx.stroke();});canvas.addEventListener('pointerup',function(){drawing=false;});canvas.addEventListener('pointercancel',function(){drawing=false;});}
  $('#aiinv_sig_clear').addEventListener('click',function(){ctx.clearRect(0,0,canvas.width,canvas.height);signed=false;$('#aiinv_sig_upload').value='';toast('امضا پاک شد');});
  $('#aiinv_sig_upload').addEventListener('change',function(){if(this.files[0])signed=true;});
  function canvasFile(){return new Promise(function(resolve){canvas.toBlob(function(blob){resolve(new File([blob],'signature.png',{type:'image/png'}));},'image/png',.88);});}

  $('#aiinv_step3_finish').addEventListener('click',async function(){
    var button=this, upload=$('#aiinv_sig_upload').files[0];
    var fileIds=upload?['aiinv_sig_upload']:[];
    if(uploadUI && upload && !uploadUI.validate(fileIds))return toast('خطای فایل امضا را بررسی کنید.','error');
    if(!declarationVersion)return toast('ابتدا متن فرم اعلام آمادگی باید دریافت شود.','error');
    if(!signed&&!upload)return toast('لطفاً فرم اعلام آمادگی را امضا کنید','error');
    if(!$('#aiinv_accept').checked||!$('#aiinv_kyc_simple').checked)return toast('تایید قوانین و مالکیت مدارک لازم است','error');
    setLoading(button,true,'در حال ثبت نهایی...');
    try{
      var data=new FormData();data.set('token',token);data.set('accept_readiness','1');data.set('declaration_version',declarationVersion);data.set('confirm_identity','1');data.set('signature_file',upload||await canvasFile());
      var body=await jsonResponse(await (uploadUI ? uploadUI.send('/api/fukatis/finalize',data,fileIds) : fetch('/api/fukatis/finalize',{method:'POST',body:data})));
      if(uploadUI)uploadUI.success(fileIds);
      showResult(body);clearFlow();toast('پرونده ثبت شد؛ پرداخت خدمات مشاوره‌ای را تکمیل کنید');setStep(4);
    }catch(error){if(uploadUI)uploadUI.fail(fileIds,errorText(error.message));toast(errorText(error.message),'error');}finally{setLoading(button,false);}
  });
  addEventListener('resize',function(){if(flow.dataset.step==='3')resizeCanvas();});
  async function restoreFlow() {
    if(!token || Number(savedFlow.expires_at||0)<=Date.now()) { clearFlow(); return; }
    var button=$('#aiinv_step1_submit');setLoading(button,true,'در حال بازیابی ثبت‌نام...');
    try {
      var body=await jsonResponse(await fetch('/api/fukatis/registration/resume',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:token})}));
      if(body.step===4){showResult(body);clearFlow();}else rememberFlow(body.step);
      setStep(body.step);toast('ثبت‌نام قبلی بازیابی شد؛ از همین مرحله ادامه دهید.');
    } catch(error) {
      if(['invalid_registration_token','invalid_registration_state'].includes(error.message)) clearFlow();
      toast('برای ادامهٔ ثبت‌نام قبلی، از بخش ورود با نام کاربری و رمز عبور خود وارد شوید.','error');
      var link=document.createElement('a');link.href='../login/';link.className='aiinv-btn';link.textContent='ورود و ادامهٔ ثبت‌نام';button.after(link);
    } finally {setLoading(button,false);}
  }
  restoreFlow();
  loadDeclaration();
})();
