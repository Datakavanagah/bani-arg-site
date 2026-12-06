const state = { projects: [], leads: [], messages: [], posts: [], fukatis: [], stats: null, services: null };
const numberFa = new Intl.NumberFormat('fa-IR');
const dateFa = new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' });
const dateTimeFa = new Intl.DateTimeFormat('fa-IR', { dateStyle:'medium', timeStyle:'short' });
const statusLabels = { new: 'جدید', reviewing: 'در حال بررسی', contacted: 'تماس گرفته شد', qualified: 'واجد شرایط', closed: 'بسته‌شده' };
const categoryLabels = { infra: 'زیرساختی', digital: 'زیست‌بوم هوشمند', deep: 'فناوری عمیق' };
const projectStatusLabels = { active: 'در دست اجرا', pilot: 'پایلوت', study: 'مطالعه', concept: 'مفهومی', completed: 'تکمیل‌شده', paused: 'متوقف' };
const fukatisStatusLabels = { pending_verification:'در انتظار تأیید', verified:'تأیید اولیه', completed:'ثبت نهایی', reviewing:'در حال بررسی', approved:'تأیید مدیریت', rejected:'رد شده' };

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[char]));

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) { location.replace('/admin/login'); throw new Error('authentication_required'); }
  if (!response.ok || body.ok === false) throw new Error(body.error || `HTTP ${response.status}`);
  return body;
}

async function loadAdminProfile() {
  try {
    const session = await api('/api/auth/session');
    if (session.username) $('#admin-username').value = session.username;
  } catch { /* api redirects when the session has expired */ }
}

function toast(message, error = false) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.toggle('error', error);
  node.classList.add('show');
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => node.classList.remove('show'), 3200);
}

function setConnectionError(show) { $('#connection-banner').hidden = !show; }

function switchView(name) {
  $$('.dashboard-view').forEach((view) => view.classList.toggle('active', view.id === `view-${name}`));
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === name));
  const view = $(`#view-${name}`);
  $('#view-title').textContent = view?.dataset.title || 'داشبورد';
  $('#view-eyebrow').textContent = view?.dataset.eyebrow || 'بانی ارگ';
  $('#sidebar').classList.remove('open');
  $('.mobile-sidebar-toggle').setAttribute('aria-expanded', 'false');
  history.replaceState(null, '', `#${name}`);
}

function renderStats() {
  const stats = state.stats || {};
  $('#kpi-projects').textContent = numberFa.format(stats.projects?.total || 0);
  $('#kpi-active').textContent = numberFa.format(stats.projects?.active || 0);
  $('#kpi-leads').textContent = numberFa.format(stats.leads?.total || 0);
  $('#kpi-new-leads').textContent = numberFa.format(stats.leads?.new_count || 0);
  $('#kpi-progress').textContent = numberFa.format(stats.projects?.avg_progress || 0);
  $('#kpi-posts').textContent = numberFa.format(stats.posts?.published || 0);
  $('#kpi-all-posts').textContent = numberFa.format(stats.posts?.total || 0);
  const newLeads = Number(stats.leads?.new_count || 0);
  $('#lead-badge').hidden = newLeads === 0;
  $('#lead-badge').textContent = numberFa.format(newLeads);
  const pendingFukatis = Number(stats.fukatis?.pending || 0);
  $('#fukatis-badge').hidden = pendingFukatis === 0;
  $('#fukatis-badge').textContent = numberFa.format(pendingFukatis);
}

