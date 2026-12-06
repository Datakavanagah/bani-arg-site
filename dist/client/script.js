const header = document.querySelector('.site-header');
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.primary-nav');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pageLoader = document.querySelector('#site-loader');
const loaderStartedAt = performance.now();
let loaderDismissQueued = false;

const dismissLoader = () => {
  if (loaderDismissQueued) return;
  loaderDismissQueued = true;
  const remaining = Math.max(0, 420 - (performance.now() - loaderStartedAt));
  window.setTimeout(() => {
    document.documentElement.classList.remove('is-loading');
    pageLoader?.classList.add('done');
    window.setTimeout(() => pageLoader?.remove(), reduceMotion ? 0 : 360);
  }, reduceMotion ? 0 : remaining);
};

if (document.readyState === 'complete') dismissLoader();
else window.addEventListener('load', dismissLoader, { once: true });
window.setTimeout(dismissLoader, 4500);

const closeMenu = () => {
  menuButton?.setAttribute('aria-expanded', 'false');
  navigation?.classList.remove('open');
  document.body.classList.remove('menu-open');
};

const syncHeader = () => header?.classList.toggle('scrolled', window.scrollY > 24);
syncHeader();
window.addEventListener('scroll', syncHeader, { passive: true });

menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  navigation?.classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
});

const navLinks = [...(navigation?.querySelectorAll('a[data-section]') || [])];
const setActiveSection = (id) => {
  const visibleSection = ({ about: 'home', insights: 'contact' })[id] || id;
  navLinks.forEach((link) => {
    const active = link.dataset.section === visibleSection;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
};

navLinks.forEach((link) => link.addEventListener('click', (event) => {
  const target = document.getElementById(link.dataset.section);
  if (!target) return;
  event.preventDefault();
  closeMenu();
  setActiveSection(link.dataset.section);
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  if (!reduceMotion) {
    target.classList.remove('section-entering');
    requestAnimationFrame(() => target.classList.add('section-entering'));
    window.setTimeout(() => target.classList.remove('section-entering'), 220);
  }
  history.replaceState(null, '', `#${link.dataset.section}`);
}));

const organizationDialog = document.querySelector('#organization-chart');
const organizationTrigger = document.querySelector('[data-dialog="organization"]');
const organizationClose = organizationDialog?.querySelector('.organization-close');
const organizationViewport = organizationDialog?.querySelector('.organization-viewport');
const organizationMapWidth = 1290;
const organizationMapHeight = 980;

const fitOrganizationMap = () => {
  const width = organizationViewport?.clientWidth || 0;
  if (!width) return;
  const scale = Math.min(1, width / organizationMapWidth);
  const scaleValue = scale.toFixed(4);
  if (organizationViewport.dataset.scale === scaleValue) return;
  organizationViewport.dataset.scale = scaleValue;
  organizationViewport.style.setProperty('--org-scale', scaleValue);
  organizationViewport.style.height = `${Math.ceil(organizationMapHeight * scale)}px`;
};

const organizationResizeObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver(fitOrganizationMap)
  : null;
if (organizationViewport) {
  if (organizationResizeObserver) organizationResizeObserver.observe(organizationViewport);
  else window.addEventListener('resize', fitOrganizationMap, { passive: true });
}

organizationTrigger?.addEventListener('click', (event) => {
  event.preventDefault();
  closeMenu();
  if (typeof organizationDialog?.showModal === 'function') organizationDialog.showModal();
  else organizationDialog?.setAttribute('open', '');
  requestAnimationFrame(fitOrganizationMap);
});
organizationClose?.addEventListener('click', () => organizationDialog?.close());
organizationDialog?.addEventListener('click', (event) => {
  if (event.target === organizationDialog) organizationDialog.close();
});

const sectionObserver = new IntersectionObserver((entries) => {
  const visible = entries
    .filter((entry) => entry.isIntersecting)
    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (visible) setActiveSection(visible.target.id);
}, { rootMargin: '-22% 0px -62% 0px', threshold: [0, .15, .45] });
navLinks.forEach((link) => {
  const section = document.getElementById(link.dataset.section);
  if (section) sectionObserver.observe(section);
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  closeMenu();
  if (organizationDialog?.open) organizationDialog.close();
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('visible');
    observer.unobserve(entry.target);
  });
}, { threshold: 0.12, rootMargin: '0px 0px -50px' });

const observeReveals = (root = document) => {
  root.querySelectorAll('.reveal:not(.visible)').forEach((element, index) => {
    element.style.transitionDelay = `${Math.min(index % 4, 3) * 35}ms`;
    observer.observe(element);
  });
};
observeReveals();

