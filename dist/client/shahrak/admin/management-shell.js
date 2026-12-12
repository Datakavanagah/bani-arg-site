(() => {
'use strict';
const wrap=document.querySelector('[data-admin-dashboard]'),nav=wrap?.querySelector('[data-tabs="admin"]');if(!wrap||!nav)return;
document.body.classList.add('admin-studio');
const layout=document.createElement('div');layout.className='management-layout';
const side=document.createElement('aside');side.className='management-sidebar';
const brand=document.createElement('a');brand.href='/shahrak/';brand.className='management-brand';brand.innerHTML='<img src="/assets/bani-arg-logo-small.webp" width="36" height="42" alt="بانی ارگ"><span><strong>سامان</strong><small>فضای مدیریت پروژه</small></span>';side.append(brand);
const label=document.createElement('span');label.className='management-caption';label.textContent='میز کار مدیریت';side.append(label);
nav.classList.remove('glass');side.append(nav);
const paths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 5h18v15H3zM3 10h18m-5 5h2','M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2','M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h4','M4 3h12l4 4v14H4zM15 3v6h5M8 13h8m-8 4h5'];
nav.querySelectorAll('button').forEach((button,index)=>{
  const title=button.textContent.trim(),span=document.createElement('span');span.textContent=title;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[index]||paths[0]);svg.append(path);button.replaceChildren(svg,span);
});
const foot=document.createElement('a');foot.href='/shahrak/';foot.className='management-back';foot.textContent='بازگشت به سایت سامان ←';side.append(foot);
const main=document.createElement('main');main.className='management-main';
while(wrap.firstChild)main.append(wrap.firstChild);
layout.append(side,main);wrap.append(layout);
const title=document.createElement('div');title.className='management-current';title.innerHTML='<span>مرکز مدیریت / مجتمع صنفی سامان</span><h2 tabindex="-1">گزارش کلی</h2>';
main.querySelector('.aiinv-dashboard-hero').before(title);
function update(){
 const active=nav.querySelector('button.active');
 if(active){title.querySelector('h2').textContent=active.textContent.trim();document.body.dataset.managementView=active.dataset.tabTarget;}
 nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
}
new MutationObserver(update).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});update();
})();