function renderOverview() {
  const top = [...state.projects].sort((a,b) => b.progress - a.progress).slice(0, 5);
  $('#overview-progress').innerHTML = top.map((project) => `<div class="progress-item"><div><strong>${escapeHtml(project.title)}</strong><span>${escapeHtml(project.status_label)}</span></div><div class="progress-track"><i style="width:${Number(project.progress)}%"></i></div><strong>${numberFa.format(project.progress)}%</strong></div>`).join('') || '<p class="empty-state">پروژه‌ای ثبت نشده است.</p>';

  const counts = { infra: 0, digital: 0, deep: 0 };
  state.projects.forEach((project) => { if (counts[project.category] !== undefined) counts[project.category] += 1; });
  const total = Math.max(1, state.projects.length);
  const infraEnd = counts.infra / total * 100;
  const digitalEnd = infraEnd + counts.digital / total * 100;
  $('#category-donut').style.background = `conic-gradient(var(--cyan) 0 ${infraEnd}%, #168cff ${infraEnd}% ${digitalEnd}%, #8b6cff ${digitalEnd}% 100%)`;
  $('#donut-total').textContent = numberFa.format(state.projects.length);
  const colors = { infra: 'var(--cyan)', digital: '#168cff', deep: '#8b6cff' };
  $('#category-legend').innerHTML = Object.entries(counts).map(([key,value]) => `<div class="legend-row"><span><i style="background:${colors[key]}"></i>${categoryLabels[key]}</span><strong>${numberFa.format(value)}</strong></div>`).join('');

  $('#recent-leads').innerHTML = state.leads.slice(0, 4).map((lead) => `<div class="mini-lead"><i>${escapeHtml(lead.name.slice(0,2))}</i><div><strong>${escapeHtml(lead.name)}</strong><small>${escapeHtml(lead.company || lead.interest)}</small></div><time>${dateFa.format(new Date(`${lead.created_at}Z`))}</time></div>`).join('') || '<p class="empty-state">هنوز درخواستی ثبت نشده است.</p>';
}

function projectRows() {
  const query = $('#project-search').value.trim().toLowerCase();
  const category = $('#project-category-filter').value;
  return state.projects.filter((project) => (category === 'all' || project.category === category) && (!query || `${project.title} ${project.title_en} ${project.code}`.toLowerCase().includes(query)));
}

