const form = document.querySelector('#login-form');
const errorBox = document.querySelector('#login-error');
const passwordInput = document.querySelector('#login-password');
const showPassword = document.querySelector('#show-password');

showPassword.addEventListener('change', () => {
  passwordInput.type = showPassword.checked ? 'text' : 'password';
  showPassword.closest('label').classList.toggle('checked', showPassword.checked);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button');
  errorBox.hidden = true;
  button.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form));
    const response = await fetch('/api/auth/login', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(values) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.ok) throw new Error(body.error || 'login_failed');
    const next = new URLSearchParams(location.search).get('next');
    location.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/admin');
  } catch (error) {
    const messages = { invalid_credentials:'نام کاربری یا رمز عبور صحیح نیست.', too_many_attempts:'تعداد تلاش‌ها زیاد بود؛ ده دقیقه بعد دوباره امتحان کنید.', auth_not_configured:'ورود مدیریت هنوز پیکربندی نشده است.' };
    errorBox.textContent = messages[error.message] || 'ورود انجام نشد؛ دوباره تلاش کنید.';
    errorBox.hidden = false;
  } finally { button.disabled = false; }
});
