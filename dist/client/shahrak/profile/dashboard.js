(() => {
'use strict';
const buttons = [...document.querySelectorAll('[data-view]')];
const titles = Object.fromEntries(buttons.map(b => [b.dataset.view, b.textContent.trim()]));
const toggle=document.querySelector('#dash-menu-toggle'),sidebar=document.querySelector('.dash-sidebar');
const navigation=document.querySelector('#dash-navigation'),main=document.querySelector('#dashboard-main'),mobile=matchMedia('(max-width:800px)');
let savedOverflow='';
document.body.classList.add('dashboard-ready');
function closeMenu(restoreFocus=false){
  if(toggle.getAttribute('aria-expanded')==='true'){document.body.style.overflow=savedOverflow;}
  sidebar.classList.remove('menu-open');toggle.setAttribute('aria-expanded','false');
  navigation.removeAttribute('role');navigation.removeAttribute('aria-modal');main.inert=false;
  if(restoreFocus&&mobile.matches)toggle.focus();
}
toggle.addEventListener('click',()=>{
  if(toggle.getAttribute('aria-expanded')==='true')return closeMenu(true);
  savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden';main.inert=true;
  toggle.setAttribute('aria-expanded','true');sidebar.classList.add('menu-open');
  navigation.setAttribute('role','dialog');navigation.setAttribute('aria-modal','true');
  navigation.querySelector('[data-menu-close]').focus();
});
document.querySelector('[data-menu-close]').addEventListener('click',()=>closeMenu(true));
document.querySelector('.dash-menu-backdrop').addEventListener('click',()=>closeMenu(true));
mobile.addEventListener('change',()=>{if(!mobile.matches)closeMenu();});
document.addEventListener('keydown',e=>{
  if(toggle.getAttribute('aria-expanded')!=='true')return;
  if(e.key==='Escape'){e.preventDefault();closeMenu(true);}
  if(e.key==='Tab'){
    const items=[...navigation.querySelectorAll('button:not([disabled]),a[href]')],first=items[0],last=items.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
});
let active = Object.hasOwn(titles, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
function show(view, focus = false) {
  if (!Object.hasOwn(titles, view)) return;
  active = view;
  for (const section of document.querySelectorAll('[data-dashboard-view]')) section.hidden = section.dataset.dashboardView !== active;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === active));
  const heading = document.querySelector('#view-title'); heading.textContent = titles[active];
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