function renderProjects() {
  $('#projects-table-body').innerHTML = projectRows().map((project) => `<tr><td><div class="project-cell"><strong>${escapeHtml(project.title)}</strong><span>${escapeHtml(project.code)}</span></div></td><td><span class="category-pill">${categoryLabels[project.category] || project.category}</span></td><td><span class="status-pill ${escapeHtml(project.status)}">${escapeHtml(project.status_label)}</span></td><td><div class="table-progress"><div class="progress-track"><i style="width:${Number(project.progress)}%"></i></div><span>${numberFa.format(project.progress)}٪</span></div></td><td>${dateFa.format(new Date(`${project.updated_at}Z`))}</td><td><button class="edit-project" type="button" data-id="${project.id}" aria-label="ویرایش ${escapeHtml(project.title)}">✎</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty-state">پروژه‌ای مطابق جست‌وجو پیدا نشد.</td></tr>';
}

function leadCards() {
  const query = $('#lead-search').value.trim().toLowerCase();
  const status = $('#lead-status-filter').value;
  return state.leads.filter((lead) => (status === 'all' || lead.status === status) && (!query || `${lead.name} ${lead.company} ${lead.phone}`.toLowerCase().includes(query)));
}

function renderLeads() {
  $('#lead-board').innerHTML = leadCards().map((lead) => `<article class="lead-card"><div class="lead-card-head"><div class="lead-person"><strong>${escapeHtml(lead.name)}</strong><span>${escapeHtml(lead.company || 'بدون نام شرکت')}</span></div><time>${dateFa.format(new Date(`${lead.created_at}Z`))}</time></div><div class="lead-contact"><span>${escapeHtml(lead.phone)}</span><span>${escapeHtml(lead.interest)}</span></div><div class="lead-meta"><span>${escapeHtml(lead.investment_range)}</span><span>${statusLabels[lead.status] || lead.status}</span></div><select class="lead-status" data-id="${lead.id}" aria-label="تغییر وضعیت ${escapeHtml(lead.name)}">${Object.entries(statusLabels).map(([key,label]) => `<option value="${key}" ${key === lead.status ? 'selected' : ''}>${label}</option>`).join('')}</select></article>`).join('') || '<p class="empty-state">درخواستی مطابق فیلتر پیدا نشد.</p>';
}

function renderFukatis() {
  const query = $('#fukatis-search').value.trim().toLowerCase();
  const filter = $('#fukatis-status-filter').value;
  const rows = state.fukatis.filter((item) => (filter === 'all' || item.status === filter) && (!query || `${item.full_name} ${item.phone} ${item.tracking_code} ${item.username}`.toLowerCase().includes(query)));
  $('#fukatis-table-body').innerHTML = rows.map((item) => `<tr><td><div class="project-cell"><strong>${escapeHtml(item.full_name)}</strong><span>${escapeHtml(item.phone)} · ${escapeHtml(item.username)}</span></div></td><td>${escapeHtml(item.property_label)}</td><td dir="ltr">${escapeHtml(item.tracking_code)}</td><td><div style="display:flex;gap:6px;flex-wrap:wrap"><a class="text-button" target="_blank" rel="noopener" href="/api/fukatis/documents/${item.id}/identity">کارت ملی</a><a class="text-button" target="_blank" rel="noopener" href="/api/fukatis/documents/${item.id}/license">جواز</a>${item.signed_at ? `<a class="text-button" target="_blank" rel="noopener" href="/api/fukatis/documents/${item.id}/signature">امضا</a>` : ''}</div></td><td><select class="fukatis-status" data-id="${item.id}" aria-label="تغییر وضعیت ${escapeHtml(item.full_name)}">${Object.entries(fukatisStatusLabels).map(([key,label]) => `<option value="${key}" ${key === item.status ? 'selected' : ''}>${label}</option>`).join('')}</select></td><td>${dateFa.format(new Date(`${item.created_at}Z`))}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-state">ثبت‌نامی مطابق فیلتر وجود ندارد.</td></tr>';
}

function renderPosts() {
  const query=$('#content-search').value.trim().toLowerCase(), status=$('#content-status-filter').value;
  const posts=state.posts.filter(post=>(status==='all'||post.status===status)&&(!query||`${post.title} ${post.category} ${post.excerpt}`.toLowerCase().includes(query)));
  $('#content-grid').innerHTML = posts.map((post) => `<article class="content-card"><div class="content-card-top"><span>${post.content_type==='news'?'خبر':'مقاله'} · ${escapeHtml(post.category)}</span><b class="status-pill ${post.status === 'published' ? '' : 'study'}">${post.status === 'published' ? 'منتشرشده' : post.status === 'draft' ? 'پیش‌نویس' : 'آرشیو'}</b></div><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.excerpt)}</p>${!post.body ? '<p>برای نمایش عمومی، متن کامل را وارد کنید.</p>' : ''}<footer><span>#${numberFa.format(post.id)}</span><time>${dateFa.format(new Date(`${post.created_at}Z`))}</time></footer><div class="content-actions"><button class="ghost-action edit-post" type="button" data-id="${Number(post.id)}">ویرایش</button>${post.status==='published'&&post.body?`<a class="text-button" href="${post.source_key==='saman-karafarin-agreement'?'/news/saman-karafarin-agreement/':`/content/${Number(post.id)}/`}" target="_blank" rel="noopener">نمایش مطلب</a>`:''}</div></article>`).join('') || '<p class="empty-state">محتوایی مطابق فیلتر پیدا نشد.</p>';
}

function renderMessages() {
  const query=$('#message-search').value.trim().toLowerCase();
  const labels={new:'جدید',reviewing:'در حال بررسی',closed:'رسیدگی شده'};
  const messages=state.messages.filter(item=>!query||`${item.name} ${item.subject} ${item.message}`.toLowerCase().includes(query));
  $('#message-board').innerHTML=messages.map(item=>`<article class="lead-card"><div class="lead-card-head"><div class="lead-person"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.subject || 'پیام تماس')}</span></div><time>${dateFa.format(new Date(`${item.created_at}Z`))}</time></div><div class="lead-contact"><span>${escapeHtml(item.phone || '')}</span><span>${escapeHtml(item.email || '')}</span></div><p>${escapeHtml(item.message)}</p><select class="message-status" data-id="${Number(item.id)}" aria-label="وضعیت پیام ${escapeHtml(item.name)}">${Object.entries(labels).map(([key,label])=>`<option value="${key}" ${item.status===key?'selected':''}>${label}</option>`).join('')}</select></article>`).join('')||'<p class="empty-state">پیامی مطابق جست‌وجو وجود ندارد.</p>';
}

function openPostModal(post=null) {
  const form=$('#post-form'); form.reset();
  $('#post-modal-title').textContent=post?'ویرایش محتوا':'محتوای جدید';
  if(post) for(const key of ['id','title','excerpt','body','category','content_type','status']) if(form.elements[key]) form.elements[key].value=post[key] ?? '';
  $('#post-modal').showModal();
}

function renderExternalServices() {
  const data = state.services;
  if (!data) return;
  const form = $('#external-services-form');
  const values = {
    payment_name:data.payment?.name || '', payment_api_url:data.payment?.api_url || '',
    sms_name:data.sms?.name || '', sms_api_url:data.sms?.api_url || '', sms_sender:data.sms?.sender || '',
    backup_email:data.backup?.email || '', resend_from_email:data.backup?.resend_from_email || '',
  };
  Object.entries(values).forEach(([name,value]) => { if (form.elements[name]) form.elements[name].value = value; });
  form.elements.backup_daily_enabled.checked = Boolean(data.backup?.daily_enabled);
  for (const input of ['payment_api_key','sms_api_key','resend_api_key']) form.elements[input].value = '';
  for (const input of ['clear_payment_api_key','clear_sms_api_key','clear_resend_api_key']) form.elements[input].checked = false;
  setServiceState('#payment-service-state', data.payment?.api_key_configured, data.payment?.operational);
  setServiceState('#sms-service-state', data.sms?.api_key_configured, data.sms?.operational);
  setServiceState('#backup-service-state', data.backup?.resend_api_key_configured && data.backup?.email && data.backup?.resend_from_email, data.backup?.daily_enabled);
  renderBackupStatus(data.last_backup);
}

function setServiceState(selector, configured, operational) {
  const node = $(selector);
  node.classList.toggle('configured', Boolean(configured));
  node.textContent = operational ? 'فعال' : configured ? 'تنظیم شده' : 'تنظیم نشده';
}

function renderBackupStatus(backup) {
  const node = $('#backup-status');
  if (!backup) { node.innerHTML = '<strong>آخرین بکاپ</strong><span>هنوز اجرایی ثبت نشده است.</span>'; return; }
  const labels = { success:'موفق', failed:'ناموفق', running:'در حال اجرا', skipped:'رد شده' };
  const when = backup.finished_at || backup.started_at;
  const size = backup.file_size ? ` · ${numberFa.format(Math.ceil(Number(backup.file_size) / 1024))} کیلوبایت` : '';
  const error = backup.error_message ? ` · خطا: ${escapeHtml(backup.error_message)}` : '';
  node.innerHTML = `<strong>آخرین بکاپ: ${labels[backup.status] || escapeHtml(backup.status)}</strong><span>${when ? dateTimeFa.format(new Date(`${when}Z`)) : '—'}${size}${error}</span>`;
}

async function loadAll(showToast = false) {
  $('#refresh-button').disabled = true;
  try {
    const [stats, projects, leads, posts, fukatis, services, messages] = await Promise.all([api('/api/dashboard/stats'), api('/api/projects'), api('/api/leads'), api('/api/posts'), api('/api/fukatis/registrations'), api('/api/admin/external-services'),api('/api/messages')]);
    state.stats = stats.data; state.projects = projects.data; state.leads = leads.data; state.posts = posts.data; state.fukatis = fukatis.data; state.services = services.data; state.messages=messages.data;
    renderStats(); renderOverview(); renderProjects(); renderLeads(); renderPosts(); renderFukatis(); renderExternalServices(); renderMessages(); setConnectionError(false);
    if (showToast) toast('اطلاعات به‌روزرسانی شد.');
  } catch (error) {
    console.error(error); setConnectionError(true); if (showToast) toast('به‌روزرسانی اطلاعات ناموفق بود.', true);
  } finally { $('#refresh-button').disabled = false; }
}

async function healthCheck() {
  const output = $('#health-output');
  output.textContent = 'در حال بررسی ارتباط...';
  try {
    const health = await api('/api/health');
    $('#backend-health').textContent = 'فعال و پاسخ‌گو';
    $('#database-health').textContent = health.database === 'connected' ? 'متصل و پایدار' : 'نیازمند بررسی';
    const storageReady = health.durable_storage === true && health.production_ready === true;
    $('#storage-health').textContent = storageReady ? 'پایدار و آماده بهره‌برداری' : 'ناپایدار؛ ثبت اطلاعات متوقف شود';
    $('#storage-health-detail').textContent = storageReady ? 'Volume پایدار و حالت تک‌Replica تأیید شده‌اند.' : 'DATA_DIR، اتصال Volume و تعداد Replica را در تنظیمات PaaS بررسی کنید.';
    $('#storage-health-icon').textContent = storageReady ? '✓' : '!';
    $('#storage-health-icon').classList.toggle('good', storageReady);
    $('#storage-health-icon').classList.toggle('danger', !storageReady);
    output.textContent = JSON.stringify(health, null, 2);
  } catch (error) {
    $('#backend-health').textContent = 'خطا در پاسخ'; $('#database-health').textContent = 'ارتباط ناموفق'; $('#storage-health').textContent = 'وضعیت نامشخص؛ ثبت اطلاعات متوقف شود'; $('#storage-health-icon').textContent = '!'; $('#storage-health-icon').classList.add('danger'); output.textContent = error.message;
  }
}

function openProjectModal(project = null) {
  const modal = $('#project-modal'); const form = $('#project-form'); form.reset();
  $('#project-modal-title').textContent = project ? 'ویرایش پروژه' : 'پروژه جدید';
  if (project) Object.entries({ ...project, tags: (project.tags || []).join(', ') }).forEach(([key,value]) => { if (form.elements[key]) form.elements[key].value = value ?? ''; });
  modal.showModal();
}

$('#project-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
  const values = Object.fromEntries(new FormData(form)); const id = values.id; values.tags = values.tags.split(',').map((tag) => tag.trim()).filter(Boolean); values.progress = Number(values.progress);
  try { await api(id ? `/api/projects/${id}` : '/api/projects', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(values) }); $('#project-modal').close(); toast('پروژه با موفقیت ذخیره شد.'); await loadAll(); } catch (error) { toast('ذخیره پروژه انجام نشد.', true); }
});

