import {asciiDigits,passwordRules} from '../assets/form-helpers.js?v=20261212-ux-4';
const fieldIds=['aiinv_fullname','aiinv_phone','aiinv_username','aiinv_password','aiinv_nid','aiinv_license'];
const messages={
  aiinv_fullname:v=>v.trim().length>=3?'':'نام و نام خانوادگی را کامل وارد کنید (حداقل ۳ کاراکتر).',
  aiinv_phone:v=>/^09\d{9}$/.test(asciiDigits(v).replace(/\D/g,''))?'':'شماره همراه ۱۱ رقمی و با ۰۹ شروع می‌شود.',
  aiinv_username:v=>!v.trim()||/^[A-Za-z0-9@._-]{4,60}$/.test(v.trim())?'':'نام کاربری باید ۴ تا ۶۰ حرف انگلیسی، عدد یا @ . _ - باشد.',
  aiinv_password:v=>Object.values(passwordRules(v)).every(Boolean)?'':'رمز عبور هنوز شرایط لازم را ندارد.',
  aiinv_nid:v=>/^\d{10}$/.test(asciiDigits(v).replace(/\D/g,''))?'':'کد ملی باید دقیقاً ۱۰ رقم باشد.',
  aiinv_license:v=>v.trim()?'':'شماره جواز کسب را وارد کنید.'
};
const password=document.querySelector('#aiinv_password'),verdict=document.querySelector('[data-password-verdict]');
const touched=new Set();
for(const id of fieldIds){
  const input=document.getElementById(id),error=document.createElement('p');
  error.className='signup-field-error';error.id=id+'-error';error.hidden=true;
  input.closest('.aiinv-field').append(error);
  input.setAttribute('aria-describedby',[input.getAttribute('aria-describedby'),error.id,id==='aiinv_password'?'password-feedback':''].filter(Boolean).join(' '));
  input.addEventListener('blur',()=>{touched.add(id);check(id);});
  input.addEventListener('input',()=>{if(touched.has(id))check(id);});
}
function check(id){
  const input=document.getElementById(id),message=messages[id](input.value),error=document.getElementById(id+'-error');
  error.textContent=message;error.hidden=!message;input.setAttribute('aria-invalid',String(Boolean(message)));
  return !message;
}
function passwordFeedback(){
  const rules=passwordRules(password.value),ok=Object.values(rules).every(Boolean),started=password.value.length>0;
  document.querySelectorAll('[data-rule]').forEach(li=>{li.dataset.valid=String(rules[li.dataset.rule]);});
  verdict.textContent=!started?'حداقل ۱۰ کاراکتر، شامل حرف انگلیسی و عدد':ok?'✓ رمز قابل قبول است':'شرایط باقی‌مانده را کامل کنید';
  document.querySelector('.password-feedback ul').hidden=!started||ok;
  verdict.dataset.accepted=String(started&&ok);
  password.setAttribute('aria-invalid',String(started&&!ok));
}
password.addEventListener('input',passwordFeedback);passwordFeedback();
const consent=document.querySelector('#aiinv_consultation'),consentError=document.createElement('p');
consentError.className='signup-field-error';consentError.id='consultation-error';consentError.hidden=true;
consent.closest('.saman-consultation').append(consentError);consent.setAttribute('aria-describedby',consentError.id);
consent.addEventListener('change',()=>{if(consent.checked){consentError.hidden=true;consent.setAttribute('aria-invalid','false');}});
function validate(){
  let first=null;
  for(const id of fieldIds){touched.add(id);if(!check(id)&&!first)first=document.getElementById(id);}
  if(!first){
    const files=['aiinv_file_nid','aiinv_file_license'];
    if(window.SamanRegistrationUI&&!window.SamanRegistrationUI.validate(files))first=files.map(id=>document.getElementById(id)).find(n=>n.getAttribute('aria-invalid')==='true');
    consentError.hidden=consent.checked;consentError.textContent=consent.checked?'':'برای ادامه، پذیرش هزینه خدمات مشاوره‌ای لازم است.';
    consent.setAttribute('aria-invalid',String(!consent.checked));if(!consent.checked&&!first)first=consent;
  }
  if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return false;}
  return true;
}
window.SamanSignupUX={validate};