const projectGrid = document.querySelector('.project-grid');
const filterButtons = [...document.querySelectorAll('.filter-button')];
let projectCards = [...document.querySelectorAll('.project-card')];
let activeFilter = 'all';
const statusClass = { active: 'live', completed: 'live', pilot: 'pilot', study: 'study', concept: 'concept', paused: 'study' };
const faNumber = (value) => new Intl.NumberFormat('fa-IR', { useGrouping: false }).format(value);
const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));

function projectTemplate(project, index) {
  const tags = Array.isArray(project.tags) ? project.tags : [];
  const isSaman = project.code === 'SAMAN' || project.title === 'پیشرفت پروژه سامان';
  const classes = ['project-card', 'reveal'];
  if (project.featured) classes.push('project-spotlight');
  if (isSaman) classes.push('project-card-linked');
  if (!project.featured && index === 6) classes.push('project-wide');
  const symbol = project.featured ? '<div class="project-symbol city" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' : '';
  const orbit = index === 6 ? '<div class="orbit-graphic" aria-hidden="true"><span></span><span></span><span></span><i></i></div>' : '';
  const title = isSaman ? 'پیشرفت پروژه سامان' : project.title;
  const summary = isSaman ? 'مرکز ساماندهی صنعتگران اراک؛ انتقال واحدهای صنفی و صنعتی، بهینه‌سازی فضای کار و توسعه زیرساخت حرفه‌ای شهر.' : project.summary;
  const renderedTags = isSaman ? ['توسعه پایدار شهری', 'زیرساخت حرفه‌ای'] : tags;
  const progress = isSaman
    ? '<div class="project-progress project-progress-steps"><div><span>مطالعات</span><span>۱۰۰٪</span></div><i><b style="width:100%"></b></i><div><span>اخذ مجوز</span><span>۱۰۰٪</span></div><i><b style="width:100%"></b></i><div><span>پیشرفت پروژه</span><span>۱۰٪</span></div><i><b style="width:10%"></b></i></div><span class="project-open-label">مشاهده صفحه شهرک <span aria-hidden="true">←</span></span>'
    : `<div class="project-progress"><div><span>پیشرفت پروژه</span><span>${faNumber(project.progress)}٪</span></div><i><b style="width:${Number(project.progress) || 0}%"></b></i></div>`;
  return `<article class="${classes.join(' ')}" data-category="${escapeHtml(project.category)}">
    ${isSaman ? '<a class="project-card-link" href="/shahrak/" aria-label="مشاهده صفحه مجتمع صنفی سامان"></a>' : ''}
    <div class="project-top"><span class="project-index">${String(index + 1).padStart(2, '0')}</span><span class="status ${statusClass[project.status] || 'study'}">${escapeHtml(project.status_label)}</span></div>
    ${symbol}
    <div class="project-content"><p class="project-type">${escapeHtml(project.title_en)}</p><h3>${escapeHtml(title)}</h3><p>${escapeHtml(summary)}</p><div class="tags">${renderedTags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('')}</div>${progress}</div>
    ${orbit}
  </article>`;
}

function filterProjects(filter) {
  activeFilter = filter;
  filterButtons.forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  projectCards.forEach((card) => { card.hidden = filter !== 'all' && card.dataset.category !== filter; });
}

filterButtons.forEach((button) => button.addEventListener('click', () => filterProjects(button.dataset.filter)));