$('#post-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
  const data=new FormData(form),file=data.get('image');const values=Object.fromEntries(data);let id=values.id;delete values.id;delete values.image;values.remove_image=Boolean(data.get('remove_image'));
  if(file?.size>2_000_000) return toast('حجم تصویر باید حداکثر ۲ مگابایت باشد.',true);
  const button=form.querySelector('button[type="submit"]');button.disabled=true;
  try {
    const result=await api(id?`/api/posts/${id}`:'/api/posts', { method:id?'PATCH':'POST', body:JSON.stringify(values) });
    id=id||result.id;form.elements.id.value=id;
    if(file?.size){const image=new FormData();image.append('image',file);const response=await fetch(`/api/admin/posts/${id}/image`,{method:'POST',body:image});if(response.status===401){location.replace('/admin/login');return;}if(!response.ok) throw new Error('image_upload_failed');}
    $('#post-modal').close();form.reset();toast('محتوا و تصویر ذخیره شد.');await loadAll();
  } catch(error) { toast(error.message==='body_required_for_publication'?'برای انتشار، متن کامل را وارد کنید.':error.message==='image_upload_failed'?'متن ذخیره شد، اما تصویر ذخیره نشد؛ دوباره تلاش کنید.':'ذخیره محتوا انجام نشد.',true); }
  finally{button.disabled=false;}
});

