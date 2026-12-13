(() => {
'use strict';
const wrap=document.querySelector('[data-admin-dashboard]'),nav=wrap?.querySelector('[data-tabs="admin"]');if(!wrap||!nav)return;
document.body.classList.add('admin-studio');
const layout=document.createElement('div');layout.className='management-layout';
const side=document.createElement('aside');side.className='management-sidebar';
const brand=document.createElement('a');brand.href='/shahrak/';brand.className='management-brand';brand.innerHTML='<img src="/assets/bani-arg-logo-small.webp" width="36" height="42" alt="بانی ارگ"><span><strong>سامان</strong><small>فضای مدیریت پروژه</small></span>';side.append(brand);
const label=document.createElement('span');label.className='management-caption';label.textContent='میز کار مدیریت';side.append(label);
nav.classList.remove('glass');side.append(nav);
// One workspace per task; move existing forms without duplicating IDs or handlers.
function workspace(key,label,nodes){const panel=document.createElement('section');panel.className='aiinv-tab-panel management-workspace';panel.dataset.tabPanel=key;const intro=document.createElement('p');intro.className='management-workspace-intro';intro.textContent=label;panel.append(intro);nodes.forEach(n=>{if(n)panel.append(n);});wrap.append(panel);return panel;}
workspace('admin-documents','بررسی مدارک و امضا، مستقل از مدیریت حساب‌ها',[document.querySelector('#admin-docs')]);
workspace('admin-notifications','ارسال اطلاعیه برای یک متقاضی یا همهٔ کاربران',[document.querySelector('#admin-notify')]);
workspace('admin-settings-panel','تنظیمات پروژه، اطلاعات پشتیبانی و وضعیت بکاپ',[document.querySelector('#admin-settings'),document.querySelector('[data-admin-list="backups"]')?.closest('.aiinv-panel')]);
const transactions=document.querySelector('[data-admin-table="transactions"]')?.closest('.aiinv-panel');if(transactions)document.querySelector('[data-tab-panel="admin-finance"]').append(transactions);
workspace('admin-reports','گزارش پیامک‌ها و سوابق قابل پیگیری عملیات مدیریت',[]);
workspace('admin-support','گفتگوهای پشتیبانی کاربران',[Object.assign(document.createElement('div'),{id:'support-inbox'})]);
const tabs=[['admin-overview','نمای کلی'],['admin-users-panel','کاربران و کیف پول'],['admin-documents','بررسی مدارک'],['admin-finance','پرداخت‌ها و صورتحساب'],['admin-notifications','اطلاعیه‌ها'],['admin-support','پشتیبانی کاربران'],['admin-reports','گزارش‌ها و سوابق'],['admin-inventory-panel','جوازهای مجاز'],['admin-content','محتوای پروژه'],['admin-settings-panel','تنظیمات و بکاپ']];
document.querySelector('[data-admin-table="pending-card"]')?.closest('.aiinv-panel')?.setAttribute('hidden','');
function collapsePanel(panel,label){if(!panel)return;const details=document.createElement('details'),summary=document.createElement('summary');details.className='management-secondary';summary.textContent=label;details.append(summary);panel.parentNode.insertBefore(details,panel);details.append(panel);}
const oldContract=document.querySelector('#aiinv_admin_contract_form')?.closest('.aiinv-panel');const oldHistory=document.querySelector('[data-admin-table="contracts"]')?.closest('.aiinv-panel');const settings=document.querySelector('[data-tab-panel="admin-settings-panel"]');if(oldContract){settings.append(oldContract);collapsePanel(oldContract,'مدیریت قراردادهای قدیمی');}if(oldHistory){settings.append(oldHistory);collapsePanel(oldHistory,'مشاهدهٔ سوابق قراردادهای قدیمی');}
collapsePanel(document.querySelector('#aiinv_admin_tx_form')?.closest('.aiinv-panel'),'ثبت سابقهٔ پرداخت دستی (بدون شارژ کیف پول)');
const menuToggle=document.createElement('button');menuToggle.type='button';menuToggle.className='management-menu-toggle';menuToggle.setAttribute('aria-expanded','false');nav.id='management-navigation';menuToggle.setAttribute('aria-controls',nav.id);menuToggle.textContent='منوی مدیریت ☰';side.insertBefore(menuToggle,nav);menuToggle.onclick=()=>{const open=side.classList.toggle('menu-open');menuToggle.setAttribute('aria-expanded',String(open));};nav.addEventListener('click',()=>{side.classList.remove('menu-open');menuToggle.setAttribute('aria-expanded','false');});
nav.replaceChildren(...tabs.map(([key,label],i)=>{const b=document.createElement('button');b.type='button';b.dataset.tabTarget=key;b.textContent=label;b.className=i===0?'active':'';return b;}));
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
 if(active){title.querySelector('h2').textContent=active.textContent.trim();document.body.dataset.managementView=active.dataset.tabTarget;menuToggle.textContent='منوی مدیریت · '+active.textContent.trim()+' ☰';}
 nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
}
new MutationObserver(update).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});update();
})();
