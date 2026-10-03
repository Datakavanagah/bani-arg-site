const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const loader = document.querySelector('#page-loader');
const dismissLoader = () => {
  document.documentElement.classList.remove('is-loading');
  loader?.classList.add('done');
  setTimeout(() => loader?.remove(), reduceMotion ? 0 : 420);
};
if (document.readyState === 'complete') dismissLoader();
else addEventListener('load', dismissLoader, { once: true });
setTimeout(dismissLoader, 4000);

const header = document.querySelector('.site-header');
const progress = document.querySelector('.scroll-progress i');
const syncScroll = () => {
  header?.classList.toggle('scrolled', scrollY > 36);
  const available = document.documentElement.scrollHeight - innerHeight;
  progress && (progress.style.transform = `scaleX(${available > 0 ? scrollY / available : 0})`);
};
syncScroll();
addEventListener('scroll', syncScroll, { passive: true });

document.querySelectorAll('.reveal').forEach((element, index) => element.style.setProperty('--delay', `${Math.min(index % 4, 3) * 80}ms`));
const revealObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add('visible');
  revealObserver.unobserve(entry.target);
}), { threshold: .13, rootMargin: '0px 0px -4% 0px' });
document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

const toFa = (value) => String(value).padStart(2, '0').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
const counterObserver = new IntersectionObserver((entries, observer) => entries.forEach((entry) => {
  if (!entry.isIntersecting) return;
  const element = entry.target;
  const target = Number(element.dataset.count || 0);
  if (reduceMotion) element.textContent = toFa(target);
  else {
    const start = performance.now();
    const tick = (now) => {
      const ratio = Math.min(1, (now - start) / 950);
      element.textContent = toFa(Math.round(target * (1 - Math.pow(1 - ratio, 3))));
      if (ratio < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  observer.unobserve(element);
}), { threshold: .8 });
document.querySelectorAll('[data-count]').forEach((item) => counterObserver.observe(item));

if (!reduceMotion && matchMedia('(pointer:fine)').matches) {
  const glow = document.querySelector('.pointer-glow');
  let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
  addEventListener('pointermove', (event) => { tx = event.clientX; ty = event.clientY; }, { passive: true });
  const moveGlow = () => {
    x += (tx - x) * .14; y += (ty - y) * .14;
    glow && (glow.style.transform = `translate3d(${x}px,${y}px,0)`);
    requestAnimationFrame(moveGlow);
  };
  requestAnimationFrame(moveGlow);
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--x', `${px * 100}%`);
      card.style.setProperty('--y', `${py * 100}%`);
      card.style.transform = `perspective(950px) rotateX(${(0.5 - py) * 4}deg) rotateY(${(px - 0.5) * 5}deg) translateY(-6px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}