$('#credentials-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const values = Object.fromEntries(new FormData(form));
  if (values.new_password !== values.confirm_password) {
    toast('تکرار رمز عبور با رمز جدید یکسان نیست.', true);
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'در حال ذخیره…';
  try {
    const result = await api('/api/auth/credentials', { method:'POST', body:JSON.stringify({ username:values.username, current_password:values.current_password, new_password:values.new_password }) });
    form.reset();
    $('#admin-username').value = result.username;
    toast('اطلاعات ورود تغییر کرد و نشست‌های قبلی بسته شدند.');
  } catch (error) {
    const messages = { current_password_invalid:'رمز عبور فعلی صحیح نیست.', invalid_credentials_format:'نام کاربری یا رمز جدید معتبر نیست.' };
    toast(messages[error.message] || 'تغییر اطلاعات ورود انجام نشد.', true);
  } finally {
    button.disabled = false;
    button.textContent = 'ذخیره اطلاعات ورود';
  }
});

$('#external-services-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form=event.currentTarget;if(!form.reportValidity())return;
  const values=Object.fromEntries(new FormData(form));
  const payload={
    payment_name:values.payment_name,payment_api_url:values.payment_api_url,payment_api_key:values.payment_api_key,
    clear_payment_api_key:Boolean(values.clear_payment_api_key),sms_name:values.sms_name,sms_api_url:values.sms_api_url,
    sms_sender:values.sms_sender,sms_api_key:values.sms_api_key,clear_sms_api_key:Boolean(values.clear_sms_api_key),
    backup_email:values.backup_email,resend_from_email:values.resend_from_email,resend_api_key:values.resend_api_key,
    clear_resend_api_key:Boolean(values.clear_resend_api_key),backup_daily_enabled:Boolean(values.backup_daily_enabled),
  };
  const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='در حال ذخیره…';
  try{const result=await api('/api/admin/external-services',{method:'PUT',body:JSON.stringify(payload)});state.services={...result.data,last_backup:state.services?.last_backup||null};renderExternalServices();toast('تنظیمات سرویس‌ها به‌صورت امن ذخیره شد.');}
  catch(error){const messages={encryption_not_configured:'کلید رمزنگاری Worker تنظیم نشده است.',invalid_service_settings:'آدرس API یا ایمیل معتبر نیست.'};toast(messages[error.message]||'ذخیره تنظیمات انجام نشد.',true);}
  finally{button.disabled=false;button.textContent='ذخیره تنظیمات سرویس‌ها';}
});