async function loadProjects() {
  if (!projectGrid) return;
  const fallbackMarkup = projectGrid.innerHTML;
  projectGrid.classList.add('loading');
  projectGrid.setAttribute('aria-busy', 'true');
  projectGrid.innerHTML = Array.from({ length: 4 }, () => `
    <article class="project-skeleton" aria-hidden="true">
      <span class="skeleton-line short"></span><span class="skeleton-line title"></span>
      <span class="skeleton-line"></span><span class="skeleton-line medium"></span>
      <span class="skeleton-line footer"></span>
    </article>`).join('');
  try {
    const response = await fetch('/api/projects', { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('projects_unavailable');
    const payload = await response.json();
    if (!payload.ok || !Array.isArray(payload.data)) throw new Error('invalid_projects');
    projectGrid.classList.remove('loading');
    projectGrid.removeAttribute('aria-busy');
    projectGrid.innerHTML = payload.data.map(projectTemplate).join('');
    projectCards = [...projectGrid.querySelectorAll('.project-card')];
    observeReveals(projectGrid);
    filterProjects(activeFilter);
    const count = document.querySelector('.hero-stats div:nth-child(2) dt');
    if (count) count.textContent = faNumber(payload.data.length).padStart(2, '۰');
  } catch {
    projectGrid.classList.remove('loading');
    projectGrid.removeAttribute('aria-busy');
    projectGrid.innerHTML = fallbackMarkup;
    projectCards = [...projectGrid.querySelectorAll('.project-card')];
    observeReveals(projectGrid);
    filterProjects(activeFilter);
  }
}
loadProjects();

const insightGrid = document.querySelector('.insight-grid');

function insightTemplate(post, index) {
  const number = String(index + 1).padStart(2, '0');
  const visual = ['visual-a', 'visual-b', 'visual-c'][index % 3];
  const destination = /^\/(?:content\/\d+\/|articles\/[^/]+\/)$/.test(post.url || '') ? post.url : '/articles/';
  const rawDate=String(post.published_at||'');
  const parsedDate=new Date(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(rawDate)?rawDate.replace(' ','T')+'Z':rawDate);
  const date=Number.isFinite(parsedDate.getTime())?new Intl.DateTimeFormat('fa-IR',{dateStyle:'long',timeZone:'Asia/Tehran'}).format(parsedDate):'';
  return `<article class="insight-card reveal">
    <div class="insight-visual ${visual}" aria-hidden="true"><span>${number}</span></div>
    <div><p>${escapeHtml(post.category || 'دیدگاه')}${date ? ` · ${escapeHtml(date)}` : ''}</p><h3>${escapeHtml(post.title)}</h3><span class="insight-excerpt">${escapeHtml(post.excerpt || '')}</span><a href="${escapeHtml(destination)}">مطالعه مقاله <span aria-hidden="true">←</span></a></div>
  </article>`;
}

async function loadInsights() {
  if (!insightGrid) return;
  const fallbackMarkup = insightGrid.innerHTML;
  insightGrid.classList.add('loading');
  insightGrid.setAttribute('aria-busy', 'true');
  insightGrid.innerHTML = Array.from({ length: 3 }, () => `<article class="insight-skeleton" aria-hidden="true"><i></i><span></span><b></b><b></b><em></em></article>`).join('');
  try {
    const response = await fetch('/api/insights', { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('insights_unavailable');
    const payload = await response.json();
    if (!payload.ok || !Array.isArray(payload.data) || payload.data.length === 0) throw new Error('invalid_insights');
    insightGrid.classList.remove('loading');
    insightGrid.removeAttribute('aria-busy');
    insightGrid.innerHTML = payload.data.map(insightTemplate).join('');
    observeReveals(insightGrid);
  } catch {
    insightGrid.classList.remove('loading');
    insightGrid.removeAttribute('aria-busy');
    insightGrid.innerHTML = fallbackMarkup;
    observeReveals(insightGrid);
  }
}
loadInsights();

const form = document.querySelector('#invest-form');
form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const button = form.querySelector('.form-submit');
  const success = form.querySelector('.form-success');
  form.querySelector('.form-error')?.remove();
  button.disabled = true;
  button.textContent = 'در حال ثبت…';
  const data = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch('/api/leads', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(data) });
    const payload = await response.json();
    if (!response.ok || !payload.ok) throw new Error('submit_failed');
    form.reset();
    success.hidden = false;
    button.textContent = 'درخواست ثبت شد';
    success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  } catch {
    button.disabled = false;
    button.textContent = 'تلاش دوباره برای ثبت';
    const error = document.createElement('p');
    error.className = 'form-error';
    error.setAttribute('role', 'alert');
    error.textContent = 'ثبت درخواست انجام نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.';
    button.insertAdjacentElement('afterend', error);
  }
});

const heroWorld = document.querySelector('#hero-world');
if (heroWorld && !reduceMotion && matchMedia('(pointer:fine)').matches && matchMedia('(min-width: 1200px)').matches) {
  const layers = [...heroWorld.querySelectorAll('[data-depth]')];
  heroWorld.addEventListener('pointermove', (event) => {
    const box = heroWorld.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    layers.forEach((layer) => {
      const depth = Number(layer.dataset.depth);
      layer.style.transform = `translate3d(${x * depth * 120}px, ${y * depth * 80}px, 0)`;
    });
  });
  heroWorld.addEventListener('pointerleave', () => layers.forEach((layer) => { layer.style.transform = ''; }));
}

