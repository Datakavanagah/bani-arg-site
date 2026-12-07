(() => {
  'use strict';
  const stage = document.querySelector('.saman-view-stage');
  const image = document.querySelector('#saman-map-image');
  const tabs = [...document.querySelectorAll('[data-scene]')];
  const map = document.querySelector('#map-panel');
  const tour = document.querySelector('#tour-panel');
  const zoomLabel = document.querySelector('#saman-map-zoom');
  const original = document.querySelector('#saman-map-original');
  const previews = [...document.querySelectorAll('[data-preview]')];
  const message = document.querySelector('.saman-map-message');
  let scale = 1, x = 0, y = 0, dragging = null;
  const sources = {
    plan: { src: '/assets/saman-access-road-thumbnail.jpg', alt: 'نقشه جانمایی و بخش‌بندی مجتمع صنفی سامان', caption: 'نقشه جانمایی مجتمع سامان' },
    road: { src: '/assets/saman-access-road-plan.jpg', alt: 'نقشه مسیر راه دسترسی مجتمع صنفی سامان', caption: 'نقشه راه دسترسی مجتمع سامان' },
  };
  function render() {
    const maxX = Math.max(0, (image.clientWidth * scale - stage.clientWidth) / 2 + 35);
    const maxY = Math.max(0, (image.clientHeight * scale - stage.clientHeight) / 2 + 50);
    x = Math.max(-maxX, Math.min(maxX, x));
    y = Math.max(-maxY, Math.min(maxY, y));
    image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    stage.classList.toggle('is-zoomed', scale > 1);
    zoomLabel.textContent = `${new Intl.NumberFormat('fa-IR').format(Math.round(scale * 100))}٪`;
    stage.querySelector('[data-action="zoom-in"]').disabled = scale >= 4;
    stage.querySelector('[data-action="zoom-out"]').disabled = scale <= 1;
  }
  function zoom(delta) { scale = Math.max(1, Math.min(4, +(scale + delta).toFixed(2))); render(); }
  function reset() { scale = 1; x = 0; y = 0; render(); }
  function showMessage(text) {
    message.textContent = text;
    message.hidden = false;
    image.classList.add('is-loading');
  }
  function imageReady() {
    message.hidden = true;
    image.classList.remove('is-loading');
    render();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      tabs.forEach(item => { const active = item === tab; item.setAttribute('aria-selected', String(active)); item.tabIndex = active ? 0 : -1; });
      const scene = tab.dataset.scene;
      previews.forEach(item => {
        const selected = item.dataset.preview === scene;
        item.classList.toggle('is-active', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
      document.querySelector('#saman-scene-title').textContent = scene === 'road' ? 'راه دسترسی مجتمع' : scene === 'tour' ? 'بازدید مجازی' : 'نقشه جانمایی مجتمع';
      document.querySelector('#saman-scene-detail').textContent = scene === 'road' ? 'نقشه منتشرشده راه دسترسی پروژه را مشاهده کنید. نسخه اصلی برای بررسی جزئیات بیشتر در دسترس است.' : scene === 'tour' ? 'تور واقعی ۳۶۰ درجه پس از آماده‌سازی و انتشار در این بخش قرار خواهد گرفت.' : 'نمای کلی جانمایی و بخش‌بندی مجتمع را بررسی کنید. برای خواندن جزئیات نقشه، تصویر را بزرگ کنید.';
      map.hidden = scene === 'tour';
      tour.hidden = scene !== 'tour';
      if (sources[scene]) {
        showMessage('در حال آماده‌سازی نقشه…');
        map.setAttribute('aria-labelledby', tab.id);
        image.src = sources[scene].src;
        image.alt = sources[scene].alt;
        original.href = sources[scene].src;
        document.querySelector('.saman-map-caption').textContent = sources[scene].caption;
        reset();
        if (image.complete && image.naturalWidth) imageReady();
      }
    });
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowLeft') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowRight') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault(); tabs[next].focus(); tabs[next].click();
    });
  });
  previews.forEach(button => button.addEventListener('click', () => tabs.find(tab => tab.dataset.scene === button.dataset.preview)?.click()));
  stage.querySelector('[data-action="zoom-in"]').addEventListener('click', () => zoom(.5));
  stage.querySelector('[data-action="zoom-out"]').addEventListener('click', () => zoom(-.5));
  stage.querySelector('[data-action="reset"]').addEventListener('click', reset);
  const fullscreen = stage.querySelector('[data-action="fullscreen"]');
  if (!stage.requestFullscreen) fullscreen.hidden = true;
  fullscreen.addEventListener('click', async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await stage.requestFullscreen(); }
    catch { original.focus(); }
  });
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === stage;
    fullscreen.setAttribute('aria-label', active ? 'خروج از تمام‌صفحه' : 'نمایش تمام‌صفحه');
    fullscreen.setAttribute('aria-pressed', String(active));
    render();
  });
  stage.addEventListener('pointerdown', event => {
    if (scale === 1 || event.target.closest('button,.saman-map-controls') || event.button !== 0) return;
    dragging = { id: event.pointerId, px: event.clientX, py: event.clientY, x, y };
    stage.setPointerCapture(event.pointerId); stage.classList.add('is-dragging');
  });
  stage.addEventListener('pointermove', event => {
    if (!dragging || dragging.id !== event.pointerId) return;
    x = dragging.x + event.clientX - dragging.px; y = dragging.y + event.clientY - dragging.py; render();
  });
  function stop() { dragging = null; stage.classList.remove('is-dragging'); }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => stage.addEventListener(name, stop));
  stage.addEventListener('keydown', event => {
    if (event.target !== stage) return;
    if (['+', '=', '-', '0', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    if (event.key === '+' || event.key === '=') zoom(.5);
    else if (event.key === '-') zoom(-.5);
    else if (event.key === '0') reset();
    else { if (event.key === 'ArrowUp') y += 40; if (event.key === 'ArrowDown') y -= 40; if (event.key === 'ArrowLeft') x += 40; if (event.key === 'ArrowRight') x -= 40; render(); }
  });
  image.addEventListener('load', imageReady);
  image.addEventListener('error', () => showMessage('دریافت تصویر انجام نشد. از لینک «مشاهده تصویر اصلی» استفاده کنید.'));
  window.addEventListener('resize', render);
  render();
  if (image.complete && image.naturalWidth) imageReady();
})();
