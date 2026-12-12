(() => {
'use strict';
const buttons = [...document.querySelectorAll('[data-view]')];
const titles = Object.fromEntries(buttons.map(b => [b.dataset.view, b.textContent.trim()]));
const toggle=document.querySelector('#dash-menu-toggle'),sidebar=document.querySelector('.dash-sidebar');
document.body.classList.add('dashboard-ready');
function closeMenu(){sidebar.classList.remove('menu-open');toggle.setAttribute('aria-expanded','false');}
toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));sidebar.classList.toggle('menu-open',open);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){closeMenu();toggle.focus();}});
let active = Object.hasOwn(titles, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
function show(view, focus = false) {
  if (!Object.hasOwn(titles, view)) return;
  active = view;
  for (const section of document.querySelectorAll('[data-dashboard-view]')) section.hidden = section.dataset.dashboardView !== active;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === active));
  const heading = document.querySelector('#view-title'); heading.textContent = titles[active];
  document.querySelector('[data-mobile-view]').textContent=titles[active];
  if (focus) { heading.focus({preventScroll:true}); window.scrollTo({top:0,behavior:'instant'}); }
}
document.addEventListener('click', e => {
  const button = e.target.closest('[data-view],[data-open-view]'); if (!button) return;
  const view = button.dataset.view || button.dataset.openView;
  history.replaceState(null, '', '#' + view); closeMenu(); show(view, true);
});
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
document.addEventListener('saman-wallet-ready', () => show(active));
show(active);
})();
