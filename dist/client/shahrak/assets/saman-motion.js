(() => {
  'use strict';
  const sealImage = document.querySelector('.saman-footer .aiinv-enamad-seal img');
  if (sealImage) {
    const seal = sealImage.parentElement;
    const label = document.createElement('span');
    label.className = 'saman-seal-fallback';
    label.textContent = 'استعلام اینماد ↗';
    seal.append(label);
    seal.classList.add('saman-seal-pending');
    const showOfficialSeal = () => {
      label.hidden = true;
      seal.classList.remove('saman-seal-pending');
    };
    const showSealLink = () => {
      sealImage.hidden = true;
    };
    sealImage.addEventListener('load', showOfficialSeal, { once: true });
    sealImage.addEventListener('error', showSealLink, { once: true });
    if (sealImage.complete) {
      if (sealImage.naturalWidth) showOfficialSeal();
      else showSealLink();
    }
  }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
  const nodes = [...document.querySelectorAll('.aiinv-guide, .aiinv-trust-card, .saman-workflow-heading, .aiinv-stepper, .aiinv-card, .saman-editorial-copy, .saman-editorial-image, .saman-editorial-notes > a, .saman-news-heading, .saman-news-card, .saman-footer-cta, .saman-footer-grid')];
  let observer;
  try {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('saman-pending');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });
    nodes.forEach((node, index) => {
      // Existing visible content must remain immediately readable.
      if (node.getBoundingClientRect().top < window.innerHeight) return;
      node.style.setProperty('--reveal-delay', `${(index % 3) * 65}ms`);
      node.classList.add('saman-reveal', 'saman-pending');
      observer.observe(node);
    });
    const showAll = () => {
      nodes.forEach(node => node.classList.remove('saman-pending'));
      observer.disconnect();
    };
    reducedMotion.addEventListener('change', event => { if (event.matches) showAll(); });
    window.addEventListener('beforeprint', showAll, { once: true });
    window.addEventListener('pageshow', event => { if (event.persisted) showAll(); });
  } catch {
    nodes.forEach(node => node.classList.remove('saman-pending'));
    observer?.disconnect();
  }
})();
