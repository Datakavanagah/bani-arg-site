(() => {
  'use strict';
  const paths = {
    scales: 'M12 3v17M6 21h12M3 7l9-2 9 2M5 7l-4 8h8L5 7Zm14 0-4 8h8l-4-8ZM1 15q4 5 8 0m6 0q4 5 8 0',
    document: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8M8 17h5',
    map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
    account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
    arrow: 'M19 12H5m7-7-7 7 7 7',
    building: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6M4 20h16',
    video: 'M15 9l6-3v12l-6-3M3 5h12v14H3V5Z',
    shield: 'm12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7l8-4Zm-4 9 3 3 5-6',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
    contact: 'M4 4h16v13H8l-4 4V4Zm4 5h8m-8 4h5',
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  function icon(name, className) {
    const mark = document.createElement('span');
    mark.className = className; mark.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(svgNS, 'path'); path.setAttribute('d', paths[name] || paths.document);
    svg.append(path); mark.append(svg); return mark;
  }
  const body = document.body;
  document.querySelectorAll('.aiinv-toast').forEach(node=>{
    // Keep fixed notices outside the isolated background/footer stacking contexts.
    body.append(node);
    node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');
  });
  const accountMenu=document.querySelector('.saman-account-menu');
  if(accountMenu){
    const summary=accountMenu.querySelector('summary');
    accountMenu.querySelectorAll('a').forEach(link=>{
      const label=document.createElement('span');
      label.className='saman-link-label';
      label.textContent=link.textContent;
      link.replaceChildren(icon(link.dataset.siteKey==='nav_login'?'account':'document','saman-nav-icon'),label);
    });
    const closeOutside=e=>{if(!accountMenu.contains(e.target))accountMenu.open=false;};
    document.addEventListener('click',closeOutside);
    document.addEventListener('focusin',closeOutside);
    accountMenu.addEventListener('keydown',e=>{
      if(e.key==='Escape'){accountMenu.open=false;summary.focus();}
    });
    fetch('/api/fukatis/session',{cache:'no-store'}).then(r=>r.json()).then(session=>{
      if(!session.authenticated)return;
      const profile=document.createElement('a');
      profile.href='profile/';
      profile.className='aiinv-btn primary';
      profile.append(icon('account','saman-nav-icon'),'پنل کاربری');
      accountMenu.replaceWith(profile);
    }).catch(()=>{});
  }
  document.querySelectorAll('.saman-navigation .aiinv-btn').forEach(link=>{
    if(link.querySelector('.saman-nav-icon'))return;
    const label=document.createElement('span');label.className='saman-link-label';label.textContent=link.textContent.trim();
    link.replaceChildren(icon(link.dataset.navIcon||'document','saman-nav-icon'),label);
  });
  document.querySelectorAll('.aiinv-guide-item').forEach((item,index)=>item.prepend(icon(['document','shield','account'][index]||'document','saman-guide-icon')));
  document.querySelectorAll('.saman-eyebrow,.saman-section-label').forEach((item,index)=>{
    if(!item.dataset.siteKey)item.prepend(icon(/خبر|رسانه|مستند/.test(item.textContent)?'document':/سرمایه|شناخت/.test(item.textContent)?'building':'map','saman-section-icon'));
  });
  const workspace = body.classList.contains('saman-workspace');
  if (workspace) {
    document.querySelectorAll('.aiinv-admin-quick-actions a').forEach((link,index)=>{
      const label=document.createElement('span');label.textContent=link.textContent.trim();
      link.replaceChildren(icon(['building','shield','account','document'][index]||'document','saman-quick-icon'),label,icon('arrow','saman-quick-arrow'));
    });
    const title = document.querySelector('.aiinv-title')?.textContent.trim();
    const header = document.querySelector('.aiinv-top');
    if (header && title) {
      const crumb = document.createElement('nav'); crumb.className = 'saman-page-context'; crumb.setAttribute('aria-label', 'مسیر صفحه');
      const home = document.createElement('a'); home.href = '/shahrak/'; home.textContent = 'مجتمع سامان';
      const current = document.createElement('span'); current.textContent = title; current.setAttribute('aria-current', 'page');
      crumb.append(home, document.createTextNode(' / '), current); header.before(crumb);
    }
    document.querySelectorAll('.aiinv-card-inner').forEach(card => {
      if (card.querySelector('.aiinv-icon,.saman-card-mark') || !card.querySelector('h3')) return;
      const text = card.textContent;
      const type = /ویدیو/.test(text) ? 'video' : /تصاویر|پلن|نقشه/.test(text) ? 'map' : /حساب|کاربر/.test(text) ? 'account' : /قرارداد/.test(text) ? 'shield' : /ظرفیت|واحد/.test(text) ? 'building' : 'document';
      card.prepend(icon(type, 'saman-card-mark'));
    });
    document.querySelectorAll('.aiinv-field').forEach((field, index) => {
      const caption = field.querySelector('.aiinv-label');
      const input = field.querySelector('input,select,textarea');
      if (!caption || !input || input.getAttribute('aria-label') || input.getAttribute('aria-labelledby')) return;
      if (field.tagName === 'LABEL') return;
      caption.id ||= `saman-field-caption-${index}`;
      input.setAttribute('aria-labelledby', caption.id);
    });
    document.querySelectorAll('input[type="password"].aiinv-input').forEach(input => {
      const shell = document.createElement('div'); shell.className = 'saman-field-shell'; input.before(shell); shell.append(input);
      const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'saman-password-toggle';
      toggle.setAttribute('aria-label', 'نمایش رمز عبور'); toggle.setAttribute('aria-pressed', 'false'); toggle.append(icon('eye', 'saman-action-icon'));
      toggle.addEventListener('click', () => {
        const show = input.type === 'password'; input.type = show ? 'text' : 'password';
        toggle.setAttribute('aria-pressed', String(show)); toggle.setAttribute('aria-label', show ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور');
      }); shell.append(toggle);
    });
    const flow = document.querySelector('.aiinv-flow');
    if (flow) {
      const caption = document.createElement('div'); caption.className = 'saman-flow-caption';
      const count = document.createElement('strong'); count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
      const hint = document.createElement('span'); hint.textContent = 'ثبت‌نام سرمایه‌گذار'; caption.append(hint, count);
      flow.querySelector('.aiinv-stepper')?.before(caption);
      const update = () => { const step = Math.max(1, Math.min(4, Number(flow.dataset.step) || 1)); count.textContent = `مرحله ${new Intl.NumberFormat('fa-IR').format(step)} از ۴`; };
      update(); new MutationObserver(update).observe(flow, { attributes: true, attributeFilter: ['data-step'] });
    }
    const footer = document.querySelector('.aiinv-trust-footer');
    if (footer) {
      footer.classList.add('saman-portal-footer');
      const copy = footer.querySelector('.aiinv-trust-copy'), seal = footer.querySelector('.aiinv-enamad-seal');
      const inner = document.createElement('div'); inner.className = 'saman-portal-footer-inner';
      const brand = document.createElement('div'); brand.className = 'saman-portal-brand';
      const brandLink = document.createElement('a'); brandLink.href = '/shahrak/'; brandLink.className = 'saman-portal-brand-link';
      const logo = document.createElement('img'); logo.src = '/assets/bani-arg-logo-light-small.webp'; logo.alt = 'بانی ارگ'; logo.width = 39; logo.height = 45; logo.loading = 'lazy';
      const name = document.createElement('strong'); name.textContent = 'مجتمع صنفی سامان'; brandLink.append(logo, name);
      const desc = document.createElement('p'); desc.textContent = 'مسیر یکپارچهٔ آشنایی با پروژه، ثبت درخواست و پیگیری سرمایه‌گذاری با راهبری بانی ارگ مشاغل.'; brand.append(brandLink, desc);
      const links = document.createElement('nav'); links.className = 'saman-portal-footer-links'; links.setAttribute('aria-label', 'دسترسی‌های شهرک');
      [['معرفی پروژه','project/','building'],['مستندات','documents/','document'],['ثبت‌نام','register/','account'],['ورود به حساب','login/','shield'],['نقشه و تور','experience-360/','map'],['ارتباط با ما','/#contact','contact']].forEach(([text, path, mark]) => {
        const link = document.createElement('a'); const label = document.createElement('span'); label.textContent = text; link.append(icon(mark,'saman-footer-link-icon'),label); link.href = path.startsWith('/') ? path : `/shahrak/${path}`; links.append(link);
      });
      const trust = document.createElement('div'); trust.className = 'saman-portal-trust'; if (copy) trust.append(copy); if (seal) trust.append(seal);
      inner.append(brand, links, trust); const copyright = document.createElement('div'); copyright.className = 'saman-portal-copyright'; copyright.textContent = 'تمامی حقوق این وب‌سایت متعلق به بانی ارگ مشاغل است.';
      footer.append(inner, copyright);
      const image = seal?.querySelector('img');
      if (image) {
        const fallback = document.createElement('span'); fallback.className = 'saman-portal-seal-fallback'; fallback.textContent = 'استعلام اینماد ↗'; seal.append(fallback); seal.classList.add('is-waiting');
        const ready = () => { fallback.hidden = true; seal.classList.remove('is-waiting'); };
        const fail = () => { image.hidden = true; };
        image.addEventListener('load', ready, { once: true }); image.addEventListener('error', fail, { once: true });
        if (image.complete) { if (image.naturalWidth) ready(); else fail(); }
      }
    }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('.saman-document-intro,.saman-project-overview,.saman-form-intro').forEach((node, i) => { node.classList.add('saman-entrance'); node.style.setProperty('--saman-enter-delay', `${i * 70}ms`); });
  }
  document.querySelectorAll('.aiinv-btn.primary').forEach(button => {
    if (button.dataset.siteKey || button.querySelector('svg,.saman-action-icon') || button.tagName !== 'A') return;
    button.append(icon('arrow', 'saman-action-icon'));
  });
})();