$('#backup-test-button').addEventListener('click',async(event)=>{
  const button=event.currentTarget;button.disabled=true;button.textContent='در حال ساخت و ارسال…';
  try{await api('/api/admin/backups/test',{method:'POST',body:'{}'});toast('بکاپ آزمایشی رمزنگاری و ارسال شد.');await loadAll();}
  catch(error){const messages={email_not_configured:'ایمیل فرستنده، گیرنده یا کلید Resend کامل نیست.',encryption_not_configured:'کلید رمزنگاری Worker تنظیم نشده است.',resend_delivery_failed:'Resend ارسال بکاپ را نپذیرفت.',backup_locked:'یک بکاپ دیگر در حال اجراست.'};toast(messages[error.message]||'ارسال بکاپ آزمایشی ناموفق بود.',true);}
  finally{button.disabled=false;button.textContent='ارسال بکاپ آزمایشی';}
});

$('#backup-download-button').addEventListener('click',async(event)=>{
  const button=event.currentTarget;button.disabled=true;button.textContent='در حال آماده‌سازی…';
  try{
    const response=await fetch('/api/admin/backups/download',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
    if(response.status===401){location.replace('/admin/login');return;}
    if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||`HTTP ${response.status}`);}
    const blob=await response.blob(),disposition=response.headers.get('content-disposition')||'',match=disposition.match(/filename="([^"]+)"/i),objectUrl=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=objectUrl;link.download=match?.[1]||'bani-arg.backup.json';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(objectUrl);toast('بکاپ رمزنگاری‌شده دانلود شد.');await loadAll();
  }catch(error){toast(error.message==='encryption_not_configured'?'کلید رمزنگاری Worker تنظیم نشده است.':'دانلود بکاپ انجام نشد.',true);}
  finally{button.disabled=false;button.textContent='دانلود دستی بکاپ';}
});