const canvas = document.querySelector('#hero-canvas');
const enableAmbientCanvas = true;
if (canvas && enableAmbientCanvas && !reduceMotion && matchMedia('(min-width: 1200px)').matches) {
  const context = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let nodes = [];
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    nodes = Array.from({ length: Math.max(14, Math.floor(width / 55)) }, () => ({ x: Math.random() * width, y: height * (.28 + Math.random() * .58), vx: -.08 + Math.random() * .16, vy: -.06 + Math.random() * .12, r: .8 + Math.random() * 1.5 }));
  };
  const draw = () => {
    context.clearRect(0, 0, width, height);
    nodes.forEach((node, index) => {
      node.x += node.vx; node.y += node.vy;
      if (node.x < 0 || node.x > width) node.vx *= -1;
      if (node.y < height * .22 || node.y > height * .92) node.vy *= -1;
      nodes.slice(index + 1).forEach((other) => {
        const distance = Math.hypot(node.x - other.x, node.y - other.y);
        if (distance < 120) {
          context.strokeStyle = `rgba(242,207,107,${(1 - distance / 120) * .2})`;
          context.beginPath(); context.moveTo(node.x, node.y); context.lineTo(other.x, other.y); context.stroke();
        }
      });
      context.fillStyle = 'rgba(255,240,166,.76)';
      context.beginPath(); context.arc(node.x, node.y, node.r, 0, Math.PI * 2); context.fill();
    });
    requestAnimationFrame(draw);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  draw();
}

const progressBar = document.querySelector('.site-progress i');
const syncProgress = () => {
  const scrollable = document.documentElement.scrollHeight - innerHeight;
  const progress = scrollable > 0 ? Math.min(1, scrollY / scrollable) : 0;
  if (progressBar) progressBar.style.transform = `scaleX(${progress})`;
};
syncProgress();
window.addEventListener('scroll', syncProgress, { passive: true });

document.querySelectorAll('.reveal').forEach((element, index) => {
  element.style.setProperty('--reveal-delay', `${Math.min(index % 5, 4) * 70}ms`);
});

const counterObserver = new IntersectionObserver((entries, counterWatch) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const element = entry.target;
    const target = Number(element.dataset.count || 0);
    if (reduceMotion || !target) {
      element.textContent = String(target).padStart(2, '0').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
    } else {
      const started = performance.now();
      const tick = (now) => {
        const ratio = Math.min(1, (now - started) / 900);
        const eased = 1 - Math.pow(1 - ratio, 3);
        element.textContent = String(Math.round(target * eased)).padStart(2, '0').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
        if (ratio < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    counterWatch.unobserve(element);
  });
}, { threshold: .8 });
document.querySelectorAll('[data-count]').forEach((counter) => counterObserver.observe(counter));

if (!reduceMotion && matchMedia('(pointer:fine)').matches) {
  const aura = document.querySelector('.cursor-aura');
  let auraX = innerWidth / 2;
  let auraY = innerHeight / 2;
  let targetX = auraX;
  let targetY = auraY;
  window.addEventListener('pointermove', (event) => {
    targetX = event.clientX;
    targetY = event.clientY;
    document.documentElement.style.setProperty('--pointer-x', `${event.clientX}px`);
    document.documentElement.style.setProperty('--pointer-y', `${event.clientY}px`);
  }, { passive: true });
  const animateAura = () => {
    auraX += (targetX - auraX) * .14;
    auraY += (targetY - auraY) * .14;
    if (aura) aura.style.transform = `translate3d(${auraX}px,${auraY}px,0)`;
    requestAnimationFrame(animateAura);
  };
  requestAnimationFrame(animateAura);

  const enhancedCards = new WeakSet();
  const enhanceTilt = (card) => {
    if (enhancedCards.has(card)) return;
    enhancedCards.add(card);
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--card-x', `${x * 100}%`);
      card.style.setProperty('--card-y', `${y * 100}%`);
      card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 4}deg) rotateY(${(x - 0.5) * 5}deg) translateY(-7px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  };
  const scanCards = (root = document) => root.querySelectorAll('.project-card,.domain-card,.insight-card,.leader-card').forEach(enhanceTilt);
  scanCards();
  new MutationObserver(() => scanCards()).observe(document.querySelector('main'), { childList: true, subtree: true });

  document.querySelectorAll('.button,.nav-cta').forEach((button) => {
    button.addEventListener('pointermove', (event) => {
      const rect = button.getBoundingClientRect();
      button.style.transform = `translate(${(event.clientX - rect.left - rect.width / 2) * .08}px,${(event.clientY - rect.top - rect.height / 2) * .12}px)`;
    });
    button.addEventListener('pointerleave', () => { button.style.transform = ''; });
  });
}