document.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-view]'); if (nav) switchView(nav.dataset.view);
  const go = event.target.closest('[data-go]'); if (go) switchView(go.dataset.go);
  const edit = event.target.closest('.edit-project'); if (edit) openProjectModal(state.projects.find((item) => item.id === Number(edit.dataset.id)));
  const editPost=event.target.closest('.edit-post'); if(editPost) openPostModal(state.posts.find(post=>post.id===Number(editPost.dataset.id)));
  if(event.target.closest('[data-close-post]')) $('#post-modal').close();
  if(event.target.closest('[data-close-project]')) $('#project-modal').close();
});

document.addEventListener('change', async (event) => {
  if (event.target.matches('.lead-status')) {
    try { await api(`/api/leads/${event.target.dataset.id}`, { method:'PATCH', body:JSON.stringify({ status:event.target.value }) }); toast('وضعیت درخواست به‌روزرسانی شد.'); await loadAll(); } catch { toast('تغییر وضعیت انجام نشد.', true); }
  }
  if (event.target.matches('.fukatis-status')) {
    try { await api(`/api/fukatis/registrations/${event.target.dataset.id}`, { method:'PATCH', body:JSON.stringify({ status:event.target.value }) }); toast('وضعیت ثبت‌نام شهرک سامان به‌روزرسانی شد.'); await loadAll(); } catch { toast('تغییر وضعیت انجام نشد.', true); }
  }
  if(event.target.matches('.message-status')){try{await api(`/api/messages/${event.target.dataset.id}`,{method:'PATCH',body:JSON.stringify({status:event.target.value})});toast('وضعیت پیام ذخیره شد.');await loadAll();}catch{toast('تغییر وضعیت پیام انجام نشد.',true);}}
});

$('.mobile-sidebar-toggle').addEventListener('click', (event) => { const open = !$('#sidebar').classList.contains('open'); $('#sidebar').classList.toggle('open', open); event.currentTarget.setAttribute('aria-expanded', String(open)); });
$('#refresh-button').addEventListener('click', () => loadAll(true));
$('#add-project-button').addEventListener('click', () => openProjectModal());
$('#add-post-button').addEventListener('click', () => openPostModal());
$('#content-search').addEventListener('input',renderPosts);
$('#content-status-filter').addEventListener('change',renderPosts);
$('#message-search').addEventListener('input',renderMessages);
$('#project-search').addEventListener('input', renderProjects);
$('#project-category-filter').addEventListener('change', renderProjects);
$('#lead-search').addEventListener('input', renderLeads);
$('#lead-status-filter').addEventListener('change', renderLeads);
$('#fukatis-search').addEventListener('input', renderFukatis);
$('#fukatis-status-filter').addEventListener('change', renderFukatis);
$('#health-check-button').addEventListener('click', healthCheck);
$('#logout-button').addEventListener('click', async () => {
  try { await fetch('/api/auth/logout', { method:'POST', headers:{'content-type':'application/json'}, body:'{}' }); }
  finally { location.replace('/admin/login'); }
});

switchView(location.hash.replace('#','') || 'overview');
$('#dashboard-date').textContent=new Intl.DateTimeFormat('fa-IR',{dateStyle:'full'}).format(new Date());
loadAll();
healthCheck();
loadAdminProfile();
